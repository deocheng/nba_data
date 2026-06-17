// api.ts — API 请求模块 ( migrated from static/modules/api.js )
// NBA Data Platform — TypeScript Migration

import type { ApiResponse, Player, Team, Game, PbpEvent } from '../types/index.js';
import { showToast } from './utils.js';
import { API_BASE, API_TIMEOUT, DEBUG } from './constants.js';

// ─── 底层请求 ─────────────────────────────────────────────────────────────

/**
 * 通用 fetch 封装
 * @throws {Error} 网络错误或 HTTP 非 2xx
 */
async function request<T = any>(
  endpoint: string,
  options: RequestInit = {},
): Promise<ApiResponse<T>> {
  const url = endpoint.startsWith('http')
    ? endpoint
    : `${API_BASE}${endpoint.startsWith('/') ? '' : '/'}${endpoint}`;

  if (DEBUG) console.debug(`[API] → ${options.method ?? 'GET'} ${url}`);

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), API_TIMEOUT);

  try {
    const res = await fetch(url, {
      ...options,
      signal: controller.signal,
      headers: {
        'Content-Type': 'application/json',
        ...options.headers,
      },
    });
    clearTimeout(timer);

    if (!res.ok) {
      const text = await res.text().catch(() => res.statusText);
      throw new Error(`API ${res.status}: ${text}`);
    }

    const json: ApiResponse<T> = await res.json();
    if (json.code !== 200) {
      throw new Error(json.message ?? 'Unknown API error');
    }
    return json;
  } catch (err: any) {
    clearTimeout(timer);
    const msg = err.name === 'AbortError'
      ? '请求超时，请稍后重试'
      : err.message ?? '网络错误';
    if (DEBUG) console.error(`[API] ✗ ${url}`, err);
    showToast(msg, 'error');
    throw err;
  }
}

// ─── 球员 API ─────────────────────────────────────────────────────────────

export async function fetchPlayers(params?: {
  season?: string;
  team?: string;
  search?: string;
  page?: number;
  pageSize?: number;
}): Promise<ApiResponse<Player[]>> {
  const qs = new URLSearchParams();
  if (params?.season)  qs.set('season', params.season);
  if (params?.team)     qs.set('team',   params.team);
  if (params?.search)   qs.set('search',  params.search);
  if (params?.page)     qs.set('page',    params.page.toString());
  if (params?.pageSize) qs.set('pageSize', params.pageSize.toString());
  return request(`/players?${qs.toString()}`);
}

export async function fetchPlayerDetail(
  playerId: string | number,
  season?: string,
): Promise<ApiResponse<Player & { advanced: any; games: any[] }>> {
  const qs = new URLSearchParams();
  if (season) qs.set('season', season);
  return request(`/players/${playerId}?${qs.toString()}`);
}

export async function fetchPlayerCompare(
  playerIds: (string | number)[],
  season?: string,
): Promise<ApiResponse<any>> {
  return request('/players/compare', {
    method: 'POST',
    body: JSON.stringify({ player_ids: playerIds, season }),
  });
}

// ─── 球队 API ─────────────────────────────────────────────────────────────

export async function fetchTeams(season?: string): Promise<ApiResponse<Team[]>> {
  const qs = season ? `?season=${season}` : '';
  return request(`/teams${qs}`);
}

export async function fetchTeamDetail(
  teamAbbr: string,
  season?: string,
): Promise<ApiResponse<Team & { players: Player[]; schedule: any[] }>> {
  const qs = season ? `?season=${season}` : '';
  return request(`/teams/${teamAbbr}${qs}`);
}

export async function fetchStandings(
  season?: string,
): Promise<ApiResponse<(Team & { wins: number; losses: number; winPct: number })[]>> {
  const qs = season ? `?season=${season}` : '';
  return request(`/standings${qs}`);
}

// ─── 比赛 API ─────────────────────────────────────────────────────────────

export async function fetchGames(params?: {
  season?: string;
  team?: string;
  date?: string;
  limit?: number;
}): Promise<ApiResponse<Game[]>> {
  const qs = new URLSearchParams();
  if (params?.season) qs.set('season', params.season);
  if (params?.team)   qs.set('team',   params.team);
  if (params?.date)   qs.set('date',   params.date);
  if (params?.limit)  qs.set('limit',  params.limit.toString());
  return request(`/games?${qs.toString()}`);
}

export async function fetchGameDetail(
  gameId: string | number,
): Promise<ApiResponse<Game & { pbp: PbpEvent[]; boxscore: any }>> {
  return request(`/games/${gameId}`);
}

// ─── PBP API ──────────────────────────────────────────────────────────────

export async function fetchPbp(
  gameId: string | number,
  params?: {
    period?: number;
    startTime?: number;
    endTime?: number;
  },
): Promise<ApiResponse<PbpEvent[]>> {
  const qs = new URLSearchParams();
  if (params?.period)    qs.set('period',    params.period.toString());
  if (params?.startTime != null) qs.set('startTime', params.startTime.toString());
  if (params?.endTime != null)   qs.set('endTime',   params.endTime.toString());
  return request(`/pbp/${gameId}?${qs.toString()}`);
}

// ─── 统计 API ─────────────────────────────────────────────────────────────

export async function fetchLeagueAverages(
  season?: string,
  metricType?: string,
): Promise<ApiResponse<any[]>> {
  const qs = new URLSearchParams();
  if (season)     qs.set('season',     season);
  if (metricType) qs.set('metricType', metricType);
  return request(`/league-averages?${qs.toString()}`);
}

export async function fetchPlayerStats(
  playerId: string | number,
  season?: string,
  statType: string = 'per_game',
): Promise<ApiResponse<any>> {
  const qs = new URLSearchParams();
  if (season) qs.set('season', season);
  qs.set('type', statType);
  return request(`/players/${playerId}/stats?${qs.toString()}`);
}

// ─── 数据质量 API ─────────────────────────────────────────────────────────

export async function fetchQualityReport(): Promise<ApiResponse<any>> {
  return request('/quality/report');
}

// ─── 批量预加载（用于仪表盘）────────────────────────────────────────────

export async function fetchDashboardData(): Promise<{
  kpi:        any;
  standings:   any[];
  scorers:     any[];
  trend:       any[];
  efficiency:  any[];
}> {
  const [kpiRes, standingsRes, scorersRes, trendRes, effRes] = await Promise.all([
    fetchLeagueAverages('2025-2026', 'per_game'),
    fetchStandings('2025-2026'),
    fetchPlayers({ season: '2025-2026', pageSize: 20 }),
    fetchLeagueAverages(undefined, 'per_game'),
    request('/players/advanced?season=2025-2026&minGames=41'),
  ]);

  return {
    kpi:       kpiRes.data?.[0] ?? null,
    standings:  standingsRes.data  ?? [],
    scorers:    scorersRes.data   ?? [],
    trend:      trendRes.data     ?? [],
    efficiency: effRes.data      ?? [],
  };
}

// ─── 导出默认聚合 ─────────────────────────────────────────────────────────
export default {
  fetchPlayers, fetchPlayerDetail, fetchPlayerCompare,
  fetchTeams, fetchTeamDetail, fetchStandings,
  fetchGames, fetchGameDetail,
  fetchPbp,
  fetchLeagueAverages, fetchPlayerStats,
  fetchQualityReport,
  fetchDashboardData,
};
