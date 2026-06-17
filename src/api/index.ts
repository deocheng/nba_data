/**
 * NBA Data Platform — API 数据服务层
 * 通过 Vite 代理访问 Flask /api 端点
 */

const API_BASE = '/api';

export interface TeamRecord {
  team: string;
  team_abbr: string;
  wins: number;
  losses: number;
  win_pct: number;
  conference: string;
}

export interface PlayerStats {
  player: string;
  team_abbr: string;
  ppg: number;
  rpg: number;
  apg: number;
  spg?: number;
  bpg?: number;
  fg_pct?: number;
  three_pct?: number;
  gp?: number;
}

export interface LeagueAvg {
  season: string;
  ppg: number;
  rpg: number;
  apg: number;
  three_pa: number;
  pace?: number;
}

export interface PlayerAdvanced {
  player: string;
  team_abbr: string;
  per: number;
  usg_pct: number;
  ts_pct?: number;
  bpm?: number;
}

export interface TeamAdvanced {
  team: string;
  team_abbr: string;
  off_rtg: number;
  def_rtg: number;
  net_rtg: number;
}

export interface KpiData {
  ppg: number;
  rpg: number;
  apg: number;
  three_pct: number;
}

// ── Fetch helpers ──

async function fetchJSON<T>(path: string): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`);
  if (!res.ok) throw new Error(`API ${path} returned ${res.status}`);
  return res.json();
}

// ── API 方法 ──

export async function fetchKpiData(): Promise<KpiData> {
  return fetchJSON<KpiData>('/dashboard/kpi');
}

export async function fetchStandings(): Promise<TeamRecord[]> {
  return fetchJSON<TeamRecord[]>('/dashboard/standings');
}

export async function fetchScorers(limit = 12): Promise<PlayerStats[]> {
  return fetchJSON<PlayerStats[]>(`/dashboard/scorers?limit=${limit}`);
}

export async function fetchLeagueTrends(): Promise<LeagueAvg[]> {
  return fetchJSON<LeagueAvg[]>('/dashboard/trends');
}

export async function fetchPlayerEfficiency(): Promise<PlayerAdvanced[]> {
  return fetchJSON<PlayerAdvanced[]>('/dashboard/efficiency');
}

export async function fetchTeamAdvanced(): Promise<TeamAdvanced[]> {
  return fetchJSON<TeamAdvanced[]>('/dashboard/team-advanced');
}

// ── 预计算兜底数据 (API 不可用时使用) ──

export function getFallbackStandings(): TeamRecord[] {
  return FALLBACK_STANDINGS;
}

export function getFallbackScorers(): PlayerStats[] {
  return FALLBACK_SCORERS;
}

export function getFallbackKpi(): KpiData {
  return { ppg: 114.2, rpg: 43.5, apg: 26.8, three_pct: 36.6 };
}

// ── 兜底数据 ──

const FALLBACK_STANDINGS: TeamRecord[] = [
  { team: 'Oklahoma City Thunder', team_abbr: 'OKC', wins: 68, losses: 14, win_pct: 0.829, conference: 'West' },
  { team: 'Cleveland Cavaliers', team_abbr: 'CLE', wins: 64, losses: 18, win_pct: 0.780, conference: 'East' },
  { team: 'Boston Celtics', team_abbr: 'BOS', wins: 61, losses: 21, win_pct: 0.744, conference: 'East' },
  { team: 'Houston Rockets', team_abbr: 'HOU', wins: 52, losses: 30, win_pct: 0.634, conference: 'West' },
  { team: 'Denver Nuggets', team_abbr: 'DEN', wins: 50, losses: 32, win_pct: 0.610, conference: 'West' },
  { team: 'New York Knicks', team_abbr: 'NYK', wins: 50, losses: 32, win_pct: 0.610, conference: 'East' },
  { team: 'Los Angeles Lakers', team_abbr: 'LAL', wins: 49, losses: 33, win_pct: 0.598, conference: 'West' },
  { team: 'Memphis Grizzlies', team_abbr: 'MEM', wins: 48, losses: 34, win_pct: 0.585, conference: 'West' },
  { team: 'Milwaukee Bucks', team_abbr: 'MIL', wins: 47, losses: 35, win_pct: 0.573, conference: 'East' },
  { team: 'Orlando Magic', team_abbr: 'ORL', wins: 46, losses: 36, win_pct: 0.561, conference: 'East' },
  { team: 'Indiana Pacers', team_abbr: 'IND', wins: 46, losses: 36, win_pct: 0.561, conference: 'East' },
  { team: 'Minnesota Timberwolves', team_abbr: 'MIN', wins: 45, losses: 37, win_pct: 0.549, conference: 'West' },
];

const FALLBACK_SCORERS: PlayerStats[] = [
  { player: 'Shai Gilgeous-Alexander', team_abbr: 'OKC', ppg: 32.8, rpg: 5.0, apg: 6.2, gp: 76 },
  { player: 'Giannis Antetokounmpo', team_abbr: 'MIL', ppg: 31.4, rpg: 11.8, apg: 6.0, gp: 68 },
  { player: 'Luka Doncic', team_abbr: 'LAL', ppg: 29.8, rpg: 8.5, apg: 7.9, gp: 72 },
  { player: 'Jayson Tatum', team_abbr: 'BOS', ppg: 28.2, rpg: 8.7, apg: 5.8, gp: 74 },
  { player: 'Donovan Mitchell', team_abbr: 'CLE', ppg: 27.5, rpg: 4.8, apg: 5.2, gp: 72 },
  { player: 'Jalen Brunson', team_abbr: 'NYK', ppg: 26.8, rpg: 3.0, apg: 7.4, gp: 70 },
  { player: 'Nikola Jokic', team_abbr: 'DEN', ppg: 26.5, rpg: 12.3, apg: 9.6, gp: 72 },
  { player: 'Anthony Edwards', team_abbr: 'MIN', ppg: 26.2, rpg: 5.6, apg: 4.8, gp: 76 },
  { player: 'Stephen Curry', team_abbr: 'GSW', ppg: 25.5, rpg: 4.2, apg: 5.5, gp: 70 },
  { player: 'Kevin Durant', team_abbr: 'PHX', ppg: 25.0, rpg: 6.0, apg: 4.2, gp: 68 },
  { player: 'Tyrese Maxey', team_abbr: 'PHI', ppg: 24.8, rpg: 3.5, apg: 5.8, gp: 74 },
  { player: 'Trae Young', team_abbr: 'ATL', ppg: 24.8, rpg: 3.2, apg: 10.8, gp: 72 },
];
