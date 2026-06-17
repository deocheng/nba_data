/**
 * NBA Data Platform — 历史趋势双Y轴折线图
 * 设计规范: nba-design-spec.html §6.3
 */

import * as echarts from 'echarts';
import { getBaseChartOptions, COLORS } from './theme';
import type { LeagueAvg } from '../api';

export function renderTrendsChart(
  container: HTMLElement,
  data: LeagueAvg[]
) {
  const chart = echarts.init(container);
  const sorted = [...data].sort((a, b) => a.season.localeCompare(b.season));

  const seasons = sorted.map(d => d.season);
  const ppg = sorted.map(d => +d.ppg.toFixed(1));
  const threePA = sorted.map(d => +d.three_pa.toFixed(1));

  chart.setOption({
    ...getBaseChartOptions(),
    grid: {
      left: 48,
      right: 72,
      top: 24,
      bottom: 36,
      containLabel: true,
    },
    legend: {
      data: ['场均得分 (PPG)', '三分出手 (3PA)'],
      bottom: 0,
    },
    xAxis: {
      type: 'category',
      data: seasons,
      axisLabel: {
        fontFamily: 'Fira Code, monospace',
        fontSize: 11,
        color: COLORS.text2,
      },
      axisLine: { lineStyle: { color: COLORS.border } },
      axisTick: { show: false },
    },
    yAxis: [
      {
        type: 'value',
        name: 'PPG',
        nameTextStyle: { fontFamily: 'Fira Code, monospace', fontSize: 11, color: COLORS.accent },
        axisLabel: { fontFamily: 'Fira Code, monospace', fontSize: 11, color: COLORS.accent },
        splitLine: { lineStyle: { color: '#F1F5F9', type: 'dashed' } },
        min: (v: { min: number }) => Math.floor(v.min - 2),
      },
      {
        type: 'value',
        name: '3PA',
        nameTextStyle: { fontFamily: 'Fira Code, monospace', fontSize: 11, color: COLORS.purple },
        axisLabel: { fontFamily: 'Fira Code, monospace', fontSize: 11, color: COLORS.purple },
        splitLine: { show: false },
        min: (v: { min: number }) => Math.floor(v.min - 2),
      },
    ],
    series: [
      {
        name: '场均得分 (PPG)',
        type: 'line',
        data: ppg,
        yAxisIndex: 0,
        smooth: true,
        symbol: 'circle',
        symbolSize: 6,
        lineStyle: { color: COLORS.accent, width: 2.5 },
        itemStyle: { color: COLORS.accent },
        areaStyle: {
          color: new (echarts as any).graphic.LinearGradient(0, 0, 0, 1, [
            { offset: 0, color: 'rgba(30,64,175,0.15)' },
            { offset: 1, color: 'rgba(30,64,175,0.0)' },
          ]),
        },
      },
      {
        name: '三分出手 (3PA)',
        type: 'line',
        data: threePA,
        yAxisIndex: 1,
        smooth: true,
        symbol: 'diamond',
        symbolSize: 6,
        lineStyle: { color: COLORS.purple, width: 2.5, type: 'dashed' },
        itemStyle: { color: COLORS.purple },
        areaStyle: {
          color: new (echarts as any).graphic.LinearGradient(0, 0, 0, 1, [
            { offset: 0, color: 'rgba(124,58,237,0.1)' },
            { offset: 1, color: 'rgba(124,58,237,0.0)' },
          ]),
        },
      },
    ],
  } as any);

  return chart;
}
