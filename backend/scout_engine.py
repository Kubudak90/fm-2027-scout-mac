# -*- coding: utf-8 -*-
"""
FM Scout Engine - Role Rating, Projected Ability & Personality Classification
"""
from typing import Dict, List, Any, Optional

# Role attribute weights & definitions
ROLE_DEFINITIONS = {
    # Strikers / Forwards
    "Advanced Forward": {
        "name_tr": "Fırsatçı Golcü (Hücum)",
        "pos": "stc",
        "category": "ATT",
        "key": ["acceleration", "pace", "finishing", "dribbling", "off_the_ball", "composure"],
        "pref": ["anticipation", "decisions", "first_touch", "passing", "technique", "agility", "balance", "stamina"],
        "sec": ["heading", "work_rate", "jumping_reach"]
    },
    "Poacher": {
        "name_tr": "Yaratıcı Forvet (Hücum)",
        "pos": "stc",
        "category": "ATT",
        "key": ["finishing", "anticipation", "composure", "off_the_ball", "acceleration"],
        "pref": ["dribbling", "first_touch", "heading", "decisions", "pace", "agility", "balance"],
        "sec": ["technique", "passing", "stamina"]
    },
    "Complete Forward": {
        "name_tr": "Komple Forvet (Hücum)",
        "pos": "stc",
        "category": "ATT",
        "key": ["finishing", "heading", "technique", "dribbling", "first_touch", "passing", "composure", "decisions", "off_the_ball", "anticipation", "acceleration", "pace", "strength", "jumping_reach"],
        "pref": ["vision", "teamwork", "work_rate", "agility", "balance", "stamina"],
        "sec": ["long_shots", "bravery"]
    },
    "Target Forward": {
        "name_tr": "Hedef Santrfor (Hücum/Destek)",
        "pos": "stc",
        "category": "ATT",
        "key": ["heading", "jumping_reach", "strength", "bravery", "balance"],
        "pref": ["finishing", "first_touch", "anticipation", "composure", "decisions", "off_the_ball", "teamwork"],
        "sec": ["passing", "technique", "work_rate", "stamina"]
    },
    "Deep Lying Forward": {
        "name_tr": "Sahte Forvet / Derin Santrfor",
        "pos": "stc",
        "category": "ATT",
        "key": ["first_touch", "passing", "technique", "composure", "decisions", "off_the_ball", "teamwork", "vision"],
        "pref": ["dribbling", "finishing", "anticipation", "balance", "strength"],
        "sec": ["acceleration", "pace", "stamina"]
    },
    "Pressing Forward": {
        "name_tr": "Çalışkan Forvet",
        "pos": "stc",
        "category": "ATT",
        "key": ["work_rate", "stamina", "aggression", "bravery", "teamwork", "pace", "acceleration"],
        "pref": ["anticipation", "decisions", "first_touch", "finishing", "agility", "strength"],
        "sec": ["heading", "composure", "passing"]
    },

    # Wingers & Inside Forwards
    "Inside Forward": {
        "name_tr": "Ters Ayaklı Kanat (Hücum)",
        "pos": "aml", # and amr
        "category": "ATT",
        "key": ["acceleration", "pace", "dribbling", "finishing", "off_the_ball"],
        "pref": ["anticipation", "composure", "decisions", "first_touch", "passing", "technique", "agility", "balance"],
        "sec": ["vision", "stamina", "flair", "work_rate"]
    },
    "Inverted Winger": {
        "name_tr": "İçe Kat Eden Kanat",
        "pos": "amr", # and aml
        "category": "ATT",
        "key": ["acceleration", "pace", "dribbling", "passing", "technique", "vision", "crossing"],
        "pref": ["anticipation", "composure", "decisions", "first_touch", "off_the_ball", "agility"],
        "sec": ["finishing", "work_rate", "stamina"]
    },
    "Winger": {
        "name_tr": "Klasik Kanat Oyuncusu",
        "pos": "amr", # and aml
        "category": "ATT",
        "key": ["acceleration", "pace", "dribbling", "crossing", "technique"],
        "pref": ["agility", "balance", "first_touch", "passing", "anticipation", "work_rate", "stamina"],
        "sec": ["off_the_ball", "decisions", "flair"]
    },
    "Raumdeuter": {
        "name_tr": "Raumdeuter (Boşluk Arayıcı)",
        "pos": "amr", # and aml
        "category": "ATT",
        "key": ["anticipation", "composure", "decisions", "finishing", "off_the_ball"],
        "pref": ["acceleration", "pace", "balance", "first_touch", "work_rate", "concentration"],
        "sec": ["stamina", "technique", "passing"]
    },

    # Attacking Midfielders (AMC)
    "Advanced Playmaker (AMC)": {
        "name_tr": "Ofansif Oyun Kurucu (AMC)",
        "pos": "amc",
        "category": "MID",
        "key": ["passing", "vision", "technique", "first_touch", "composure", "decisions"],
        "pref": ["anticipation", "dribbling", "flair", "off_the_ball", "teamwork", "agility"],
        "sec": ["balance", "acceleration", "pace", "stamina"]
    },
    "Shadow Striker": {
        "name_tr": "Gizli Forvet (AMC)",
        "pos": "amc",
        "category": "ATT",
        "key": ["finishing", "off_the_ball", "anticipation", "composure", "acceleration", "pace"],
        "pref": ["dribbling", "first_touch", "passing", "decisions", "work_rate", "stamina"],
        "sec": ["technique", "vision", "strength"]
    },
    "Attacking Midfielder": {
        "name_tr": "Ofansif Orta Saha",
        "pos": "amc",
        "category": "MID",
        "key": ["passing", "technique", "vision", "first_touch", "decisions", "long_shots"],
        "pref": ["dribbling", "anticipation", "composure", "off_the_ball", "agility", "stamina"],
        "sec": ["acceleration", "finishing", "work_rate"]
    },

    # Central Midfielders (MC / DM)
    "Deep Lying Playmaker": {
        "name_tr": "Geriden Oyun Kurucu",
        "pos": "mc", # and dm
        "category": "MID",
        "key": ["passing", "technique", "vision", "composure", "decisions", "teamwork"],
        "pref": ["first_touch", "anticipation", "balance", "positioning", "concentration"],
        "sec": ["tackling", "stamina", "work_rate", "strength"]
    },
    "Box-to-Box Midfielder": {
        "name_tr": "İki Yönlü Orta Saha",
        "pos": "mc",
        "category": "MID",
        "key": ["work_rate", "stamina", "tackling", "passing", "off_the_ball", "decisions", "pace"],
        "pref": ["anticipation", "finishing", "first_touch", "technique", "teamwork", "strength", "acceleration"],
        "sec": ["composure", "vision", "marking", "positioning"]
    },
    "Ball Winning Midfielder": {
        "name_tr": "Savaşçı Orta Saha",
        "pos": "mc", # and dm
        "category": "MID",
        "key": ["tackling", "aggression", "bravery", "work_rate", "stamina", "teamwork", "strength"],
        "pref": ["marking", "positioning", "anticipation", "determination", "pace", "agility"],
        "sec": ["passing", "first_touch", "decisions"]
    },
    "Mezzala": {
        "name_tr": "Mezzala (İç Kanat Orta Saha)",
        "pos": "mc",
        "category": "MID",
        "key": ["passing", "technique", "vision", "off_the_ball", "dribbling", "work_rate", "decisions"],
        "pref": ["first_touch", "composure", "anticipation", "acceleration", "pace", "stamina", "flair"],
        "sec": ["finishing", "tackling", "balance"]
    },
    "Central Midfielder (Support)": {
        "name_tr": "Merkez Orta Saha (Destek)",
        "pos": "mc",
        "category": "MID",
        "key": ["passing", "tackling", "decisions", "work_rate", "teamwork", "stamina"],
        "pref": ["first_touch", "technique", "anticipation", "composure", "positioning", "vision"],
        "sec": ["off_the_ball", "strength", "pace"]
    },
    "Regista": {
        "name_tr": "Regista (Yaratıcı Çapa)",
        "pos": "dm",
        "category": "MID",
        "key": ["passing", "technique", "vision", "composure", "decisions", "first_touch", "flair"],
        "pref": ["anticipation", "off_the_ball", "teamwork", "balance", "agility"],
        "sec": ["stamina", "tackling", "positioning"]
    },
    "Anchor": {
        "name_tr": "Defansif Çapa",
        "pos": "dm",
        "category": "MID",
        "key": ["tackling", "marking", "positioning", "anticipation", "decisions", "strength"],
        "pref": ["concentration", "teamwork", "work_rate", "stamina", "bravery"],
        "sec": ["passing", "heading", "jumping_reach"]
    },
    "Defensive Midfielder (Defend)": {
        "name_tr": "Defansif Orta Saha (Savunma)",
        "pos": "dm",
        "category": "MID",
        "key": ["tackling", "marking", "positioning", "work_rate", "stamina", "anticipation", "teamwork"],
        "pref": ["passing", "decisions", "concentration", "bravery", "strength", "pace"],
        "sec": ["first_touch", "jumping_reach", "heading"]
    },

    # Full Backs & Wing Backs (DR / DL / WBR / WBL)
    "Wing Back": {
        "name_tr": "Kanat Bek",
        "pos": "dr", # and dl
        "category": "DEF",
        "key": ["crossing", "dribbling", "tackling", "work_rate", "stamina", "pace", "acceleration"],
        "pref": ["marking", "positioning", "off_the_ball", "teamwork", "anticipation", "decisions", "agility"],
        "sec": ["passing", "technique", "concentration"]
    },
    "Complete Wing Back": {
        "name_tr": "Komple Kanat Bek",
        "pos": "wbr", # and wbl
        "category": "DEF",
        "key": ["crossing", "dribbling", "technique", "off_the_ball", "work_rate", "stamina", "pace", "acceleration"],
        "pref": ["passing", "tackling", "anticipation", "composure", "decisions", "flair", "agility", "balance"],
        "sec": ["marking", "positioning", "vision"]
    },
    "Full Back": {
        "name_tr": "İki Yönlü Bek (Savunma/Destek)",
        "pos": "dr", # and dl
        "category": "DEF",
        "key": ["tackling", "marking", "positioning", "work_rate", "stamina", "pace", "anticipation"],
        "pref": ["crossing", "decisions", "concentration", "teamwork", "acceleration", "strength"],
        "sec": ["passing", "dribbling", "jumping_reach"]
    },
    "Inverted Wing Back": {
        "name_tr": "Ters Kanat Bek",
        "pos": "dl", # and dr
        "category": "DEF",
        "key": ["passing", "technique", "decisions", "work_rate", "stamina", "tackling", "positioning"],
        "pref": ["anticipation", "composure", "teamwork", "vision", "first_touch", "acceleration", "pace"],
        "sec": ["crossing", "marking", "agility"]
    },

    # Central Defenders (DC)
    "Ball Playing Defender": {
        "name_tr": "Pasör Stoper",
        "pos": "dc",
        "category": "DEF",
        "key": ["heading", "marking", "tackling", "passing", "positioning", "jumping_reach", "strength"],
        "pref": ["anticipation", "bravery", "composure", "concentration", "decisions", "vision", "technique", "pace"],
        "sec": ["first_touch", "stamina", "agility"]
    },
    "Central Defender": {
        "name_tr": "Standart Stoper",
        "pos": "dc",
        "category": "DEF",
        "key": ["heading", "marking", "tackling", "positioning", "jumping_reach", "strength"],
        "pref": ["anticipation", "bravery", "concentration", "decisions", "pace"],
        "sec": ["composure", "passing", "stamina"]
    },
    "No-Nonsense Centre-Back": {
        "name_tr": "Çakılı Stoper",
        "pos": "dc",
        "category": "DEF",
        "key": ["heading", "marking", "tackling", "positioning", "jumping_reach", "strength", "bravery"],
        "pref": ["anticipation", "concentration", "pace"],
        "sec": ["decisions", "aggression"]
    },
    "Libero": {
        "name_tr": "Libero",
        "pos": "dc",
        "category": "DEF",
        "key": ["tackling", "marking", "passing", "vision", "technique", "composure", "decisions", "positioning"],
        "pref": ["heading", "anticipation", "concentration", "first_touch", "pace", "acceleration", "stamina"],
        "sec": ["jumping_reach", "strength", "dribbling"]
    },

    # Goalkeepers (GK)
    "Sweeper Keeper": {
        "name_tr": "Libero Kaleci",
        "pos": "gk",
        "category": "GK",
        "key": ["reflexes", "one_on_ones", "handling", "kicking", "rushing_out", "composure", "vision"],
        "pref": ["anticipation", "concentration", "decisions", "positioning", "acceleration", "agility", "command_of_area"],
        "sec": ["aerial_reach", "communication", "passing", "throwing"]
    },
    "Goalkeeper": {
        "name_tr": "Standart Kaleci",
        "pos": "gk",
        "category": "GK",
        "key": ["reflexes", "handling", "aerial_reach", "positioning", "command_of_area"],
        "pref": ["communication", "concentration", "decisions", "one_on_ones", "agility"],
        "sec": ["kicking", "throwing", "rushing_out", "anticipation"]
    }
}


