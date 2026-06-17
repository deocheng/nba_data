/**
 * NBA Data Platform — 得分榜柱状图
 * 设计规范: nba-design-spec.html §6.3
 */

import * as echarts from 'echarts';
import { getBaseChartOptions, COLORS } from './theme';
import type { PlayerStats } from '../api';

export function renderScorersChart(
  container: HTMLElement,
  data: PlayerStats[]
) {
  const chart = echarts.init(container);
  const top = [...data].sort((a, b) => b.ppg - a.ppg).slice(0, 12);

  const players = top.map(d => d.player.split(' ').pop()).reverse();
  const ppg = top.map(d => +d.ppg.toFixed(1)).reverse();
  const teams = top.map(d => d.team_abbr).reverse();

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
      axisLabel: {
        formatter: '{value}',
        fontSize: 11,
        color: COLORS.text2,
      },
      splitLine: { lineStyle: { color: '#F1F5F9', type: 'dashed' } },
    },
    yAxis: {
      type: 'category',
      data: players,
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
        data: ppg.map((v) => ({
          value: v,
          itemStyle: {
            color: new (echarts as any).graphic.LinearGradient(0, 0, 1, 0, [
              { offset: 0, color: COLORS.accent },
              { offset: 1, color: COLORS.primary },
            ]),
            borderRadius: [0, 6, 6, 0],
          },
        })),
        barWidth: 16,
        label: {
          show: true,
          position: 'right',
          formatter: (p: any) => `${p.value}`,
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
        const idx = ppg.length - 1 - p.dataIndex;
        return `<b>${top[idx].player}</b><br/>
          场均得分: ${ppg[p.dataIndex]}<br/>
          球队: ${teams[p.dataIndex]}`;
      },
    },
  } as any);

  return chart;
}
