// viz-team-standings.ts — 东西部球队战绩对比横向条形图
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
  const res = await fetch('/api/dashboard/standings');
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const json = await res.json();
  return json.data ?? json;
}

function renderChart(canvas: HTMLCanvasElement, teams: any[]): void {
  const ctx = canvas.getContext('2d')!;

  // Separate East and West
  const east = teams.filter(t => (t.conf ?? t.conference) === 'East')
    .sort((a, b) => (b.w / (b.w + b.l)) - (a.w / (a.w + a.l)));
  const west = teams.filter(t => (t.conf ?? t.conference) === 'West')
    .sort((a, b) => (b.w / (b.w + b.l)) - (a.w / (a.w + a.l)));

  // Build labels and datasets
  const westLabels = west.map(t => t.abbr ?? t.abbreviation ?? '');
  const eastLabels = east.map(t => t.abbr ?? t.abbreviation ?? '');
  const allLabels = westLabels.reverse().concat(eastLabels.reverse());

  const westWins = west.map(t => t.w ?? 0).reverse();
  const westLoss = west.map(t => t.l ?? 0).reverse();
  const eastWins = east.map(t => t.w ?? 0).reverse();
  const eastLoss = east.map(t => t.l ?? 0).reverse();
  const allWins = westWins.concat(eastWins);
  const allLoss = westLoss.concat(eastLoss);

  new Chart(ctx, {
    type: 'bar',
    data: {
      labels: allLabels,
      datasets: [
        {
          label: '胜场',
          data: allWins,
          backgroundColor: '#22c55e',
          borderRadius: 4,
          borderSkipped: false,
        },
        {
          label: '负场',
          data: allLoss,
          backgroundColor: '#ef4444',
          borderRadius: 4,
          borderSkipped: false,
        },
      ],
    },
    options: {
      indexAxis: 'y',
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: {
          labels: { color: '#94a3b8', usePointStyle: true },
        },
        tooltip: {
          backgroundColor: '#1e293b',
          titleColor: '#e2e8f0',
          bodyColor: '#cbd5e1',
          callbacks: {
            label: (ctx: any) => {
              const total = allWins[ctx.dataIndex] + allLoss[ctx.dataIndex];
              const pct = total > 0 ? (allWins[ctx.dataIndex] / total * 100).toFixed(1) : '0';
              return `${ctx.dataset.label}: ${ctx.raw} (${pct}%)`;
            },
          },
        },
      },
      scales: {
        x: {
          stacked: true,
          title: { display: true, text: '场次', color: '#94a3b8' },
          ticks: { color: '#94a3b8' },
          grid: { color: 'rgba(148,163,184,0.1)' },
        },
        y: {
          stacked: true,
          ticks: { color: '#94a3b8', font: { weight: 'bold' } },
          grid: { display: false },
        },
      },
    },
  });
}

function getFallback(): any[] {
  return [
    { abbr:'OKC',conf:'West', w:68,l:14 },{ abbr:'BOS',conf:'East', w:64,l:18 },
    { abbr:'CLE',conf:'East', w:62,l:20 },{ abbr:'NYK',conf:'East', w:55,l:27 },
    { abbr:'DEN',conf:'West', w:54,l:28 },{ abbr:'MIL',conf:'East', w:52,l:30 },
    { abbr:'MIN',conf:'West', w:51,l:31 },{ abbr:'IND',conf:'East', w:50,l:32 },
    { abbr:'HOU',conf:'West', w:49,l:33 },{ abbr:'MEM',conf:'West', w:48,l:34 },
    { abbr:'LAL',conf:'West', w:48,l:34 },{ abbr:'DET',conf:'East', w:47,l:35 },
    { abbr:'ORL',conf:'East', w:46,l:36 },{ abbr:'ATL',conf:'East', w:44,l:38 },
    { abbr:'SAC',conf:'West', w:44,l:38 },
  ];
}
