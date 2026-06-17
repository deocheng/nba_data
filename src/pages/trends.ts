/**
 * NBA Data Platform — Trends Page Entry
 * 设计规范: nba-design-spec.html §8.1 (Trends)
 */

import * as echarts from 'echarts';
import { initTheme } from '../theme';
import { initScrollAnimations } from '../animation/observer';
import { initChartEntrance } from '../animation/chart-enter';
import { renderSidebar } from '../components/nav';
import { renderTrendsChart } from '../charts/trends';
import { getBaseChartOptions, COLORS } from '../charts/theme';
import { fetchLeagueTrends } from '../api';
import type { LeagueAvg } from '../api';

// ── 兜底数据 (必须在使用前声明) ──
const FALLBACK_TRENDS: LeagueAvg[] = [
  { season: '00-01', ppg: 94.8, rpg: 42.4, apg: 21.5, three_pa: 13.7 },
  { season: '04-05', ppg: 97.2, rpg: 42.0, apg: 21.3, three_pa: 15.8 },
  { season: '09-10', ppg: 100.4, rpg: 41.4, apg: 21.4, three_pa: 18.1 },
  { season: '14-15', ppg: 100.0, rpg: 43.1, apg: 22.0, three_pa: 22.4 },
  { season: '17-18', ppg: 106.3, rpg: 43.5, apg: 23.1, three_pa: 29.0 },
  { season: '19-20', ppg: 111.8, rpg: 44.8, apg: 24.2, three_pa: 34.1 },
  { season: '21-22', ppg: 110.6, rpg: 44.3, apg: 24.7, three_pa: 35.2 },
  { season: '22-23', ppg: 114.7, rpg: 43.7, apg: 25.5, three_pa: 35.6 },
  { season: '23-24', ppg: 114.2, rpg: 43.5, apg: 26.8, three_pa: 36.2 },
  { season: '24-25', ppg: 113.5, rpg: 43.9, apg: 26.7, three_pa: 37.1 },
  { season: '25-26', ppg: 114.2, rpg: 43.5, apg: 26.8, three_pa: 37.5 },
];

initTheme();
initScrollAnimations();
initChartEntrance();

// Sidebar
const sidebar = document.getElementById('sidebar');
if (sidebar) {
  renderSidebar(sidebar, {
    brand: {
      logo: '/static/logos/nba.png',
      title: 'NBA Analytics',
      slogan: '2025-26 赛季数据中心',
    },
    items: [
      { id: 'overview', label: 'Overview', href: '/dashboard.html', icon: '', iconColor: '#3B82F6' },
      { id: 'players',  label: 'Players',  href: '/players.html',  icon: '', iconColor: '#059669' },
      { id: 'teams',    label: 'Teams',    href: '/teams.html',    icon: '', iconColor: '#DC2626' },
      { id: 'trends',   label: 'Trends',   href: '/trends.html',   icon: '', iconColor: '#7C3AED' },
    ],
    activeId: 'trends',
  });
}

const skeleton = document.getElementById('skeleton-loader');
if (skeleton) setTimeout(() => skeleton.classList.add('hidden'), 800);

// ── 主趋势图 ──
(async function loadTrends() {
  const container = document.getElementById('chart-trends');
  if (!container) return;

  try {
    const data = await fetchLeagueTrends();
    renderTrendsChart(container, data);

    // 同时渲染子图
    renderPpgChart(data);
    render3paChart(data);
  } catch {
    const fb = FALLBACK_TRENDS;
    renderTrendsChart(container, fb);
    renderPpgChart(fb);
    render3paChart(fb);
  }
})();

// ── PPG 子图 ──
function renderPpgChart(data: LeagueAvg[]) {
  const container = document.getElementById('chart-ppg');
  if (!container) return;

  const chart = echarts.init(container);
  const sorted = [...data].sort((a, b) => a.season.localeCompare(b.season));

  chart.setOption({
    ...getBaseChartOptions(),
    xAxis: {
      type: 'category',
      data: sorted.map((d) => d.season),
      axisLabel: { fontFamily: 'Fira Code, monospace', fontSize: 10, color: COLORS.text2 },
      axisTick: { show: false },
    },
    yAxis: {
      type: 'value',
      name: 'PPG',
      nameTextStyle: { fontFamily: 'Fira Code, monospace', fontSize: 11, color: COLORS.accent },
      axisLabel: { fontFamily: 'Fira Code, monospace', fontSize: 11, color: COLORS.accent },
    },
    series: [{
      type: 'bar',
      data: sorted.map((d) => ({
        value: +d.ppg.toFixed(1),
        itemStyle: {
          color: new (echarts as any).graphic.LinearGradient(0, 0, 0, 1, [
            { offset: 0, color: COLORS.accent },
            { offset: 1, color: COLORS.primary },
          ]),
          borderRadius: [6, 6, 0, 0],
        },
      })),
      barWidth: '60%',
    }],
  } as any);
}

// ── 3PA 子图 ──
function render3paChart(data: LeagueAvg[]) {
  const container = document.getElementById('chart-3pa');
  if (!container) return;

  const chart = echarts.init(container);
  const sorted = [...data].sort((a, b) => a.season.localeCompare(b.season));

  chart.setOption({
    ...getBaseChartOptions(),
    xAxis: {
      type: 'category',
      data: sorted.map((d) => d.season),
      axisLabel: { fontFamily: 'Fira Code, monospace', fontSize: 10, color: COLORS.text2 },
      axisTick: { show: false },
    },
    yAxis: {
      type: 'value',
      name: '3PA',
      nameTextStyle: { fontFamily: 'Fira Code, monospace', fontSize: 11, color: COLORS.purple },
      axisLabel: { fontFamily: 'Fira Code, monospace', fontSize: 11, color: COLORS.purple },
    },
    series: [{
      type: 'bar',
      data: sorted.map((d) => ({
        value: +d.three_pa.toFixed(1),
        itemStyle: {
          color: new (echarts as any).graphic.LinearGradient(0, 0, 0, 1, [
            { offset: 0, color: COLORS.purple },
            { offset: 1, color: '#A78BFA' },
          ]),
          borderRadius: [6, 6, 0, 0],
        },
      })),
      barWidth: '60%',
    }],
  } as any);
}
