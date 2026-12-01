# -*- coding: utf-8 -*-
"""
FM 2027 / FM 2026 Binary Save Editor & FMF Container Repacker
Safely patches fixed-width player, medical, contract, and club finance records
inside Zstandard-compressed (.fm) save containers without shifting byte offsets.
"""
from __future__ import annotations

import os
import re
import shutil
import struct
import sys
import time
from dataclasses import dataclass, field
from datetime import date, timedelta
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

import fmsave
import fmsave._container as _container
from fmsave._layouts import (
    ContractLayout,
    InjuryManagerLayout,
    MatchCacheLayout,
    MatchRecordLayout,
    NamePoolLayout,
    PersonBlockLayout,
    PlayerRecordLayout,
    TacticsLayout,
    find_layout,
)
from fmsave._scan import decode_date
from fmsave.readers._common import (
    GAME_DB_SECTION,
    INJURY_MANAGER_SECTION,
    MISSING_REFERENCE,
    TACTICS_SECTION,
)
from fmsave.readers.clubs import ClubIndex, ClubRecordSpan, find_club_layouts, own_record_spans, read_club_index
from fmsave.readers.contracts import build_contract_decoder
from fmsave.readers.finances import (
    FinanceLayouts,
    _inspect_sponsor_chain,
    find_finance_layouts,
    locate_finance_chain,
)
from fmsave.readers.match_cache import MatchCacheWalker
from fmsave.readers.names import locate_name_pools
from fmsave.readers.persons import build_person_block_decoder, iter_marker_run_starts
from fmsave.readers.player_scan import (
    closing_person_header,
    locate_player_records,
    window_end,
)
from fmsave.readers.tactics import (
    _block_starts as _tactics_block_starts,
    _read_selection_part as _tactics_read_selection_part,
)

if sys.version_info >= (3, 14):
    from compression import zstd
else:
    from backports import zstd  # type: ignore[no-redef]

