/**
 * NBA Data Platform — PER vs USG% 球员效率象限散点图
 * 设计规范: nba-design-spec.html §6
 */

import * as echarts from 'echarts';
import { getBaseChartOptions, COLORS } from './theme';
import type { PlayerAdvanced } from '../api';

export function renderEfficiencyChart(
  container: HTMLElement,
  data: PlayerAdvanced[]
) {
  const chart = echarts.init(container);

  // 四象限分割点
  const leagueAvgPer = data.reduce((s, d) => s + d.per, 0) / data.length;
  const leagueAvgUsg = data.reduce((s, d) => s + d.usg_pct, 0) / data.length;

  const scatterData = data.map(d => ({
    value: [d.usg_pct, d.per],
    name: d.player,
    team: d.team_abbr,
    itemStyle: {
      color: d.per > leagueAvgPer
        ? new (echarts as any).graphic.LinearGradient(0, 0, 0, 1, [
            { offset: 0, color: COLORS.accent },
            { offset: 1, color: COLORS.primary },
          ])
        : COLORS.text3,
    },
  }));

  chart.setOption({
    ...getBaseChartOptions(),
    grid: {
      left: 56,
      right: 40,
      top: 32,
      bottom: 48,
      containLabel: true,
    },
    xAxis: {
      type: 'value',
      name: 'USG% (使用率)',
      nameTextStyle: { fontFamily: 'Fira Code, monospace', fontSize: 11, color: COLORS.text2 },
      axisLabel: { fontFamily: 'Fira Code, monospace', fontSize: 11, color: COLORS.text2, formatter: '{value}%' },
      splitLine: { lineStyle: { color: '#F1F5F9', type: 'dashed' } },
    },
    yAxis: {
      type: 'value',
      name: 'PER (效率值)',
      nameTextStyle: { fontFamily: 'Fira Code, monospace', fontSize: 11, color: COLORS.text2 },
      axisLabel: { fontFamily: 'Fira Code, monospace', fontSize: 11, color: COLORS.text2 },
      splitLine: { lineStyle: { color: '#F1F5F9', type: 'dashed' } },
    },
    series: [
      {
        type: 'scatter',
        data: scatterData,
        symbolSize: (val: number[]) => Math.max(8, Math.min(val[1] * 1.2, 28)),
        emphasis: {
          scale: 1.5,
          label: {
            show: true,
            formatter: (p: any) => p.name,
            position: 'top',
            fontFamily: 'Fira Sans, sans-serif',
            fontSize: 12,
            fontWeight: 'bold',
            color: COLORS.text,
          },
        },
      },
      // 四象限辅助线
      {
        type: 'line',
        markLine: {
          silent: true,
          symbol: 'none',
          lineStyle: { color: COLORS.border, type: 'dashed', width: 1 },
          data: [
            { yAxis: leagueAvgPer, label: { formatter: `PER Avg: ${leagueAvgPer.toFixed(1)}`, fontSize: 10 } },
            { xAxis: leagueAvgUsg, label: { formatter: `USG% Avg: ${leagueAvgUsg.toFixed(1)}%`, fontSize: 10 } },
          ],
        },
        data: [],
      },
    ],
    tooltip: {
      ...(getBaseChartOptions().tooltip as any),
      formatter: (p: any) => {
        const d = p.data;
        return `<b>${d.name}</b> (${d.team})<br/>
          USG%: ${d.value[0].toFixed(1)}%<br/>
          PER: ${d.value[1].toFixed(1)}`;
      },
    },
  } as any);

  return chart;
}
