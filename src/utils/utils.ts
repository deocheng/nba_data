// utils.ts — 工具函数模块 ( migrated from static/modules/utils.js )
// NBA Data Platform — TypeScript Migration

import type { TeamAbbreviation, Conference } from '../types/index.js';

// ─── 常量 ─────────────────────────────────────────────────────────────────────

/** 东部球队缩写集合 */
export const EAST_TEAMS: ReadonlySet<TeamAbbreviation> = new Set([
  'ATL','BOS','BKN','CHA','CHI','CLE','DET','IND','MIA','MIL',
  'NYK','ORL','PHI','TOR','WAS'
] as TeamAbbreviation[]);

/** 西部球队缩写集合 */
export const WEST_TEAMS: ReadonlySet<TeamAbbreviation> = new Set([
  'DAL','DEN','GSW','HOU','LAC','LAL','MEM','MIN','NOP','OKC',
  'PHX','POR','SAC','SAS','UTA'
] as TeamAbbreviation[]);

/** 赛季显示格式映射 */
export const SEASON_DISPLAY: Record<string, string> = {
  '2024-2025': '2024-25',
  '2025-2026': '2025-26',
  '2026-2027': '2026-27',
};

// ─── 格式化工具 ───────────────────────────────────────────────────────────────

/** 安全数字格式化，处理 null/undefined */
export function formatNumber(
  value: number | null | undefined,
  decimals: number = 1,
  fallback: string = '—'
): string {
  if (value == null || isNaN(value)) return fallback;
  return parseFloat(value.toFixed(decimals)).toString();
}

/** 百分比格式化 */
export function formatPercent(
  value: number | null | undefined,
  decimals: number = 1,
  fallback: string = '—'
): string {
  if (value == null || isNaN(value)) return fallback;
  return parseFloat((value * 100).toFixed(decimals)) + '%';
}

/** 时间格式化 MM:SS */
export function formatTime(seconds: number | null | undefined): string {
  if (seconds == null || isNaN(seconds)) return '--:--';
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

/** 大数字缩写 (K/M) */
export function abbreviateNumber(num: number, decimals: number = 1): string {
  if (num == null || isNaN(num)) return '—';
  if (num >= 1_000_000) return (num / 1_000_000).toFixed(decimals) + 'M';
  if (num >= 1_000) return (num / 1_000).toFixed(decimals) + 'K';
  return num.toString();
}

// ─── 球队工具 ─────────────────────────────────────────────────────────────────

/** 判断球队所属分区 */
export function getConference(team: TeamAbbreviation): Conference {
  if (EAST_TEAMS.has(team)) return 'East';
  if (WEST_TEAMS.has(team)) return 'West';
  return 'East'; // fallback
}

/** 球队显示名（从 abbrev → full name）*/
export function getTeamDisplayName(abbr: string): string {
  const mapping: Record<string, string> = {
    'ATL': 'Atlanta Hawks',    'BOS': 'Boston Celtics',
    'BKN': 'Brooklyn Nets',    'CHA': 'Charlotte Hornets',
    'CHI': 'Chicago Bulls',     'CLE': 'Cleveland Cavaliers',
    'DET': 'Detroit Pistons',   'IND': 'Indiana Pacers',
    'MIA': 'Miami Heat',       'MIL': 'Milwaukee Bucks',
    'NYK': 'New York Knicks',   'ORL': 'Orlando Magic',
    'PHI': 'Philadelphia 76ers','TOR': 'Toronto Raptors',
    'WAS': 'Washington Wizards',
    'DAL': 'Dallas Mavericks',  'DEN': 'Denver Nuggets',
    'GSW': 'Golden State Warriors','HOU': 'Houston Rockets',
    'LAC': 'LA Clippers',       'LAL': 'Los Angeles Lakers',
    'MEM': 'Memphis Grizzlies',  'MIN': 'Minnesota Timberwolves',
    'NOP': 'New Orleans Pelicans','OKC': 'Oklahoma City Thunder',
    'PHX': 'Phoenix Suns',      'POR': 'Portland Trail Blazers',
    'SAC': 'Sacramento Kings',   'SAS': 'San Antonio Spurs',
    'UTA': 'Utah Jazz',
  };
  return mapping[abbr] || abbr;
}

/** 球队主色调 */
export function getTeamPrimaryColor(abbr: string): string {
  const colors: Record<string, string> = {
    'ATL': '#E03A3E','BOS': '#007A33','BKN': '#000000','CHA': '#1D1160',
    'CHI': '#CE1141','CLE': '#6F263D','DET': '#C8102E','IND': '#002D62',
    'MIA': '#98002E','MIL': '#00471B','NYK': '#006BB6','ORL': '#0077C0',
    'PHI': '#006BB6','TOR': '#CE1141','WAS': '#002B5C',
    'DAL': '#00538C','DEN': '#0E2240','GSW': '#1D428A','HOU': '#CE1141',
    'LAC': '#C8102E','LAL': '#552583','MEM': '#5D76A9','MIN': '#0C2340',
    'NOP': '#0C2340','OKC': '#007AC1','PHX': '#E56020','POR': '#E03A3E',
    'SAC': '#5A2D81','SAS': '#C4CED4','UTA': '#002B5C',
  };
  return colors[abbr] || '#1f2937';
}

// ─── 赛季工具 ─────────────────────────────────────────────────────────────────

/** 赛季字符串标准化 (2024-2025 ↔ 202425) */
export function normalizeSeason(season: string): string {
  if (/^\d{4}-\d{4}$/.test(season)) {
    const [start] = season.split('-');
    return start + (parseInt(start) + 1).toString().slice(-2);
  }
  if (/^\d{6}$/.test(season)) {
    const start = season.slice(0, 4);
    return `${start}-${parseInt(start) + 1}`;
  }
  return season;
}

/** 获取当前赛季字符串 (如 "2025-2026") */
export function getCurrentSeason(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = now.getMonth() + 1;
  const start = month >= 10 ? year : year - 1;
  return `${start}-${start + 1}`;
}

// ─── DOM 工具 ─────────────────────────────────────────────────────────────────

/** 创建 DOM 元素（带 class/attr 快捷方式）*/
export function createElement<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  attrs: Record<string, string> = {},
  children: (Node | string)[] = []
): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  Object.entries(attrs).forEach(([key, val]) => {
    if (key === 'className') el.className = val;
    else if (key === 'textContent') el.textContent = val;
    else el.setAttribute(key, val);
  });
  children.forEach(child => {
    if (typeof child === 'string') el.appendChild(document.createTextNode(child));
    else el.appendChild(child);
  });
  return el;
}

