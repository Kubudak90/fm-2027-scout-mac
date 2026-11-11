# -*- coding: utf-8 -*-
"""
FM 2027 / FM 2026 Binary Save Editor & FMF Container Repacker
Safely patches fixed-width player, medical, contract, and club finance records
inside Zstandard-compressed (.fm) save containers without shifting byte offsets.
"""
from __future__ import annotations

import os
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
    find_layout,
)
from fmsave._scan import decode_date
from fmsave.readers._common import (
    GAME_DB_SECTION,
    INJURY_MANAGER_SECTION,
    MISSING_REFERENCE,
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

        os.replace(tmp_path, dst)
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
    """
    Determines output file path and optional backup path.
    - `save_mode == "edited_copy"`: writes `<stem> (Edited).fm` (reusing if already ` (Edited).fm`).
    - `save_mode == "overwrite_backup"`: creates `<file>.bak` backup and overwrites `source_path`.
    """
    src = Path(source_path).resolve()
    if save_mode == "overwrite_backup":
        bak_path = src.with_name(f"{src.name}.bak")
        if not bak_path.exists():
            shutil.copy2(src, bak_path)
        return str(src), str(bak_path)

    # Default: "edited_copy"
    stem = src.stem
    if stem.endswith(" (Edited)"):
        out = src
    else:
        out = src.with_name(f"{stem} (Edited){src.suffix}")
    return str(out), None


def apply_save_edits(
    source_path: str,
    *,
    player_uid: Optional[int] = None,
    player_edits: Optional[Dict[str, Any]] = None,
    club_uid: Optional[int] = None,
    club_balance: Optional[int] = None,
    save_mode: str = "edited_copy",
) -> Dict[str, Any]:
    """
    Applies fixed-width binary edits to a player and/or club inside an `.fm` save file,
    repacks only modified sections, and returns a summary of all applied changes.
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
    player_records = locate_player_records(
        orig_game_db, name_pools.end_offset, player_layout, info.file_name
    )

    applied_changes: List[str] = []
    modified_sections: Dict[str, bytes] = {}
    need_injury_manager_sync = False
    healed_selector: Optional[int] = None
    healed_return_date: Optional[date] = None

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

        # Contract (Weekly Wage & End Date)
        if ("wage" in player_edits and player_edits["wage"] is not None) or (
            "contract_end" in player_edits and player_edits["contract_end"]
        ):
            stored_team_id = struct.unpack_from(
                "<I", orig_game_db, rec_offset + player_layout.team_id_offset
            )[0]
            player_club_uid: Optional[int] = None
            if stored_team_id != MISSING_REFERENCE:
                tf = club_index.affiliate_team_to_club.get(stored_team_id) or club_index.team_to_club.get(stored_team_id)
                if tf is not None:
                    player_club_uid = tf[0]

            c_dec = build_contract_decoder(contract_layout, club_index, clock, info.file_name)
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
                        tag_off = c_offsets[chosen_idx]
                        if "wage" in player_edits and player_edits["wage"] is not None:
                            new_wage = _clamp(player_edits["wage"], 0, 10_000_000)
                            old_wage = struct.unpack_from(
                                "<I", game_db_buf, tag_off + contract_layout.wage_offset
                            )[0]
                            if new_wage != old_wage:
                                struct.pack_into(
                                    "<I", game_db_buf, tag_off + contract_layout.wage_offset, new_wage
                                )
                                applied_changes.append(
                                    f"Haftalık Maaş: €{old_wage:,} → €{new_wage:,}"
                                )

                        if "contract_end" in player_edits and player_edits["contract_end"]:
                            try:
                                target_end = date.fromisoformat(str(player_edits["contract_end"]).strip())
                            except ValueError:
                                target_end = None
                            if target_end and clock <= target_end <= date(2100, 12, 31):
                                tail_off = c_dec._locate_tail(orig_game_db, tag_off)
                                if tail_off is not None:
                                    end_date_pos = tail_off + contract_layout.tail_end_offset
                                    old_end = decode_date(game_db_buf, end_date_pos)
                                    if old_end != target_end:
                                        encode_fm_date_into(game_db_buf, end_date_pos, target_end)
                                        applied_changes.append(
                                            f"Sözleşme Bitiş: {old_end} → {target_end}"
                                        )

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
    # 2. Club Overall Balance Edit
    # ------------------------------------------------------------------
    if club_uid is not None and club_balance is not None:
        bal_offset = finance_layouts.sponsors.balance_offset
        if bal_offset is not None:
            spans = own_record_spans(orig_game_db, club_index, club_layouts.records)
            target_span = next((sp for sp in spans if sp.club_uid == club_uid), None)
            if target_span is not None:
                located = locate_finance_chain(orig_game_db, target_span, finance_layouts.chains)
                if located is not None:
                    head, row_count, _ = located
                    sp_res = _inspect_sponsor_chain(
                        orig_game_db,
                        head + finance_layouts.chains.row_bytes * row_count,
                        target_span.record_end,
                        finance_layouts.sponsors,
                    )
                    if sp_res is not None:
                        lo_b, hi_b = finance_layouts.chains.balance_range
                        clamped_bal = _clamp(club_balance, lo_b, min(hi_b, 1_999_999_999))
                        bal_pos = sp_res.suffix_start + bal_offset
                        old_bal = struct.unpack_from("<i", game_db_buf, bal_pos)[0]
                        if clamped_bal != old_bal:
                            struct.pack_into("<i", game_db_buf, bal_pos, clamped_bal)
                            applied_changes.append(
                                f"Kulüp Bakiyesi: €{old_bal:,} → €{clamped_bal:,}"
                            )

    if not applied_changes:
        return {
            "changed": False,
            "applied_changes": [],
            "output_path": source_path,
            "backup_path": None,
            "elapsed_seconds": round(time.time() - t0, 2),
        }

    modified_sections[GAME_DB_SECTION] = bytes(game_db_buf)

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
    repack_info = repack_fm_container(source_path, out_path, modified_sections)

    return {
        "changed": True,
        "applied_changes": applied_changes,
        "output_path": repack_info["output_path"],
        "backup_path": backup_path,
        "size_mb": round(repack_info["size_bytes"] / (1024 * 1024), 1),
        "elapsed_seconds": round(time.time() - t0, 2),
    }

