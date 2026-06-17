/**
 * NBA Data Platform — ECharts Chart Theme
 * 设计规范: nba-design-spec.html §6
 */

/**
 * 共享的文本样式
 */
const textStyle = {
  fontFamily: 'Fira Code, JetBrains Mono, monospace',
  fontSize: 11,
  color: '#64748B',
};

/**
 * 浅色主题 ECharts 全局配置
 */
export function getBaseChartOptions() {
  return {
    textStyle,
    animation: true,
    animationDuration: 800,
    animationEasing: 'cubicOut',
    grid: {
      left: 48,
      right: 24,
      top: 24,
      bottom: 36,
      containLabel: true,
    },
    tooltip: {
      backgroundColor: '#FFFFFF',
      borderColor: '#DBEAFE',
      borderWidth: 1,
      borderRadius: 8,
      padding: [12, 16],
      textStyle: {
        fontFamily: 'Fira Sans, sans-serif',
        fontSize: 13,
        color: '#1E3A8A',
      },
      extraCssText: 'box-shadow: 0 4px 12px rgba(30,58,138,0.08);',
    },
    legend: {
      icon: 'roundRect',
      itemWidth: 8,
      itemHeight: 8,
      textStyle: {
        fontFamily: 'Fira Sans, sans-serif',
        fontSize: 12,
        color: '#64748B',
      },
    },
  };
}

/**
 * 颜色调色板
 */
export const COLORS = {
  primary: '#1E40AF',
  accent: '#3B82F6',
  accentSoft: '#DBEAFE',
  orange: '#D97706',
  orangeLight: '#FBBF24',
  green: '#059669',
  red: '#DC2626',
  purple: '#7C3AED',
  text: '#1E3A8A',
  text2: '#64748B',
  text3: '#94A3B8',
  surface: '#F8FAFC',
  border: '#E2E8F0',
  east: '#1E40AF',
  west: '#DC2626',
} as const;

/**
 * 会议色映射
 */
export function getConferenceColor(conference: string): string {
  return conference === 'East' ? COLORS.east : COLORS.west;
}
