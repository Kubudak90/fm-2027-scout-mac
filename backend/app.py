# -*- coding: utf-8 -*-
"""
FM Scout macOS - FastAPI Application
Provides REST API for live memory inspection, save file parsing, scouting, and filtering
"""
import os
import subprocess
from datetime import datetime
from typing import Optional, List, Dict, Any, Literal
from fastapi import FastAPI, HTTPException, Query, Body, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse
from pydantic import BaseModel

from backend.save_reader import SaveManager, normalize_search_text
from backend.save_editor import apply_save_edits
from backend.memory_reader import MacMemoryReader
from backend.scout_engine import build_player_projection_views

app = FastAPI(title="FM 2027 Scout Mac", version="1.3.3")

# Enable CORS for local dev servers
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

save_mgr = SaveManager()
mem_reader = MacMemoryReader()


class LoadSaveRequest(BaseModel):
    file_path: Optional[str] = None


class AutoWatchRequest(BaseModel):
    enabled: bool


class SearchRequest(BaseModel):
    query: Optional[str] = None
    club: Optional[str] = None
    min_age: Optional[int] = 14
    max_age: Optional[int] = 45
    min_ca: Optional[int] = 0
    max_ca: Optional[int] = 200
    min_pa: Optional[int] = 0
    max_pa: Optional[int] = 200
    min_projected_ca: Optional[int] = 0
    position: Optional[str] = None  # e.g. 'ST', 'AMC', 'MC', 'DC', 'GK'
    role: Optional[str] = None      # e.g. 'Advanced Forward'
    min_role_rating: Optional[float] = None
    min_consistency: Optional[int] = None
    max_injury_proneness: Optional[int] = None
    min_important_matches: Optional[int] = None
    min_professionalism: Optional[int] = None
    injured_only: Optional[bool] = False
    preset: Optional[str] = None    # 'wonderkids', 'bargains', 'iron_men', 'big_match', 'injured'
    uids: Optional[List[int]] = None  # For shortlist filtering across all players
    sort_by: Optional[str] = "pa"   # 'pa', 'ca', 'projected_ca', 'role_rating', 'age', 'value', 'name'
    sort_desc: Optional[bool] = True
    page: Optional[int] = 1
    page_size: Optional[int] = 50


class PlayerEditRequest(BaseModel):
    ca: Optional[int] = None
    pa: Optional[int] = None
    condition: Optional[int] = None
    match_sharpness: Optional[int] = None
    left_foot: Optional[int] = None
    right_foot: Optional[int] = None
    attributes: Optional[Dict[str, int]] = None
    hidden: Optional[Dict[str, int]] = None
    positions: Optional[Dict[str, int]] = None
    personality: Optional[Dict[str, int]] = None
    reputation: Optional[Dict[str, int]] = None
    wage: Optional[int] = None
    contract_start: Optional[str] = None
    contract_end: Optional[str] = None
    squad_status: Optional[int] = None
    contract_type: Optional[int] = None
    clauses: Optional[List[Dict[str, Any]]] = None
    loan_end: Optional[str] = None
    loan_wage: Optional[int] = None
    recall_loan: Optional[bool] = False
    heal_injury: Optional[bool] = False
    club_uid: Optional[int] = None
    club_balance: Optional[int] = None
    save_mode: str = "edited_copy"  # 'edited_copy' | 'overwrite_backup'


class ClubBalanceEditRequest(BaseModel):
    balance: int
    save_mode: str = "edited_copy"  # 'edited_copy' | 'overwrite_backup'


class TransferPlayerRequest(BaseModel):
    mode: Literal["permanent", "swap", "editor_loan", "loan", "recall"] = "permanent"  # 'permanent' | 'swap' | 'editor_loan' | 'loan' | 'recall'
    target_club_uid: int
    swap_player_uid: Optional[int] = None
    transfer_fee: int = 0
    wage: Optional[int] = None
    contract_end: Optional[str] = None
    squad_status: Optional[int] = None
    loan_return_date: Optional[str] = None
    save_mode: str = "edited_copy"  # 'edited_copy' | 'overwrite_backup'


class RecallLoansRequest(BaseModel):
    player_uids: List[int]
    instant: bool = True
    save_mode: str = "edited_copy"  # 'edited_copy' | 'overwrite_backup'


class SquadRepairRequest(BaseModel):
    player_uids: List[int]
    save_mode: str = "edited_copy"  # 'edited_copy' | 'overwrite_backup'