def _get_val(obj, key: str, default: int = 10) -> int:
    if obj is None:
        return default
    if isinstance(obj, dict):
        val = obj.get(key, default)
    else:
        val = getattr(obj, key, default)
    return val if val is not None else default


def get_position_score(positions, role_pos: str) -> float:
    """Returns position proficiency multiplier (0.60 to 1.0)"""
    if not positions:
        return 0.85
    
    pos_val = _get_val(positions, role_pos, 0)
    # Check alternate positions for multi-side roles
    if role_pos == "aml":
        pos_val = max(pos_val, _get_val(positions, "amr", 0))
    elif role_pos == "amr":
        pos_val = max(pos_val, _get_val(positions, "aml", 0))
    elif role_pos == "dl":
        pos_val = max(pos_val, _get_val(positions, "dr", 0), _get_val(positions, "wbl", 0))
    elif role_pos == "dr":
        pos_val = max(pos_val, _get_val(positions, "dl", 0), _get_val(positions, "wbr", 0))
    elif role_pos == "mc":
        pos_val = max(pos_val, _get_val(positions, "dm", 0), _get_val(positions, "amc", 0))
    elif role_pos == "dm":
        pos_val = max(pos_val, _get_val(positions, "mc", 0))

    if pos_val >= 20:
        return 1.0       # Natural
    elif pos_val >= 15:
        return 0.94      # Accomplished
    elif pos_val >= 10:
        return 0.82      # Competent
    elif pos_val >= 5:
        return 0.70      # Unconvincing
    else:
        return 0.60      # Awkward


