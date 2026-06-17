// main.ts — 全局入口（替代 static/modules/ 全部脚本）
// NBA Data Platform — TypeScript Migration
// ────────────────────────────────────────────────────
// 职责：初始化主题、注册全局工具、挂载页面路由
// 通过 Vite 构建后由 static/dist/assets/main.[hash].js 加载
// ────────────────────────────────────────────────────

import { showToast, getCurrentSeason } from './utils/utils.js';
import { THEME, DEBUG } from './utils/constants.js';

// ─── 主题初始化 ────────────────────────────────────────────────────────

const STORAGE_KEY = 'nba_dashboard_theme';

function initTheme(): void {
  const saved = localStorage.getItem(STORAGE_KEY);
  const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
  const theme = saved ?? (prefersDark ? 'dark' : 'light');
  document.documentElement.setAttribute('data-theme', theme);
  if (DEBUG) console.log(`[Theme] initialized: ${theme}`);
}

function toggleTheme(): void {
  const current = document.documentElement.getAttribute('data-theme') ?? 'light';
  const next = current === 'light' ? 'dark' : 'light';
  document.documentElement.setAttribute('data-theme', next);
  localStorage.setItem(STORAGE_KEY, next);
  showToast(`已切换至 ${next === 'light' ? '浅色' : '深色'}模式`, 'info');
  if (DEBUG) console.log(`[Theme] toggled: ${current} → ${next}`);
}

// ─── 页面路由（SPA 模式，可选）────────────────────────────────────

type PageName = 'dashboard' | 'standings' | 'players' | 'trend';

const PAGE_TITLES: Record<PageName, string> = {
  dashboard:  '总览 — NBA Data Platform',
  standings:  '战绩 — NBA Data Platform',
  players:    '球员 — NBA Data Platform',
  trend:      '趋势 — NBA Data Platform',
};

function navigateTo(page: PageName): void {
  // 如果使用了 SPA 路由，此处切换视图
  // 当前仍为多页面，直接 location 跳转
  const routes: Record<PageName, string> = {
    dashboard:  '/static/dashboard.html',
    standings:  '/static/standings.html',
    players:    '/static/players.html',
    trend:      '/static/trend.html',
  };
  window.location.href = routes[page] ?? routes.dashboard;
}

// ─── 全局错误处理 ────────────────────────────────────────────────────

window.addEventListener('error', (evt) => {
  if (DEBUG) console.error('[Global Error]', evt.error ?? evt.message);
  // 可以选择性展示 toast，但避免刷屏：
  // showToast('页面发生错误，请刷新', 'error');
});

window.addEventListener('unhandledrejection', (evt) => {
  if (DEBUG) console.error('[Unhandled Promise]', evt.reason);
});

// ─── 暴露全局 API（兼容旧版 inline 脚本）────────────────────────────

// 将关键工具挂载到 window，方便旧页面临时过渡
(window as any).NBA = {
  utils:    { showToast, getCurrentSeason, initTheme, toggleTheme },
  navigate:  navigateTo,
  theme:     { init: initTheme, toggle: toggleTheme },
};

// ─── 初始化 ──────────────────────────────────────────────────────────

initTheme();

if (DEBUG) {
  console.log('%c🏀 NBA Data Platform — TypeScript Initialized', 'color:#1e40af;font-weight:bold;font-size:14px;');
  console.log(`Environment: ${(import.meta as any).env?.MODE ?? 'unknown'}`);
}

// 导出供页面入口使用
export { initTheme, toggleTheme, navigateTo };
