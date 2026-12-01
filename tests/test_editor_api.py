import importlib
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest
from unittest.mock import patch

import httpx

from backend.save_reader import SaveManager

with patch.object(SaveManager, "_load_config"), patch.object(SaveManager, "_load_tracked_loans"):
    editor_api = importlib.import_module("backend.app")


def player(uid, club, ca=110, **fields):
    return {
        "uid": uid, "name": f"Player {uid}", "age": 20, "club_uid": club,
        "club_name": f"Club {club}", "ca": ca, "pa": 150, "wage": 1500,
        "natural_positions": ["ST"], "has_editable_contract": True, **fields,
    }


class EditorApiTests(unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self):
        folder = Path(self.enterContext(TemporaryDirectory(dir="."))).resolve()
        with patch.object(SaveManager, "CONFIG_FILE", folder / "config.json"), patch.object(
            SaveManager, "LOANS_FILE", folder / "loans.json"
        ):
            self.manager = SaveManager()
        self.manager.LOANS_FILE = folder / "loans.json"
        self.manager.CONFIG_FILE = folder / "config.json"
        self.source = folder / "Career.fm"
        self.source.touch()
        self.manager.current_save_path = str(self.source)
        self.manager.current_save_info = {"game_date": "2027-01-10"}
        self.manager.managed_club = {"club_uid": 10}
        self.manager.transferable_clubs = [{"club_uid": 10}, {"club_uid": 20}]
        self.set_players(
            player(1, 10, ca=135),
            player(2, 20),
            player(3, 10, ca=155, on_loan=True, loan_info={"parent_club_uid": 20, "loan_wage": 825}),
            player(4, 10, ca=125),
        )
        self.enterContext(patch.object(editor_api, "save_mgr", self.manager))
        self.edit = self.enterContext(patch.object(editor_api, "apply_save_edits"))
        self.edit.return_value = {
            "changed": False, "applied_changes": [], "output_path": str(self.source),
            "backup_path": None, "elapsed_seconds": 0,
        }
        self.client = httpx.AsyncClient(
            transport=httpx.ASGITransport(app=editor_api.app), base_url="http://testserver"
        )
        self.addAsyncCleanup(self.client.aclose)

    def set_players(self, *players):
        self.manager.players = list(players)
        self.manager.players_by_uid = {p["uid"]: p for p in players}

    async def test_transferable_clubs_and_squad_filter(self):
        clubs = await self.client.get("/api/clubs/transferable")
        self.assertEqual(clubs.status_code, 200)
        self.assertEqual(clubs.json()["clubs"], self.manager.transferable_clubs)
        squad = await self.client.get("/api/clubs/10/squad")
        self.assertEqual(squad.status_code, 200)
        self.assertEqual([p["uid"] for p in squad.json()["players"]], [1, 4])

    async def test_swap_requires_target_player_and_unknown_mode_returns_422(self):
        url = "/api/editor/transfer/1"
        missing = await self.client.post(url, json={"mode": "swap", "target_club_uid": 20})
        invalid = await self.client.post(url, json={"mode": "invalid", "target_club_uid": 20})
        self.assertEqual(missing.status_code, 400)
        self.assertEqual(invalid.status_code, 422)
        self.edit.assert_not_called()

    async def test_editor_loan_reloads_edited_copy_and_tracks_decoded_loan_end(self):
        output = str(self.source.with_name("Career (Edited).fm"))
        self.edit.return_value.update(changed=True, output_path=output)

        def load_edited_copy(path):
            self.assertEqual(path, output)
            self.set_players(player(1, 20, on_loan=True, loan_info={
                "parent_club_uid": 10, "loan_end": "2027-06-30",
            }))
            return self.manager.current_save_info

        with patch.object(self.manager, "load_save", side_effect=load_edited_copy):
            result = await self.client.post("/api/editor/transfer/1", json={
                "mode": "editor_loan", "target_club_uid": 20, "wage": 425,
            })
        self.assertEqual(result.status_code, 200, result.text)
        self.assertEqual(result.json()["output_path"], output)
        self.assertEqual(self.edit.call_args.args, (str(self.source),))
        item, = self.edit.call_args.kwargs["transfers"]
        self.assertEqual((item["mode"], item["target_club_uid"], item["wage"]), ("editor_loan", 20, 425))
        self.assertEqual(self.manager.tracked_loans[1]["planned_return_date"], "2027-06-30")
        loans = await self.client.get("/api/editor/loans")
        self.assertTrue(loans.json()["tracked_editor_loans"][0]["is_still_away"])
        self.assertEqual(loans.json()["native_club_loans"], [])
        deleted = await self.client.delete("/api/editor/loans/1")
        self.assertEqual(deleted.status_code, 200)
        self.assertTrue(deleted.json()["removed"])
        self.assertEqual(deleted.json()["loans"]["tracked_editor_loans"], [])
        self.assertEqual(self.edit.call_count, 1)

    async def test_native_loan_listing_uses_loan_wage(self):
        response = await self.client.get("/api/editor/loans")
        self.assertEqual(response.status_code, 200)
        entry, = response.json()["native_club_loans"]
        self.assertEqual((entry["player_uid"], entry["direction"], entry["wage"]), (3, "in", 825))

    async def test_stale_tracker_entry_does_not_block_native_recall(self):
        self.manager.tracked_loans[3] = {"origin_club_uid": 40, "target_club_uid": 10}
        response = await self.client.post("/api/editor/loans/recall", json={"player_uids": [3, 3]})
        self.assertEqual(response.status_code, 200, response.text)
        self.assertEqual(self.edit.call_args.kwargs["transfers"], [{
            "mode": "recall", "player_uid": 3, "player_name": "Player 3", "target_club_uid": 20,
        }])
        self.assertIn(3, self.manager.tracked_loans)

    async def test_one_day_recall_uses_native_date_patch(self):
        response = await self.client.post("/api/editor/loans/recall", json={
            "player_uids": [3], "instant": False,
        })
        self.assertEqual(response.status_code, 200, response.text)
        self.assertEqual(self.edit.call_args.kwargs["native_loan_recalls"], [3])

    async def test_squad_repair_requires_selection_and_deduplicates_uids(self):
        url = "/api/editor/squad-repair"
        empty = await self.client.post(url, json={"player_uids": []})
        self.assertEqual(empty.status_code, 400)
        response = await self.client.post(url, json={"player_uids": [1, 1, 4]})
        self.assertEqual(response.status_code, 200, response.text)
        self.assertEqual(self.edit.call_args.kwargs["squad_repairs"], [1, 4])

    async def test_player_edit_forwards_contract_and_loan_fields(self):
        edits = {"contract_start": "2026-09-01", "wage": 2600, "loan_wage": 80, "squad_status": 4}
        response = await self.client.post("/api/editor/player/3", json=edits)
        self.assertEqual(response.status_code, 200, response.text)
        self.assertEqual(self.edit.call_args.kwargs["player_uid"], 3)
        self.assertEqual(self.edit.call_args.kwargs["player_edits"], {
            **edits, "recall_loan": False, "heal_injury": False,
        })

    async def test_status_reports_missing_squad_count(self):
        self.manager.missing_squad_uids = {1, 4}
        response = await self.client.get("/api/status")
        self.assertEqual(response.status_code, 200, response.text)
        self.assertEqual(response.json()["missing_squad_count"], 2)
