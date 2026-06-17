/**
 * NBA Data Platform — 图表入场动画
 * 设计规范: nba-design-spec.html §6
 * Intersection Observer 触发 ECharts 实例 resize + 动画
 */

import * as echarts from 'echarts';

/**
 * 监听图表容器入场，触发 resize 和刷新
 */
export function initChartEntrance(options?: {
  threshold?: number;
  debounceMs?: number;
}): void {
  const threshold = options?.threshold ?? 0.1;
  const debounceMs = options?.debounceMs ?? 100;

  const observer = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;

      const el = entry.target as HTMLElement;
      el.classList.add('visible');

      // 触发 ECharts resize
      const instance = (echarts as any).getInstanceByDom(el);
      if (instance) {
        setTimeout(() => instance.resize(), debounceMs);
      }

      observer.unobserve(el);
    }
  }, { threshold });

  // 观察所有图表容器
  document.querySelectorAll('.chart-container, .chart-enter').forEach((el) => {
    observer.observe(el);
  });
}

/**
 * 强制刷新页面所有 ECharts 实例
 */
export function refreshAllCharts(): void {
  document.querySelectorAll('.chart-container').forEach((el) => {
    const instance = (echarts as any).getInstanceByDom(el as HTMLElement);
    if (instance) instance.resize();
  });
}

/**
 * 为动态创建的图表容器注册观察
 */
export function observeChart(container: HTMLElement): void {
  const observer = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      if (entry.isIntersecting) {
        const el = entry.target as HTMLElement;
        el.classList.add('visible');
        const instance = (echarts as any).getInstanceByDom(el);
        if (instance) instance.resize();
        observer.unobserve(el);
      }
    }
  }, { threshold: 0.1 });

  observer.observe(container);
}