_SCALE_TABLE = bytes(max(1, (raw_value + 2) // 5) for raw_value in range(256))

PERSONALITY_FIELD_ORDER: Tuple[str, ...] = (
    "adaptability",
    "ambition",
    "loyalty",
    "pressure",
    "professionalism",
    "sportsmanship",
    "temperament",
    "controversy",
)

SQUAD_STATUS_LABELS_TR: Dict[int, str] = {
    1: "Yıldız Oyuncu (Star Player)",
    2: "Önemli Oyuncu (Important Player)",
    3: "İlk 11 Oyuncusu (Regular Starter)",
    4: "Rotasyon Oyuncusu (Squad Player)",
    5: "Hamle Oyuncusu (Impact Sub)",
    7: "Yedek Oyuncu (Fringe Player)",
    9: "Acil Durum Yedeği",
    10: "A Takım Adayı (Breakthrough)",
    11: "Gelecek Vaat Eden (Future Prospect)",
    13: "Genç Oyuncu",
    14: "B Takım Oyuncusu",
    15: "Birinci Kaleci",
    16: "Kupa Kalecisi",
    17: "Yerli Kupa Kalecisi",
    18: "Kıta Kupası Kalecisi",
    20: "Yedek Kaleci",
    21: "Acil Durum Kalecisi",
    22: "İhtiyaç Fazlası (Surplus)",
}

CONTRACT_TYPE_LABELS_TR: Dict[int, str] = {
    1: "Tam Zamanlı Profesyonel",
    3: "Gençlik Sözleşmesi",
}

CLAUSE_KIND_LABELS_TR: Dict[int, str] = {
    0x00: "Serbest Kalma Bedeli (Genel)",
    0x01: "Küme Düşme Serbest Kalma Bedeli",
    0x02: "Üst Lige Çıkamama Serbest Kalma",
    0x0F: "Küme Düşme Maaş İndirimi (%)",
    0x10: "Serbest Kalma Bedeli (Yabancı Kulüpler)",
    0x11: "Serbest Kalma Bedeli (Üst Lig Yerli)",
    0x12: "Serbest Kalma Bedeli (Yerli Kulüpler)",
    0x16: "Kulüp Uzatma Opsiyonu (Yıl)",
    0x20: "Maç Başı Ücret",
    0x22: "Gol Yememe Primi",
    0x25: "Milli Maç Primi",
    0x26: "Yedek Kulübesi Ücreti",
    0x29: "Sezonluk Gol+Asist Hedef Primi",
}

PARAM_ONLY_CLAUSE_KINDS = {0x0F, 0x16}
TEAM_ARRAY_TRAILER_SIG = b"\xff\xff\xff\xff\xff\x00\x00\x00\x00\x64\xff"


def default_loan_end(game_date: date) -> date:
    season_end = date(game_date.year, 6, 30)
    return season_end if game_date < season_end else season_end.replace(year=game_date.year + 1)


def _clamp(val: int, lo: int, hi: int) -> int:
    return max(lo, min(hi, int(val)))


def encode_fm_date_into(
    buf: bytearray, offset: int, target_date: date, preserve_slot: bool = True
) -> None:
    """Packs a Python `date` into FM's 4-byte date representation (<HH: slot|yday, year)."""
    slot = (struct.unpack_from("<H", buf, offset)[0] >> 9) if preserve_slot else 0
    day_of_year = target_date.timetuple().tm_yday
    packed = ((slot & 0x7F) << 9) | (day_of_year & 0x1FF)
    struct.pack_into("<HH", buf, offset, packed, target_date.year)


def _compress_zstd_frame(data: bytes, level: int = 3) -> bytes:
    """Compresses a payload into a single standard FM Zstd frame (checksum=1, content_size=0)."""
    if hasattr(zstd, "CompressionParameter"):
        opts: Dict[Any, int] = {
            zstd.CompressionParameter.compression_level: level,
            zstd.CompressionParameter.checksum_flag: 1,
            zstd.CompressionParameter.content_size_flag: 0,
        }
        # Multi-threaded compression for large sections like game_db (~150 MB)
        if len(data) >= 4 * 1024 * 1024 and hasattr(zstd.CompressionParameter, "nb_workers"):
            opts[zstd.CompressionParameter.nb_workers] = 4
        return zstd.compress(data, options=opts)
    # Fallback for older backports.zstd versions
    compressor = zstd.ZstdCompressor(level=level, write_checksum=True, write_content_size=False)  # type: ignore[call-arg]
    return compressor.compress(data) + compressor.flush()


# ==============================================================================
# FMF Container Directory Tree Parser & Lossless Serializer
# ==============================================================================


@dataclass
class _DirFileEntry:
    name_bytes: bytes
    ext_bytes: bytes
    rel_offset: int
    compressed_size: int
    decompressed_size: int
    trailing_1: int
    trailing_2: int
    depth: int

    @property
    def name(self) -> str:
        return self.name_bytes.decode("utf-8", "replace")

    @property
    def ext(self) -> str:
        return self.ext_bytes.decode("utf-8", "replace")

    @property
    def orig_frame_offset(self) -> int:
        return _container.FRAME_BASE + self.rel_offset


@dataclass
class _DirTreeNode:
    files: List[_DirFileEntry] = field(default_factory=list)
    subdirs: List[Tuple[bytes, "_DirTreeNode"]] = field(default_factory=list)


def _parse_dir_node(
    payload: bytes, cursor: int, depth: int = 0
) -> Tuple[_DirTreeNode, int, List[_DirFileEntry]]:
    if cursor + 4 > len(payload):
        raise ValueError("FMF dizin tablosu beklenmedik şekilde erken bitti (file_count).")
    file_count = struct.unpack_from("<I", payload, cursor)[0]
    cursor += 4

    files: List[_DirFileEntry] = []
    flat_entries: List[_DirFileEntry] = []

    for _ in range(file_count):
        nlen = struct.unpack_from("<I", payload, cursor)[0]
        cursor += 4
        name_bytes = payload[cursor : cursor + nlen]
        cursor += nlen

        elen = struct.unpack_from("<I", payload, cursor)[0]
        cursor += 4
        ext_bytes = payload[cursor : cursor + elen]
        cursor += elen

        rel_off, comp_sz, decomp_sz, t1, t2 = struct.unpack_from("<5Q", payload, cursor)
        cursor += 40

        entry = _DirFileEntry(
            name_bytes=name_bytes,
            ext_bytes=ext_bytes,
            rel_offset=rel_off,
            compressed_size=comp_sz,
            decompressed_size=decomp_sz,
            trailing_1=t1,
            trailing_2=t2,
            depth=depth,
        )
        files.append(entry)
        flat_entries.append(entry)

    if cursor + 4 > len(payload):
        raise ValueError("FMF dizin tablosu beklenmedik şekilde erken bitti (subdir_count).")
    subdir_count = struct.unpack_from("<I", payload, cursor)[0]
    cursor += 4

    subdirs: List[Tuple[bytes, _DirTreeNode]] = []
    for _ in range(subdir_count):
        slen = struct.unpack_from("<I", payload, cursor)[0]
        cursor += 4
        sname_bytes = payload[cursor : cursor + slen]
        cursor += slen
        child_node, cursor, child_flat = _parse_dir_node(payload, cursor, depth + 1)
        subdirs.append((sname_bytes, child_node))
        flat_entries.extend(child_flat)

    return _DirTreeNode(files=files, subdirs=subdirs), cursor, flat_entries


def _serialize_dir_node(node: _DirTreeNode, out: bytearray) -> None:
    out.extend(struct.pack("<I", len(node.files)))
    for f in node.files:
        out.extend(struct.pack("<I", len(f.name_bytes)))
        out.extend(f.name_bytes)
        out.extend(struct.pack("<I", len(f.ext_bytes)))
        out.extend(f.ext_bytes)
        out.extend(
            struct.pack(
                "<5Q",
                f.rel_offset,
                f.compressed_size,
                f.decompressed_size,
                f.trailing_1,
                f.trailing_2,
            )
        )
    out.extend(struct.pack("<I", len(node.subdirs)))
    for sname_bytes, child in node.subdirs:
        out.extend(struct.pack("<I", len(sname_bytes)))
        out.extend(sname_bytes)
        _serialize_dir_node(child, out)


def repack_fm_container(
    source_path: str,
    dest_path: str,
    modified_sections: Dict[str, bytes],
    expected_loans: Optional[Dict[int, Tuple[int, int, date]]] = None,
) -> Dict[str, Any]:
    """
    Repacks an `.fm` save container, replacing only `modified_sections` (e.g. `{"game_db": ...}`)
    with newly Zstd-compressed frames while stream-copying all other frames untouched.
    Writes atomically via a temporary file and verifies readability with `fmsave.open`.
    """
    src = Path(source_path).resolve()
    dst = Path(dest_path).resolve()

    idx = _container.read_index(src)
    with src.open("rb") as f:
        orig_header = bytearray(f.read(_container.HEADER_SIZE))
        f.seek(idx.trailer_offset)
        orig_trailer = f.read()

    trailer_hdr = orig_trailer[: _container.TRAILER_HEADER_SIZE]
    trailer_compressed = orig_trailer[_container.TRAILER_HEADER_SIZE :]
    trailer_payload = _container.decompress_frame(
        trailer_compressed,
        expected_size=None,
        cap=_container.MAX_TRAILER_DECOMPRESSED_BYTES,
        what="the save directory",
        file_name=src.name,
    )

    _, dir_start_cursor = _container.read_length_prefixed_string(
        trailer_payload, 0, _container.MAX_SAVE_NAME_BYTES
    )
    root_tree, end_cursor, flat_entries = _parse_dir_node(trailer_payload, dir_start_cursor, depth=0)
    trailing_extra = trailer_payload[end_cursor:]

    # Pre-compress replaced root sections
    compressed_replacements: Dict[str, Tuple[bytes, int]] = {}
    for sec_name, raw_bytes in modified_sections.items():
        comp_bytes = _compress_zstd_frame(raw_bytes, level=3)
        compressed_replacements[sec_name] = (comp_bytes, len(raw_bytes))

    # Sort all directory entries by original physical offset so frame order & unlisted gaps stay intact
    ordered_entries = sorted(flat_entries, key=lambda e: e.orig_frame_offset)

    dst.parent.mkdir(parents=True, exist_ok=True)
    tmp_path = dst.with_name(f".{dst.name}.tmp.{os.getpid()}")

    try:
        with src.open("rb") as fin, tmp_path.open("wb") as fout:
            # Placeholder 26-byte header (trailer pointer updated after frames are written)
            fout.write(orig_header)
            write_pos = _container.HEADER_SIZE
            orig_cursor = _container.HEADER_SIZE

            for entry in ordered_entries:
                orig_start = entry.orig_frame_offset
                orig_len = entry.compressed_size

                # Preserve any unlisted frames sitting before this entry verbatim
                if orig_start > orig_cursor:
                    gap_len = orig_start - orig_cursor
                    fin.seek(orig_cursor)
                    _stream_copy(fin, fout, gap_len)
                    write_pos += gap_len

                new_rel_offset = write_pos - _container.FRAME_BASE

                if (
                    entry.depth == 0
                    and entry.ext in _container.SECTION_EXTENSIONS
                    and entry.name in compressed_replacements
                ):
                    comp_data, decomp_len = compressed_replacements[entry.name]
                    fout.write(comp_data)
                    entry.rel_offset = new_rel_offset
                    entry.compressed_size = len(comp_data)
                    entry.decompressed_size = decomp_len
                    write_pos += len(comp_data)
                else:
                    fin.seek(orig_start)
                    _stream_copy(fin, fout, orig_len)
                    entry.rel_offset = new_rel_offset
                    write_pos += orig_len

                orig_cursor = orig_start + orig_len

            # Preserve any unlisted frames between the last entry and original trailer_offset
            if idx.trailer_offset > orig_cursor:
                tail_gap = idx.trailer_offset - orig_cursor
                fin.seek(orig_cursor)
                _stream_copy(fin, fout, tail_gap)
                write_pos += tail_gap

            new_trailer_offset = write_pos

            # Serialize updated directory payload using destination stem as save_name
            new_save_name_bytes = dst.stem.encode("utf-8")
            new_dir_payload = bytearray()
            new_dir_payload.extend(struct.pack("<I", len(new_save_name_bytes)))
            new_dir_payload.extend(new_save_name_bytes)
            _serialize_dir_node(root_tree, new_dir_payload)
            if trailing_extra:
                new_dir_payload.extend(trailing_extra)

            new_trailer_comp = _compress_zstd_frame(bytes(new_dir_payload), level=3)
            fout.write(trailer_hdr)
            fout.write(new_trailer_comp)

            # Update trailer pointer in 26-byte header
            new_header = bytearray(orig_header)
            struct.pack_into(
                "<Q",
                new_header,
                _container.TRAILER_POINTER_AT,
                new_trailer_offset - _container.TRAILER_POINTER_AT,
            )
            fout.seek(0)
            fout.write(new_header)

        # Verify container & section integrity before replacing destination
        with fmsave.open(tmp_path, strict=False) as verify_save:
            _ = verify_save.info
            if expected_loans:
                players = {p.uid: p for p in verify_save.players() if p.uid in expected_loans}
                for uid, (parent, destination, end) in expected_loans.items():
                    p = players.get(uid)
                    if not (p and p.on_loan and p.club_uid == destination
                            and p.loan_parent_club_uid == parent and p.loan_end == end):
                        raise ValueError("Kiralık kaydı doğrulanamadı. Değişiklikler kaydedilmedi.")

        if dst == src:
            os.replace(tmp_path, dst)
        else:
            os.link(tmp_path, dst)
            tmp_path.unlink()
        return {
            "output_path": str(dst),
            "size_bytes": dst.stat().st_size,
            "trailer_offset": new_trailer_offset,
        }
    except Exception:
        if tmp_path.exists():
            try:
                tmp_path.unlink()
            except OSError:
                pass
        raise


def _stream_copy(fin, fout, length: int, chunk_size: int = 4 * 1024 * 1024) -> None:
    remaining = length
    while remaining > 0:
        to_read = min(remaining, chunk_size)
        buf = fin.read(to_read)
        if not buf:
            raise IOError(f"Beklenmedik dosya sonu ({remaining} byte kaldı).")
        fout.write(buf)
        remaining -= len(buf)


# ==============================================================================
# Active Injury & Live Club Balance Extraction Helpers (Used on Save Load)
# ==============================================================================


def extract_active_injuries_from_game_db(
    game_db: bytes,
    player_records,
    cache_layout: Optional[MatchCacheLayout],
    injury_type_names: Dict[int, str],
    clock: Optional[date],
) -> Dict[int, Dict[str, Any]]:
    """
    Walks each player's bounded prefix in `game_db` to extract active `medical_row` entries.
    Executes in ~80ms across 30,000 players without extra decompression.
    """
    if cache_layout is None:
        return {}

    walker = MatchCacheWalker(cache_layout)
    offsets = player_records.record_offsets
    uids = player_records.uids
    db_len = len(game_db)
    total = len(offsets)

    injuries_by_uid: Dict[int, Dict[str, Any]] = {}

    for i in range(total):
        rec_off = offsets[i]
        rec_end = offsets[i + 1] if i + 1 < total else db_len
        try:
            at = walker._prefix(game_db, rec_off, rec_end)
            if at + 2 > rec_end or game_db[at] != 1:
                continue
            med_count = game_db[at + 1]
            if med_count == 0:
                continue

            pos = at + 2
            if pos + 4 > rec_end or game_db[pos] != cache_layout.medical_row_lead_byte:
                continue
            opt = game_db[pos + 3]
            if opt not in (0, 1):
                continue

            row_len = cache_layout.medical_row_bytes + cache_layout.medical_optional_bytes * opt
            if pos + row_len > rec_end:
                continue

            type_id = struct.unpack_from("<H", game_db, pos + 1)[0]
            date_at = pos + 4 + cache_layout.medical_optional_bytes * opt
            start_date = decode_date(game_db, date_at)
            min_days, max_days = struct.unpack_from("<HH", game_db, date_at + 4)

            ret_min = (start_date + timedelta(days=min_days)) if start_date else None
            ret_max = (start_date + timedelta(days=max_days)) if start_date else None

            if clock and ret_min and ret_max:
                rem_min = max(1, (ret_min - clock).days)
                rem_max = max(1, (ret_max - clock).days)
            else:
                rem_min = max(1, min_days)
                rem_max = max(1, max_days)

            raw_name = injury_type_names.get(type_id)
            injuries_by_uid[uids[i]] = {
                "type_id": type_id,
                "type_name": raw_name if raw_name else f"Sakatlık #{type_id}",
                "start_date": str(start_date) if start_date else None,
                "days_remaining_min": rem_min,
                "days_remaining_max": rem_max,
                "return_min": str(ret_min) if ret_min else None,
                "return_max": str(ret_max) if ret_max else None,
                "in_match": bool(opt == 1),
            }
        except Exception:
            continue

    return injuries_by_uid


def extract_club_balances_from_game_db(
    game_db: bytes,
    club_index: ClubIndex,
    record_spans: Tuple[ClubRecordSpan, ...],
    finance_layouts: FinanceLayouts,
) -> Dict[int, int]:
    """Extracts live Overall Balance (`i32`) per `club_uid` where available."""
    balances: Dict[int, int] = {}
    balance_offset = finance_layouts.sponsors.balance_offset
    if balance_offset is None:
        return balances
    if not (0 <= balance_offset <= finance_layouts.sponsors.prefix_suffix_bytes - 5):
        return balances

    chain_layout = finance_layouts.chains
    lo_bal, hi_bal = chain_layout.balance_range
    for span in record_spans:
        if span.record_end - span.record_start < chain_layout.minimum_record_bytes:
            continue
        located = locate_finance_chain(game_db, span, chain_layout)
        if located is None:
            continue
        head, row_count, _ = located
        sponsor_res = _inspect_sponsor_chain(
            game_db, head + chain_layout.row_bytes * row_count, span.record_end, finance_layouts.sponsors
        )
        if sponsor_res is None:
            continue
        bal = struct.unpack_from("<i", game_db, sponsor_res.suffix_start + balance_offset)[0]
        if lo_bal <= bal <= hi_bal:
            balances[span.club_uid] = bal
    return balances


# ==============================================================================
# High-Level Player & Club Save Patcher
# ==============================================================================


def resolve_target_save_path(source_path: str, save_mode: str) -> Tuple[str, Optional[str]]:
    """Choose a new copy or back up the current input before replacing it."""
    src = Path(source_path).resolve()
    if save_mode == "overwrite_backup":
        backup = src.with_suffix(src.suffix + ".bak")
        number = 2
        while True:
            try:
                target = backup.open("xb")
            except FileExistsError:
                backup = src.with_name(f"{src.name}.{number}.bak")
                number += 1
                continue
            try:
                with target, src.open("rb") as original:
                    shutil.copyfileobj(original, target)
            except BaseException:
                backup.unlink()
                raise
            return str(src), str(backup)

    stem = re.sub(r" \(Edited(?: \d+)?\)$", "", src.stem)
    candidate = src.with_name(f"{stem} (Edited){src.suffix}")
    number = 2
    while candidate.exists():
        candidate = src.with_name(f"{stem} (Edited {number}){src.suffix}")
        number += 1
    return str(candidate), None


def _matches_team_id_trailer(
    game_db: bytes, arr_end: int, hi: int, team_id: Optional[int]
) -> bool:
    """Checks FM26/FM27's team record trailer (`10 zero bytes + u32 team_id` at `arr_end + 28..42`)."""
    if team_id is None or arr_end + 42 > hi:
        return False
    return (
        game_db[arr_end + 28 : arr_end + 38] == b"\x00" * 10
        and struct.unpack_from("<I", game_db, arr_end + 38)[0] == team_id
    )


def _best_array_for_end(
    game_db: bytes,
    arr_end: int,
    sel_set: set[int],
    sel_upper: int,
    allow_empty: bool = False,
) -> Optional[Tuple[int, int, int, int, List[int]]]:
    """
    Finds the single best valid `<u16 count> [count * u32 selectors]` slice ending at `arr_end`.
    Returns `(ov, pre4_ff, arr_start, cnt, vals)` or `None`.
    Validating element ranges & uniqueness eliminates `cnt = 255` garbage supersets
    reaching back into the preceding team record.
    """
    best: Optional[Tuple[Tuple[int, int, int], int, int, List[int]]] = None
    c_start = 0 if allow_empty else 1
    for cnt in range(c_start, 261):
        arr_start = arr_end - cnt * 4
        if arr_start < 6:
            break
        if struct.unpack_from("<H", game_db, arr_start - 2)[0] != cnt:
            continue
        vals = list(struct.unpack_from(f"<{cnt}I", game_db, arr_start)) if cnt else []
        if cnt > 0 and (
            any(v == 0 or v > sel_upper for v in vals) or len(set(vals)) != cnt
        ):
            continue
        pre4_ff = 1 if game_db[arr_start - 6 : arr_start - 2] == b"\xff\xff\xff\xff" else 0
        ov = len(sel_set & set(vals)) if cnt else 0
        key = (ov, pre4_ff, -cnt if ov > 0 else cnt)
        if best is None or key > best[0]:
            best = (key, arr_start, cnt, vals)
    if best is None:
        return None
    (ov, pre4_ff, _), arr_start, cnt, vals = best
    return ov, pre4_ff, arr_start, cnt, vals


def locate_team_squad_array(
    game_db: bytes,
    team_selectors: List[int],
    search_start: int,
    search_end: int,
    *,
    team_id: Optional[int] = None,
    max_selector: Optional[int] = None,
) -> Tuple[int, int, List[int]]:
    """
    Deterministically locates a team's squad selector array in `game_db` before `name_pools`.
    Format: <u16 count> [count * u32 selectors] <u32 cap> <u32 vcap> <4B flags> <11B trailer sig>.
    """
    if not team_selectors and team_id is None:
        raise ValueError("Kadro tablosu konumu için takımda en az 1 oyuncu bulunmalıdır.")

    sel_set = set(team_selectors)
    sel_upper = max_selector if max_selector is not None else 0x0FFFFFFF
    lo = max(6, search_start)
    hi = min(len(game_db), search_end)

    # Fast, exact path when `team_id` is known (handles heavily orphaned squads & inactive-league teams)
    if team_id is not None and hi >= lo + 42:
        pat = b"\x00" * 10 + struct.pack("<I", team_id)
        tid_hits: List[Tuple[int, int, int, int, List[int]]] = []
        pos = game_db.find(pat, lo + 28, hi)
        while pos >= 0:
            arr_end = pos - 28
            if (
                arr_end >= lo
                and arr_end + 42 <= hi
                and game_db[arr_end + 12 : arr_end + 18] == b"\xff\xff\xff\xff\xff\x00"
            ):
                cand = _best_array_for_end(
                    game_db, arr_end, sel_set, sel_upper, allow_empty=True
                )
                if cand is not None:
                    ov, pre4_ff, arr_start, cnt, vals = cand
                    if (sel_set and ov >= 1) or (not sel_set and pre4_ff == 1):
                        tid_hits.append((ov, pre4_ff, arr_start, cnt, vals))
            pos = game_db.find(pat, pos + 1, hi)

        if len(tid_hits) == 1:
            ov, pre4_ff, arr_start, cnt, vals = tid_hits[0]
            if not sel_set or ov >= min(2, len(sel_set)) or pre4_ff == 1:
                return arr_start, cnt, vals
        elif len(tid_hits) > 1:
            tid_hits.sort(key=lambda item: (item[0], item[1]), reverse=True)
            if tid_hits[0][0] > tid_hits[1][0]:
                return tid_hits[0][2], tid_hits[0][3], tid_hits[0][4]

    if not team_selectors:
        raise ValueError("Kadro tablosu konumu için takımda en az 1 oyuncu bulunmalıdır.")

    # Evenly spaced selector samples so contiguous orphaned players cannot hide the array
    n_sels = len(team_selectors)
    if n_sels <= 12:
        sample_sels = list(team_selectors)
    else:
        step = n_sels / 12.0
        sample_sels = [team_selectors[int(i * step)] for i in range(12)]

    min_overlap = 1 if len(sel_set) == 1 else max(2, int(len(sel_set) * 0.7))
    candidates_by_end: Dict[int, Tuple[int, int, int, int, List[int]]] = {}
    visited_ends: set[int] = set()
    trailer_sig = b"\xff\xff\xff\xff\xff\x00"

    for sample_sel in sample_sels:
        needle = struct.pack("<I", sample_sel)
        pos = game_db.find(needle, lo, hi)
        while pos >= 0:
            sig_hi = min(hi - 5, pos + 260 * 4 + 18)
            tsig = game_db.find(trailer_sig, pos + 16, sig_hi)
            while tsig >= 0:
                arr_end = tsig - 12
                if arr_end > pos and (arr_end - pos) % 4 == 0 and arr_end + 23 <= hi:
                    if arr_end not in visited_ends:
                        tid_match = 1 if _matches_team_id_trailer(game_db, arr_end, hi, team_id) else 0
                        trailer_ok = (15 <= game_db[arr_end + 21] <= 100) and (
                            (game_db[arr_end + 22] & 0x0F) == 0x0F or tid_match == 1
                        )
                        if trailer_ok:
                            visited_ends.add(arr_end)
                            cand = _best_array_for_end(game_db, arr_end, sel_set, sel_upper)
                            if cand is not None:
                                ov, _pre4_ff, arr_start, cnt, vals = cand
                                high_precision_orphan_match = (
                                    len(sel_set) >= 4
                                    and cnt > 0
                                    and ov >= max(2, int(len(sel_set) * 0.4))
                                    and (ov / cnt) >= 0.75
                                )
                                if (
                                    ov >= min_overlap
                                    or (tid_match == 1 and ov >= 1)
                                    or high_precision_orphan_match
                                ):
                                    candidates_by_end[arr_end] = (tid_match, ov, arr_start, cnt, vals)
                tsig = game_db.find(trailer_sig, tsig + 1, sig_hi)
            pos = game_db.find(needle, pos + 1, hi)

    best_score: Optional[Tuple[int, int]] = None
    best_match: Optional[Tuple[int, int, List[int]]] = None
    ambiguous = False
    for tid_match, ov, arr_start, cnt, vals in candidates_by_end.values():
        score = (tid_match, ov)
        if best_score is None or score > best_score:
            best_score = score
            best_match = (arr_start, cnt, vals)
            ambiguous = False
        elif score == best_score:
            ambiguous = True

    if ambiguous:
        raise ValueError("Oyuncu seçicileri birden fazla kadro dizisiyle eşleşiyor.")
    if best_match is not None:
        return best_match

    raise ValueError("Kulübün kadro dizisi veritabanında konumlandırılamadı.")


def clean_departed_selectors_from_tactics(
    orig_tac: bytes,
    tactics_ops: List[Tuple[int, int, Optional[int]]],
    layout: TacticsLayout,
    file_name: str,
) -> Optional[bytes]:
    """
    Updates or removes departed player selectors in managed-club `tactics_man` team blocks
    and re-validates every touched block with `fmsave`'s own selection walker.
    """
    if not tactics_ops or not orig_tac:
        return None

    buf = bytearray(orig_tac)
    modified_any = False

    for team_id, departed_sel, replacement_sel in tactics_ops:
        if struct.pack("<I", departed_sel) not in buf:
            continue
        starts = _tactics_block_starts(bytes(buf), [team_id], layout)
        block_start = starts.get(team_id)
        if block_start is None:
            continue

        snap = bytearray(buf)
        try:
            cur = block_start + 4 + len(layout.block_marker)
            label_len = struct.unpack_from("<I", buf, cur)[0]
            cur += 4 + label_len

            # 1. Fixed selection slots (starters + subs)
            slot_count = layout.selection_slot_count
            for s_idx in range(slot_count):
                s_off = cur + s_idx * 4
                if struct.unpack_from("<I", buf, s_off)[0] == departed_sel:
                    repl = replacement_sel if replacement_sel is not None else 0xFFFFFFFF
                    struct.pack_into("<I", buf, s_off, repl)
                    modified_any = True
            cur += slot_count * 4
            cur += len(layout.selection_end_marker)

            def _patch_selector_list(pos_at: int) -> int:
                nonlocal modified_any
                cnt = struct.unpack_from("<I", buf, pos_at)[0]
                items_start = pos_at + 4
                old_items = [
                    (buf[items_start + i * 5], struct.unpack_from("<I", buf, items_start + i * 5 + 1)[0])
                    for i in range(cnt)
                ]
                if not any(sv == departed_sel for _, sv in old_items):
                    return items_start + cnt * 5

                existing_sels = {sv for _, sv in old_items if sv != departed_sel}
                new_items: List[Tuple[int, int]] = []
                for lead_b, sv in old_items:
                    if sv == departed_sel:
                        if replacement_sel is not None and replacement_sel not in existing_sels:
                            new_items.append((lead_b, replacement_sel))
                            existing_sels.add(replacement_sel)
                    else:
                        new_items.append((lead_b, sv))

                packed_new = bytearray()
                for lead_b, sv in new_items:
                    packed_new.append(lead_b)
                    packed_new.extend(struct.pack("<I", sv))
                struct.pack_into("<I", buf, pos_at, len(new_items))
                buf[items_start : items_start + cnt * 5] = packed_new
                modified_any = True
                return items_start + len(new_items) * 5

            # 2. First & second selector lists
            cur = _patch_selector_list(cur)
            cur = _patch_selector_list(cur)

            # 3. Single selector (1B lead + 4B sel)
            if struct.unpack_from("<I", buf, cur + 1)[0] == departed_sel:
                repl = replacement_sel if replacement_sel is not None else 0xFFFFFFFF
                struct.pack_into("<I", buf, cur + 1, repl)
                modified_any = True
            cur += 5

            # 4. Taker marker + lists
            matched_marker = next(
                (m for m in layout.taker_markers if bytes(buf[cur : cur + len(m)]) == m), None
            )
            if matched_marker is None:
                raise ValueError("Tactic taker marker mismatch")
            cur += len(matched_marker)
            for _ in range(layout.taker_list_count):
                cur = _patch_selector_list(cur)

            # 5. Order marker + lists
            cur += len(layout.order_marker)
            for _ in range(layout.order_list_count):
                cur = _patch_selector_list(cur)

            # Verify structural integrity of patched block
            _tactics_read_selection_part(bytes(buf), block_start, len(buf), layout, file_name)
        except Exception:
            buf = snap
            modified_any = False

    return bytes(buf) if modified_any else None


def _locate_active_loan_entry(
    orig_game_db: bytes,
    contract_layout: ContractLayout,
    c_offsets: List[int],
    c_records: List[Any],
    borrowing_club_uid: Optional[int],
    clock: date,
) -> Tuple[Optional[int], Optional[int]]:
    """Returns `(chain_tag_offset, loan_block_offset)` for a live non-terms loan record, else `(None, None)`."""
    if borrowing_club_uid is None:
        return None, None
    best: Optional[Tuple[Tuple[date, int], bool]] = None
    for off, rec in zip(c_offsets, c_records, strict=True):
        if rec[0] != borrowing_club_uid:
            continue
        start = rec[4]
        if start is not None and start > clock:
            continue
        key = (clock if start is None else start, off)
        if best is None or key > best[0]:
            best = (key, rec[6])
    if best is None or best[1]:
        return None, None

    loan_tag_off = best[0][1]
    first_cand = loan_tag_off - contract_layout.tail_base_offset
    if first_cand < 0:
        return None, None

    for b_cnt in range(contract_layout.loan_block_max_event_count + 1):
        b_off = first_cand - contract_layout.tail_step_bytes * b_cnt
        if b_off < 0 or b_off + contract_layout.tail_end_offset + 4 > len(orig_game_db):
            break
        if struct.unpack_from("<I", orig_game_db, b_off + contract_layout.tail_event_count_offset)[0] != b_cnt:
            continue
        e24 = struct.unpack_from("<I", orig_game_db, b_off + contract_layout.tail_e24_offset)[0]
        raw_end = struct.unpack_from("<I", orig_game_db, b_off + contract_layout.tail_end_offset)[0]
        end_d = decode_date(orig_game_db, b_off + contract_layout.tail_end_offset)
        if end_d is None and raw_end != 0xFFFFFFFF:
            continue
        if e24 == 0xFFFFFFFF and end_d is not None and end_d >= clock:
            return loan_tag_off, b_off
        break
    return None, None


def _build_native_loan_splice(
    contract_layout: ContractLayout,
    player_selector: int,
    dst_team_id: int,
    loan_wage: int,
    loan_start: date,
    loan_end: date,
    loan_squad_status: int,
) -> bytes:
    """
    Constructs the exact 190-byte native FM loan entry (`100B sub_head + 66B loan_tail_block + 24B loan_tag_header`)
    replacing the single `0xFF` sentinel byte at `ct_tag_off + 24` on an active parent contract.
    """
    clamped_wage = _clamp(loan_wage, 0, 10_000_000)
    ss_byte = _clamp(loan_squad_status, 1, 22)

    sub_head = bytearray(100)
    sub_head[0:4] = b"\x01\x00\x00\x00"
    sub_head[4:14] = b"\x02\x05\xb0\x0c\x00\x00\x00\x00\x00\x00"
    sub_head[14:24] = b"\x02\x05\x8c\x0c\x00\x00\x00\x00\x00\x00"
    sub_head[24:32] = contract_layout.tag + contract_layout.tag
    sub_head[32] = 0x01
    sub_head[33:46] = b"\xff" * 13
    sub_head[46] = 0x06
    sub_head[47] = 0x01  # recallable loan flag
    sub_head[48:62] = b"\x00" * 14
    sub_head[62:74] = b"\xff" * 12
    struct.pack_into("<III", sub_head, 74, 0, 0, clamped_wage)
    sub_head[86:98] = b"\xff" * 12
    sub_head[98:100] = b"\x00\x00"

    loan_blk = bytearray(66)
    loan_blk[2:4] = b"\x00\x10"
    loan_blk[8:10] = b"\xff\xff"
    loan_blk[14:16] = b"\xff\xff"
    loan_blk[20:28] = b"\xff" * 8  # e20=-1, e24=-1 (loan block marker)
    encode_fm_date_into(loan_blk, 28, loan_end, preserve_slot=False)
    encode_fm_date_into(loan_blk, 32, loan_start, preserve_slot=False)
    loan_blk[36] = ss_byte
    loan_blk[38] = ss_byte
    struct.pack_into("<I", loan_blk, 42, 0)  # event_count = 0
    encode_fm_date_into(loan_blk, 47, loan_start, preserve_slot=False)
    loan_blk[51:55] = b"\x28\x48\x14\xff"

    loan_tag = bytearray(24)
    loan_tag[0:4] = contract_layout.tag
    loan_tag[4] = 0x00
    struct.pack_into("<I", loan_tag, 5, player_selector)
    struct.pack_into("<I", loan_tag, 9, dst_team_id)
    struct.pack_into("<I", loan_tag, 17, clamped_wage)
    loan_tag[21:24] = b"\x01\x00\x00"

    return bytes(sub_head + loan_blk + loan_tag)


def _find_removable_loan_span(
    orig_game_db: bytes,
    c_offsets: List[int],
    c_records: List[Any],
    ct_idx: int,
) -> Optional[Tuple[int, int]]:
    """
    If `ct_idx` is immediately followed by an in-place 190-byte native loan splice (`0x01 00 00 00 ...`),
    returns `(start_off, end_off)` in `orig_game_db` to collapse back to `b"\\xff"`.
    """
    if ct_idx + 1 >= len(c_offsets):
        return None
    ct_tag = c_offsets[ct_idx]
    next_tag = c_offsets[ct_idx + 1]
    if not c_records[ct_idx + 1][6] and (next_tag - ct_tag) == 190:
        if orig_game_db[ct_tag + 24 : ct_tag + 28] == b"\x01\x00\x00\x00":
            return ct_tag + 24, next_tag + 24
    return None


def _patch_contract_record(
    orig_game_db: bytes,
    game_db_buf: bytearray,
    c_dec,
    contract_layout: ContractLayout,
    tag_off: int,
    clock: date,
    edits: Dict[str, Any],
    applied_changes: List[str],
    label_prefix: str = "",
) -> None:
    """Applies wage, start/end dates, squad status, contract type, and clause edits to a terms contract record."""
    if "wage" in edits and edits["wage"] is not None:
        new_wage = _clamp(edits["wage"], 0, 10_000_000)
        old_wage = struct.unpack_from("<I", game_db_buf, tag_off + contract_layout.wage_offset)[0]
        if new_wage != old_wage:
            struct.pack_into("<I", game_db_buf, tag_off + contract_layout.wage_offset, new_wage)
            applied_changes.append(f"{label_prefix}Haftalık Maaş: €{old_wage:,} → €{new_wage:,}")

    tail_off = c_dec._locate_tail(orig_game_db, tag_off)

    if "contract_start" in edits and edits["contract_start"]:
        try:
            target_start = date.fromisoformat(str(edits["contract_start"]).strip())
        except ValueError:
            target_start = None
        if target_start and date(1980, 1, 1) <= target_start <= clock:
            start_pos = tag_off + contract_layout.start_offset
            old_start = decode_date(game_db_buf, start_pos)
            if old_start != target_start:
                encode_fm_date_into(game_db_buf, start_pos, target_start)
                if tail_off is not None:
                    p_start_pos = tail_off + contract_layout.tail_printed_start_offset
                    if decode_date(game_db_buf, p_start_pos) == old_start:
                        encode_fm_date_into(game_db_buf, p_start_pos, target_start)
                applied_changes.append(f"{label_prefix}Sözleşme Başlangıç: {old_start} → {target_start}")

    if tail_off is None:
        return

    if "contract_end" in edits and edits["contract_end"]:
        try:
            target_end = date.fromisoformat(str(edits["contract_end"]).strip())
        except ValueError:
            target_end = None
        if target_end and clock <= target_end <= date(2100, 12, 31):
            end_date_pos = tail_off + contract_layout.tail_end_offset
            old_end = decode_date(game_db_buf, end_date_pos)
            if old_end != target_end:
                encode_fm_date_into(game_db_buf, end_date_pos, target_end)
                applied_changes.append(f"{label_prefix}Sözleşme Bitiş: {old_end} → {target_end}")

    if "squad_status" in edits and edits["squad_status"] is not None:
        new_ss = _clamp(edits["squad_status"], 1, 22)
        if new_ss in SQUAD_STATUS_LABELS_TR:
            ss_pos = tail_off + contract_layout.tail_squad_status_offset
            old_ss = game_db_buf[ss_pos]
            if new_ss != old_ss:
                game_db_buf[ss_pos] = new_ss
                applied_changes.append(
                    f"{label_prefix}Kadro Statüsü: {SQUAD_STATUS_LABELS_TR.get(old_ss, old_ss)} → {SQUAD_STATUS_LABELS_TR[new_ss]}"
                )

    need_clause_area = (
        ("contract_type" in edits and edits["contract_type"] is not None)
        or ("clauses" in edits and isinstance(edits["clauses"], list))
    )
    if not need_clause_area:
        return

    clause_res = c_dec._locate_clause_base(orig_game_db, tail_off) or c_dec._locate_clause_base_fallback(
        orig_game_db, tail_off
    )
    if clause_res is None:
        return
    c_base, c_count = clause_res

    if "contract_type" in edits and edits["contract_type"] is not None:
        new_ct = int(edits["contract_type"])
        if new_ct in CONTRACT_TYPE_LABELS_TR and c_dec._read_head(orig_game_db, c_base) is not None:
            ct_pos = c_base + contract_layout.head_type_offset
            old_ct = game_db_buf[ct_pos]
            if new_ct != old_ct:
                game_db_buf[ct_pos] = new_ct
                applied_changes.append(
                    f"{label_prefix}Sözleşme Türü: {CONTRACT_TYPE_LABELS_TR.get(old_ct, old_ct)} → {CONTRACT_TYPE_LABELS_TR[new_ct]}"
                )

    if isinstance(edits.get("clauses"), list):
        clause_edits_list: List[Dict[str, Any]] = edits["clauses"]
        changed_clauses = 0
        for cl_item in clause_edits_list:
            if not isinstance(cl_item, dict) or "index" not in cl_item:
                continue
            c_idx = int(cl_item["index"])
            if not (0 <= c_idx < c_count):
                continue
            ent_off = c_base + contract_layout.clause_entries_offset + c_idx * contract_layout.clause_entry_bytes
            old_val, old_param, old_kind = struct.unpack_from("<IHH", game_db_buf, ent_off)
            new_kind = int(cl_item.get("kind", old_kind))

            if new_kind in PARAM_ONLY_CLAUSE_KINDS:
                raw_val = 0xFFFFFFFF
                raw_param = _clamp(
                    cl_item.get("parameter") if cl_item.get("parameter") is not None else 1,
                    1,
                    100,
                )
            else:
                v_in = cl_item.get("value")
                raw_val = 0xFFFFFFFF if v_in is None else _clamp(v_in, 0, 1_999_999_999)
                if new_kind in (0x29, 0x00, 0x11, 0x12) and cl_item.get("parameter") is not None:
                    raw_param = _clamp(cl_item["parameter"], 0, 65534)
                else:
                    raw_param = 0xFFFF

            if (raw_val, raw_param, new_kind) != (old_val, old_param, old_kind):
                struct.pack_into("<IHH", game_db_buf, ent_off, raw_val, raw_param, new_kind)
                changed_clauses += 1
        if changed_clauses:
            applied_changes.append(f"{label_prefix}{changed_clauses} sözleşme maddesi güncellendi")


def apply_save_edits(
    source_path: str,
    *,
    player_uid: Optional[int] = None,
    player_edits: Optional[Dict[str, Any]] = None,
    club_uid: Optional[int] = None,
    club_balance: Optional[int] = None,
    transfers: Optional[List[Dict[str, Any]]] = None,
    native_loan_recalls: Optional[List[int]] = None,
    squad_repairs: Optional[List[int]] = None,
    save_mode: str = "edited_copy",
) -> Dict[str, Any]:
    """
    Applies fixed-width and squad-array edits inside an `.fm` save file cleanly:
    1. Fixed-offset player, medical, contract, and clause edits (high offsets)
    2. Club transfer / swap / editor-loan player & contract patches (high offsets)
    3. Club Overall Balance & transfer-fee balance deltas (low offsets)
    4. Team squad array resizes sorted in descending offset order + tactics cleanup.
    """
    t0 = time.time()
    if not os.path.exists(source_path):
        raise FileNotFoundError(f"Kayıt dosyası bulunamadı: {source_path}")

    idx = _container.read_index(source_path)
    with fmsave.open(source_path, strict=False) as s:
        info = s.info

    build = info.build
    clock = info.game_date
    if clock is None:
        raise ValueError("Kayıt dosyasının oyun içi tarihi okunamadı.")

    game_db_schema = info.section_schemas.get(GAME_DB_SECTION)
    player_layout = find_layout(PlayerRecordLayout, GAME_DB_SECTION, game_db_schema, build).layout
    person_layout = find_layout(PersonBlockLayout, GAME_DB_SECTION, game_db_schema, build).layout
    contract_layout = find_layout(ContractLayout, GAME_DB_SECTION, game_db_schema, build).layout
    name_pool_layout = find_layout(NamePoolLayout, GAME_DB_SECTION, game_db_schema, build).layout
    match_record_layout = find_layout(MatchRecordLayout, GAME_DB_SECTION, game_db_schema, build).layout
    club_layouts = find_club_layouts(game_db_schema, build)
    finance_layouts = find_finance_layouts(game_db_schema, build)

    orig_game_db = _container.read_section(idx, GAME_DB_SECTION)
    game_db_buf = bytearray(orig_game_db)

    name_pools = locate_name_pools(orig_game_db, name_pool_layout, info.file_name)
    club_index = read_club_index(orig_game_db, club_layouts, info.file_name)
    finance_layouts = finance_layouts.for_clubs(club_index)
    player_records = locate_player_records(
        orig_game_db, name_pools.end_offset, player_layout, info.file_name
    )

    c_dec = build_contract_decoder(contract_layout, club_index, clock, info.file_name)

    applied_changes: List[str] = []
    modified_sections: Dict[str, bytes] = {}
    need_injury_manager_sync = False
    healed_selector: Optional[int] = None
    healed_return_date: Optional[date] = None
    balance_deltas: Dict[int, int] = {}
    tactics_ops: List[Tuple[int, int, Optional[int]]] = []
    recall_parent_repair_uids: List[int] = []

    # ------------------------------------------------------------------
    # 1. Player Edits
    # ------------------------------------------------------------------
    if player_uid is not None and player_edits:
        pos_idx = player_records.position_by_uid.get(player_uid)
        if pos_idx is None:
            raise ValueError(f"Oyuncu veritabanında bulunamadı (UID: {player_uid}).")

        rec_offset = player_records.record_offsets[pos_idx]
        pindex = player_records.pindexes[pos_idx]
        is_last = (pos_idx + 1 == len(player_records.record_offsets))
        rec_win_end = window_end(player_records, pos_idx, len(orig_game_db))

        # CA & PA
        if "ca" in player_edits and player_edits["ca"] is not None:
            new_ca = _clamp(player_edits["ca"], 0, 200)
            old_ca = struct.unpack_from("<H", game_db_buf, rec_offset + player_layout.current_ability_offset)[0]
            if new_ca != old_ca:
                struct.pack_into("<H", game_db_buf, rec_offset + player_layout.current_ability_offset, new_ca)
                applied_changes.append(f"CA: {old_ca} → {new_ca}")

        if "pa" in player_edits and player_edits["pa"] is not None:
            new_pa = _clamp(player_edits["pa"], -10, 200)
            old_pa = struct.unpack_from("<h", game_db_buf, rec_offset + player_layout.potential_ability_offset)[0]
            if new_pa != old_pa:
                struct.pack_into("<h", game_db_buf, rec_offset + player_layout.potential_ability_offset, new_pa)
                applied_changes.append(f"PA: {old_pa} → {new_pa}")

        # Condition & Match Sharpness (0..100% -> 0..10000 raw)
        if "condition" in player_edits and player_edits["condition"] is not None:
            pct = _clamp(player_edits["condition"], 1, 100)
            new_raw_cond = pct * 100
            old_raw_cond = struct.unpack_from("<H", game_db_buf, rec_offset + player_layout.condition_offset)[0]
            if round(old_raw_cond / 100) != pct:
                struct.pack_into("<H", game_db_buf, rec_offset + player_layout.condition_offset, new_raw_cond)
                applied_changes.append(f"Kondisyon: %{round(old_raw_cond / 100)} → %{pct}")

        if "match_sharpness" in player_edits and player_edits["match_sharpness"] is not None:
            pct = _clamp(player_edits["match_sharpness"], 1, 100)
            new_raw_sharp = pct * 100
            old_raw_sharp = struct.unpack_from("<H", game_db_buf, rec_offset + player_layout.match_sharpness_offset)[0]
            if round(old_raw_sharp / 100) != pct:
                struct.pack_into("<H", game_db_buf, rec_offset + player_layout.match_sharpness_offset, new_raw_sharp)
                applied_changes.append(f"Maç Keskinliği: %{round(old_raw_sharp / 100)} → %{pct}")

        # Reputation (home, current, world: 1..10000; keep world <= current to satisfy FM invariants)
        if "reputation" in player_edits and isinstance(player_edits["reputation"], dict):
            rep_patch = player_edits["reputation"]
            cur_rep = struct.unpack_from("<H", game_db_buf, rec_offset + player_layout.current_reputation_offset)[0]
            home_rep = struct.unpack_from("<H", game_db_buf, rec_offset + player_layout.home_reputation_offset)[0]
            world_rep = struct.unpack_from("<H", game_db_buf, rec_offset + player_layout.world_reputation_offset)[0]

            new_cur = _clamp(rep_patch.get("current", cur_rep), 0, 10000)
            new_home = _clamp(rep_patch.get("home", home_rep), 0, 10000)
            new_world = _clamp(rep_patch.get("world", world_rep), 0, new_cur)

            if (new_cur, new_home, new_world) != (cur_rep, home_rep, world_rep):
                struct.pack_into("<H", game_db_buf, rec_offset + player_layout.current_reputation_offset, new_cur)
                struct.pack_into("<H", game_db_buf, rec_offset + player_layout.home_reputation_offset, new_home)
                struct.pack_into("<H", game_db_buf, rec_offset + player_layout.world_reputation_offset, new_world)
                applied_changes.append(f"İtibar güncellendi ({new_cur})")

        # Positions (15 bytes at ratings_offset, strictly clamped to 1..20)
        if "positions" in player_edits and isinstance(player_edits["positions"], dict):
            pos_patch: Dict[str, Any] = player_edits["positions"]
            ratings_base = rec_offset + player_layout.ratings_offset
            pos_changed = 0
            for idx_pos, code in enumerate(player_layout.position_codes):
                key = code.lower()
                if key in pos_patch and pos_patch[key] is not None:
                    new_rating = _clamp(pos_patch[key], 1, 20)
                    old_rating = game_db_buf[ratings_base + idx_pos]
                    if new_rating != old_rating:
                        game_db_buf[ratings_base + idx_pos] = new_rating
                        pos_changed += 1
            if pos_changed:
                applied_changes.append(f"{pos_changed} mevki puanı güncellendi")

        # 52 Attributes + Hidden Attributes + Left/Right Foot (54 bytes at attributes_offset)
        attr_base = rec_offset + player_layout.attributes_offset
        lf_idx = player_layout.left_foot_index
        rf_idx = player_layout.right_foot_index

        # Merge `attributes` and `hidden` dicts if caller sent either or both
        merged_attrs: Dict[str, int] = {}
        if isinstance(player_edits.get("attributes"), dict):
            for k, v in player_edits["attributes"].items():
                if v is not None:
                    merged_attrs[k] = int(v)
        if isinstance(player_edits.get("hidden"), dict):
            for k, v in player_edits["hidden"].items():
                if v is not None:
                    merged_attrs[k] = int(v)

        if merged_attrs:
            non_foot_byte_indices = [
                bi for bi in range(player_layout.attribute_count) if bi not in (lf_idx, rf_idx)
            ]
            attr_changed_count = 0
            for field_idx, attr_name in enumerate(player_layout.attribute_field_order):
                if attr_name in merged_attrs:
                    target_disp = _clamp(merged_attrs[attr_name], 1, 20)
                    byte_pos = attr_base + non_foot_byte_indices[field_idx]
                    old_disp = _SCALE_TABLE[game_db_buf[byte_pos]]
                    if target_disp != old_disp:
                        game_db_buf[byte_pos] = _clamp(target_disp * 5, 1, 100)
                        attr_changed_count += 1
            if attr_changed_count:
                applied_changes.append(f"{attr_changed_count} oyuncu özelliği güncellendi")

        if "left_foot" in player_edits and player_edits["left_foot"] is not None:
            target_lf = _clamp(player_edits["left_foot"], 1, 20)
            old_lf = _SCALE_TABLE[game_db_buf[attr_base + lf_idx]]
            if target_lf != old_lf:
                game_db_buf[attr_base + lf_idx] = _clamp(target_lf * 5, 1, 100)
                applied_changes.append(f"Sol Ayak: {old_lf} → {target_lf}")

        if "right_foot" in player_edits and player_edits["right_foot"] is not None:
            target_rf = _clamp(player_edits["right_foot"], 1, 20)
            old_rf = _SCALE_TABLE[game_db_buf[attr_base + rf_idx]]
            if target_rf != old_rf:
                game_db_buf[attr_base + rf_idx] = _clamp(target_rf * 5, 1, 100)
                applied_changes.append(f"Sağ Ayak: {old_rf} → {target_rf}")

        # 8 Personality Attributes inside validated PersonBlock (clamped strictly to 1..20)
        if "personality" in player_edits and isinstance(player_edits["personality"], dict):
            pers_patch = player_edits["personality"]
            next_uid = (
                None
                if is_last
                else struct.unpack_from("<I", orig_game_db, rec_win_end + player_layout.uid_offset)[0]
            )
            closing_hdr = closing_person_header(
                orig_game_db,
                pindex,
                rec_offset + player_layout.decode_extent,
                rec_win_end,
                player_uid,
                next_uid,
            )
            p_win_start = rec_offset + person_layout.window_start_offset
            p_win_end = rec_win_end if closing_hdr is None else closing_hdr[0]

            person_decoder = build_person_block_decoder(
                person_layout, name_pools, club_index, clock, info.file_name
            )
            zero_positions = iter_marker_run_starts(
                orig_game_db,
                p_win_start + person_decoder.zero_offset_from_birth,
                p_win_end,
                person_decoder.marker_table,
                person_decoder.marker_needle,
            )
            matched_birth_offsets: List[int] = []
            for zp in zero_positions:
                b_off = zp - person_decoder.zero_offset_from_birth
                if person_decoder._try_candidate(orig_game_db, b_off, p_win_end) is not None:
                    matched_birth_offsets.append(b_off)

            valid_birth_off: Optional[int] = None
            if person_layout.require_unique_candidate:
                if len(matched_birth_offsets) == 1:
                    valid_birth_off = matched_birth_offsets[0]
            elif matched_birth_offsets:
                valid_birth_off = matched_birth_offsets[0]

            if valid_birth_off is not None:
                pers_start = valid_birth_off + person_layout.personality_offset_from_birth
                snapshot = bytes(game_db_buf[pers_start : pers_start + 8])
                pers_changed = 0
                for p_i, p_field in enumerate(PERSONALITY_FIELD_ORDER):
                    if p_field in pers_patch and pers_patch[p_field] is not None:
                        new_pv = _clamp(pers_patch[p_field], 1, 20)
                        old_pv = game_db_buf[pers_start + p_i]
                        if new_pv != old_pv:
                            game_db_buf[pers_start + p_i] = new_pv
                            pers_changed += 1
                if pers_changed:
                    # Verify that the patched person block still uniquely decodes
                    check_dec = build_person_block_decoder(
                        person_layout, name_pools, club_index, clock, info.file_name
                    )
                    if check_dec.decode(bytes(game_db_buf), p_win_start, p_win_end) is None:
                        game_db_buf[pers_start : pers_start + 8] = snapshot
                        raise ValueError(
                            "Kişilik bloğu benzersizlik doğrulamasını geçemedi; değişiklik geri alındı."
                        )
                    applied_changes.append(f"{pers_changed} kişilik özelliği güncellendi")

        # Full Contract & Active Loan Edits
        contract_keys = (
            "wage",
            "contract_start",
            "contract_end",
            "squad_status",
            "contract_type",
            "clauses",
            "loan_end",
            "loan_wage",
            "recall_loan",
        )
        if any(k in player_edits and player_edits[k] is not None for k in contract_keys):
            stored_team_id = struct.unpack_from(
                "<I", orig_game_db, rec_offset + player_layout.team_id_offset
            )[0]
            player_club_uid: Optional[int] = None
            if stored_team_id != MISSING_REFERENCE:
                tf = club_index.affiliate_team_to_club.get(stored_team_id) or club_index.team_to_club.get(stored_team_id)
                if tf is not None:
                    player_club_uid = tf[0]

            chain_found = c_dec._find_chain_records(
                orig_game_db, rec_offset, rec_win_end, is_last, pindex
            )
            if chain_found is not None:
                c_offsets, c_records = chain_found
                in_effect = c_dec._in_effect_record(c_records, player_club_uid)
                if in_effect is not None:
                    chosen_idx = next(
                        (ci for ci, rec in enumerate(c_records) if rec is in_effect), None
                    )
                    if chosen_idx is not None:
                        _patch_contract_record(
                            orig_game_db,
                            game_db_buf,
                            c_dec,
                            contract_layout,
                            c_offsets[chosen_idx],
                            clock,
                            player_edits,
                            applied_changes,
                        )

                # Native active loan block (`loan_end`, `loan_wage`, `recall_loan`)
                if (
                    player_edits.get("recall_loan")
                    or player_edits.get("loan_end")
                    or player_edits.get("loan_wage") is not None
                ):
                    loan_tag_off, loan_block_off = _locate_active_loan_entry(
                        orig_game_db, contract_layout, c_offsets, c_records, player_club_uid, clock
                    )
                    if loan_tag_off is not None and "loan_wage" in player_edits and player_edits["loan_wage"] is not None:
                        new_lw = _clamp(player_edits["loan_wage"], 0, 10_000_000)
                        old_lw = struct.unpack_from("<I", game_db_buf, loan_tag_off + contract_layout.wage_offset)[0]
                        if new_lw != old_lw:
                            struct.pack_into("<I", game_db_buf, loan_tag_off + contract_layout.wage_offset, new_lw)
                            applied_changes.append(f"Kiralık Haftalık Maaş: €{old_lw:,} → €{new_lw:,}")

                    if loan_block_off is not None and (player_edits.get("recall_loan") or player_edits.get("loan_end")):
                        target_lend: Optional[date] = None
                        if player_edits.get("recall_loan"):
                            target_lend = clock + timedelta(days=1)
                        elif player_edits.get("loan_end"):
                            try:
                                target_lend = date.fromisoformat(str(player_edits["loan_end"]).strip())
                            except ValueError:
                                target_lend = None
                        if target_lend and clock <= target_lend <= date(2100, 12, 31):
                            lend_pos = loan_block_off + contract_layout.tail_end_offset
                            old_lend = decode_date(game_db_buf, lend_pos)
                            if old_lend != target_lend:
                                encode_fm_date_into(game_db_buf, lend_pos, target_lend)
                                applied_changes.append(
                                    f"Kiralık Bitiş Tarihi: {old_lend} → {target_lend}"
                                )
                            if player_edits.get("recall_loan"):
                                recall_parent_repair_uids.append(player_uid)

        # Heal Active Injury (Fixed-size 1-day recovery across `game_db` + `injury_manager`)
        if player_edits.get("heal_injury"):
            cache_layout = match_record_layout.cache_layout
            if cache_layout is not None:
                walker = MatchCacheWalker(cache_layout)
                try:
                    at = walker._prefix(orig_game_db, rec_offset, rec_win_end)
                except Exception:
                    at = -1

                if at >= 0 and at + 2 <= rec_win_end and game_db_buf[at] == 1 and game_db_buf[at + 1] > 0:
                    med_cnt = game_db_buf[at + 1]
                    pos = at + 2
                    target_return = clock + timedelta(days=1)
                    healed_any = False

                    for _ in range(med_cnt):
                        if pos + 4 > rec_win_end or game_db_buf[pos] != cache_layout.medical_row_lead_byte:
                            break
                        opt = game_db_buf[pos + 3]
                        if opt not in (0, 1):
                            break
                        row_len = cache_layout.medical_row_bytes + cache_layout.medical_optional_bytes * opt
                        if pos + row_len > rec_win_end:
                            break

                        date_at = pos + 4 + cache_layout.medical_optional_bytes * opt
                        start_d = decode_date(game_db_buf, date_at)
                        if start_d is None or start_d > clock:
                            encode_fm_date_into(game_db_buf, date_at, clock)
                            new_days = 1
                        else:
                            new_days = max(1, (target_return - start_d).days)

                        struct.pack_into("<HH", game_db_buf, date_at + 4, new_days, new_days)
                        healed_any = True
                        pos += row_len

                    if healed_any:
                        need_injury_manager_sync = True
                        healed_selector = pindex + 1
                        healed_return_date = target_return
                        applied_changes.append(
                            f"Sakatlık süresi 1 güne indirildi (Dönüş: {target_return})"
                        )

    # ------------------------------------------------------------------
    # 1B. Native Loan Recalls (`recall_loan` in batch, fixed-offset)
    # ------------------------------------------------------------------
    if native_loan_recalls:
        target_recall_date = clock + timedelta(days=1)
        for r_uid in native_loan_recalls:
            pos_idx = player_records.position_by_uid.get(r_uid)
            if pos_idx is None:
                continue
            r_off = player_records.record_offsets[pos_idx]
            r_pidx = player_records.pindexes[pos_idx]
            r_is_last = (pos_idx + 1 == len(player_records.record_offsets))
            r_win_end = window_end(player_records, pos_idx, len(orig_game_db))
            stored_tid = struct.unpack_from("<I", orig_game_db, r_off + player_layout.team_id_offset)[0]
            if stored_tid == MISSING_REFERENCE:
                continue
            tf = club_index.affiliate_team_to_club.get(stored_tid) or club_index.team_to_club.get(stored_tid)
            if tf is None:
                continue
            ch_found = c_dec._find_chain_records(orig_game_db, r_off, r_win_end, r_is_last, r_pidx)
            if ch_found is None:
                continue
            c_offs, c_recs = ch_found
            _, l_blk_off = _locate_active_loan_entry(
                orig_game_db, contract_layout, c_offs, c_recs, tf[0], clock
            )
            if l_blk_off is not None:
                lend_pos = l_blk_off + contract_layout.tail_end_offset
                old_lend = decode_date(game_db_buf, lend_pos)
                if old_lend != target_recall_date:
                    encode_fm_date_into(game_db_buf, lend_pos, target_recall_date)
                    applied_changes.append(f"Kiralık dönüş tarihi 1 güne çekildi (UID {r_uid}: {target_recall_date})")
                recall_parent_repair_uids.append(r_uid)

    # ------------------------------------------------------------------
    # 2. Club Transfers, 1-to-1 Swaps & Native Loans / Recalls (High offsets first!)
    # ------------------------------------------------------------------
    team_squad_edits: Dict[int, Dict[str, Any]] = {}  # team_id -> {"arr_start": int, "orig_cnt": int, "vals": List[int], "removed": set[int]}
    player_splices: List[Tuple[int, int, bytes]] = []  # (start_off, end_off, replacement_bytes) inside high player_records

    expected_loans: Dict[int, Tuple[int, int, date]] = {}
    expected_loan_squads: List[Tuple[int, int, int, int]] = []  # (p_uid, p_sel, parent_club_uid, dst_team_id)
    effective_squad_repairs = list(dict.fromkeys([*(squad_repairs or ()), *recall_parent_repair_uids]))
    max_selector = (max(player_records.pindexes) + 1) if player_records.pindexes else None
    if transfers or effective_squad_repairs:
        # Build quick team_id -> list[selector] index from orig_game_db once
        selectors_by_team: Dict[int, List[int]] = {}
        for idx_p, roff in enumerate(player_records.record_offsets):
            tid_val = struct.unpack_from("<I", orig_game_db, roff + player_layout.team_id_offset)[0]
            if tid_val != MISSING_REFERENCE:
                selectors_by_team.setdefault(tid_val, []).append(player_records.pindexes[idx_p] + 1)

        orig_team_arrays: Dict[int, Optional[Tuple[int, int, List[int]]]] = {}

        def _get_orig_team_array(tid: int) -> Optional[Tuple[int, int, List[int]]]:
            if tid not in orig_team_arrays:
                sels_for_tid = selectors_by_team.get(tid, [])
                try:
                    orig_team_arrays[tid] = locate_team_squad_array(
                        orig_game_db,
                        sels_for_tid,
                        1_000_000,
                        name_pools.end_offset,
                        team_id=tid,
                        max_selector=max_selector,
                    )
                except ValueError:
                    orig_team_arrays[tid] = None
            return orig_team_arrays[tid]

        def _team_currently_contains(tid: int, sel: int) -> bool:
            if tid in team_squad_edits:
                return sel in team_squad_edits[tid]["vals"]
            orig_arr = _get_orig_team_array(tid)
            return bool(orig_arr is not None and sel in orig_arr[2])

        def _club_own_team_ids(c_uid: Optional[int]) -> List[int]:
            if c_uid is None:
                return []
            c_obj = club_index.club_by_uid.get(c_uid)
            if c_obj is None:
                return []
            own = [t.team_id for t in c_obj.teams if not t.is_affiliate]
            return own if own else [t.team_id for t in c_obj.teams]

        def _club_all_team_ids(c_uid: Optional[int]) -> List[int]:
            if c_uid is None:
                return []
            c_obj = club_index.club_by_uid.get(c_uid)
            if c_obj is None:
                return []
            return [t.team_id for t in c_obj.teams]

        def _ensure_team_mutation(tid: int) -> Dict[str, Any]:
            if tid not in team_squad_edits:
                sels_for_tid = selectors_by_team.get(tid, [])
                orig_arr = _get_orig_team_array(tid)
                if orig_arr is None:
                    arr_start, orig_cnt, vals = locate_team_squad_array(
                        orig_game_db,
                        sels_for_tid,
                        1_000_000,
                        name_pools.end_offset,
                        team_id=tid,
                        max_selector=max_selector,
                    )
                else:
                    arr_start, orig_cnt, vals = orig_arr
                team_squad_edits[tid] = {
                    "arr_start": arr_start,
                    "orig_cnt": orig_cnt,
                    "vals": list(vals),
                    "removed": set(),
                }
            return team_squad_edits[tid]

        def _resolve_club_primary_team(c_uid: int) -> Tuple[Any, int]:
            c_obj = club_index.club_by_uid.get(c_uid)
            if c_obj is None:
                raise ValueError(f"Hedef kulüp veritabanında bulunamadı (UID: {c_uid}).")
            primary_tid = next((t.team_id for t in c_obj.teams if not t.is_affiliate), None)
            if primary_tid is None and c_obj.teams:
                primary_tid = c_obj.teams[0].team_id
            if primary_tid is None:
                raise ValueError(f"{c_obj.name} kulübünün aktif takım kaydı bulunamadı.")
            return c_obj, primary_tid

        def _prepare_contract_for_move(
            p_uid: int,
            fallback_name: str,
        ) -> Tuple[int, int, int, int, Optional[int], int, int, Optional[int], int, Optional[Tuple[int, int]]]:
            pos_i = player_records.position_by_uid.get(p_uid)
            if pos_i is None:
                raise ValueError(f"Oyuncu veritabanında bulunamadı (UID: {p_uid}).")
            r_off = player_records.record_offsets[pos_i]
            pidx = player_records.pindexes[pos_i]
            p_sel = pidx + 1
            is_lst = (pos_i + 1 == len(player_records.record_offsets))
            r_wend = window_end(player_records, pos_i, len(orig_game_db))
            cur_tid = struct.unpack_from("<I", orig_game_db, r_off + player_layout.team_id_offset)[0]
            if cur_tid == MISSING_REFERENCE:
                raise ValueError(
                    f"{fallback_name} şu anda kulüpsüz (Free Agent) görünüyor; yalnızca kulüp sözleşmesi olan oyuncular transfer edilebilir."
                )
            tf = club_index.affiliate_team_to_club.get(cur_tid) or club_index.team_to_club.get(cur_tid)
            if tf is None:
                raise ValueError(f"{fallback_name} oyuncusunun mevcut kulübü çözümlenemedi.")
            cur_cuid = tf[0]

            ch_found = c_dec._find_chain_records(orig_game_db, r_off, r_wend, is_lst, pidx)
            if ch_found is None:
                raise ValueError(f"{fallback_name} için düzenlenebilir sözleşme kaydı bulunamadı.")
            c_offs, c_recs = ch_found
            terms_candidates = [
                (ci, rec)
                for ci, rec in enumerate(c_recs)
                if rec[6] and rec[4] is not None and rec[4] <= clock
            ]
            # Prefer owning club's terms record when relocating/recalling
            chosen = next(
                ((ci, rec) for ci, rec in reversed(terms_candidates) if rec[0] == cur_cuid),
                None,
            )
            if chosen is None:
                in_eff = c_dec._in_effect_record(c_recs, cur_cuid)
                if in_eff is not None and in_eff[6]:
                    ci_e = next((ci for ci, r in enumerate(c_recs) if r is in_eff), None)
                    if ci_e is not None:
                        chosen = (ci_e, in_eff)
                elif terms_candidates:
                    chosen = terms_candidates[-1]

            if chosen is None:
                raise ValueError(f"{fallback_name} oyuncusunun kontrat bloğu şartsız görünüyor; kalıcı transfer desteklenmiyor.")

            ct_idx, ct_rec = chosen
            ct_tag_off = c_offs[ct_idx]
            loan_tag_off, loan_blk_off = _locate_active_loan_entry(
                orig_game_db, contract_layout, c_offs, c_recs, cur_cuid, clock
            )
            rem_span = _find_removable_loan_span(orig_game_db, c_offs, c_recs, ct_idx) if loan_blk_off is not None else None
            return (
                r_off,
                p_sel,
                cur_tid,
                cur_cuid,
                loan_blk_off,
                ct_tag_off,
                ct_rec[2],
                (ct_rec[0] if ct_rec else cur_cuid),
                ct_idx,
                rem_span,
            )

        for tr in (transfers or ()):
            p_uid = int(tr["player_uid"])
            dst_club_uid = int(tr["target_club_uid"])
            dst_club_obj, dst_team_id = _resolve_club_primary_team(dst_club_uid)

            p_label = str(tr.get("player_name") or f"Oyuncu #{p_uid}")
            (
                r_off,
                p_sel,
                src_team_id,
                src_club_uid,
                loan_blk_off,
                ct_tag_off,
                ct_old_team_id,
                ct_old_club_uid,
                _,
                rem_loan_span,
            ) = _prepare_contract_for_move(p_uid, p_label)

            if src_club_uid == dst_club_uid and loan_blk_off is None:
                raise ValueError(f"{p_label} zaten {dst_club_obj.name} kulübünde.")

            src_club_name = (
                club_index.club_by_uid[src_club_uid].name
                if src_club_uid in club_index.club_by_uid
                else f"Kulüp #{src_club_uid}"
            )
            mode_tr = str(tr.get("mode") or "permanent")

            if mode_tr in ("editor_loan", "loan"):
                # Native in-game FM loan splice (`on_loan = True`, parent club retains contract AND squad array entry!)
                if loan_blk_off is not None:
                    raise ValueError(
                        f"{p_label} zaten kiralıkta; önce geri çağırın veya kiralık sözleşmesini düzenleyin."
                    )
                if orig_game_db[ct_tag_off + 24] != 0xFF:
                    raise ValueError(
                        f"{p_label} oyuncusunun sözleşme zincirinde boş kiralık yuvası bulunamadı."
                    )

                raw_le = tr.get("loan_end") or tr.get("planned_return_date")
                target_loan_end = default_loan_end(clock)
                if raw_le:
                    try:
                        target_loan_end = date.fromisoformat(str(raw_le).strip())
                    except ValueError as exc:
                        raise ValueError("Geçerli bir kiralık bitiş tarihi seçin.") from exc
                    if target_loan_end <= clock:
                        raise ValueError(f"Kiralık bitişi oyun tarihinden ({clock}) sonra olmalıdır.")

                ct_tail_off = c_dec._locate_tail(orig_game_db, ct_tag_off)
                if ct_tail_off is not None:
                    parent_end = decode_date(orig_game_db, ct_tail_off + contract_layout.tail_end_offset)
                    if parent_end is not None and parent_end < target_loan_end:
                        raise ValueError(f"Kiralık bitişi ana sözleşmenin bitişini ({parent_end}) aşamaz.")

                expected_loans[p_uid] = (src_club_uid, dst_club_uid, target_loan_end)
                loan_wage = _clamp(int(tr["wage"]) if tr.get("wage") is not None else 0, 0, 10_000_000)
                loan_ss = _clamp(int(tr.get("squad_status") or 1), 1, 22)

                struct.pack_into("<I", game_db_buf, r_off + player_layout.team_id_offset, dst_team_id)
                splice_bytes = _build_native_loan_splice(
                    contract_layout, p_sel, dst_team_id, loan_wage, clock, target_loan_end, loan_ss
                )
                player_splices.append((ct_tag_off + 24, ct_tag_off + 25, splice_bytes))

                # FM invariant: a loaned-out player MUST stay in his parent club's team squad array
                # so that when the loan expires in-game, FM's squad screen still lists him at the parent club.
                if not any(_team_currently_contains(t_own, p_sel) for t_own in _club_all_team_ids(src_club_uid)):
                    src_mut = _ensure_team_mutation(src_team_id)
                    if p_sel not in src_mut["vals"]:
                        src_mut["vals"].append(p_sel)

                dst_mut = _ensure_team_mutation(dst_team_id)
                if p_sel not in dst_mut["vals"]:
                    dst_mut["vals"].append(p_sel)
                expected_loan_squads.append((p_uid, p_sel, src_club_uid, dst_team_id))
                tactics_ops.append((src_team_id, p_sel, None))

                applied_changes.append(
                    f"Resmi Kiralık Gönderildi: {p_label} ({src_club_name} → {dst_club_obj.name}, Bitiş: {target_loan_end}, Kiralık Maaşı: €{loan_wage:,}/hf)"
                )
                continue

            if mode_tr == "recall":
                if loan_blk_off is None or ct_old_club_uid != dst_club_uid:
                    raise ValueError("Aktif kiralık sözleşmesi ve oyuncunun ana kulübü doğrulanamadı.")
                parent_tid = ct_old_team_id if ct_old_team_id else dst_team_id
                if not selectors_by_team.get(parent_tid) and dst_team_id != parent_tid:
                    parent_tid = dst_team_id

                # Prefer whichever parent-club team squad array already holds `p_sel` (e.g. U19/Reserve or First Team)
                if not _team_currently_contains(parent_tid, p_sel):
                    existing_parent_tid = next(
                        (t_own for t_own in _club_all_team_ids(dst_club_uid) if _team_currently_contains(t_own, p_sel)),
                        None,
                    )
                    if existing_parent_tid is not None:
                        parent_tid = existing_parent_tid

                if rem_loan_span is not None:
                    struct.pack_into("<I", game_db_buf, r_off + player_layout.team_id_offset, parent_tid)
                    player_splices.append((rem_loan_span[0], rem_loan_span[1], b"\xff"))

                    src_mut = _ensure_team_mutation(src_team_id)
                    src_mut["vals"] = [v for v in src_mut["vals"] if v != p_sel]
                    src_mut["removed"].add(p_sel)
                    if not _team_currently_contains(parent_tid, p_sel):
                        parent_mut = _ensure_team_mutation(parent_tid)
                        parent_mut["vals"].append(p_sel)
                    tactics_ops.append((src_team_id, p_sel, None))

                    applied_changes.append(
                        f"Kiralıktan Anında Döndürüldü: {p_label} ({src_club_name} → {dst_club_obj.name})"
                    )
                else:
                    # Ensure parent squad array holds `p_sel` even on 1-day native expiration!
                    if not _team_currently_contains(parent_tid, p_sel):
                        parent_mut = _ensure_team_mutation(parent_tid)
                        parent_mut["vals"].append(p_sel)
                    target_1d = clock + timedelta(days=1)
                    encode_fm_date_into(
                        game_db_buf, loan_blk_off + contract_layout.tail_end_offset, target_1d
                    )
                    applied_changes.append(
                        f"Kiralık 1 Güne Çekildi: {p_label} ({src_club_name} → {dst_club_obj.name}, Dönüş: {target_1d})"
                    )
                continue

            swap_uid_raw = tr.get("swap_player_uid")
            swap_info = None
            if swap_uid_raw is not None:
                swap_uid = int(swap_uid_raw)
                if swap_uid == p_uid:
                    raise ValueError("Aynı oyuncu kendisiyle takas edilemez.")
                swap_label = str(tr.get("swap_player_name") or f"Oyuncu #{swap_uid}")
                swap_info = _prepare_contract_for_move(swap_uid, swap_label)
                if swap_info[3] != dst_club_uid or swap_info[4] is not None:
                    raise ValueError("Takas oyuncusu hedef kulübün kiralık olmayan kadrosunda olmalıdır.")

            # High-offset patch: Primary Player team + join date + contract team/start/terms
            struct.pack_into("<I", game_db_buf, r_off + player_layout.team_id_offset, dst_team_id)
            encode_fm_date_into(game_db_buf, r_off + player_layout.club_join_date_offset, clock)

            struct.pack_into("<I", game_db_buf, ct_tag_off + contract_layout.team_id_offset, dst_team_id)
            old_ct_start = decode_date(game_db_buf, ct_tag_off + contract_layout.start_offset)
            if not tr.get("preserve_contract_start", False):
                encode_fm_date_into(game_db_buf, ct_tag_off + contract_layout.start_offset, clock)

            ct_tail_off = c_dec._locate_tail(orig_game_db, ct_tag_off)
            if ct_tail_off is not None:
                if not tr.get("preserve_contract_start", False):
                    pstart_pos = ct_tail_off + contract_layout.tail_printed_start_offset
                    if decode_date(game_db_buf, pstart_pos) == old_ct_start:
                        encode_fm_date_into(game_db_buf, pstart_pos, clock)
                cl_res = c_dec._locate_clause_base(orig_game_db, ct_tail_off) or c_dec._locate_clause_base_fallback(
                    orig_game_db, ct_tail_off
                )
                if cl_res is not None:
                    marker_pos = cl_res[0] + contract_layout.clause_ff_offset
                    if bytes(game_db_buf[marker_pos : marker_pos + 4]) != b"\xff\xff\xff\xff":
                        if struct.unpack_from("<I", game_db_buf, marker_pos)[0] == ct_old_team_id:
                            struct.pack_into("<I", game_db_buf, marker_pos, dst_team_id)

            # If player had an active native loan, collapse its 190-byte splice cleanly (or expire it)
            if loan_blk_off is not None:
                if rem_loan_span is not None:
                    player_splices.append((rem_loan_span[0], rem_loan_span[1], b"\xff"))
                else:
                    encode_fm_date_into(
                        game_db_buf, loan_blk_off + contract_layout.tail_end_offset, clock - timedelta(days=1)
                    )
                parent_teams_to_clean = set(_club_all_team_ids(ct_old_club_uid))
                if ct_old_team_id:
                    parent_teams_to_clean.add(ct_old_team_id)
                for pt_id in parent_teams_to_clean:
                    if pt_id != src_team_id and pt_id != dst_team_id and _team_currently_contains(pt_id, p_sel):
                        parent_mut = _ensure_team_mutation(pt_id)
                        parent_mut["vals"] = [v for v in parent_mut["vals"] if v != p_sel]
                        parent_mut["removed"].add(p_sel)

            _patch_contract_record(
                orig_game_db,
                game_db_buf,
                c_dec,
                contract_layout,
                ct_tag_off,
                clock,
                {
                    k: tr[k]
                    for k in ("wage", "contract_start", "contract_end", "squad_status")
                    if k in tr and tr[k] is not None
                },
                applied_changes,
                label_prefix=f"{p_label} • ",
            )

            if mode_tr == "recall":
                applied_changes.append(
                    f"Kulübe Geri Çağrıldı: {p_label} ({src_club_name} → {dst_club_obj.name})"
                )
            else:
                applied_changes.append(
                    f"Kalıcı Transfer: {p_label} ({src_club_name} → {dst_club_obj.name})"
                )

            # Update squad array mutations
            src_mut = _ensure_team_mutation(src_team_id)
            dst_mut = _ensure_team_mutation(dst_team_id)
            src_mut["vals"] = [v for v in src_mut["vals"] if v != p_sel]
            src_mut["removed"].add(p_sel)
            if p_sel not in dst_mut["vals"]:
                dst_mut["vals"].append(p_sel)

            swap_sel: Optional[int] = None
            if swap_info is not None:
                (
                    s_off,
                    swap_sel,
                    s_src_tid,
                    s_src_cuid,
                    s_loan_blk,
                    s_ct_off,
                    s_old_tid,
                    s_old_cuid,
                    _,
                    s_rem_span,
                ) = swap_info
                swap_label = str(tr.get("swap_player_name") or f"Oyuncu #{swap_uid_raw}")
                struct.pack_into("<I", game_db_buf, s_off + player_layout.team_id_offset, src_team_id)
                encode_fm_date_into(game_db_buf, s_off + player_layout.club_join_date_offset, clock)
                struct.pack_into("<I", game_db_buf, s_ct_off + contract_layout.team_id_offset, src_team_id)
                old_s_start = decode_date(game_db_buf, s_ct_off + contract_layout.start_offset)
                encode_fm_date_into(game_db_buf, s_ct_off + contract_layout.start_offset, clock)
                s_tail_off = c_dec._locate_tail(orig_game_db, s_ct_off)
                if s_tail_off is not None:
                    s_pstart = s_tail_off + contract_layout.tail_printed_start_offset
                    if decode_date(game_db_buf, s_pstart) == old_s_start:
                        encode_fm_date_into(game_db_buf, s_pstart, clock)
                    s_cl_res = c_dec._locate_clause_base(orig_game_db, s_tail_off) or c_dec._locate_clause_base_fallback(
                        orig_game_db, s_tail_off
                    )
                    if s_cl_res is not None:
                        s_marker_pos = s_cl_res[0] + contract_layout.clause_ff_offset
                        if bytes(game_db_buf[s_marker_pos : s_marker_pos + 4]) != b"\xff\xff\xff\xff":
                            if struct.unpack_from("<I", game_db_buf, s_marker_pos)[0] == s_old_tid:
                                struct.pack_into("<I", game_db_buf, s_marker_pos, src_team_id)
                if s_loan_blk is not None:
                    if s_rem_span is not None:
                        player_splices.append((s_rem_span[0], s_rem_span[1], b"\xff"))
                    else:
                        encode_fm_date_into(
                            game_db_buf, s_loan_blk + contract_layout.tail_end_offset, clock - timedelta(days=1)
                        )
                    s_parent_teams = set(_club_all_team_ids(s_old_cuid))
                    if s_old_tid:
                        s_parent_teams.add(s_old_tid)
                    for sp_tid in s_parent_teams:
                        if sp_tid != s_src_tid and sp_tid != src_team_id and _team_currently_contains(sp_tid, swap_sel):
                            s_parent_mut = _ensure_team_mutation(sp_tid)
                            s_parent_mut["vals"] = [v for v in s_parent_mut["vals"] if v != swap_sel]
                            s_parent_mut["removed"].add(swap_sel)
                s_mut = _ensure_team_mutation(s_src_tid)
                s_mut["vals"] = [v for v in s_mut["vals"] if v != swap_sel]
                s_mut["removed"].add(swap_sel)
                if swap_sel not in src_mut["vals"]:
                    src_mut["vals"].append(swap_sel)
                tactics_ops.append((s_src_tid, swap_sel, p_sel if s_src_tid == dst_team_id else None))
                applied_changes.append(f"Takas Karşılığı: {swap_label} ({dst_club_obj.name} → {src_club_name})")

            tactics_ops.append((src_team_id, p_sel, swap_sel))

            fee = int(tr.get("transfer_fee") or 0)
            if fee > 0:
                balance_deltas[dst_club_uid] = balance_deltas.get(dst_club_uid, 0) - fee
                receive_cuid = ct_old_club_uid if (loan_blk_off is not None and ct_old_club_uid) else src_club_uid
                if receive_cuid != dst_club_uid:
                    balance_deltas[receive_cuid] = balance_deltas.get(receive_cuid, 0) + fee

        # Repair orphaned players whose `player.team_id` (or parent club while on loan) is missing their selector
        if effective_squad_repairs:
            person_dec_lazy = None
            for rep_uid in effective_squad_repairs:
                pos_i = player_records.position_by_uid.get(rep_uid)
                if pos_i is None:
                    continue
                r_off = player_records.record_offsets[pos_i]
                pidx = player_records.pindexes[pos_i]
                p_sel = pidx + 1
                cur_tid = struct.unpack_from("<I", game_db_buf, r_off + player_layout.team_id_offset)[0]
                if cur_tid == MISSING_REFERENCE:
                    continue
                tf = club_index.affiliate_team_to_club.get(cur_tid) or club_index.team_to_club.get(cur_tid)
                if tf is None:
                    continue
                cur_cuid = tf[0]
                cur_cobj = club_index.club_by_uid.get(cur_cuid)
                cur_cname = cur_cobj.name if cur_cobj is not None else f"Kulüp #{cur_cuid}"

                if person_dec_lazy is None:
                    person_dec_lazy = build_person_block_decoder(
                        person_layout, name_pools, club_index, clock, info.file_name
                    )
                is_lst = (pos_i + 1 == len(player_records.record_offsets))
                r_wend = window_end(player_records, pos_i, len(orig_game_db))
                p_tup = person_dec_lazy.decode(
                    orig_game_db, r_off + person_layout.window_start_offset, r_wend
                )
                rep_name = (p_tup[0] if p_tup and p_tup[0] else None) or f"Oyuncu #{rep_uid}"

                if not _team_currently_contains(cur_tid, p_sel):
                    cur_mut = _ensure_team_mutation(cur_tid)
                    if p_sel not in cur_mut["vals"]:
                        cur_mut["vals"].append(p_sel)
                        applied_changes.append(f"Kadro Dizisine Eklendi: {rep_name} → {cur_cname}")

                # If currently out on loan, also verify parent club's squad array holds `p_sel`
                ch_found = c_dec._find_chain_records(orig_game_db, r_off, r_wend, is_lst, pidx)
                if ch_found is not None:
                    c_offs, c_recs = ch_found
                    _, l_blk = _locate_active_loan_entry(
                        orig_game_db, contract_layout, c_offs, c_recs, cur_cuid, clock
                    )
                    if l_blk is not None:
                        in_eff = c_dec._in_effect_record(c_recs, cur_cuid)
                        if in_eff is not None and in_eff[0] is not None and in_eff[0] != cur_cuid:
                            p_cuid = in_eff[0]
                            p_tid = in_eff[2]
                            all_parent_tids = _club_all_team_ids(p_cuid)
                            own_tids = _club_own_team_ids(p_cuid)
                            if not any(_team_currently_contains(ot, p_sel) for ot in all_parent_tids):
                                target_ptid = p_tid if p_tid in own_tids and selectors_by_team.get(p_tid) else (
                                    next((ot for ot in own_tids if selectors_by_team.get(ot)), None)
                                )
                                if target_ptid is None and own_tids:
                                    target_ptid = own_tids[0]
                                if target_ptid is not None:
                                    p_mut = _ensure_team_mutation(target_ptid)
                                    if p_sel not in p_mut["vals"]:
                                        p_mut["vals"].append(p_sel)
                                        p_cname = (
                                            club_index.club_by_uid[p_cuid].name
                                            if p_cuid in club_index.club_by_uid
                                            else f"Kulüp #{p_cuid}"
                                        )
                                        applied_changes.append(
                                            f"Ana Kulüp Kadro Dizisine Eklendi: {rep_name} → {p_cname}"
                                        )

    # Apply high-offset player loan splices in DESCENDING offset order BEFORE lower-offset finance & squad resizes!
    if player_splices:
        for sp_start, sp_end, sp_bytes in sorted(player_splices, key=lambda x: x[0], reverse=True):
            game_db_buf[sp_start:sp_end] = sp_bytes

    # ------------------------------------------------------------------
    # 3. Club Overall Balance Edits & Transfer-Fee Balance Deltas (BEFORE squad resizes!)
    # ------------------------------------------------------------------
    if (club_uid is not None and club_balance is not None) or balance_deltas:
        bal_offset = finance_layouts.sponsors.balance_offset
        if bal_offset is None:
            raise ValueError("Bu kayıt sürümünde kulüp bakiyesi düzenlenemiyor.")
        spans = own_record_spans(orig_game_db, club_index, club_layouts.records)
        span_by_uid = {sp.club_uid: sp for sp in spans}
        lo_b, hi_b = finance_layouts.chains.balance_range

        target_uids = set(balance_deltas.keys())
        if club_uid is not None and club_balance is not None:
            target_uids.add(club_uid)

        for t_cuid in sorted(target_uids):
            target_span = span_by_uid.get(t_cuid)
            if target_span is None:
                raise ValueError(f"Kulüp bakiyesi doğrulanamadı (UID {t_cuid}).")
            located = locate_finance_chain(orig_game_db, target_span, finance_layouts.chains)
            if located is None:
                raise ValueError(f"Kulüp bakiyesi doğrulanamadı (UID {t_cuid}).")
            head, row_count, _ = located
            sp_res = _inspect_sponsor_chain(
                orig_game_db,
                head + finance_layouts.chains.row_bytes * row_count,
                target_span.record_end,
                finance_layouts.sponsors,
            )
            if sp_res is None:
                raise ValueError(f"Kulüp bakiyesi doğrulanamadı (UID {t_cuid}).")
            bal_pos = sp_res.suffix_start + bal_offset
            old_bal = struct.unpack_from("<i", game_db_buf, bal_pos)[0]
            if t_cuid == club_uid and club_balance is not None:
                new_bal = club_balance + balance_deltas.get(t_cuid, 0)
            else:
                new_bal = old_bal + balance_deltas.get(t_cuid, 0)
            clamped_bal = _clamp(new_bal, lo_b, min(hi_b, 1_999_999_999))
            if t_cuid in balance_deltas and clamped_bal != new_bal:
                raise ValueError("Bonservis bedeli kulüp bakiyesinin kayıt sınırını aşıyor.")
            if clamped_bal != old_bal:
                struct.pack_into("<i", game_db_buf, bal_pos, clamped_bal)
                c_name = club_index.club_by_uid[t_cuid].name if t_cuid in club_index.club_by_uid else f"Kulüp #{t_cuid}"
                applied_changes.append(
                    f"{c_name} Kasa Bakiyesi: €{old_bal:,} → €{clamped_bal:,}"
                )

    # ------------------------------------------------------------------
    # 4. Resize Team Squad Arrays in DESCENDING Byte-Offset Order
    # ------------------------------------------------------------------
    if team_squad_edits:
        ordered_muts = sorted(
            team_squad_edits.values(), key=lambda m: m["arr_start"], reverse=True
        )
        for mut in ordered_muts:
            arr_start = mut["arr_start"]
            orig_cnt = mut["orig_cnt"]
            new_vals = mut["vals"]
            removed = mut["removed"]

            if not new_vals:
                raise ValueError("Bir takımın kadrosu tamamen boşaltılamaz (en az 1 oyuncu kalmalıdır).")

            cap_pos = arr_start + orig_cnt * 4
            cap, vcap = struct.unpack_from("<II", game_db_buf, cap_pos)
            if cap in removed:
                replacement_cap = next((v for v in new_vals if v != vcap), new_vals[0])
                struct.pack_into("<I", game_db_buf, cap_pos, replacement_cap)
                cap = replacement_cap
            if vcap in removed:
                replacement_vcap = next((v for v in new_vals if v != cap), 0xFFFFFFFF)
                struct.pack_into("<I", game_db_buf, cap_pos + 4, replacement_vcap)

            struct.pack_into("<H", game_db_buf, arr_start - 2, len(new_vals))
            game_db_buf[arr_start : arr_start + orig_cnt * 4] = struct.pack(
                f"<{len(new_vals)}I", *new_vals
            )

    if not applied_changes:
        return {
            "changed": False,
            "applied_changes": [],
            "output_path": source_path,
            "backup_path": None,
            "elapsed_seconds": round(time.time() - t0, 2),
        }

    final_game_db = bytes(game_db_buf)

    # Post-resize structural check: every newly loaned-out player MUST remain in a parent club squad array
    # and appear in the borrowing team's squad array so FM returns them visibly when the loan expires.
    if expected_loan_squads:
        size_delta = len(final_game_db) - len(orig_game_db)
        post_search_hi = min(len(final_game_db), name_pools.end_offset + max(0, size_delta) + 4096)
        for _l_uid, l_sel, l_parent_cuid, l_dst_tid in expected_loan_squads:
            dst_sels = list(selectors_by_team.get(l_dst_tid, []))
            if l_sel not in dst_sels:
                dst_sels.append(l_sel)
            _, _, dst_vals = locate_team_squad_array(
                final_game_db, dst_sels, 1_000_000, post_search_hi,
                team_id=l_dst_tid, max_selector=max_selector,
            )
            if l_sel not in dst_vals:
                raise ValueError("Kiralık oyuncu hedef kulüp kadro dizisinde doğrulanamadı. Değişiklikler kaydedilmedi.")
            parent_ok = False
            for p_tid_chk in _club_all_team_ids(l_parent_cuid):
                p_sels_chk = selectors_by_team.get(p_tid_chk, [])
                try:
                    _, _, p_vals_chk = locate_team_squad_array(
                        final_game_db, p_sels_chk, 1_000_000, post_search_hi,
                        team_id=p_tid_chk, max_selector=max_selector,
                    )
                    if l_sel in p_vals_chk:
                        parent_ok = True
                        break
                except ValueError:
                    continue
            if not parent_ok:
                raise ValueError("Kiralık oyuncu ana kulüp kadro dizisinde doğrulanamadı. Değişiklikler kaydedilmedi.")

    modified_sections[GAME_DB_SECTION] = final_game_db

    # ------------------------------------------------------------------
    # 5. Clean Departed Managed-Club Selectors from `tactics_man`
    # ------------------------------------------------------------------
    if tactics_ops and TACTICS_SECTION in idx.sections:
        try:
            tac_schema = info.section_schemas.get(TACTICS_SECTION)
            tac_layout = find_layout(TacticsLayout, TACTICS_SECTION, tac_schema, build).layout
            orig_tac = _container.read_section(idx, TACTICS_SECTION)
            updated_tac = clean_departed_selectors_from_tactics(
                orig_tac, tactics_ops, tac_layout, info.file_name
            )
            if updated_tac is not None:
                modified_sections[TACTICS_SECTION] = updated_tac
        except Exception:
            pass

    # ------------------------------------------------------------------
    # 3. Synchronize `injury_manager.dat` Return Dates if Injury Healed
    # ------------------------------------------------------------------
    if (
        need_injury_manager_sync
        and healed_selector is not None
        and healed_return_date is not None
        and INJURY_MANAGER_SECTION in idx.sections
    ):
        inj_schema = info.section_schemas.get(INJURY_MANAGER_SECTION)
        inj_layout = find_layout(
            InjuryManagerLayout, INJURY_MANAGER_SECTION, inj_schema, build
        ).layout
        orig_inj = _container.read_section(idx, INJURY_MANAGER_SECTION)
        inj_buf = bytearray(orig_inj)

        cur = inj_layout.arrays_offset
        inj_patched = False
        for arr_idx, stride in enumerate(inj_layout.array_strides):
            if cur + 4 > len(inj_buf):
                break
            row_cnt = struct.unpack_from("<I", inj_buf, cur)[0]
            cur += 4
            for r in range(row_cnt):
                row_off = cur + r * stride
                if arr_idx not in (inj_layout.typed_array_index, inj_layout.log_array_index):
                    # 14-byte recovery window arrays: [lead(1), d_min(4), d_max(4), selector(4), flag(1)]
                    if stride == 14 and struct.unpack_from("<I", inj_buf, row_off + 9)[0] == healed_selector:
                        encode_fm_date_into(inj_buf, row_off + 1, healed_return_date)
                        encode_fm_date_into(inj_buf, row_off + 5, healed_return_date)
                        inj_patched = True
                elif arr_idx == inj_layout.typed_array_index:
                    # 13-byte typed active injury array: date at +1 is expected return date, selector at +5
                    sel_val = struct.unpack_from("<I", inj_buf, row_off + inj_layout.selector_offset)[0]
                    if sel_val == healed_selector:
                        existing_d = decode_date(inj_buf, row_off + inj_layout.date_offset)
                        if existing_d is not None and existing_d > healed_return_date:
                            encode_fm_date_into(
                                inj_buf, row_off + inj_layout.date_offset, healed_return_date
                            )
                            inj_patched = True
            cur += row_cnt * stride

        if inj_patched:
            modified_sections[INJURY_MANAGER_SECTION] = bytes(inj_buf)

    # ------------------------------------------------------------------
    # 4. Repack Container Safely
    # ------------------------------------------------------------------
    out_path, backup_path = resolve_target_save_path(source_path, save_mode)
    repack_info = repack_fm_container(source_path, out_path, modified_sections, expected_loans)

    return {
        "changed": True,
        "applied_changes": applied_changes,
        "output_path": repack_info["output_path"],
        "backup_path": backup_path,
        "size_mb": round(repack_info["size_bytes"] / (1024 * 1024), 1),
        "elapsed_seconds": round(time.time() - t0, 2),
    }

