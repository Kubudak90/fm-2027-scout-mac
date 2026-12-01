# -*- coding: utf-8 -*-
"""
Football Manager Save Reader & Manager
Integrates fmsave to parse .fm save files with high-speed indexing
"""
import glob
import json
import os
import struct
import threading
import time
import unicodedata
import warnings
from datetime import datetime
from typing import Dict, List, Any, Optional, Set

import fmsave
from fmsave._layouts import MatchRecordLayout, PlayerRecordLayout, SummaryStringsLayout, find_layout
from fmsave.readers._common import GAME_DB_SECTION, MISSING_REFERENCE, SAVE_SUMMARY_SECTION
from fmsave.readers.finances import find_finance_layouts
from fmsave.readers.managed import _summary_links
from backend.save_editor import (
    default_loan_end,
    CLAUSE_KIND_LABELS_TR,
    CONTRACT_TYPE_LABELS_TR,
    SQUAD_STATUS_LABELS_TR,
    extract_active_injuries_from_game_db,
    extract_club_balances_from_game_db,
    locate_team_squad_array,
)
from backend.scout_engine import (
    calculate_player_roles,
    calculate_projected_ability,
    classify_personality,
    calculate_radar_scores
)

warnings.filterwarnings("ignore", message=".*unverified build.*")
warnings.filterwarnings("ignore", message=".*FM27 coverage.*")

_TR_CHAR_MAP = str.maketrans({
    "ı": "i", "İ": "i", "I": "i",
    "ğ": "g", "Ğ": "g",
    "ü": "u", "Ü": "u",
    "ş": "s", "Ş": "s",
    "ö": "o", "Ö": "o",
    "ç": "c", "Ç": "c",
    "ß": "ss", "æ": "ae", "ø": "o", "Ø": "o", "đ": "d", "Đ": "d", "ł": "l", "Ł": "l",
})


def normalize_search_text(text: str) -> str:
    """Normalizes Turkish & accented characters for accent-insensitive search."""
    if not text:
        return ""
    mapped = text.translate(_TR_CHAR_MAP).lower()
    decomposed = unicodedata.normalize("NFKD", mapped)
    return "".join(ch for ch in decomposed if not unicodedata.combining(ch)).strip()


