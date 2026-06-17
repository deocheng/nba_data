/**
 * NBA Data Platform — Players Page Entry
 * 设计规范: nba-design-spec.html §8.1 (Players)
 */

import { initTheme } from '../theme';
import { initScrollAnimations } from '../animation/observer';
import { initChartEntrance } from '../animation/chart-enter';
import { renderSidebar } from '../components/nav';
import { renderEfficiencyChart } from '../charts/efficiency';
import { renderRadarChart, playersToRadarData } from '../charts/radar';
import { renderScorersChart } from '../charts/scorers';
import {
  fetchScorers,
  fetchPlayerEfficiency,
  getFallbackScorers,
} from '../api';
import type { PlayerStats, PlayerAdvanced } from '../api';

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
    activeId: 'players',
  });
}

const skeleton = document.getElementById('skeleton-loader');
if (skeleton) setTimeout(() => skeleton.classList.add('hidden'), 800);

let cachedScorers: PlayerStats[] = [];

// ── 雷达图 ──
(async function loadRadar() {
  const container = document.getElementById('chart-radar');
  if (!container) return;

  try {
    const scorers = await fetchScorers(3);
    cachedScorers = scorers;
    const radarCfg = playersToRadarData(scorers, 3);
    renderRadarChart(container, radarCfg);
  } catch {
    const fb = getFallbackScorers().slice(0, 3);
    renderRadarChart(container, playersToRadarData(fb, 3));
  }
})();

// ── PER vs USG% ──
(async function loadEfficiency() {
  const container = document.getElementById('chart-efficiency');
  if (!container) return;

  try {
    const data = await fetchPlayerEfficiency();
    renderEfficiencyChart(container, data);
  } catch {
    renderEfficiencyChart(container, [
      { player: 'Nikola Jokic', team_abbr: 'DEN', per: 31.2, usg_pct: 29.5 },
      { player: 'Shai Gilgeous-Alexander', team_abbr: 'OKC', per: 30.1, usg_pct: 33.8 },
      { player: 'Giannis Antetokounmpo', team_abbr: 'MIL', per: 29.8, usg_pct: 35.2 },
    ]);
  }
})();

// ── 投篮效率 (Top 8) ──
(async function loadShooting() {
  const container = document.getElementById('chart-shooting');
  if (!container) return;

  try {
    const data = await fetchScorers(8);
    renderScorersChart(container, data);
  } catch {
    renderScorersChart(container, getFallbackScorers().slice(0, 8));
  }
})();