def calculate_player_roles(attrs, positions) -> List[Dict[str, Any]]:
    """Calculates percentage rating for every role for a player."""
    results = []
    if not attrs:
        return results

    for role_name, rdef in ROLE_DEFINITIONS.items():
        key_attrs = rdef["key"]
        pref_attrs = rdef["pref"]
        sec_attrs = rdef.get("sec", [])

        # Weights: key 3x, pref 2x, sec 1x
        key_score = sum(_get_val(attrs, a, 10) for a in key_attrs)
        pref_score = sum(_get_val(attrs, a, 10) for a in pref_attrs)
        sec_score = sum(_get_val(attrs, a, 10) for a in sec_attrs)

        total_points = (key_score * 3.0) + (pref_score * 2.0) + (sec_score * 1.0)
        max_points = (len(key_attrs) * 20 * 3.0) + (len(pref_attrs) * 20 * 2.0) + (len(sec_attrs) * 20 * 1.0)

        raw_rating = (total_points / max_points) * 100.0

        # Position proficiency multiplier
        pos_mult = get_position_score(positions, rdef["pos"])
        effective_rating = round(raw_rating * pos_mult, 1)

        results.append({
            "role": role_name,
            "name_tr": rdef["name_tr"],
            "category": rdef["category"],
            "pos": rdef["pos"].upper(),
            "rating": effective_rating,
            "raw_rating": round(raw_rating, 1),
            "pos_multiplier": round(pos_mult, 2)
        })

    # Sort descending by rating
    results.sort(key=lambda x: x["rating"], reverse=True)
    return results


