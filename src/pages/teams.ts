/**
 * NBA Data Platform — Teams Page Entry
 * 设计规范: nba-design-spec.html §8.1 (Teams)
 */

import { initTheme } from '../theme';
import { initScrollAnimations } from '../animation/observer';
import { initChartEntrance } from '../animation/chart-enter';
import { renderSidebar } from '../components/nav';
import { renderStandingsChart } from '../charts/standings';
import { renderEfficiencyChart } from '../charts/efficiency';
import {
  fetchStandings,
  fetchTeamAdvanced,
  getFallbackStandings,
} from '../api';
import type { TeamAdvanced } from '../api';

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
    activeId: 'teams',
  });
}

const skeleton = document.getElementById('skeleton-loader');
if (skeleton) setTimeout(() => skeleton.classList.add('hidden'), 800);

// ── 战绩 ──
(async function loadTeams() {
  const container = document.getElementById('chart-teams');
  if (!container) return;

  try {
    const data = await fetchStandings();
    renderStandingsChart(container, data);
  } catch {
    renderStandingsChart(container, getFallbackStandings());
  }
})();

// ── 攻防效率象限 ──
(async function loadNetRtg() {
  const container = document.getElementById('chart-net-rtg');
  if (!container) return;

  try {
    const data = await fetchTeamAdvanced();

    // 转成 PlayerAdvanced 兼容格式给效率象限图
    const adapted = data.map((d) => ({
      player: d.team,
      team_abbr: d.team_abbr,
      per: d.off_rtg - 90,   // 用 ORtg 映射到 PER 轴
      usg_pct: 120 - d.def_rtg, // DRtg 反转映射到 USG% 轴
      ts_pct: d.net_rtg,
    }));
    renderEfficiencyChart(container, adapted);
  } catch {
    // 兜底
    const fb = getFallbackStandings();
    const adapted = fb.slice(0, 12).map((d) => ({
      player: d.team,
      team_abbr: d.team_abbr,
      per: d.win_pct * 40,
      usg_pct: 40 - d.win_pct * 20,
    }));
    renderEfficiencyChart(container, adapted as any);
  }
})();

// ── 防守效率 ──
(async function loadDefense() {
  const container = document.getElementById('chart-defense');
  if (!container) return;

  try {
    const data = await fetchTeamAdvanced();
    const sorted = [...data].sort((a, b) => a.def_rtg - b.def_rtg).slice(0, 8);

    // 用 Standings chart 格式展示防守排名
    const adapted = sorted.map((d) => ({
      team: d.team,
      team_abbr: d.team_abbr,
      wins: Math.round((120 - d.def_rtg) * 3), // 防守好=更多"胜场"
      losses: 0,
      win_pct: (120 - d.def_rtg) / 20,
      conference: '',
    }));

    renderStandingsChart(container, adapted);
  } catch {
    renderStandingsChart(container, getFallbackStandings().slice(0, 8));
  }
})();
