// constants.ts — 常量定义模块 ( migrated from static/modules/constants.js )
// NBA Data Platform — TypeScript Migration

/** API 基础路径（开发/生产环境切换）*/
export const API_BASE: string =
  (import.meta as any).env?.VITE_API_BASE ?? '/api';

/** Chart.js 全局默认配置 */
export const CHART_DEFAULTS = {
  responsive: true,
  maintainAspectRatio: false,
  plugins: {
    legend: {
      labels: {
        usePointStyle: true,
        padding: 16,
        font: { size: 12, family: "'Inter', sans-serif" },
      },
    },
    tooltip: {
      backgroundColor: 'rgba(15,23,42,0.9)',
      titleFont: { size: 13, weight: 'bold' },
      bodyFont: { size: 12 },
      padding: 12,
      cornerRadius: 8,
      displayColors: true,
      boxPadding: 4,
    },
  },
  animation: {
    duration: 750,
    easing: 'easeOutQuart' as const,
  },
} as const;

/** 主题色（对应 CSS 变量）*/
export const THEME = {
  primary: '#1e40af',
  secondary: '#64748b',
  success: '#22c55e',
  warning: '#f59e0b',
  danger: '#ef4444',
  info: '#3b82f6',
  dark: '#0f172a',
  light: '#f8fafc',
} as const;

/** 图表配色方案（有序分类）*/
export const CHART_COLORS = [
  '#1e40af','#3b82f6','#60a5fa','#93c5fd', // 蓝
  '#dc2626','#ef4444','#f87171','#fca5a5', // 红
  '#16a34a','#22c55e','#4ade80','#86efac', // 绿
  '#ca8a04','#eab308','#facc15','#fde047', // 黄
  '#9333ea','#a855f7','#c084fc','#d8b4fe', // 紫
] as const;

/** 东西部分区配色 */
export const CONFERENCE_COLORS = {
  East: '#1e40af',
  West: '#dc2626',
} as const;

/** 赛季列表（下拉框用）*/
export const SEASONS: string[] = [
  '2025-2026','2024-2025','2023-2024','2022-2023',
  '2021-2022','2020-2021','2019-2020','2018-2019',
  '2017-2018','2016-2017',
];

/** 标签页配置（仪表盘用）*/
export const DASHBOARD_TABS = [
  { id: 'overview',  label: '总览',   icon: '📊' },
  { id: 'scorers',   label: '得分榜', icon: '🏀' },
  { id: 'standings', label: '战绩',   icon: '📋' },
  { id: 'trend',     label: '趋势',   icon: '📈' },
  { id: 'efficiency',label: '效率',   icon: '⚡' },
] as const;

/** 每页显示条数选项 */
export const PAGE_SIZE_OPTIONS: number[] = [10, 20, 50, 100];

/** 默认每页条数 */
export const DEFAULT_PAGE_SIZE: number = 20;

/** 请求超时（ms）*/
export const API_TIMEOUT: number = 10_000;

/** 本地存储 key 前缀 */
export const STORAGE_PREFIX: string = 'nba_dashboard_';

/** 是否启用 console.debug 日志 */
export const DEBUG: boolean =
  (import.meta as any).env?.DEV ?? false;