def calculate_projected_ability(age: Optional[int], ca: Optional[int], pa: Optional[int], personality, attrs) -> Dict[str, Any]:
    """
    Projects how much of the PA the player will realistically reach,
    based on age, professionalism, ambition, natural fitness, and injury proneness.
    """
    ca_val = ca or 0
    pa_val = pa or ca_val
    age_val = age or 25

    # Target ceiling
    growth_gap = max(0, pa_val - ca_val)

    # Personality weights:
    # Professionalism is the single most vital factor for growth in Football Manager.
    pro = getattr(personality, "professionalism", 12) or 12
    amb = getattr(personality, "ambition", 12) or 12
    inj = getattr(attrs, "injury_proneness", 10) or 10
    nat_fit = getattr(attrs, "natural_fitness", 14) or 14

    # Player growth efficiency index (0.50 to 0.98)
    # High pro + high amb + low injury = optimal development
    drive_score = (pro * 0.55) + (amb * 0.25) + ((21 - inj) * 0.15) + (nat_fit * 0.05)
    efficiency = min(0.98, max(0.45, drive_score / 20.0))

    # Age development factor
    # Peak growth happens between 16 and 22. Slows 23-25. Plateaus 26-28.
    if age_val <= 18:
        age_factor = 1.0
        peak_age = 26
    elif age_val <= 21:
        age_factor = 0.92
        peak_age = 26
    elif age_val <= 23:
        age_factor = 0.78
        peak_age = 27
    elif age_val <= 25:
        age_factor = 0.50
        peak_age = 27
    elif age_val <= 27:
        age_factor = 0.25
        peak_age = 28
    else:
        # 28+ players don't grow significantly
        age_factor = 0.05
        peak_age = age_val

    # Estimated realistic growth
    projected_gain = round(growth_gap * efficiency * age_factor)
    projected_ca = min(pa_val, ca_val + projected_gain)

    # Confidence rating
    confidence = round(efficiency * 100, 1)

    return {
        "current_ca": ca_val,
        "potential_pa": pa_val,
        "ca_pa_gap": growth_gap,
        "projected_ca": projected_ca,
        "projected_gain": projected_gain,
        "growth_efficiency": confidence,
        "peak_age": peak_age,
        "reaches_full_pa": projected_ca >= pa_val - 2
    }


