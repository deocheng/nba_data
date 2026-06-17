// viz-player-efficiency.ts — PER vs USG% 象限散点图
import Chart from 'chart.js/auto';
import { showToast } from '../utils/utils.js';

document.addEventListener('DOMContentLoaded', async () => {
  await initChart();
});

async function initChart(): Promise<void> {
  const canvas = document.getElementById('viz-canvas') as HTMLCanvasElement | null;
  if (!canvas) return;

  try {
    const data = await fetchData();
    renderChart(canvas, data);
  } catch (e: any) {
    showToast('加载失败，使用回退数据', 'warn');
    renderChart(canvas, getFallback());
  }
}

async function fetchData(): Promise<any[]> {
  const res = await fetch('/api/dashboard/efficiency');
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const json = await res.json();
  return json.data ?? json;
}

function renderChart(canvas: HTMLCanvasElement, players: any[]): void {
  const ctx = canvas.getContext('2d')!;
  const dataset = players.slice(0, 50).map(p => ({
    x: p.usg ?? p.usg_percent ?? 0,
    y: p.per ?? 0,
    name: p.name ?? p.player ?? '',
    team: p.team ?? '',
    ppg: p.ppg ?? p.pts_per_game ?? 0,
  }));

  new Chart(ctx, {
    type: 'scatter',
    data: {
      datasets: [{
        label: '球员',
        data: dataset,
        backgroundColor: dataset.map((_, i) => {
          const t = i / dataset.length;
          return `rgba(59,130,246,${0.2 + t * 0.6})`;
        }),
        borderColor: '#3b82f6',
        borderWidth: 1,
      }],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { display: false },
        tooltip: {
          backgroundColor: '#1e293b',
          titleColor: '#e2e8f0',
          bodyColor: '#cbd5e1',
          callbacks: {
            label: (ctx: any) => {
              const p = dataset[ctx.dataIndex];
              return `${p.name} (${p.team}): PER ${p.y.toFixed(1)} · USG% ${p.x.toFixed(1)} · PPG ${p.ppg.toFixed(1)}`;
            },
          },
        },
      },
      scales: {
        x: {
          title: { display: true, text: '使用率 USG%', color: '#94a3b8' },
          ticks: { color: '#94a3b8' },
          grid: { color: 'rgba(148,163,184,0.1)' },
        },
        y: {
          title: { display: true, text: '效率值 PER', color: '#94a3b8' },
          ticks: { color: '#94a3b8' },
          grid: { color: 'rgba(148,163,184,0.1)' },
        },
      },
    },
  });
}

function getFallback(): any[] {
  return [
    { player:'Nikola Jokic',    per:32.8, usg_percent:29.2, team:'DEN', pts_per_game:26.4 },
    { player:'Shai G-A',        per:30.1, usg_percent:33.5, team:'OKC', pts_per_game:31.8 },
    { player:'Luka Doncic',     per:29.3, usg_percent:35.8, team:'LAL', pts_per_game:33.5 },
    { player:'Giannis A.',      per:28.7, usg_percent:34.1, team:'MIL', pts_per_game:30.2 },
    { player:'Joel Embiid',     per:27.5, usg_percent:31.0, team:'PHI', pts_per_game:24.8 },
    { player:'Jayson Tatum',    per:24.2, usg_percent:29.7, team:'BOS', pts_per_game:28.1 },
    { player:'Anthony Edwards', per:22.8, usg_percent:30.4, team:'MIN', pts_per_game:27.3 },
    { player:'Kevin Durant',    per:23.1, usg_percent:28.6, team:'PHX', pts_per_game:25.8 },
    { player:'Stephen Curry',   per:22.5, usg_percent:27.0, team:'GSW', pts_per_game:24.2 },
    { player:'LeBron James',    per:22.3, usg_percent:26.5, team:'LAL', pts_per_game:23.0 },
  ];
}
