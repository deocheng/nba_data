// ==========================================
// NBA Data Platform — TypeScript Type Definitions
// ==========================================

// ─── 基础类型别名 ────────────────────────────────────────────────────

/** 30 支 NBA 球队缩写 */
export type TeamAbbreviation =
  | 'ATL' | 'BOS' | 'BKN' | 'CHA' | 'CHI' | 'CLE' | 'DET' | 'IND'
  | 'MIA' | 'MIL' | 'NYK' | 'ORL' | 'PHI' | 'TOR' | 'WAS'
  | 'DAL' | 'DEN' | 'GSW' | 'HOU' | 'LAC' | 'LAL' | 'MEM'
  | 'MIN' | 'NOP' | 'OKC' | 'PHX' | 'POR' | 'SAC' | 'SAS' | 'UTA';

/** 东西部分区 */
export type Conference = 'East' | 'West';

// ─── 实体类型 ──────────────────────────────────────────────────────

/** 球员 */
export interface Player {
  player_id:   string | number;
  player_name: string;
  team:        string;
  position?:   string;
  season?:     string;
}

/** 球队 */
export interface Team {
  abbreviation: string;
  name:         string;
  conference:   Conference;
  division?:    string;
  wins?:        number;
  losses?:      number;
  winPct?:      number;
}

/** 比赛 */
export interface Game {
  game_id:     string | number;
  season:      string | number;
  date:        string;
  home_team:   string;
  away_team:   string;
  home_score?: number;
  away_score?: number;
  status?:     string;
}

/** PBP 事件 */
export interface PbpEvent {
  gameid?:     string | number;
  eventnum?:   number;
  period:      number;
  pctimestring?: string;
  scoremargin?: string | null;
  eventmsgtype?: number;
  eventmsgactiontype?: number;
  description?: string;
  home_score?: number;
  away_score?: number;
}

// ─── API 响应类型 ──────────────────────────────────────────────────

export interface ApiResponse<T = unknown> {
  code:    number;
  message: string;
  data:    T;
}

// ─── 配置类型 ──────────────────────────────────────────────────────

export interface TeamInfo {
  name:           string;
  nameCn:         string;
  alias:          string;
  color:          string;
  primary:        string;
  secondary:      string;
  championships:  number;
  conference:      'Eastern' | 'Western';
  division:        string;
  legendaryPlayers: LegendaryPlayer[];
}

export interface LegendaryPlayer {
  id:       string;
  name:     string;
  position: string;
  years:    string;
  honors:   string[];
  stats: {
    ppg: number;
    rpg: number;
    apg: number;
    spg?: number;
    bpg?: number;
  };
}

export interface StatFieldConfig {
  label:    string;
  abbr:     string;
  category: 'basic' | 'shooting' | 'advanced';
  format:   'number' | 'decimal1' | 'decimal2' | 'percent' | 'time';
  decimals?: number;
}

export interface RadarMetric {
  label:     string;
  fields:    string[];
  weight:    number;
  threshold: number;
}

export interface StatCategory {
  label: string;
  order: number;
}

export interface ChartColorsConfig {
  primary: string;
  gold:    string;
  silver:  string;
  bronze:  string;
  green:   string;
  red:     string;
}

// ─── 图表数据 ──────────────────────────────────────────────────────

export interface ChartDataset {
  label:           string;
  data:            number[];
  borderColor?:    string;
  backgroundColor?: string;
  tension?:        number;
  fill?:           boolean | string;
}

export interface ChartData {
  labels:   string[];
  datasets: ChartDataset[];
}

export interface RadarDataPoint {
  label:      string;
  value:      number;
  normalized: number;
  isTopTier:  boolean;
  threshold:  number;
}

// ─── 仪表盘数据类型 ────────────────────────────────────────────────

export interface StandingsRow {
  abbr: string;
  name: string;
  w:    number;
  l:    number;
  pct:  number;
  conf: Conference;
}

export interface ScorerRow {
  name: string;
  ppg:  number;
  rpg:  number;
  apg:  number;
  team: string;
}

export interface TrendRow {
  season: string;
  ppg:    number;
  tpa:    number;
}

export interface EfficiencyRow {
  name: string;
  per:  number;
  usg:  number;
  team: string;
  ppg?: number;
}

export interface DashboardData {
  kpi:        { ppg: number; rpg: number; apg: number; three_pct: number; tpa?: number };
  standings:   StandingsRow[];
  scorers:     ScorerRow[];
  trend:       TrendRow[];
  efficiency:  EfficiencyRow[];
}

// ─── 工具类型 ──────────────────────────────────────────────────────

export type Nullable<T> = T | null;
export type Maybe<T> = T | undefined;
export type PartialBy<T, K extends keyof T> = Omit<T, K> & Partial<Pick<T, K>>;

// ─── Global Window ─────────────────────────────────────────────────

declare global {
  interface Window {
    Utils?:  any;
    NBA?:    any;
    Chart?:  any;
  }
}

export {};