def classify_personality(determination: int, personality) -> str:
    """Classifies player personality according to official FM rule thresholds."""
    if not personality:
        return "Dengeli (Balanced)"

    pro = getattr(personality, "professionalism", 10) or 10
    amb = getattr(personality, "ambition", 10) or 10
    loy = getattr(personality, "loyalty", 10) or 10
    pre = getattr(personality, "pressure", 10) or 10
    spo = getattr(personality, "sportsmanship", 10) or 10
    tem = getattr(personality, "temperament", 10) or 10
    det = determination or 10

    if pro >= 18 and det >= 14 and amb >= 12 and pre >= 14 and loy >= 11 and spo >= 12 and tem >= 10:
        return "Örnek Vatandaş (Model Citizen)"
    if pro == 20 and tem >= 10:
        return "Örnek Profesyonel (Model Professional)"
    if pro >= 18 and tem >= 10:
        return "Profesyonel (Professional)"
    if pro >= 18 and det >= 18 and amb >= 18 and tem < 10:
        return "Mükemmeliyetçi (Perfectionist)"
    if det >= 15 and pro >= 15:
        return "Kararlı (Resolute)"
    if det >= 18 and amb >= 12:
        return "Hırslı ve Azimli (Driven)"
    if pre == 20 and det >= 15:
        return "Çelik İradeli (Iron Willed)"
    if pre >= 15 and pro >= 11 and tem >= 10:
        return "Ruhlu (Spirited)"
    if amb >= 15 and loy <= 5:
        return "Paragöz (Mercenary)"
    if pro >= 15:
        return "Oldukça Profesyonel (Fairly Professional)"
    if det >= 15:
        return "Oldukça Kararlı (Fairly Determined)"
    if amb >= 15:
        return "Oldukça Hırslı (Fairly Ambitious)"
    if pro <= 4:
        return "Gevşek / Rahat (Casual)"
    if amb <= 5:
        return "Hırssız (Unambitious)"

    return "Dengeli (Balanced)"


def calculate_radar_scores(attrs) -> Dict[str, float]:
    """Calculates 6 dimensions (0-20 scale) for the hexagonal radar chart."""
    if not attrs:
        return {"pace": 10, "technical": 10, "mental": 10, "defending": 10, "physical": 10, "attacking": 10}

    def avg(names):
        vals = [_get_val(attrs, n, 10) for n in names]
        return round(sum(vals) / len(vals), 1)

    return {
        "pace": avg(["pace", "acceleration"]),
        "technical": avg(["technique", "dribbling", "first_touch", "passing"]),
        "mental": avg(["anticipation", "composure", "decisions", "vision", "off_the_ball"]),
        "defending": avg(["marking", "tackling", "positioning"]),
        "physical": avg(["strength", "stamina", "jumping_reach", "agility", "balance"]),
        "attacking": avg(["finishing", "off_the_ball", "long_shots", "composure"])
    }


