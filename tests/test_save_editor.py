from datetime import date, timedelta
from pathlib import Path
import struct
from tempfile import TemporaryDirectory
import unittest
from unittest.mock import Mock, patch

from fmsave import _container
from fmsave._layouts.fm26_26_3_2 import CONTRACTS
from fmsave._scan import decode_date

from backend.save_editor import (
    TEAM_ARRAY_TRAILER_SIG,
    _build_native_loan_splice,
    _compress_zstd_frame,
    _find_removable_loan_span,
    _locate_active_loan_entry,
    _patch_contract_record,
    default_loan_end,
    encode_fm_date_into,
    locate_team_squad_array,
    repack_fm_container,
    resolve_target_save_path,
)


class SavePathTests(unittest.TestCase):
    def test_copy_names_keep_the_original_stem_and_avoid_existing_files(self):
        with TemporaryDirectory(dir=".") as folder:
            source = Path(folder, "Career (Edited 2).fm").resolve()
            source.write_bytes(b"source")
            source.with_name("Career (Edited).fm").write_bytes(b"first edit")
            self.assertEqual(
                resolve_target_save_path(str(source), "edited_copy"),
                (str(source.with_name("Career (Edited 3).fm")), None),
            )
            self.assertEqual(source.read_bytes(), b"source")

    def test_overwrite_produces_an_independent_backup_without_reusing_a_name(self):
        with TemporaryDirectory(dir=".") as folder:
            source = Path(folder, "Career.fm").resolve()
            source.write_bytes(b"current content")
            older_backup = source.with_suffix(".fm.bak")
            older_backup.write_bytes(b"earlier content")
            output, backup = resolve_target_save_path(str(source), "overwrite_backup")
            self.assertEqual(output, str(source))
            self.assertEqual(Path(backup).name, "Career.fm.2.bak")
            self.assertEqual(Path(backup).read_bytes(), b"current content")
            self.assertEqual(older_backup.read_bytes(), b"earlier content")