@app.on_event("startup")
def startup_event():
    """Auto-load newest save file on startup in background thread."""
    import threading
    def _load():
        saves = save_mgr.list_available_saves()
        if saves:
            newest = saves[0]
            try:
                print(f"[Startup] En son kayıt dosyası otomatik yükleniyor: {newest['file_name']}")
                save_mgr.load_save(newest["file_path"])
                save_mgr.start_auto_watch()
            except Exception as e:
                print(f"[Startup] Otomatik yükleme hatası: {e}")
    threading.Thread(target=_load, daemon=True).start()


@app.get("/api/status")
def get_status():
    """Returns application status, active save info, and memory reader status."""
    mem_status = mem_reader.attempt_connect()
    return {
        "version": "1.3.3",
        "editor_enabled": True,
        "save_loaded": bool(save_mgr.current_save_path),
        "is_loading": save_mgr.is_loading,
        "load_error": save_mgr.load_error,
        "last_loaded_mtime": save_mgr.last_loaded_mtime,
        "save_info": save_mgr.current_save_info,
        "managed_club": save_mgr.managed_club,
        "tracked_loans_count": len(save_mgr.tracked_loans),
        "total_players": len(save_mgr.players),
        "auto_watch": save_mgr.auto_watch_enabled,
        "memory_status": mem_status
    }


@app.get("/api/saves")
def list_saves():
    """Discovers and lists all available FM save files on macOS."""
    saves = save_mgr.list_available_saves()
    return {
        "saves": saves,
        "current_path": save_mgr.current_save_path
    }


@app.post("/api/saves/load")
def load_save(req: LoadSaveRequest):
    """Loads a specific or newest FM save file."""
    path = req.file_path
    if not path:
        saves = save_mgr.list_available_saves()
        if not saves:
            raise HTTPException(status_code=404, detail="macOS üzerinde herhangi bir FM kayıt dosyası (.fm) bulunamadı.")
        path = saves[0]["file_path"]
    else:
        path = os.path.abspath(os.path.expanduser(path.strip()))

    try:
        if os.path.isdir(path):
            save_mgr.register_custom_directory(path)
            saves = save_mgr.list_available_saves()
            dir_saves = [s for s in saves if s.get("folder_path") == path]
            if not dir_saves:
                raise HTTPException(status_code=404, detail=f"Seçilen klasörde .fm kayıt dosyası bulunamadı: {path}")
            path = dir_saves[0]["file_path"]

        save_mgr.register_custom_file(path)
        info = save_mgr.load_save(path)
        return {
            "success": True,
            "message": f"{info['file_name']} başarıyla yüklendi.",
            "info": info
        }
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Kayıt dosyası yüklenemedi: {str(e)}")