_OUTFIELD_TECH_ATTRS = {
    "corners", "crossing", "dribbling", "finishing", "first_touch",
    "free_kick_taking", "heading", "long_shots", "long_throws",
    "marking", "passing", "penalty_taking", "tackling", "technique"
}

_GK_ATTRS = {
    "aerial_reach", "command_of_area", "communication", "eccentricity",
    "handling", "kicking", "one_on_ones", "punching", "reflexes",
    "rushing_out", "throwing"
}

_MENTAL_ATTRS = {
    "aggression", "anticipation", "bravery", "composure", "concentration",
    "decisions", "determination", "flair", "leadership", "off_the_ball",
    "positioning", "teamwork", "vision", "work_rate"
}

_PHYSICAL_ATTRS = {
    "acceleration", "agility", "balance", "jumping_reach",
    "natural_fitness", "pace", "stamina", "strength"
}

_NON_CA_OR_STATIC_ATTRS = {
    "consistency", "dirtiness", "important_matches", "injury_proneness",
    "versatility", "natural_fitness", "flair", "aggression", "eccentricity"
}

_SET_PIECE_ATTRS = {"corners", "free_kick_taking", "penalty_taking", "long_throws"}


def project_attributes_for_target_ca(
    attrs: Dict[str, int],
    positions: Dict[str, int],
    roles: List[Dict[str, Any]],
    current_ca: int,
    target_ca: int,
    age: int
) -> Dict[str, Any]:
    """
    Estimates a player's attributes when reaching target_ca (Projected Peak CA or Full PA),
    distributing CA growth across position/role-relevant technical, mental, and physical attributes.
    """
    ca_now = max(1, current_ca or 1)
    ca_target = max(ca_now, target_ca or ca_now)
    ca_gain = max(0, ca_target - ca_now)

    if ca_gain == 0 or not attrs:
        return {
            "target_ca": ca_target,
            "ca_gain": 0,
            "attributes": dict(attrs),
            "deltas": {k: 0 for k in attrs},
            "total_points_added": 0,
        }

    is_gk = (positions or {}).get("gk", 0) >= 15

    # Gather role-based weights from the player's top 2 matching roles
    top_roles = [r["role"] for r in (roles or [])[:2] if r.get("role") in ROLE_DEFINITIONS]
    key_set = set()
    pref_set = set()
    sec_set = set()
    for rname in top_roles:
        rdef = ROLE_DEFINITIONS[rname]
        key_set.update(rdef.get("key", []))
        pref_set.update(rdef.get("pref", []))
        sec_set.update(rdef.get("sec", []))

    age_val = age or 20
    max_single_gain = max(1, int(round(ca_gain / 7.5)) + 1)

    weights: Dict[str, float] = {}
    caps: Dict[str, int] = {}

    for attr_name, cur_val in attrs.items():
        v = int(cur_val or 10)
        if v >= 20 or attr_name in _NON_CA_OR_STATIC_ATTRS:
            weights[attr_name] = 0.0
            caps[attr_name] = 0
            continue

        if is_gk and attr_name in _OUTFIELD_TECH_ATTRS and attr_name not in {"passing", "first_touch", "technique", "free_kick_taking", "penalty_taking"}:
            weights[attr_name] = 0.0
            caps[attr_name] = 0
            continue

        if not is_gk and attr_name in _GK_ATTRS:
            weights[attr_name] = 0.0
            caps[attr_name] = 0
            continue

        # Base positional/role weight
        if attr_name in key_set:
            w = 1.45
        elif attr_name in pref_set:
            w = 1.10
        elif attr_name in sec_set:
            w = 0.78
        elif attr_name in _SET_PIECE_ATTRS:
            w = 0.22
        elif attr_name in {"determination", "leadership", "bravery"}:
            w = 0.20
        else:
            w = 0.42

        # Age & category curve
        if attr_name in _PHYSICAL_ATTRS:
            if attr_name == "jumping_reach":
                w *= 0.45 if age_val <= 19 else (0.20 if age_val <= 21 else 0.05)
            elif age_val <= 20:
                w *= 1.05
            elif age_val <= 23:
                w *= 0.78
            else:
                w *= 0.30
        elif attr_name in _MENTAL_ATTRS:
            w *= 1.12 if age_val >= 21 else 1.0
        elif attr_name in _OUTFIELD_TECH_ATTRS or attr_name in _GK_ATTRS:
            w *= 1.08 if age_val <= 22 else 0.92

        # Natural talent affinity & headroom near 20
        headroom = 20 - v
        headroom_factor = (headroom / 10.0) ** 0.60
        affinity_factor = 0.85 + 0.30 * (min(18, max(5, v)) / 18.0)

        weights[attr_name] = w * headroom_factor * affinity_factor
        attr_cap = min(headroom, max_single_gain)
        if attr_name in {"determination", "leadership", "bravery", "jumping_reach"}:
            attr_cap = min(attr_cap, 2 if ca_gain >= 25 else 1)
        caps[attr_name] = attr_cap

    # Total attribute point budget (~1.45 weighted attribute points per 1 CA gained)
    total_budget = max(1, int(round(ca_gain * 1.45)))
    total_weight = sum(weights.values())

    projected_attrs = dict(attrs)
    deltas = {k: 0 for k in attrs}

    if total_weight <= 0:
        return {
            "target_ca": ca_target,
            "ca_gain": ca_gain,
            "attributes": projected_attrs,
            "deltas": deltas,
            "total_points_added": 0,
        }

    # Distribute integer budget proportionally with largest-remainder method respecting caps
    raw_shares = {
        k: (weights[k] / total_weight) * total_budget if weights[k] > 0 else 0.0
        for k in attrs
    }

    allocated = 0
    remainders = []
    for k, share in raw_shares.items():
        if caps[k] <= 0:
            continue
        whole = min(caps[k], int(share))
        deltas[k] = whole
        allocated += whole
        if deltas[k] < caps[k]:
            remainders.append((share - whole, weights[k], k))

    remainders.sort(key=lambda x: (x[0], x[1]), reverse=True)

    # Distribute remaining points
    remaining = total_budget - allocated
    while remaining > 0:
        progressed = False
        for _, _, k in remainders:
            if remaining <= 0:
                break
            if deltas[k] < caps[k]:
                deltas[k] += 1
                remaining -= 1
                progressed = True
        if not progressed:
            break

    for k, d in deltas.items():
        projected_attrs[k] = min(20, int(attrs[k] or 10) + d)

    return {
        "target_ca": ca_target,
        "ca_gain": ca_gain,
        "attributes": projected_attrs,
        "deltas": deltas,
        "total_points_added": sum(deltas.values()),
    }


