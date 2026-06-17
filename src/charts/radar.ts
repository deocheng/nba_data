/**
 * NBA Data Platform — 球员雷达图 (对比)
 * 设计规范: nba-design-spec.html §6.1
 * 维度: PTS / AST / REB / STL / BLK / FG%
 */

import * as echarts from 'echarts';
import { getBaseChartOptions, COLORS } from './theme';
import type { PlayerStats } from '../api';

export interface RadarPlayer {
  name: string;
  values: number[]; // 6 dimensions
}

export interface RadarConfig {
  players: RadarPlayer[];
  dimensions?: string[];
  maxValues?: number[]; // per-dimension max
}

const DEFAULT_DIMS = ['PTS', 'AST', 'REB', 'STL', 'BLK', 'FG%'];

/**
 * 渲染球员对比雷达图
 */
export function renderRadarChart(
  container: HTMLElement,
  config: RadarConfig
) {
  const chart = echarts.init(container);
  const dims = config.dimensions || DEFAULT_DIMS;
  const maxValues = config.maxValues || dims.map(() => 0);

  // 计算每维最大值
  if (maxValues[0] === 0) {
    for (const p of config.players) {
      for (let i = 0; i < dims.length; i++) {
        maxValues[i] = Math.max(maxValues[i], p.values[i] * 1.15);
      }
    }
  }

  // 颜色池
  const colorPalette = [COLORS.accent, COLORS.orange, COLORS.green, COLORS.purple, COLORS.red];

  const seriesData = config.players.map((player, i) => ({
    name: player.name,
    type: 'radar' as const,
    symbol: 'circle',
    symbolSize: 4,
    lineStyle: {
      color: colorPalette[i % colorPalette.length],
      width: 2,
    },
    areaStyle: {
      color: colorPalette[i % colorPalette.length],
      opacity: 0.08,
    },
    itemStyle: {
      color: colorPalette[i % colorPalette.length],
    },
    data: [
      {
        value: player.values,
        name: player.name,
      },
    ],
    emphasis: {
      lineStyle: { width: 3 },
      areaStyle: { opacity: 0.2 },
    },
  }));

  chart.setOption({
    ...getBaseChartOptions(),
    legend: {
      data: config.players.map((p) => p.name),
      bottom: 0,
      icon: 'roundRect',
      itemWidth: 10,
      itemHeight: 4,
      textStyle: {
        fontFamily: 'Fira Sans, sans-serif',
        fontSize: 12,
        color: COLORS.text,
      },
    },
    radar: {
      center: ['50%', '48%'],
      radius: '60%',
      axisName: {
        fontFamily: 'Fira Code, monospace',
        fontSize: 11,
        fontWeight: 'bold',
        color: COLORS.text2,
        formatter: (value: string, indicator: any) => {
          return `${indicator.name}\n${indicator.max.toFixed(indicator.max < 10 ? 1 : 0)}`;
        },
      },
      indicator: dims.map((dim, i) => ({
        name: dim,
        max: Math.ceil(maxValues[i] * 10) / 10,
      })),
      splitArea: {
        areaStyle: {
          color: ['rgba(219,234,254,0.3)', 'rgba(219,234,254,0.1)', 'rgba(219,234,254,0.3)', 'rgba(219,234,254,0.1)'],
        },
      },
      splitLine: {
        lineStyle: { color: COLORS.border },
      },
      axisLine: {
        lineStyle: { color: COLORS.border },
      },
    },
    series: seriesData,
  } as any);

  return chart;
}

/**
 * 从 PlayerStats 数组提取雷达图数据
 */
export function playersToRadarData(
  players: PlayerStats[],
  maxCount = 3
): RadarConfig {
  const selected = players.slice(0, maxCount);

  return {
    players: selected.map((p) => ({
      name: p.player,
      values: [
        p.ppg,
        p.apg,
        p.rpg,
        p.spg ?? 0,
        p.bpg ?? 0,
        (p.fg_pct ?? 0) * 100,
      ],
    })),
    dimensions: DEFAULT_DIMS,
  };
}