@app.post("/api/saves/browse-file")
def browse_save_file():
    """Opens native macOS Finder dialog to pick a .fm save file and loads it immediately."""
    script = (
        'POSIX path of (choose file with prompt "Football Manager Kayıt Dosyası (.fm) Seçin:")'
    )
    try:
        proc = subprocess.run(
            ["osascript", "-e", script],
            capture_output=True,
            text=True,
            timeout=120,
        )
        if proc.returncode != 0:
            return {"success": False, "cancelled": True, "message": "Dosya seçimi iptal edildi."}
        chosen_path = proc.stdout.strip()
        if not chosen_path or not os.path.exists(chosen_path):
            return {"success": False, "cancelled": True, "message": "Geçerli bir dosya seçilmedi."}

        save_mgr.register_custom_file(chosen_path)
        info = save_mgr.load_save(chosen_path)
        return {
            "success": True,
            "cancelled": False,
            "file_path": chosen_path,
            "message": f"{info['file_name']} başarıyla yüklendi.",
            "info": info,
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Dosya seçici hatası: {str(e)}")


@app.post("/api/saves/browse-folder")
def browse_save_folder():
    """Opens native macOS Finder dialog to pick a folder containing .fm save files."""
    script = (
        'POSIX path of (choose folder with prompt "FM Kayıt Dosyalarının (.fm) Bulunduğu Klasörü Seçin:")'
    )
    try:
        proc = subprocess.run(
            ["osascript", "-e", script],
            capture_output=True,
            text=True,
            timeout=120,
        )
        if proc.returncode != 0:
            return {"success": False, "cancelled": True, "message": "Klasör seçimi iptal edildi."}
        chosen_dir = proc.stdout.strip()
        if not chosen_dir or not os.path.isdir(chosen_dir):
            return {"success": False, "cancelled": True, "message": "Geçerli bir klasör seçilmedi."}

        save_mgr.register_custom_directory(chosen_dir)
        saves = save_mgr.list_available_saves()
        return {
            "success": True,
            "cancelled": False,
            "folder_path": chosen_dir,
            "saves": saves,
            "message": f"Klasör eklendi: {chosen_dir}",
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Klasör seçici hatası: {str(e)}")


@app.post("/api/saves/upload")
async def upload_save_file(request: Request, filename: str = Query("uploaded_save.fm")):
    """Receives a dragged/selected .fm file from browser, stores it locally, and loads it."""
    try:
        safe_name = os.path.basename(filename).strip() or "uploaded_save.fm"
        if not safe_name.lower().endswith(".fm"):
            safe_name += ".fm"
        os.makedirs(save_mgr.UPLOAD_DIR, exist_ok=True)
        dest_path = os.path.join(save_mgr.UPLOAD_DIR, safe_name)

        body = await request.body()
        if not body:
            raise HTTPException(status_code=400, detail="Dosya içeriği boş.")
        with open(dest_path, "wb") as f:
            f.write(body)

        save_mgr.register_custom_file(dest_path)
        info = save_mgr.load_save(dest_path)
        return {
            "success": True,
            "file_path": dest_path,
            "message": f"{info['file_name']} yüklendi ve çözümlendi.",
            "info": info,
        }
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Kayıt dosyası yüklenemedi: {str(e)}")


@app.post("/api/saves/auto-watch")
def toggle_auto_watch(req: AutoWatchRequest):
    """Enables or disables auto-reloading when save file is overwritten."""
    if req.enabled:
        save_mgr.start_auto_watch()
    else:
        save_mgr.stop_auto_watch()
    return {"auto_watch": save_mgr.auto_watch_enabled}


@app.get("/api/memory/status")
def check_memory():
    """Checks live process attachment status."""
    return mem_reader.attempt_connect()


@app.get("/api/clubs")
def get_clubs():
    """Returns unique club names for autocomplete."""
    return {"clubs": save_mgr.clubs}


@app.get("/api/clubs/finances")
def get_clubs_finances():
    """Returns managed club info and clubs with editable live balances."""
    return {
        "managed_club": save_mgr.managed_club,
        "editable_clubs": save_mgr.editable_clubs,
    }


@app.get("/api/clubs/transferable")
def get_transferable_clubs():
    """Returns clubs eligible as destination or source for transfers, swaps, and editor-loans."""
    return {
        "managed_club": save_mgr.managed_club,
        "clubs": save_mgr.transferable_clubs,
    }


@app.get("/api/clubs/{club_uid}/squad")
def get_club_squad_for_swap(club_uid: int):
    """Returns non-loaned contracted players at a club for 1-to-1 swap selection."""
    squad = [
        {
            "uid": p["uid"],
            "name": p["name"],
            "age": p["age"],
            "ca": p["ca"],
            "pa": p["pa"],
            "natural_positions": p["natural_positions"],
            "wage": p.get("wage", 0),
        }
        for p in save_mgr.players
        if p.get("club_uid") == club_uid and not p.get("on_loan") and p.get("has_editable_contract")
    ]
    squad.sort(key=lambda item: (item["ca"] or 0), reverse=True)
    return {"club_uid": club_uid, "players": squad}


@app.post("/api/players/search")
def search_players(req: SearchRequest):
    """Searches and filters indexed players with rapid response."""
    if not save_mgr.players:
        return {"total": 0, "page": 1, "page_size": req.page_size, "total_pages": 1, "players": []}

    results = save_mgr.players

    # Shortlist UIDs filter (across full database)
    if req.uids is not None:
        uid_set = set(req.uids)
        results = [p for p in results if p["uid"] in uid_set]

    # Presets
    if req.preset == "wonderkids":
        results = [p for p in results if p["age"] <= 21 and (p["pa"] or 0) >= 160]
    elif req.preset == "bargains":
        results = [p for p in results if (p["pa"] or 0) >= 140 and (p["transfer_value"] or 0) < 5000000]
    elif req.preset == "iron_men":
        results = [p for p in results if p["hidden"]["injury_proneness"] <= 7 and p["hidden"]["consistency"] >= 14]
    elif req.preset == "big_match":
        results = [p for p in results if p["hidden"]["important_matches"] >= 15 and p["hidden"]["consistency"] >= 13]
    elif req.preset == "free_agents":
        results = [p for p in results if "free agent" in p["club_name"].lower() or "kulüpsüz" in p["club_name"].lower()]
    elif req.preset == "injured":
        results = [p for p in results if p.get("is_injured")]
    elif req.preset == "on_loan":
        results = [p for p in results if p.get("on_loan")]

    if req.injured_only:
        results = [p for p in results if p.get("is_injured")]

    # Query text search (accent & Turkish insensitive)
    if req.query:
        q = normalize_search_text(req.query)
        if q:
            results = [
                p for p in results
                if q in p.get("_search_text", "")
            ]

    # Club filter (accent & Turkish insensitive)
    if req.club:
        c_filter = normalize_search_text(req.club)
        if c_filter:
            results = [p for p in results if c_filter in p.get("_club_search", "")]

    # Age filter
    if req.min_age is not None:
        results = [p for p in results if p["age"] >= req.min_age]
    if req.max_age is not None:
        results = [p for p in results if p["age"] <= req.max_age]

    # CA / PA filter
    if req.min_ca is not None:
        results = [p for p in results if (p["ca"] or 0) >= req.min_ca]
    if req.max_ca is not None:
        results = [p for p in results if (p["ca"] or 0) <= req.max_ca]
    if req.min_pa is not None:
        results = [p for p in results if (p["pa"] or 0) >= req.min_pa]
    if req.max_pa is not None:
        results = [p for p in results if (p["pa"] or 0) <= req.max_pa]

    # Projected CA filter
    if req.min_projected_ca:
        results = [p for p in results if p["projected"]["projected_ca"] >= req.min_projected_ca]

    # Position filter
    if req.position:
        pos_key = req.position.lower().strip()
        pos_map = {
            "st": "stc", "forvet": "stc", "cf": "stc",
            "lw": "aml", "sol kanat": "aml",
            "rw": "amr", "sağ kanat": "amr",
            "cam": "amc", "amc": "amc",
            "cm": "mc", "mc": "mc", "orta saha": "mc",
            "dm": "dm", "ön libero": "dm",
            "lb": "dl", "dl": "dl", "sol bek": "dl",
            "rb": "dr", "dr": "dr", "sağ bek": "dr",
            "cb": "dc", "dc": "dc", "stoper": "dc",
            "gk": "gk", "kaleci": "gk"
        }
        mapped_key = pos_map.get(pos_key, pos_key)
        results = [p for p in results if p["positions"].get(mapped_key, 0) >= 12]

    # Hidden attributes filter
    if req.min_consistency is not None:
        results = [p for p in results if p["hidden"]["consistency"] >= req.min_consistency]
    if req.max_injury_proneness is not None:
        results = [p for p in results if p["hidden"]["injury_proneness"] <= req.max_injury_proneness]
    if req.min_important_matches is not None:
        results = [p for p in results if p["hidden"]["important_matches"] >= req.min_important_matches]
    if req.min_professionalism is not None:
        results = [p for p in results if p["personality"]["professionalism"] >= req.min_professionalism]

    # Role filter
    active_role_query = req.role.lower().strip() if req.role else ""

    def get_matched_role(player_obj: Dict[str, Any]) -> Optional[Dict[str, Any]]:
        if not active_role_query:
            return player_obj.get("best_role")
        for r in player_obj["roles"]:
            if active_role_query in r["role"].lower():
                return r
        return player_obj.get("best_role")

    if active_role_query:
        min_r_score = req.min_role_rating if req.min_role_rating is not None else 70.0
        results = [
            p for p in results
            if any(r["rating"] >= min_r_score for r in p["roles"] if active_role_query in r["role"].lower())
        ]

    # Sorting
    sort_key = req.sort_by or "pa"
    desc = req.sort_desc if req.sort_desc is not None else True

    if sort_key == "pa":
        results.sort(key=lambda p: (p["pa"] or 0), reverse=desc)
    elif sort_key == "ca":
        results.sort(key=lambda p: (p["ca"] or 0), reverse=desc)
    elif sort_key == "projected_ca":
        results.sort(key=lambda p: (p["projected"]["projected_ca"] or 0), reverse=desc)
    elif sort_key == "age":
        results.sort(key=lambda p: p["age"], reverse=desc)
    elif sort_key == "role_rating":
        results.sort(
            key=lambda p: ((get_matched_role(p) or {}).get("rating", 0)),
            reverse=desc
        )
    elif sort_key == "value":
        results.sort(key=lambda p: (p["transfer_value"] or 0), reverse=desc)
    elif sort_key == "consistency":
        results.sort(key=lambda p: p["hidden"]["consistency"], reverse=desc)
    elif sort_key == "name":
        results.sort(key=lambda p: p["name"].lower(), reverse=desc)

    total_count = len(results)

    # Pagination
    page = max(1, req.page or 1)
    page_size = max(10, min(200, req.page_size or 50))
    start_idx = (page - 1) * page_size
    end_idx = start_idx + page_size

    paged_results = results[start_idx:end_idx]

    # Strip full raw attributes from list response for speed & low bandwidth
    compact_players = []
    for p in paged_results:
        compact_players.append({
            "uid": p["uid"],
            "name": p["name"],
            "age": p["age"],
            "club_name": p["club_name"],
            "ca": p["ca"],
            "pa": p["pa"],
            "ca_pa_gap": p["ca_pa_gap"],
            "condition": p.get("condition", 100),
            "match_sharpness": p.get("match_sharpness", 100),
            "is_injured": p.get("is_injured", False),
            "active_injury": p.get("active_injury"),
            "on_loan": p.get("on_loan", False),
            "loan_info": p.get("loan_info"),
            "needs_squad_repair": p.get("needs_squad_repair", False),
            "squad_status_label": p.get("squad_status_label"),
            "projected": p["projected"],
            "best_role": get_matched_role(p),
            "personality_title": p["personality_title"],
            "hidden": p["hidden"],
            "transfer_value_display": p["transfer_value_display"],
            "wage": p["wage"],
            "contract_end": p["contract_end"],
            "positions": p["positions"],
            "natural_positions": p["natural_positions"]
        })

    return {
        "total": total_count,
        "page": page,
        "page_size": page_size,
        "total_pages": max(1, (total_count + page_size - 1) // page_size),
        "players": compact_players
    }


@app.get("/api/players/{uid}")
def get_player_detail(uid: int):
    """Returns full details, all role ratings, radar charts, raw attributes, and potential projections for a single player."""
    player = save_mgr.players_by_uid.get(uid)
    if not player:
        raise HTTPException(status_code=404, detail="Oyuncu bulunamadı.")
    return {
        **player,
        "projection_views": build_player_projection_views(player)
    }


@app.post("/api/editor/player/{uid}")
def edit_player_in_save(uid: int, req: PlayerEditRequest):
    """Patches player attributes, CA/PA, injury, contract, and/or club balance inside the active .fm save file."""
    if not save_mgr.current_save_path or not os.path.exists(save_mgr.current_save_path):
        raise HTTPException(status_code=400, detail="Aktif bir kayıt dosyası (.fm) yüklü değil.")

    player = save_mgr.players_by_uid.get(uid)
    if not player:
        raise HTTPException(status_code=404, detail="Oyuncu bulunamadı.")

    save_mode = req.save_mode if req.save_mode in ("edited_copy", "overwrite_backup") else "edited_copy"

    player_edits: Dict[str, Any] = {}
    for field_name in (
        "ca", "pa", "condition", "match_sharpness", "left_foot", "right_foot",
        "attributes", "hidden", "positions", "personality", "reputation",
        "wage", "contract_start", "contract_end", "squad_status", "contract_type",
        "clauses", "loan_end", "loan_wage", "recall_loan", "heal_injury"
    ):
        val = getattr(req, field_name, None)
        if val is not None:
            player_edits[field_name] = val

    target_club_uid = req.club_uid if req.club_uid is not None else player.get("club_uid")

    try:
        with save_mgr._lock:
            res = apply_save_edits(
                save_mgr.current_save_path,
                player_uid=uid,
                player_edits=player_edits,
                club_uid=target_club_uid if req.club_balance is not None else None,
                club_balance=req.club_balance,
                save_mode=save_mode,
            )
            if res["changed"]:
                save_mgr.register_custom_file(res["output_path"])
                info = save_mgr.load_save(res["output_path"])
            else:
                info = save_mgr.current_save_info

            updated_player = save_mgr.players_by_uid.get(uid)
            player_payload = (
                {**updated_player, "projection_views": build_player_projection_views(updated_player)}
                if updated_player
                else None
            )

        return {
            "success": True,
            "changed": res["changed"],
            "applied_changes": res["applied_changes"],
            "output_path": res["output_path"],
            "output_file_name": os.path.basename(res["output_path"]),
            "backup_path": res.get("backup_path"),
            "elapsed_seconds": res["elapsed_seconds"],
            "save_info": info,
            "managed_club": save_mgr.managed_club,
            "player": player_payload,
        }
    except ValueError as ve:
        raise HTTPException(status_code=400, detail=str(ve))
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Kayıt dosyası düzenlenirken hata oluştu: {str(e)}")


@app.post("/api/editor/club/{club_uid}")
def edit_club_balance_in_save(club_uid: int, req: ClubBalanceEditRequest):
    """Patches a club's live Overall Balance inside the active .fm save file."""
    if not save_mgr.current_save_path or not os.path.exists(save_mgr.current_save_path):
        raise HTTPException(status_code=400, detail="Aktif bir kayıt dosyası (.fm) yüklü değil.")

    save_mode = req.save_mode if req.save_mode in ("edited_copy", "overwrite_backup") else "edited_copy"

    try:
        with save_mgr._lock:
            res = apply_save_edits(
                save_mgr.current_save_path,
                club_uid=club_uid,
                club_balance=req.balance,
                save_mode=save_mode,
            )
            if res["changed"]:
                save_mgr.register_custom_file(res["output_path"])
                info = save_mgr.load_save(res["output_path"])
            else:
                info = save_mgr.current_save_info

        return {
            "success": True,
            "changed": res["changed"],
            "applied_changes": res["applied_changes"],
            "output_path": res["output_path"],
            "output_file_name": os.path.basename(res["output_path"]),
            "backup_path": res.get("backup_path"),
            "elapsed_seconds": res["elapsed_seconds"],
            "save_info": info,
            "managed_club": save_mgr.managed_club,
            "editable_clubs": save_mgr.editable_clubs,
        }
    except ValueError as ve:
        raise HTTPException(status_code=400, detail=str(ve))
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Kulüp bütçesi düzenlenirken hata oluştu: {str(e)}")


@app.post("/api/editor/transfer/{uid}")
def transfer_player_in_save(uid: int, req: TransferPlayerRequest):
    """Transfers, swaps, or sends a player on a tracked development loan inside the active .fm save file."""
    if not save_mgr.current_save_path or not os.path.exists(save_mgr.current_save_path):
        raise HTTPException(status_code=400, detail="Aktif bir kayıt dosyası (.fm) yüklü değil.")

    player = save_mgr.players_by_uid.get(uid)
    if not player:
        raise HTTPException(status_code=404, detail="Oyuncu bulunamadı.")

    mode = req.mode
    is_loan_mode = mode in ("editor_loan", "loan")
    save_mode = req.save_mode if req.save_mode in ("edited_copy", "overwrite_backup") else "edited_copy"

    swap_player = None
    if mode == "swap":
        if not req.swap_player_uid:
            raise HTTPException(status_code=400, detail="Takas için hedef kulüpten bir oyuncu seçmelisiniz.")
        swap_player = save_mgr.players_by_uid.get(req.swap_player_uid)
        if not swap_player:
            raise HTTPException(status_code=404, detail="Takas edilecek hedef oyuncu bulunamadı.")

    transfer_item: Dict[str, Any] = {
        "mode": mode,
        "player_uid": uid,
        "player_name": player["name"],
        "target_club_uid": req.target_club_uid,
        "transfer_fee": max(0, req.transfer_fee or 0),
        "wage": req.wage,
        "contract_end": None if is_loan_mode else req.contract_end,
        "loan_end": req.loan_return_date if is_loan_mode else None,
        "planned_return_date": req.loan_return_date if is_loan_mode else None,
        "squad_status": req.squad_status if req.squad_status is not None else (1 if is_loan_mode else None),
    }
    if swap_player:
        transfer_item["swap_player_uid"] = swap_player["uid"]
        transfer_item["swap_player_name"] = swap_player["name"]

    snapshot_origin = {
        "origin_club_uid": player.get("club_uid"),
        "origin_club_name": player.get("club_name"),
        "origin_wage": player.get("wage", 0),
        "origin_contract_end": (
            player.get("contract_end") if player.get("contract_end") != "Bilinmiyor" else None
        ),
        "origin_squad_status": player.get("squad_status"),
        "initial_ca": player.get("ca", 0),
        "pa": player.get("pa", 0),
        "age": player.get("age", 0),
        "player_name": player.get("name"),
        "planned_return_date": req.loan_return_date,
    }

    try:
        with save_mgr._lock:
            res = apply_save_edits(
                save_mgr.current_save_path,
                transfers=[transfer_item],
                save_mode=save_mode,
            )
            if res["changed"]:
                save_mgr.register_custom_file(res["output_path"])
                info = save_mgr.load_save(res["output_path"])
            else:
                info = save_mgr.current_save_info

            updated_player = save_mgr.players_by_uid.get(uid)
            if res["changed"] and updated_player:
                if is_loan_mode and snapshot_origin["origin_club_uid"] is not None:
                    actual_loan_end = (updated_player.get("loan_info") or {}).get("loan_end")
                    save_mgr.upsert_tracked_loan({
                        **snapshot_origin,
                        "player_uid": uid,
                        "planned_return_date": actual_loan_end or req.loan_return_date,
                        "target_club_uid": req.target_club_uid,
                        "target_club_name": updated_player.get("club_name"),
                        "game_date_sent": (info or {}).get("game_date"),
                        "created_at": datetime.now().strftime("%d.%m.%Y %H:%M"),
                    })
                elif uid in save_mgr.tracked_loans:
                    tracked_origin = save_mgr.tracked_loans[uid].get("origin_club_uid")
                    if updated_player.get("club_uid") == tracked_origin and not updated_player.get("on_loan"):
                        save_mgr.remove_tracked_loan(uid)

            player_payload = (
                {**updated_player, "projection_views": build_player_projection_views(updated_player)}
                if updated_player
                else None
            )

        return {
            "success": True,
            "changed": res["changed"],
            "applied_changes": res["applied_changes"],
            "output_path": res["output_path"],
            "output_file_name": os.path.basename(res["output_path"]),
            "backup_path": res.get("backup_path"),
            "elapsed_seconds": res["elapsed_seconds"],
            "save_info": info,
            "managed_club": save_mgr.managed_club,
            "tracked_loans_count": len(save_mgr.tracked_loans),
            "player": player_payload,
        }
    except ValueError as ve:
        raise HTTPException(status_code=400, detail=str(ve))
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Transfer işlemi sırasında hata oluştu: {str(e)}")


@app.get("/api/editor/loans")
def list_editor_and_native_loans():
    """Returns tracked editor development loans and native in-game loans for the managed club."""
    return save_mgr.get_enriched_loans()


@app.post("/api/editor/loans/recall")
def recall_loans(req: RecallLoansRequest):
    """Recalls selected tracked editor-loans back to their origin club and/or shortens native FM loans to 1 day."""
    if not save_mgr.current_save_path or not os.path.exists(save_mgr.current_save_path):
        raise HTTPException(status_code=400, detail="Aktif bir kayıt dosyası (.fm) yüklü değil.")

    save_mode = req.save_mode if req.save_mode in ("edited_copy", "overwrite_backup") else "edited_copy"
    recall_transfers: List[Dict[str, Any]] = []
    native_recalls: List[int] = []
    recalled_editor_uids: List[int] = []

    for p_uid in dict.fromkeys(req.player_uids):
        cur_p = save_mgr.players_by_uid.get(p_uid)
        if p_uid in save_mgr.tracked_loans:
            entry = save_mgr.tracked_loans[p_uid]
            origin_cuid = entry.get("origin_club_uid")
            if not (cur_p and cur_p.get("on_loan")
                    and cur_p.get("club_uid") == entry.get("target_club_uid")
                    and origin_cuid is not None
                    and (cur_p.get("loan_info") or {}).get("parent_club_uid") == origin_cuid):
                continue
            if req.instant:
                recall_transfers.append({
                    "mode": "recall",
                    "player_uid": p_uid,
                    "player_name": cur_p["name"],
                    "target_club_uid": origin_cuid,
                })
            else:
                native_recalls.append(p_uid)
            recalled_editor_uids.append(p_uid)
        elif cur_p and cur_p.get("on_loan"):
            parent_cuid = (cur_p.get("loan_info") or {}).get("parent_club_uid")
            if req.instant and parent_cuid is not None:
                recall_transfers.append({
                    "mode": "recall",
                    "player_uid": p_uid,
                    "player_name": cur_p.get("name"),
                    "target_club_uid": parent_cuid,
                })
            else:
                native_recalls.append(p_uid)

    if not recall_transfers and not native_recalls and not recalled_editor_uids:
        raise HTTPException(status_code=400, detail="Geri çağrılacak uygun bir kiralık oyuncu bulunamadı.")

    try:
        with save_mgr._lock:
            res: Dict[str, Any] = {
                "changed": False,
                "applied_changes": [],
                "output_path": save_mgr.current_save_path,
                "elapsed_seconds": 0.0,
            }
            if recall_transfers or native_recalls:
                res = apply_save_edits(
                    save_mgr.current_save_path,
                    transfers=recall_transfers or None,
                    native_loan_recalls=native_recalls or None,
                    save_mode=save_mode,
                )
                if res["changed"]:
                    save_mgr.register_custom_file(res["output_path"])
                    save_mgr.load_save(res["output_path"])

            for p_uid in recalled_editor_uids:
                updated = save_mgr.players_by_uid.get(p_uid)
                if updated and not updated.get("on_loan"):
                    save_mgr.remove_tracked_loan(p_uid)

        return {
            "success": True,
            "changed": res["changed"],
            "applied_changes": res["applied_changes"],
            "output_path": res["output_path"],
            "output_file_name": os.path.basename(res["output_path"]),
            "elapsed_seconds": res["elapsed_seconds"],
            "loans": save_mgr.get_enriched_loans(),
            "save_info": save_mgr.current_save_info,
        }
    except ValueError as ve:
        raise HTTPException(status_code=400, detail=str(ve))
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Geri çağırma işlemi sırasında hata oluştu: {str(e)}")


@app.delete("/api/editor/loans/{uid}")
def untrack_editor_loan(uid: int):
    """Removes a tracked editor loan entry without modifying the save file."""
    removed = save_mgr.remove_tracked_loan(uid)
    return {"success": True, "removed": removed, "loans": save_mgr.get_enriched_loans()}


@app.post("/api/editor/squad-repair")
def repair_squad_arrays(req: SquadRepairRequest):
    """Re-inserts orphaned player selectors into their club/parent team's squad array."""
    if not save_mgr.current_save_path or not os.path.exists(save_mgr.current_save_path):
        raise HTTPException(status_code=400, detail="Aktif bir kayıt dosyası (.fm) yüklü değil.")

    target_uids = list(dict.fromkeys(int(u) for u in req.player_uids))
    if not target_uids:
        raise HTTPException(status_code=400, detail="Onarılacak en az bir oyuncu seçilmelidir.")

    save_mode = req.save_mode if req.save_mode in ("edited_copy", "overwrite_backup") else "edited_copy"

    try:
        with save_mgr._lock:
            res = apply_save_edits(
                save_mgr.current_save_path,
                squad_repairs=target_uids,
                save_mode=save_mode,
            )
            if res["changed"]:
                save_mgr.register_custom_file(res["output_path"])
                save_mgr.load_save(res["output_path"])

            single_player = None
            if len(target_uids) == 1:
                up = save_mgr.players_by_uid.get(target_uids[0])
                if up:
                    single_player = {**up, "projection_views": build_player_projection_views(up)}

        return {
            "success": True,
            "changed": res["changed"],
            "applied_changes": res["applied_changes"],
            "output_path": res["output_path"],
            "output_file_name": os.path.basename(res["output_path"]),
            "backup_path": res.get("backup_path"),
            "elapsed_seconds": res["elapsed_seconds"],
            "loans": save_mgr.get_enriched_loans(),
            "save_info": save_mgr.current_save_info,
            "player": single_player,
        }
    except ValueError as ve:
        raise HTTPException(status_code=400, detail=str(ve))
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Kadro dizisi onarılırken hata oluştu: {str(e)}")


# Serve frontend static assets if built
frontend_dist = os.path.join(os.path.dirname(__file__), "..", "frontend", "dist")
if os.path.exists(frontend_dist):
    app.mount("/assets", StaticFiles(directory=os.path.join(frontend_dist, "assets")), name="assets")

    @app.get("/")
    def serve_root():
        return FileResponse(
            os.path.join(frontend_dist, "index.html"),
            headers={"Cache-Control": "no-cache, no-store, must-revalidate"},
        )

    @app.get("/{full_path:path}")
    def serve_frontend(full_path: str):
        if full_path.startswith("api/"):
            raise HTTPException(status_code=404, detail="API endpoint bulunamadı")
        index_file = os.path.join(frontend_dist, "index.html")
        requested_file = os.path.join(frontend_dist, full_path)
        if full_path and os.path.exists(requested_file) and not os.path.isdir(requested_file):
            return FileResponse(requested_file)
        return FileResponse(
            index_file,
            headers={"Cache-Control": "no-cache, no-store, must-revalidate"},
        )
