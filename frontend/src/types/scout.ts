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

export interface ActiveInjury {
  type_id: number;
  type_name: string;
  start_date: string | null;
  days_remaining_min: number;
  days_remaining_max: number;
  return_min: string | null;
  return_max: string | null;
  in_match: boolean;
}

export interface ManagedClubInfo {
  club_uid: number;
  club_name: string;
  club_short_name?: string;
  manager_name?: string | null;
  balance: number | null;
  balance_editable: boolean;
}

export interface EditableClubItem {
  club_uid: number;
  club_name: string;
  balance: number;
}

export type SaveEditMode = 'edited_copy' | 'overwrite_backup';

export interface ContractClauseItem {
  index: number;
  kind: number;
  kind_label: string;
  value: number | null;
  parameter: number | null;
}

export interface LoanInfo {
  parent_club_uid: number | null;
  parent_club_name: string | null;
  loan_start: string | null;
  loan_end: string | null;
  loan_wage: number;
}

export interface TransferableClub {
  club_uid: number;
  club_name: string;
  short_name: string;
  team_id: number;
  player_count: number;
  balance: number | null;
}

export interface SquadSwapCandidate {
  uid: number;
  name: string;
  age: number;
  ca: number;
  pa: number;
  natural_positions: string[];
  wage: number;
}

export interface TrackedEditorLoan {
  player_uid: number;
  player_name: string;
  age: number;
  origin_club_uid: number | null;
  origin_club_name: string;
  target_club_uid: number;
  target_club_name: string;
  current_club_uid: number | null;
  current_club_name: string;
  initial_ca: number;
  current_ca: number;
  pa: number;
  ca_gain: number;
  condition: number;
  best_role: RoleRating | null;
  planned_return_date?: string | null;
  game_date_sent?: string | null;
  created_at?: string;
  is_still_away: boolean;
  needs_squad_repair?: boolean;
}

export interface NativeClubLoan {
  player_uid: number;
  player_name: string;
  age: number;
  ca: number;
  pa: number;
  direction: 'out' | 'in';
  current_club_uid: number | null;
  current_club_name: string;
  parent_club_uid: number | null;
  parent_club_name: string | null;
  loan_start: string | null;
  loan_end: string | null;
  wage: number;
}

export interface PlayerSummary {
  uid: number;
  name: string;
  age: number;
  club_name: string;
  ca: number;
  pa: number;
  ca_pa_gap: number;
  condition?: number;
  match_sharpness?: number;
  is_injured?: boolean;
  active_injury?: ActiveInjury | null;
  on_loan?: boolean;
  loan_info?: LoanInfo | null;
  needs_squad_repair?: boolean;
  squad_status_label?: string | null;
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
  team_id?: number | null;
  club_balance?: number | null;
  nation_id: number | null;
  height_cm: number | null;
  left_foot: number;
  right_foot: number;
  contract_start?: string;
  squad_status?: number | null;
  squad_status_label?: string | null;
  contract_type?: number | null;
  contract_type_label?: string | null;
  clauses?: ContractClauseItem[];
  has_editable_contract?: boolean;
  reputation?: {
    home: number;
    current: number;
    world: number;
  };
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
  default_loan_end?: string | null;
  file_name: string;
  file_path: string;
  game: string;
  build: string;
  game_date: string;
  total_players: number;
  total_clubs: number;
  total_injured?: number;
  managed_club?: ManagedClubInfo | null;
  loaded_in_seconds: number;
  last_modified: string;
  mtime?: number;
}

export interface AppStatus {
  version?: string;
  save_loaded: boolean;
  is_loading?: boolean;
  load_error?: string | null;
  last_loaded_mtime?: number;
  save_info: SaveInfo | null;
  managed_club?: ManagedClubInfo | null;
  tracked_loans_count?: number;
  missing_squad_count?: number;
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
  injured_only?: boolean;
  preset?: string;
  uids?: number[];
  sort_by: string;
  sort_desc: boolean;
  page: number;
  page_size: number;
}

export interface PlayerEditPayload {
  ca?: number;
  pa?: number;
  condition?: number;
  match_sharpness?: number;
  left_foot?: number;
  right_foot?: number;
  attributes?: Record<string, number>;
  hidden?: Record<string, number>;
  positions?: Record<string, number>;
  personality?: Record<string, number>;
  wage?: number;
  contract_start?: string;
  contract_end?: string;
  squad_status?: number;
  contract_type?: number;
  clauses?: { index: number; kind: number; value: number | null; parameter: number | null }[];
  loan_end?: string;
  loan_wage?: number;
  recall_loan?: boolean;
  heal_injury?: boolean;
  club_uid?: number | null;
  club_balance?: number | null;
  save_mode: SaveEditMode;
}