class SquadArrayTests(unittest.TestCase):
    @staticmethod
    def squad_array(*players, team_id=None, prefix=b""):
        trailer = (
            struct.pack("<III", players[0], players[-1], 0)
            + TEAM_ARRAY_TRAILER_SIG
        )
        if team_id is not None:
            trailer += b"\x24\x01\x00\x00\x00" + (b"\x00" * 10) + struct.pack("<I", team_id)
        return (
            prefix
            + struct.pack("<H", len(players))
            + struct.pack(f"<{len(players)}I", *players)
            + trailer
        )

    def test_finds_array_even_with_one_missing_selector(self):
        data = b"\x00" * 16 + self.squad_array(21, 22, 23)
        self.assertEqual(locate_team_squad_array(data, [21, 22, 23, 24], 16, len(data)), (18, 3, [21, 22, 23]))

    def test_rejects_ambiguous_single_player_present_in_two_squads(self):
        data = b"\x00" * 16 + self.squad_array(21, 22) + self.squad_array(21, 32)
        with self.assertRaisesRegex(ValueError, "birden fazla"):
            locate_team_squad_array(data, [21], 16, len(data))

    def test_ignores_cnt_255_garbage_superset_sharing_same_array_end(self):
        # Put a real 3-player squad array preceded by a previous team's 0xFFFFFFFF/0x00000000 bytes
        # with a coincidental `u16 = 255` (`\xff\x00`) sitting at `arr_end - 255 * 4 - 2`.
        real = self.squad_array(21, 22, 23, prefix=b"\xff\xff\xff\xff")
        pad_between = (255 - 3) * 4 - 6  # bytes between fake cnt=255 and real's prefix
        noise = (b"\xff\xff\xff\xff\x00\x00\x00\x00" * ((pad_between // 8) + 1))[:pad_between]
        data = b"\x00" * 16 + struct.pack("<H", 255) + noise + real
        real_start = 16 + 2 + len(noise) + 4 + 2
        self.assertEqual(
            locate_team_squad_array(data, [21, 22, 23], 16, len(data), max_selector=5000),
            (real_start, 3, [21, 22, 23]),
        )

    def test_finds_heavily_orphaned_squad_below_seventy_percent_overlap(self):
        # 10 players belong to the team, 5 are orphaned (including the first 4 selectors!)
        orphaned = [101, 102, 103, 104, 105]
        present = [201, 202, 203, 204, 205]
        data = b"\x00" * 16 + self.squad_array(*present, prefix=b"\xff\xff\xff\xff")
        self.assertEqual(
            locate_team_squad_array(data, orphaned + present, 16, len(data), max_selector=5000),
            (22, 5, present),
        )

    def test_team_id_trailer_disambiguates_shared_single_player(self):
        first = self.squad_array(21, 22, team_id=1462, prefix=b"\xff\xff\xff\xff")
        second = self.squad_array(21, 32, team_id=1463, prefix=b"\xff\xff\xff\xff")
        data = b"\x00" * 16 + first + second
        with self.assertRaisesRegex(ValueError, "birden fazla"):
            locate_team_squad_array(data, [21], 16, len(data))
        self.assertEqual(
            locate_team_squad_array(data, [21], 16, len(data), team_id=1463, max_selector=5000),
            (16 + len(first) + 6, 2, [21, 32]),
        )

    def test_team_id_locates_empty_squad_array(self):
        trailer = (
            struct.pack("<III", 0xFFFFFFFF, 0xFFFFFFFF, 0)
            + TEAM_ARRAY_TRAILER_SIG
            + b"\x24\x01\x00\x00\x00"
            + (b"\x00" * 10)
            + struct.pack("<I", 71320)
        )
        data = b"\x00" * 16 + b"\xff\xff\xff\xff" + struct.pack("<H", 0) + trailer
        self.assertEqual(
            locate_team_squad_array(data, [], 16, len(data), team_id=71320, max_selector=5000),
            (22, 0, []),
        )


class LoanRecordTests(unittest.TestCase):
    clock = date(2027, 1, 15)
    parent_tag = 100
    loan_tag = parent_tag + 190
    borrowing_club = 7

    def fixture(self, end):
        splice = _build_native_loan_splice(CONTRACTS, 24, 102, 950, self.clock, end, 1)
        data = b"\x00" * (self.parent_tag + 24) + splice + b"\x00" * 32
        offsets = [self.parent_tag, self.loan_tag]
        records = [
            (5, None, 101, None, self.clock, None, True),
            (self.borrowing_club, None, 102, None, self.clock, None, False),
        ]
        return data, offsets, records

    def test_native_loan_layout_and_removed_span(self):
        end = date(2027, 6, 30)
        data, offsets, records = self.fixture(end)
        loan_tag, loan_block = _locate_active_loan_entry(
            data, CONTRACTS, offsets, records, self.borrowing_club, self.clock
        )
        self.assertEqual(loan_tag, self.loan_tag)
        self.assertEqual(loan_block, self.loan_tag - CONTRACTS.tail_base_offset)
        self.assertEqual(decode_date(data, loan_block + CONTRACTS.tail_end_offset), end)
        self.assertEqual(struct.unpack_from("<I", data, loan_tag + CONTRACTS.wage_offset)[0], 950)
        self.assertEqual(_find_removable_loan_span(data, offsets, records, 0), (124, 314))

    def test_expired_loan_cannot_be_selected_for_edit_or_recall(self):
        data, offsets, records = self.fixture(self.clock - timedelta(days=1))
        self.assertEqual(
            _locate_active_loan_entry(data, CONTRACTS, offsets, records, self.borrowing_club, self.clock),
            (None, None),
        )

    def test_latest_started_terms_at_current_club_supersede_old_loan(self):
        data, offsets, records = self.fixture(date(2027, 6, 30))
        offsets.append(self.loan_tag + 25)
        records.append((self.borrowing_club, None, 102, None, self.clock, None, True))
        self.assertEqual(
            _locate_active_loan_entry(data, CONTRACTS, offsets, records, self.borrowing_club, self.clock),
            (None, None),
        )

    def test_default_loan_date_is_the_next_june_thirtieth(self):
        self.assertEqual(default_loan_end(date(2027, 6, 29)), date(2027, 6, 30))
        self.assertEqual(default_loan_end(date(2027, 6, 30)), date(2028, 6, 30))


class ContractPatchTests(unittest.TestCase):
    def test_terms_patch_updates_dates_status_wage_type_and_existing_clause(self):
        tag, tail, clause_base = 260, 194, 128
        data = bytearray(320)
        previous_start = date(2026, 8, 1)
        new_start = date(2026, 9, 1)
        new_end = date(2028, 6, 30)
        for offset in (tag + CONTRACTS.start_offset, tail + CONTRACTS.tail_printed_start_offset):
            encode_fm_date_into(data, offset, previous_start)
        decoder = Mock()
        decoder._locate_tail.return_value = tail
        decoder._locate_clause_base.return_value = (clause_base, 1)
        edits = {
            "wage": 1820,
            "contract_start": str(new_start),
            "contract_end": str(new_end),
            "squad_status": 1,
            "contract_type": 1,
            "clauses": [{"index": 0, "kind": 0x16, "parameter": 25}],
        }
        changes = []
        _patch_contract_record(bytes(data), data, decoder, CONTRACTS, tag, date(2027, 2, 1), edits, changes)
        self.assertEqual(struct.unpack_from("<I", data, tag + CONTRACTS.wage_offset)[0], 1820)
        self.assertEqual(decode_date(data, tag + CONTRACTS.start_offset), new_start)
        self.assertEqual(decode_date(data, tail + CONTRACTS.tail_printed_start_offset), new_start)
        self.assertEqual(decode_date(data, tail + CONTRACTS.tail_end_offset), new_end)
        self.assertEqual(data[tail + CONTRACTS.tail_squad_status_offset], 1)
        self.assertEqual(data[clause_base + CONTRACTS.head_type_offset], 1)
        self.assertEqual(struct.unpack_from("<IHH", data, clause_base + CONTRACTS.clause_entries_offset),
                         (0xFFFFFFFF, 25, 0x16))
        self.assertEqual(len(changes), 6)


class RepackTests(unittest.TestCase):
    def setUp(self):
        self.folder = Path(self.enterContext(TemporaryDirectory(dir="."))).resolve()
        self.source = self.folder / "Career.fm"
        self.output = self.folder / "Career (Edited).fm"
        self.original_db = b"original DB"
        self.other_section = b"untouched section payload"

        save_name = b"Career"
        entries = bytearray(struct.pack("<I", len(save_name)) + save_name + struct.pack("<I", 2))
        frames = bytearray()
        for name, contents in ((b"game_db", self.original_db), (b"other", self.other_section)):
            compressed = _compress_zstd_frame(contents)
            entries.extend(struct.pack("<I", len(name)) + name)
            entries.extend(struct.pack("<I", 4) + b".dat")
            entries.extend(struct.pack("<5Q", len(frames), len(compressed), len(contents), 0, 0))
            frames.extend(compressed)
        entries.extend(struct.pack("<I", 0))

        header = bytearray(_container.HEADER_SIZE)
        header[:len(_container.FILE_MAGIC)] = _container.FILE_MAGIC
        trailer = _container.FILE_MAGIC.ljust(_container.TRAILER_HEADER_SIZE, b"\0")
        struct.pack_into(
            "<Q", header, _container.TRAILER_POINTER_AT,
            len(header) + len(frames) - _container.TRAILER_POINTER_AT,
        )
        self.fixture = bytes(header + frames + trailer + _compress_zstd_frame(bytes(entries)))
        self.source.write_bytes(self.fixture)

    @patch("backend.save_editor.fmsave.open")
    def test_repack_updates_section_offsets_and_preserves_the_source(self, open_save):
        replacement = bytes(range(256))
        repack_fm_container(str(self.source), str(self.output), {"game_db": replacement})
        open_save.assert_called_once()
        index = _container.read_index(self.output)
        self.assertEqual(_container.read_section(index, "game_db"), replacement)
        self.assertEqual(_container.read_section(index, "other"), self.other_section)
        self.assertEqual(index.save_name, "Career (Edited)")
        self.assertEqual(self.source.read_bytes(), self.fixture)

    @patch("backend.save_editor.fmsave.open")
    def test_repack_discards_temporary_file_when_loan_verification_fails(self, open_save):
        open_save.return_value.__enter__.return_value.players.return_value = []
        with self.assertRaisesRegex(ValueError, "Kiralık kaydı doğrulanamadı"):
            repack_fm_container(
                str(self.source), str(self.output), {"game_db": b"candidate"},
                expected_loans={1: (10, 20, date(2027, 6, 30))},
            )
        self.assertEqual(list(self.folder.iterdir()), [self.source])
        self.assertEqual(self.source.read_bytes(), self.fixture)
