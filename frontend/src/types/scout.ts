export interface HiddenAttributes {
  consistency: number;
  dirtiness: number;
  important_matches: number;
  injury_proneness: number;
  versatility: number;
}

export interface PersonalityAttributes {
  adaptability: number;
  ambition: number;
  controversy: number;
  loyalty: number;
  pressure: number;
  professionalism: number;
  sportsmanship: number;
  temperament: number;
}

export interface RoleRating {
  role: string;
  name_tr: string;
  category: 'ATT' | 'MID' | 'DEF' | 'GK';
  pos: string;
  rating: number;
  raw_rating: number;
  pos_multiplier: number;
}

export interface ProjectedAbility {
  current_ca: number;
  potential_pa: number;
  ca_pa_gap: number;
  projected_ca: number;
  projected_gain: number;
  growth_efficiency: number;
  peak_age: number;
  reaches_full_pa: boolean;
}

export interface RadarScores {
  pace: number;
  technical: number;
  mental: number;
  defending: number;
  physical: number;
  attacking: number;
}

export interface PlayerSummary {
  uid: number;
  name: string;
  age: number;
  club_name: string;
  ca: number;
  pa: number;
  ca_pa_gap: number;
  projected: ProjectedAbility;
  best_role: RoleRating | null;
  personality_title: string;
  hidden: HiddenAttributes;
  transfer_value_display: string;
  wage: number;
  contract_end: string;
  positions: Record<string, number>;
  natural_positions: string[];
}

export type ProjectionViewMode = 'current' | 'projected_peak' | 'full_pa';

export interface ProjectionView {
  target_ca: number;
  ca_gain: number;
  total_points_added: number;
  attributes: Record<string, number>;
  deltas: Record<string, number>;
  radar: RadarScores;
  roles: RoleRating[];
  best_role: RoleRating | null;
}

export interface ProjectionViews {
  projected_peak: ProjectionView;
  full_pa: ProjectionView;
}

export interface PlayerDetail extends PlayerSummary {
  full_name: string;
  club_uid: number | null;
  nation_id: number | null;
  height_cm: number | null;
  left_foot: number;
  right_foot: number;
  attributes: Record<string, number>;
  personality: PersonalityAttributes;
  accomplished_positions: string[];
  roles: RoleRating[];
  radar: RadarScores;
  projection_views?: ProjectionViews;
}

export interface SaveFile {
  file_name: string;
  file_path: string;
  game_version?: string;
  size_mb: number;
  modified_at: string;
  mtime: number;
  is_active: boolean;
}

export interface SaveInfo {
  file_name: string;
  file_path: string;
  game: string;
  build: string;
  game_date: string;
  total_players: number;
  total_clubs: number;
  loaded_in_seconds: number;
  last_modified: string;
  mtime?: number;
}

export interface AppStatus {
  save_loaded: boolean;
  is_loading?: boolean;
  last_loaded_mtime?: number;
  save_info: SaveInfo | null;
  total_players: number;
  auto_watch: boolean;
  memory_status: {
    status: string;
    connected: boolean;
    pid?: number;
    process_name?: string;
    message?: string;
  };
}

export interface SearchFilters {
  query: string;
  club: string;
  min_age: number;
  max_age: number;
  min_ca: number;
  max_ca: number;
  min_pa: number;
  max_pa: number;
  min_projected_ca: number;
  position: string;
  role: string;
  min_role_rating?: number;
  min_consistency?: number;
  max_injury_proneness?: number;
  min_important_matches?: number;
  min_professionalism?: number;
  preset?: string;
  uids?: number[];
  sort_by: string;
  sort_desc: boolean;
  page: number;
  page_size: number;
}
