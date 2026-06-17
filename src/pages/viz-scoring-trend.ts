// viz-scoring-trend.ts — NBA 历史得分趋势双Y轴折线图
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
  const res = await fetch('/api/dashboard/trend');
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const json = await res.json();
  return json.data ?? json;
}

function renderChart(canvas: HTMLCanvasElement, data: any[]): void {
  const ctx = canvas.getContext('2d')!;

  // Sort by season
  data.sort((a, b) => (a.season ?? '').localeCompare(b.season ?? ''));

  new Chart(ctx, {
    type: 'line',
    data: {
      labels: data.map(d => d.season ?? ''),
      datasets: [
        {
          label: '场均得分 PPG',
          data: data.map(d => d.ppg ?? d.pts ?? 0),
          borderColor: '#3b82f6',
          backgroundColor: 'rgba(59,130,246,0.1)',
          borderWidth: 2.5,
          tension: 0.3,
          fill: true,
          pointRadius: 4,
          pointBackgroundColor: '#3b82f6',
          pointBorderColor: '#1e293b',
          pointBorderWidth: 2,
          yAxisID: 'y',
        },
        {
          label: '三分出手 3PA',
          data: data.map(d => d.tpa ?? d.x3pa ?? 0),
          borderColor: '#ef4444',
          backgroundColor: 'rgba(239,68,68,0.1)',
          borderWidth: 2.5,
          tension: 0.3,
          fill: true,
          pointRadius: 4,
          pointBackgroundColor: '#ef4444',
          pointBorderColor: '#1e293b',
          pointBorderWidth: 2,
          yAxisID: 'y1',
        },
      ],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      interaction: { mode: 'index', intersect: false },
      plugins: {
        legend: {
          labels: { color: '#94a3b8', usePointStyle: true, padding: 20 },
        },
        tooltip: {
          backgroundColor: '#1e293b',
          titleColor: '#e2e8f0',
          bodyColor: '#cbd5e1',
        },
      },
      scales: {
        y: {
          type: 'linear',
          position: 'left',
          title: { display: true, text: '场均得分', color: '#3b82f6' },
          ticks: { color: '#94a3b8' },
          grid: { color: 'rgba(148,163,184,0.1)' },
        },
        y1: {
          type: 'linear',
          position: 'right',
          title: { display: true, text: '三分出手', color: '#ef4444' },
          ticks: { color: '#94a3b8' },
          grid: { drawOnChartArea: false },
        },
        x: {
          ticks: { color: '#94a3b8', maxRotation: 45 },
          grid: { color: 'rgba(148,163,184,0.1)' },
        },
      },
    },
  });
}

function getFallback(): any[] {
  return [
    { season:'1997-98', ppg:95.6, tpa:12.7 },
    { season:'1999-00', ppg:97.5, tpa:13.0 },
    { season:'2001-02', ppg:95.5, tpa:14.7 },
    { season:'2003-04', ppg:93.4, tpa:14.9 },
    { season:'2005-06', ppg:97.0, tpa:16.0 },
    { season:'2007-08', ppg:99.9, tpa:18.1 },
    { season:'2009-10', ppg:100.4, tpa:18.1 },
    { season:'2011-12', ppg:96.3, tpa:18.4 },
    { season:'2013-14', ppg:101.0, tpa:21.5 },
    { season:'2015-16', ppg:102.7, tpa:24.1 },
    { season:'2017-18', ppg:106.3, tpa:29.0 },
    { season:'2019-20', ppg:111.8, tpa:34.1 },
    { season:'2021-22', ppg:110.6, tpa:35.2 },
    { season:'2023-24', ppg:114.9, tpa:35.1 },
    { season:'2025-26', ppg:115.6, tpa:37.0 },
  ];
}
