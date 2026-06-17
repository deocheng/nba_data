/**
 * NBA Data Platform — 球队战绩排行 (横向条形图)
 * 设计规范: nba-design-spec.html §6.4
 */

import * as echarts from 'echarts';
import { getBaseChartOptions, COLORS, getConferenceColor } from './theme';
import type { TeamRecord } from '../api';

export function renderStandingsChart(
  container: HTMLElement,
  data: TeamRecord[]
) {
  const chart = echarts.init(container);
  const sorted = [...data].sort((a, b) => b.win_pct - a.win_pct).slice(0, 12);

  // 反转使 #1 在顶部
  const teams = sorted.map(d => d.team_abbr).reverse();
  const winPct = sorted.map(d => +(d.win_pct * 100).toFixed(1)).reverse();
  const wins = sorted.map(d => d.wins).reverse();
  const losses = sorted.map(d => d.losses).reverse();
  const confs = sorted.map(d => d.conference).reverse();

  chart.setOption({
    ...getBaseChartOptions(),
    grid: {
      left: 48,
      right: 60,
      top: 12,
      bottom: 24,
      containLabel: true,
    },
    xAxis: {
      type: 'value',
      max: 100,
      axisLabel: {
        formatter: '{value}%',
        fontSize: 11,
        color: COLORS.text2,
      },
      splitLine: { lineStyle: { color: '#F1F5F9', type: 'dashed' } },
    },
    yAxis: {
      type: 'category',
      data: teams,
      axisLabel: {
        fontFamily: 'Fira Code, JetBrains Mono, monospace',
        fontSize: 12,
        fontWeight: 'bold',
        color: COLORS.text,
      },
      axisLine: { show: false },
      axisTick: { show: false },
    },
    series: [
      {
        type: 'bar',
        data: winPct.map((v, i) => ({
          value: v,
          itemStyle: {
            color: confs[i] === 'East' ? COLORS.east : COLORS.west,
            borderRadius: [0, 6, 6, 0],
          },
        })),
        barWidth: 18,
        label: {
          show: true,
          position: 'right',
          formatter: (p: any) => `${p.value}%`,
          fontFamily: 'Fira Code, monospace',
          fontSize: 11,
          fontWeight: 'bold',
          color: COLORS.text2,
        },
        emphasis: {
          itemStyle: { shadowBlur: 10, shadowColor: 'rgba(30,64,175,0.3)' },
        },
      },
    ],
    tooltip: {
      ...(getBaseChartOptions().tooltip as any),
      formatter: (p: any) => {
        const idx = winPct.length - 1 - p.dataIndex;
        return `<b>${sorted[idx].team}</b><br/>
          胜率: ${winPct[p.dataIndex]}%<br/>
          战绩: ${wins[p.dataIndex]}-${losses[p.dataIndex]}<br/>
          分区: ${confs[p.dataIndex]}`;
      },
    },
  } as any);

  return chart;
}