/** 显示/隐藏加载骨架屏 */
export function toggleSkeleton(show: boolean, container: HTMLElement): void {
  const skeletons = container.querySelectorAll('.skeleton');
  skeletons.forEach(el => {
    (el as HTMLElement).style.display = show ? 'block' : 'none';
  });
}

/** 显示 toast 通知 */
export type ToastType = 'success' | 'error' | 'info' | 'warn';

export function showToast(message: string, type: ToastType = 'info'): void {
  const bgMap: Record<ToastType, string> = {
    success: '#22c55e', error: '#ef4444', info: '#3b82f6', warn: '#f59e0b',
  };
  const toast = createElement('div', {
    className: `toast toast-${type}`,
    textContent: message,
  });
  Object.assign(toast.style, {
    position: 'fixed', bottom: '20px', right: '20px', zIndex: '9999',
    padding: '12px 24px', borderRadius: '8px',
    color: type === 'warn' ? '#1e293b' : '#fff',
    backgroundColor: bgMap[type],
    fontSize: '14px', fontWeight: '500', boxShadow: '0 4px 12px rgba(0,0,0,0.15)',
    transition: 'opacity 0.3s', opacity: '0',
  });
  document.body.appendChild(toast);
  requestAnimationFrame(() => { toast.style.opacity = '1'; });
  setTimeout(() => {
    toast.style.opacity = '0';
    setTimeout(() => toast.remove(), 300);
  }, 3000);
}

/** 数字计数动画 */
export function animateCount(el: HTMLElement, target: number, duration: number = 800): void {
  const start = performance.now();
  const step = (now: number) => {
    const progress = Math.min((now - start) / duration, 1);
    const eased = 1 - Math.pow(1 - progress, 3);
    const current = target * eased;
    el.textContent = target >= 100 ? current.toFixed(1) : current.toFixed(1);
    if (progress < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

// ─── 数据工具 ─────────────────────────────────────────────────────────────────

/** 简单深拷贝（JSON 安全对象）*/
export function deepClone<T>(obj: T): T {
  return JSON.parse(JSON.stringify(obj));
}

/** 数组分组 */
export function groupBy<T, K extends string | number>(
  arr: T[],
  keyFn: (item: T) => K
): Record<K, T[]> {
  return arr.reduce((acc, item) => {
    const key = keyFn(item);
    if (!acc[key]) acc[key] = [];
    acc[key].push(item);
    return acc;
  }, {} as Record<K, T[]>);
}

/** 防抖 */
export function debounce<T extends (...args: any[]) => any>(
  fn: T,
  delay: number = 300
): (...args: Parameters<T>) => void {
  let timer: ReturnType<typeof setTimeout>;
  return (...args: Parameters<T>) => {
    clearTimeout(timer);
    timer = setTimeout(() => fn(...args), delay);
  };
}

/** 节流 */
export function throttle<T extends (...args: any[]) => any>(
  fn: T,
  limit: number = 100
): (...args: Parameters<T>) => void {
  let inThrottle = false;
  return (...args: Parameters<T>) => {
    if (!inThrottle) {
      fn(...args);
      inThrottle = true;
      setTimeout(() => { inThrottle = false; }, limit);
    }
  };
}

// ─── 导出默认聚合 ────────────────────────────────────────────────────────────
export default {
  formatNumber, formatPercent, formatTime, abbreviateNumber,
  getConference, getTeamDisplayName, getTeamPrimaryColor,
  normalizeSeason, getCurrentSeason,
  createElement, toggleSkeleton, showToast, animateCount,
  deepClone, groupBy, debounce, throttle,
  EAST_TEAMS, WEST_TEAMS, SEASON_DISPLAY,
};
