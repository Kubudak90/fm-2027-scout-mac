# -*- coding: utf-8 -*-
"""
Football Manager Save Reader & Manager
Integrates fmsave to parse .fm save files with high-speed indexing
"""
import glob
import json
import os
import threading
import time
import unicodedata
import warnings
from datetime import datetime
from typing import Dict, List, Any, Optional

import fmsave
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
    UPLOAD_DIR = os.path.expanduser("~/.fm2027_scout_uploads")

    SEARCH_DIRECTORIES = [
        os.path.expanduser("~/Library/Application Support/Sports Interactive/Football Manager 27/games"),
        os.path.expanduser("~/Library/Application Support/Sports Interactive/Football Manager 26/games"),
        os.path.expanduser("~/Documents/Sports Interactive/Football Manager 27/games"),
        os.path.expanduser("~/Documents/Sports Interactive/Football Manager 26/games"),
        os.path.expanduser("~/.fm2027_scout_uploads"),
    ]

    def __init__(self):
        self.current_save_path: Optional[str] = None
        self.current_save_info: Optional[Dict[str, Any]] = None
        self.players: List[Dict[str, Any]] = []
        self.players_by_uid: Dict[int, Dict[str, Any]] = {}
        self.clubs: List[str] = []
        self.last_loaded_mtime: float = 0.0
        self.is_loading: bool = False
        self.auto_watch_enabled: bool = False
        self.custom_files: List[str] = []
        self.custom_directories: List[str] = []
        self._watch_thread: Optional[threading.Thread] = None
        self._stop_watch_event = threading.Event()
        self._load_config()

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

        self.is_loading = True
        start_time = time.time()

        try:
            with fmsave.open(file_path, strict=False) as s:
                info = s.info
                raw_players = s.players()

                parsed_players = []
                players_by_uid = {}
                clubs_set = set()

                for p in raw_players:
                    uid = p.uid
                    name = p.name or "Bilinmeyen"
                    full_name = p.full_name or name
                    age = p.age or 0
                    club_name = p.club_name or "Kulüpsüz (Free Agent)"
                    if p.club_name:
                        clubs_set.add(p.club_name)

                    ca = p.ability.current if p.ability else 0
                    pa = p.ability.potential if p.ability else 0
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

                    # Positions
                    pos = p.positions
                    pos_dict = {}
                    if pos:
                        for pkey in ["gk", "dl", "dc", "dr", "wbl", "wbr", "dm", "mc", "ml", "mr", "amc", "aml", "amr", "stc"]:
                            pos_dict[pkey] = getattr(pos, pkey, 0) or 0

                    natural_positions = list(getattr(p, "natural_positions", []))
                    accomplished_positions = list(getattr(p, "accomplished_positions", []))

                    # Contract & Transfer
                    contract = p.contract
                    wage = getattr(contract, "wage", 0) if contract else 0
                    contract_end = getattr(contract, "end", None)
                    contract_end_str = str(contract_end) if contract_end else "Bilinmiyor"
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
                        "club_uid": getattr(p, "club_uid", None),
                        "nation_id": getattr(p, "nation_id", None),
                        "height_cm": getattr(p, "height_cm", None),
                        "left_foot": getattr(p, "left_foot", 10),
                        "right_foot": getattr(p, "right_foot", 10),
                        "ca": ca,
                        "pa": pa,
                        "pa_range_code": pa_range_code,
                        "ca_pa_gap": max(0, (pa or 0) - (ca or 0)),
                        "wage": wage,
                        "contract_end": contract_end_str,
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

                self.players = parsed_players
                self.players_by_uid = players_by_uid
                self.clubs = sorted(list(clubs_set))
                self.current_save_path = file_path
                self.last_loaded_mtime = os.path.getmtime(file_path)

                elapsed = round(time.time() - start_time, 2)
                game_date_str = str(info.game_date) if hasattr(info, "game_date") else "Bilinmiyor"

                self.current_save_info = {
                    "file_name": os.path.basename(file_path),
                    "file_path": file_path,
                    "game": info.game,
                    "build": info.build,
                    "game_date": game_date_str,
                    "total_players": len(parsed_players),
                    "total_clubs": len(clubs_set),
                    "loaded_in_seconds": elapsed,
                    "last_modified": datetime.fromtimestamp(self.last_loaded_mtime).strftime("%d.%m.%Y %H:%M:%S"),
                    "mtime": self.last_loaded_mtime
                }

                return self.current_save_info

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
                time.sleep(check_interval)

        self._watch_thread = threading.Thread(target=_watcher, daemon=True)
        self._watch_thread.start()

    def stop_auto_watch(self):
        """Stops background watcher."""
        self.auto_watch_enabled = False
        self._stop_watch_event.set()