class SaveManager:
    """Manages discovery, loading, parsing, and auto-watching of FM save files."""

    CONFIG_FILE = os.path.expanduser("~/.fm2027_scout_config.json")
    LOANS_FILE = os.path.expanduser("~/.fm2027_scout_loans.json")
    UPLOAD_DIR = os.path.expanduser("~/.fm2027_scout_uploads")

    SEARCH_DIRECTORIES = [
        os.path.expanduser("~/Library/Application Support/Sports Interactive/Football Manager 27/games"),
        os.path.expanduser("~/Library/Application Support/Sports Interactive/Football Manager 26/games"),
        os.path.expanduser("~/Documents/Sports Interactive/Football Manager 27/games"),
        os.path.expanduser("~/Documents/Sports Interactive/Football Manager 26/games"),
        os.path.expanduser("~/.fm2027_scout_uploads"),
    ]

    def __init__(self):
        self._lock = threading.RLock()
        self.current_save_path: Optional[str] = None
        self.current_save_info: Optional[Dict[str, Any]] = None
        self.players: List[Dict[str, Any]] = []
        self.players_by_uid: Dict[int, Dict[str, Any]] = {}
        self.clubs: List[str] = []
        self.managed_club: Optional[Dict[str, Any]] = None
        self.club_balances: Dict[int, int] = {}
        self.editable_clubs: List[Dict[str, Any]] = []
        self.transferable_clubs: List[Dict[str, Any]] = []
        self.tracked_loans: Dict[int, Dict[str, Any]] = {}
        self.missing_squad_uids: Set[int] = set()
        self.last_loaded_mtime: float = 0.0
        self.is_loading: bool = False
        self.load_error: Optional[str] = None
        self.auto_watch_enabled: bool = False
        self.custom_files: List[str] = []
        self.custom_directories: List[str] = []
        self._watch_thread: Optional[threading.Thread] = None
        self._stop_watch_event = threading.Event()
        self._load_config()
        self._load_tracked_loans()

    def _load_tracked_loans(self):
        try:
            if os.path.exists(self.LOANS_FILE):
                with open(self.LOANS_FILE, "r", encoding="utf-8") as f:
                    raw = json.load(f)
                    if isinstance(raw, dict):
                        self.tracked_loans = {int(k): v for k, v in raw.items() if isinstance(v, dict)}
        except Exception:
            self.tracked_loans = {}

    def _save_tracked_loans(self):
        try:
            with open(self.LOANS_FILE, "w", encoding="utf-8") as f:
                json.dump(
                    {str(k): v for k, v in self.tracked_loans.items()},
                    f,
                    indent=2,
                    ensure_ascii=False,
                )
        except Exception:
            pass

    def upsert_tracked_loan(self, entry: Dict[str, Any]):
        p_uid = int(entry["player_uid"])
        self.tracked_loans[p_uid] = entry
        self._save_tracked_loans()

    def remove_tracked_loan(self, player_uid: int) -> bool:
        existed = self.tracked_loans.pop(int(player_uid), None) is not None
        if existed:
            self._save_tracked_loans()
        return existed

    def get_enriched_loans(self) -> Dict[str, Any]:
        """Returns tracked editor-loans enriched with live player progress + native managed-club loans."""
        tracked_out: List[Dict[str, Any]] = []
        for p_uid, entry in self.tracked_loans.items():
            cur_p = self.players_by_uid.get(p_uid)
            cur_ca = cur_p["ca"] if cur_p else entry.get("initial_ca", 0)
            init_ca = entry.get("initial_ca", cur_ca)
            cur_club_uid = cur_p.get("club_uid") if cur_p else None
            tracked_out.append({
                **entry,
                "player_uid": p_uid,
                "age": cur_p["age"] if cur_p else entry.get("age", 0),
                "current_ca": cur_ca,
                "pa": cur_p["pa"] if cur_p else entry.get("pa", 0),
                "ca_gain": cur_ca - init_ca,
                "current_club_uid": cur_club_uid,
                "current_club_name": cur_p["club_name"] if cur_p else entry.get("target_club_name", "Bilinmiyor"),
                "best_role": cur_p.get("best_role") if cur_p else None,
                "condition": cur_p.get("condition", 100) if cur_p else 100,
                "is_still_away": bool(
                    cur_p and cur_p.get("on_loan") and cur_club_uid == entry.get("target_club_uid")
                    and (cur_p.get("loan_info") or {}).get("parent_club_uid") == entry.get("origin_club_uid")
                ),
                "needs_squad_repair": bool(p_uid in self.missing_squad_uids),
            })
        tracked_out.sort(key=lambda x: x.get("created_at", ""), reverse=True)
        away_tracked_uids = {item["player_uid"] for item in tracked_out if item.get("is_still_away")}

        native_out: List[Dict[str, Any]] = []
        mc_uid = self.managed_club.get("club_uid") if self.managed_club else None
        if mc_uid is not None:
            for p in self.players:
                if not p.get("on_loan") or not p.get("loan_info"):
                    continue
                if p["uid"] in away_tracked_uids:
                    continue
                li = p["loan_info"]
                parent_uid = li.get("parent_club_uid")
                cur_uid = p.get("club_uid")
                if parent_uid != mc_uid and cur_uid != mc_uid:
                    continue
                direction = "out" if parent_uid == mc_uid else "in"
                native_out.append({
                    "player_uid": p["uid"],
                    "player_name": p["name"],
                    "age": p["age"],
                    "ca": p["ca"],
                    "pa": p["pa"],
                    "direction": direction,
                    "current_club_uid": cur_uid,
                    "current_club_name": p["club_name"],
                    "parent_club_uid": parent_uid,
                    "parent_club_name": li.get("parent_club_name"),
                    "loan_start": li.get("loan_start"),
                    "loan_end": li.get("loan_end"),
                    "wage": li.get("loan_wage", 0),
                })

        return {
            "managed_club": self.managed_club,
            "tracked_editor_loans": tracked_out,
            "native_club_loans": native_out,
            "repairable_uids": sorted(self.missing_squad_uids),
        }

    def _load_config(self):
        try:
            if os.path.exists(self.CONFIG_FILE):
                with open(self.CONFIG_FILE, "r", encoding="utf-8") as f:
                    data = json.load(f)
                    self.custom_files = [p for p in data.get("custom_files", []) if os.path.exists(p)]
                    self.custom_directories = [d for d in data.get("custom_directories", []) if os.path.isdir(d)]
        except Exception:
            pass

    def _save_config(self):
        try:
            with open(self.CONFIG_FILE, "w", encoding="utf-8") as f:
                json.dump(
                    {
                        "custom_files": self.custom_files,
                        "custom_directories": self.custom_directories,
                    },
                    f,
                    indent=2,
                    ensure_ascii=False,
                )
        except Exception:
            pass

    def register_custom_file(self, file_path: str):
        abs_path = os.path.abspath(os.path.expanduser(file_path))
        if os.path.isfile(abs_path) and abs_path not in self.custom_files:
            self.custom_files.append(abs_path)
            self._save_config()

    def register_custom_directory(self, dir_path: str):
        abs_dir = os.path.abspath(os.path.expanduser(dir_path))
        if os.path.isdir(abs_dir) and abs_dir not in self.custom_directories:
            self.custom_directories.append(abs_dir)
            self._save_config()

    def _build_save_entry(self, fpath: str, is_custom: bool = False) -> Optional[Dict[str, Any]]:
        try:
            stat = os.stat(fpath)
            mod_time = datetime.fromtimestamp(stat.st_mtime)
            if "Football Manager 27" in fpath:
                game_ver = "FM27"
            elif "Football Manager 26" in fpath:
                game_ver = "FM26"
            elif is_custom or self.UPLOAD_DIR in fpath:
                game_ver = "ÖZEL"
            else:
                game_ver = "FM"
            return {
                "file_name": os.path.basename(fpath),
                "file_path": fpath,
                "folder_path": os.path.dirname(fpath),
                "game_version": game_ver,
                "size_mb": round(stat.st_size / (1024 * 1024), 1),
                "modified_at": mod_time.strftime("%d.%m.%Y %H:%M:%S"),
                "mtime": stat.st_mtime,
                "is_active": (fpath == self.current_save_path),
                "is_custom": is_custom,
            }
        except Exception:
            return None

    def list_available_saves(self) -> List[Dict[str, Any]]:
        """Scans standard + custom directories and custom files, returns list of .fm save files sorted by last modified."""
        saves = []
        seen_paths = set()

        all_dirs = list(self.SEARCH_DIRECTORIES) + [
            d for d in self.custom_directories if d not in self.SEARCH_DIRECTORIES
        ]

        for directory in all_dirs:
            if not os.path.exists(directory):
                continue
            is_cust_dir = directory in self.custom_directories or directory == self.UPLOAD_DIR
            pattern = os.path.join(directory, "*.fm")
            for fpath in glob.glob(pattern):
                if fpath in seen_paths:
                    continue
                seen_paths.add(fpath)
                entry = self._build_save_entry(fpath, is_custom=is_cust_dir)
                if entry:
                    saves.append(entry)

        for fpath in self.custom_files:
            if fpath in seen_paths or not os.path.exists(fpath):
                continue
            seen_paths.add(fpath)
            entry = self._build_save_entry(fpath, is_custom=True)
            if entry:
                saves.append(entry)

        if self.current_save_path and self.current_save_path not in seen_paths and os.path.exists(self.current_save_path):
            entry = self._build_save_entry(self.current_save_path, is_custom=True)
            if entry:
                saves.append(entry)

        saves.sort(key=lambda s: s["mtime"], reverse=True)
        return saves

    def load_save(self, file_path: str) -> Dict[str, Any]:
        """Loads and parses an FM save file into indexed scout records."""
        if not os.path.exists(file_path):
            raise FileNotFoundError(f"Kayıt dosyası bulunamadı: {file_path}")

        with self._lock:
            self.load_error = None
            self.is_loading = True
            start_time = time.time()

            try:
                with fmsave.open(file_path, strict=False) as s:
                    info = s.info
                    game_db_schema = info.section_schemas.get(GAME_DB_SECTION)

                    # Share a single `game_db` decompression loan across players, injuries, and club balances
                    with s._context.section(GAME_DB_SECTION) as game_db:
                        raw_players = s.players()

                        try:
                            injury_type_names = {
                                t.id: t.name for t in s.injury_types() if getattr(t, "name", None)
                            }
                        except Exception:
                            injury_type_names = {}

                        try:
                            match_rec_layout = find_layout(
                                MatchRecordLayout, GAME_DB_SECTION, game_db_schema, info.build
                            ).layout
                            injuries_by_uid = extract_active_injuries_from_game_db(
                                game_db,
                                s._context.player_records(),
                                match_rec_layout.cache_layout,
                                injury_type_names,
                                info.game_date,
                            )
                        except Exception:
                            injuries_by_uid = {}

                        club_balances: Dict[int, int] = {}
                        editable_clubs: List[Dict[str, Any]] = []
                        club_objects: List[Any] = []
                        try:
                            fin_layouts = find_finance_layouts(game_db_schema, info.build)
                            club_idx = s._context.club_index()
                            spans = s._context.own_club_record_spans()
                            club_balances = extract_club_balances_from_game_db(
                                game_db, club_idx, spans, fin_layouts.for_clubs(club_idx)
                            )
                            club_names_by_uid: Dict[int, str] = {}
                            try:
                                club_objects = list(s.clubs())
                                for c in club_objects:
                                    club_names_by_uid[c.uid] = (
                                        c.name or c.short_name or f"Kulüp #{c.uid}"
                                    )
                            except Exception:
                                club_objects = []
                            for cuid, bal in club_balances.items():
                                editable_clubs.append({
                                    "club_uid": cuid,
                                    "club_name": club_names_by_uid.get(cuid, f"Kulüp #{cuid}"),
                                    "balance": bal,
                                })
                            editable_clubs.sort(key=lambda item: item["club_name"].lower())
                        except Exception:
                            pass

                        managed_club_data: Optional[Dict[str, Any]] = None
                        try:
                            m_list = list(s.managed_clubs())
                            if m_list:
                                mc = m_list[0]
                                mc_bal = club_balances.get(mc.club_uid, mc.balance)
                                managed_club_data = {
                                    "club_uid": mc.club_uid,
                                    "club_name": mc.club_name,
                                    "club_short_name": mc.club_short_name,
                                    "manager_name": mc.manager_name,
                                    "balance": mc_bal,
                                    "balance_editable": mc.club_uid in club_balances,
                                }
                        except Exception:
                            # Fallback when human manager has a future-dated move causing fmsave route mismatch
                            try:
                                sum_schema = info.section_schemas.get(SAVE_SUMMARY_SECTION)
                                sum_layout = find_layout(
                                    SummaryStringsLayout, SAVE_SUMMARY_SECTION, sum_schema, info.build
                                ).layout
                                with s._context.section(SAVE_SUMMARY_SECTION) as sum_sec:
                                    s_links = _summary_links(sum_sec, sum_layout, s._context.club_index())
                                uniq_cuids = {lnk.club.uid for lnk in s_links}
                                if len(uniq_cuids) == 1:
                                    lnk0 = s_links[0]
                                    mc_bal = club_balances.get(lnk0.club.uid)
                                    managed_club_data = {
                                        "club_uid": lnk0.club.uid,
                                        "club_name": lnk0.club.name,
                                        "club_short_name": lnk0.club.short_name,
                                        "manager_name": lnk0.manager_name,
                                        "balance": mc_bal,
                                        "balance_editable": lnk0.club.uid in club_balances,
                                    }
                            except Exception:
                                managed_club_data = None

                        missing_squad_uids: Set[int] = set()
                        try:
                            club_idx_ref = s._context.club_index()
                            precs_ref = s._context.player_records()
                            p_layout_ref = find_layout(
                                PlayerRecordLayout, GAME_DB_SECTION, game_db_schema, info.build
                            ).layout
                            relevant_club_uids: Set[int] = set()
                            if managed_club_data and managed_club_data.get("club_uid") is not None:
                                relevant_club_uids.add(int(managed_club_data["club_uid"]))
                            for tr_entry in self.tracked_loans.values():
                                for k_c in ("origin_club_uid", "target_club_uid"):
                                    if tr_entry.get(k_c) is not None:
                                        relevant_club_uids.add(int(tr_entry[k_c]))

                            if relevant_club_uids and precs_ref.record_offsets:
                                search_hi = precs_ref.record_offsets[0]
                                max_sel_ref = (max(precs_ref.pindexes) + 1) if precs_ref.pindexes else None
                                sels_by_tid: Dict[int, List[int]] = {}
                                for idx_pr, r_off in enumerate(precs_ref.record_offsets):
                                    tid_v = struct.unpack_from("<I", game_db, r_off + p_layout_ref.team_id_offset)[0]
                                    if tid_v != MISSING_REFERENCE:
                                        sels_by_tid.setdefault(tid_v, []).append(precs_ref.pindexes[idx_pr] + 1)

                                arr_by_tid: Dict[int, Optional[Set[int]]] = {}

                                def _get_arr_set(tid_q: int) -> Optional[Set[int]]:
                                    if tid_q not in arr_by_tid:
                                        ts = sels_by_tid.get(tid_q, [])
                                        try:
                                            _, _, vs = locate_team_squad_array(
                                                game_db,
                                                ts,
                                                1_000_000,
                                                search_hi,
                                                team_id=tid_q,
                                                max_selector=max_sel_ref,
                                            )
                                            arr_by_tid[tid_q] = set(vs)
                                        except Exception:
                                            arr_by_tid[tid_q] = None
                                    return arr_by_tid[tid_q]

                                club_union_sels: Dict[int, Set[int]] = {}
                                for rc_uid in relevant_club_uids:
                                    c_obj = club_idx_ref.club_by_uid.get(rc_uid)
                                    if c_obj is None:
                                        continue
                                    u_sels: Set[int] = set()
                                    for t_obj in c_obj.teams:
                                        aset = _get_arr_set(t_obj.team_id)
                                        if aset is not None:
                                            u_sels |= aset
                                    club_union_sels[rc_uid] = u_sels

                                for p_obj in raw_players:
                                    p_pos = precs_ref.position_by_uid.get(p_obj.uid)
                                    if p_pos is None:
                                        continue
                                    p_sel = precs_ref.pindexes[p_pos] + 1
                                    if p_obj.team_id is not None and p_obj.club_uid in club_union_sels:
                                        t_arr = _get_arr_set(p_obj.team_id)
                                        if t_arr is not None and p_sel not in t_arr:
                                            missing_squad_uids.add(p_obj.uid)
                                    if getattr(p_obj, "on_loan", False):
                                        par_cuid = getattr(p_obj, "loan_parent_club_uid", None)
                                        if (
                                            par_cuid in club_union_sels
                                            and club_union_sels[par_cuid]
                                            and p_sel not in club_union_sels[par_cuid]
                                        ):
                                            missing_squad_uids.add(p_obj.uid)
                        except Exception:
                            missing_squad_uids = set()

                    parsed_players = []
                    players_by_uid = {}
                    clubs_set = set()
                    non_loan_team_counts: Dict[int, int] = {}

                    for p in raw_players:
                        uid = p.uid
                        name = p.name or "Bilinmeyen"
                        full_name = p.full_name or name
                        age = p.age or 0
                        club_name = p.club_name or "Kulüpsüz (Free Agent)"
                        if p.club_name:
                            clubs_set.add(p.club_name)

                        ca = p.ability.current if p.ability else 0
                        pa = (p.ability.potential or 0) if p.ability else 0
                        pa_range_code = getattr(p.ability, "potential_range_code", None)

                        # Attributes
                        attrs = p.attributes
                        attr_dict = {}
                        if attrs:
                            for attr_name in [
                                "acceleration", "aerial_reach", "aggression", "agility", "anticipation",
                                "balance", "bravery", "command_of_area", "communication", "composure",
                                "concentration", "consistency", "corners", "crossing", "decisions",
                                "determination", "dirtiness", "dribbling", "eccentricity", "finishing",
                                "first_touch", "flair", "free_kick_taking", "handling", "heading",
                                "important_matches", "injury_proneness", "jumping_reach", "kicking",
                                "leadership", "long_shots", "long_throws", "marking", "natural_fitness",
                                "off_the_ball", "one_on_ones", "pace", "passing", "penalty_taking",
                                "positioning", "punching", "reflexes", "rushing_out", "stamina",
                                "strength", "tackling", "teamwork", "technique", "throwing",
                                "versatility", "vision", "work_rate"
                            ]:
                                attr_dict[attr_name] = getattr(attrs, attr_name, 10) or 10

                        # Hidden Attributes
                        hidden = {
                            "consistency": attr_dict.get("consistency", 10),
                            "dirtiness": attr_dict.get("dirtiness", 10),
                            "important_matches": attr_dict.get("important_matches", 10),
                            "injury_proneness": attr_dict.get("injury_proneness", 10),
                            "versatility": attr_dict.get("versatility", 10)
                        }

                        # Personality
                        personality = p.personality
                        pers_dict = {
                            "adaptability": getattr(personality, "adaptability", 10) or 10,
                            "ambition": getattr(personality, "ambition", 10) or 10,
                            "controversy": getattr(personality, "controversy", 10) or 10,
                            "loyalty": getattr(personality, "loyalty", 10) or 10,
                            "pressure": getattr(personality, "pressure", 10) or 10,
                            "professionalism": getattr(personality, "professionalism", 10) or 10,
                            "sportsmanship": getattr(personality, "sportsmanship", 10) or 10,
                            "temperament": getattr(personality, "temperament", 10) or 10
                        }
                        personality_title = classify_personality(attr_dict.get("determination", 10), personality)

                        # Positions (15 positions including SW)
                        pos = p.positions
                        pos_dict = {}
                        if pos:
                            for pkey in ["gk", "sw", "dl", "dc", "dr", "wbl", "wbr", "dm", "mc", "ml", "mr", "amc", "aml", "amr", "stc"]:
                                pos_dict[pkey] = getattr(pos, pkey, 0) or 0

                        natural_positions = list(getattr(p, "natural_positions", []))
                        accomplished_positions = list(getattr(p, "accomplished_positions", []))

                        # Condition & Match Sharpness (1..100%)
                        raw_cond = getattr(p, "raw_condition", 10000) or 0
                        raw_sharp = getattr(p, "raw_match_sharpness", 10000) or 0
                        condition = max(1, min(100, round(raw_cond / 100)))
                        match_sharpness = max(1, min(100, round(raw_sharp / 100)))

                        # Active Injury & Club Live Balance
                        active_injury = injuries_by_uid.get(uid)
                        is_injured = active_injury is not None
                        c_uid = getattr(p, "club_uid", None)
                        p_club_balance = club_balances.get(c_uid) if c_uid is not None else None

                        rep = getattr(p, "reputation", None)
                        reputation_dict = {
                            "home": getattr(rep, "home", 0) if rep else 0,
                            "current": getattr(rep, "current", 0) if rep else 0,
                            "world": getattr(rep, "world", 0) if rep else 0,
                        }

                        # Contract, Squad Status, Clauses & Loan Info
                        contract = p.contract
                        wage = (getattr(contract, "wage", 0) or 0) if contract else 0
                        contract_start = getattr(contract, "start", None) if contract else None
                        contract_start_str = str(contract_start) if contract_start else "Bilinmiyor"
                        contract_end = getattr(contract, "end", None) if contract else None
                        contract_end_str = str(contract_end) if contract_end else "Bilinmiyor"

                        ss_obj = getattr(contract, "squad_status", None) if contract else None
                        squad_status = getattr(ss_obj, "raw", None) if ss_obj is not None else None
                        squad_status_label = (
                            SQUAD_STATUS_LABELS_TR.get(squad_status, f"Statü #{squad_status}")
                            if squad_status is not None
                            else None
                        )

                        ct_obj = getattr(contract, "kind", None) if contract else None
                        contract_type = getattr(ct_obj, "raw", None) if ct_obj is not None else None
                        contract_type_label = (
                            CONTRACT_TYPE_LABELS_TR.get(contract_type, f"Tür #{contract_type}")
                            if contract_type is not None
                            else None
                        )

                        clauses_list: List[Dict[str, Any]] = []
                        if contract and getattr(contract, "clauses", None):
                            for cl_idx, cl in enumerate(contract.clauses):
                                k_raw = getattr(getattr(cl, "kind", None), "raw", None)
                                if k_raw is None:
                                    continue
                                clauses_list.append({
                                    "index": cl_idx,
                                    "kind": k_raw,
                                    "kind_label": CLAUSE_KIND_LABELS_TR.get(k_raw, f"Madde #{k_raw}"),
                                    "value": cl.value,
                                    "parameter": cl.parameter,
                                })

                        has_editable_contract = bool(
                            contract and contract.chain and any(ce.has_terms for ce in contract.chain)
                        )

                        is_on_loan = bool(getattr(p, "on_loan", False))
                        p_team_id = getattr(p, "team_id", None)
                        if p_team_id is not None and not is_on_loan:
                            non_loan_team_counts[p_team_id] = non_loan_team_counts.get(p_team_id, 0) + 1

                        loan_info = None
                        if is_on_loan:
                            l_start = getattr(p, "loan_start", None)
                            l_end = getattr(p, "loan_end", None)
                            loan_wage_val = wage
                            if contract and getattr(contract, "chain", None):
                                loan_entries = [
                                    ce for ce in contract.chain
                                    if ce.club_uid == c_uid and not ce.has_terms and getattr(ce, "wage", None) is not None
                                ]
                                if loan_entries:
                                    loan_wage_val = int(loan_entries[-1].wage or 0)
                            loan_info = {
                                "parent_club_uid": getattr(p, "loan_parent_club_uid", None),
                                "parent_club_name": getattr(p, "loan_parent_club_name", None),
                                "loan_start": str(l_start) if l_start else None,
                                "loan_end": str(l_end) if l_end else None,
                                "loan_wage": loan_wage_val,
                            }

                        transfer_val = getattr(p, "transfer_value", None)
                        transfer_val_str = f"€{transfer_val:,.0f}" if transfer_val else "Bilinmiyor"

                        # Calculate Role Ratings
                        roles = calculate_player_roles(attrs, pos)
                        best_role = roles[0] if roles else None

                        # Calculate Projected Ability & Attributes
                        projected = calculate_projected_ability(age, ca, pa, personality, attrs)

                        # Calculate Radar Dimensions
                        radar = calculate_radar_scores(attrs)

                        player_data = {
                            "uid": uid,
                            "name": name,
                            "full_name": full_name,
                            "age": age,
                            "club_name": club_name,
                            "_search_text": normalize_search_text(f"{name} {full_name} {club_name}"),
                            "_club_search": normalize_search_text(club_name),
                            "club_uid": c_uid,
                            "team_id": p_team_id,
                            "club_balance": p_club_balance,
                            "nation_id": getattr(p, "nation_id", None),
                            "height_cm": getattr(p, "height_cm", None),
                            "left_foot": getattr(p, "left_foot", 10),
                            "right_foot": getattr(p, "right_foot", 10),
                            "ca": ca,
                            "pa": pa,
                            "pa_range_code": pa_range_code,
                            "ca_pa_gap": max(0, (pa or 0) - (ca or 0)),
                            "condition": condition,
                            "match_sharpness": match_sharpness,
                            "is_injured": is_injured,
                            "active_injury": active_injury,
                            "reputation": reputation_dict,
                            "wage": wage,
                            "contract_start": contract_start_str,
                            "contract_end": contract_end_str,
                            "squad_status": squad_status,
                            "squad_status_label": squad_status_label,
                            "contract_type": contract_type,
                            "contract_type_label": contract_type_label,
                            "clauses": clauses_list,
                            "has_editable_contract": has_editable_contract,
                            "on_loan": is_on_loan,
                            "loan_info": loan_info,
                            "needs_squad_repair": (uid in missing_squad_uids),
                            "transfer_value": transfer_val,
                            "transfer_value_display": transfer_val_str,
                            "attributes": attr_dict,
                            "hidden": hidden,
                            "personality": pers_dict,
                            "personality_title": personality_title,
                            "positions": pos_dict,
                            "natural_positions": natural_positions,
                            "accomplished_positions": accomplished_positions,
                            "roles": roles,
                            "best_role": best_role,
                            "projected": projected,
                            "radar": radar
                        }

                        parsed_players.append(player_data)
                        players_by_uid[uid] = player_data

                    transferable_clubs: List[Dict[str, Any]] = []
                    for c in club_objects:
                        c_teams = getattr(c, "teams", ())
                        prim_tid = next((t.team_id for t in c_teams if not t.is_affiliate), None)
                        if prim_tid is None:
                            continue
                        p_cnt = non_loan_team_counts.get(prim_tid, 0)
                        if p_cnt < 2:
                            continue
                        transferable_clubs.append({
                            "club_uid": c.uid,
                            "club_name": c.name or c.short_name or f"Kulüp #{c.uid}",
                            "short_name": c.short_name or c.name or "",
                            "team_id": prim_tid,
                            "player_count": p_cnt,
                            "balance": club_balances.get(c.uid),
                        })
                    transferable_clubs.sort(key=lambda item: item["club_name"].lower())

                    self.players = parsed_players
                    self.players_by_uid = players_by_uid
                    self.clubs = sorted(list(clubs_set))
                    self.managed_club = managed_club_data
                    self.club_balances = club_balances
                    self.editable_clubs = editable_clubs
                    self.transferable_clubs = transferable_clubs
                    self.missing_squad_uids = missing_squad_uids
                    self.current_save_path = file_path
                    self.last_loaded_mtime = os.path.getmtime(file_path)

                    elapsed = round(time.time() - start_time, 2)
                    game_date_str = str(info.game_date) if hasattr(info, "game_date") else "Bilinmiyor"
                    total_injured = sum(1 for p in parsed_players if p["is_injured"])

                    self.current_save_info = {
                        "file_name": os.path.basename(file_path),
                        "file_path": file_path,
                        "game": info.game,
                        "build": info.build,
                        "game_date": game_date_str,
                        "default_loan_end": default_loan_end(info.game_date).isoformat() if info.game_date else None,
                        "total_players": len(parsed_players),
                        "total_clubs": len(clubs_set),
                        "total_injured": total_injured,
                        "managed_club": managed_club_data,
                        "loaded_in_seconds": elapsed,
                        "last_modified": datetime.fromtimestamp(self.last_loaded_mtime).strftime("%d.%m.%Y %H:%M:%S"),
                        "mtime": self.last_loaded_mtime
                    }

                    return self.current_save_info

            except Exception as exc:
                self.load_error = f"{os.path.basename(file_path)} yüklenemedi. {exc}"
                raise
            finally:
                self.is_loading = False

    def start_auto_watch(self, check_interval: float = 3.0):
        """Starts background watcher to detect when the active save file or a newer rolling save is written (e.g. Cmd+S in game)."""
        if self._watch_thread and self._watch_thread.is_alive():
            return

        self.auto_watch_enabled = True
        self._stop_watch_event.clear()

        def _watcher():
            while not self._stop_watch_event.is_set():
                if not self.is_loading and self.current_save_path:
                    if self._lock.acquire(blocking=False):
                        try:
                            target_path = None
                            # Check if active save or any save in directories was modified after last load
                            saves = self.list_available_saves()
                            if saves and saves[0]["mtime"] > self.last_loaded_mtime + 1.0:
                                target_path = saves[0]["file_path"]
                            elif os.path.exists(self.current_save_path):
                                current_mtime = os.path.getmtime(self.current_save_path)
                                if current_mtime > self.last_loaded_mtime + 1.0:
                                    target_path = self.current_save_path

                            if target_path and os.path.exists(target_path):
                                # Wait for FM to finish writing the save file
                                size1 = os.path.getsize(target_path)
                                time.sleep(1.2)
                                size2 = os.path.getsize(target_path)
                                if size1 == size2 and size2 > 0:
                                    print(f"[AutoWatch] Yeni kayıt algılandı! Yeniden yükleniyor: {target_path}")
                                    self.load_save(target_path)
                        except Exception as e:
                            print(f"[AutoWatch] Hata: {e}")
                        finally:
                            self._lock.release()
                time.sleep(check_interval)

        self._watch_thread = threading.Thread(target=_watcher, daemon=True)
        self._watch_thread.start()

    def stop_auto_watch(self):
        """Stops background watcher."""
        self.auto_watch_enabled = False
        self._stop_watch_event.set()