def build_player_projection_views(player: Dict[str, Any]) -> Dict[str, Any]:
    """
    Builds full attribute, radar, and role projections for both:
    - 'projected_peak': Realistic Peak CA based on efficiency & age
    - 'full_pa': 100% Maximum Potential Ability (PA ceiling)
    """
    attrs = player.get("attributes", {})
    positions = player.get("positions", {})
    roles = player.get("roles", [])
    ca = player.get("ca") or 0
    pa = player.get("pa") or ca
    age = player.get("age") or 22
    proj_ca = (player.get("projected") or {}).get("projected_ca", ca)

    peak_proj = project_attributes_for_target_ca(attrs, positions, roles, ca, proj_ca, age)
    peak_roles = calculate_player_roles(peak_proj["attributes"], positions)
    peak_radar = calculate_radar_scores(peak_proj["attributes"])

    full_proj = project_attributes_for_target_ca(attrs, positions, roles, ca, pa, age)
    full_roles = calculate_player_roles(full_proj["attributes"], positions)
    full_radar = calculate_radar_scores(full_proj["attributes"])

    return {
        "projected_peak": {
            "target_ca": peak_proj["target_ca"],
            "ca_gain": peak_proj["ca_gain"],
            "total_points_added": peak_proj["total_points_added"],
            "attributes": peak_proj["attributes"],
            "deltas": peak_proj["deltas"],
            "radar": peak_radar,
            "roles": peak_roles,
            "best_role": peak_roles[0] if peak_roles else None,
        },
        "full_pa": {
            "target_ca": full_proj["target_ca"],
            "ca_gain": full_proj["ca_gain"],
            "total_points_added": full_proj["total_points_added"],
            "attributes": full_proj["attributes"],
            "deltas": full_proj["deltas"],
            "radar": full_radar,
            "roles": full_roles,
            "best_role": full_roles[0] if full_roles else None,
        }
    }
