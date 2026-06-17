/**
 * NBA Data Platform — Dashboard Page Entry
 * 设计规范: nba-design-spec.html §8.1 (Overview)
 */

import { initTheme } from '../theme';
import { initScrollAnimations } from '../animation/observer';
import { initChartEntrance } from '../animation/chart-enter';
import { renderSidebar } from '../components/nav';
import { renderKpiCards, updateKpiValue } from '../components/kpi-card';
import { renderStandingsChart } from '../charts/standings';
import { renderScorersChart } from '../charts/scorers';
import {
  fetchKpiData,
  fetchStandings,
  fetchScorers,
  getFallbackKpi,
  getFallbackStandings,
  getFallbackScorers,
} from '../api';

// ── Init ──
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
    activeId: 'overview',
  });
}

// Hide skeleton
const skeleton = document.getElementById('skeleton-loader');
if (skeleton) setTimeout(() => skeleton.classList.add('hidden'), 800);

// ── KPI Cards ──
(async function loadKpi() {
  const container = document.getElementById('kpi-grid');
  if (!container) return;

  renderKpiCards(container, [
    { id: 'kpi-ppg', label: '场均得分', value: '--', barTheme: 'blue-bar' },
    { id: 'kpi-rpg', label: '场均篮板', value: '--', barTheme: 'orange-bar' },
    { id: 'kpi-apg', label: '场均助攻', value: '--', barTheme: 'green-bar' },
    { id: 'kpi-three-pct', label: '三分命中率', value: '--', barTheme: 'purple-bar', suffix: '%' },
  ]);

  try {
    const kpi = await fetchKpiData();
    updateKpiValue('kpi-ppg', kpi.ppg);
    updateKpiValue('kpi-rpg', kpi.rpg);
    updateKpiValue('kpi-apg', kpi.apg);
    updateKpiValue('kpi-three-pct', kpi.three_pct, '%');
  } catch {
    const fb = getFallbackKpi();
    updateKpiValue('kpi-ppg', fb.ppg);
    updateKpiValue('kpi-rpg', fb.rpg);
    updateKpiValue('kpi-apg', fb.apg);
    updateKpiValue('kpi-three-pct', fb.three_pct, '%');
  }
})();

// ── Standings Chart ──
(async function loadStandings() {
  const container = document.getElementById('chart-standings');
  if (!container) return;

  try {
    const data = await fetchStandings();
    renderStandingsChart(container, data);
  } catch {
    renderStandingsChart(container, getFallbackStandings());
  }
})();

// ── Scorers Chart ──
(async function loadScorers() {
  const container = document.getElementById('chart-scorers');
  if (!container) return;

  try {
    const data = await fetchScorers();
    renderScorersChart(container, data);
  } catch {
    renderScorersChart(container, getFallbackScorers());
  }
})();
