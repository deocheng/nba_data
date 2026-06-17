/**
 * NBA Data Platform — 骨架屏组件
 * 设计规范: nba-design-spec.html §B.8
 * 数据加载前占位的渐变脉冲动画
 */

export interface SkeletonConfig {
  rows?: number;       // 骨架行数
  mode?: 'kpi' | 'card' | 'chart' | 'list';
  autoHide?: number;   // 自动隐藏延迟 (ms), 默认 800
}

/**
 * 创建骨架屏并返回控制句柄
 */
export function createSkeleton(
  container: HTMLElement,
  config: SkeletonConfig = {}
): { show: () => void; hide: () => void; element: HTMLElement } {
  const rows = config.rows ?? (config.mode === 'kpi' ? 4 : 5);
  const autoHide: number = config.autoHide ?? (config.mode === 'kpi' ? 800 : 1200);

  const skeleton = document.createElement('div');
  skeleton.className = 'skeleton-loader';
  skeleton.id = 'skeleton-loader';

  // 根据不同模式生成不同布局
  if (config.mode === 'kpi') {
    skeleton.innerHTML = Array.from({ length: 4 }, () => `
      <div style="display:flex;align-items:center;gap:12px;padding:16px;background:var(--color-surface);border-radius:var(--radius-card);">
        <div class="sk-row" style="width:60px;height:32px"></div>
        <div class="sk-row" style="width:40%;height:16px"></div>
      </div>
    `).join('');
  } else if (config.mode === 'chart') {
    skeleton.innerHTML = `
      <div class="sk-row" style="width:30%;height:20px;margin-bottom:12px"></div>
      <div class="sk-row" style="width:100%;height:100%;min-height:320px;border-radius:12px"></div>
    `;
  } else {
    skeleton.innerHTML = Array.from({ length: rows }, (_, i) => {
      const widths = ['30%', '60%', '45%', '80%', '50%', '70%', '35%', '55%'];
      return `<div class="sk-row" style="width:${widths[i % widths.length]}"></div>`;
    }).join('');
  }

  container.prepend(skeleton);

  // 自动隐藏
  if (autoHide > 0) {
    setTimeout(() => skeleton.classList.add('hidden'), autoHide);
  }

  return {
    show: () => skeleton.classList.remove('hidden'),
    hide: () => skeleton.classList.add('hidden'),
    element: skeleton,
  };
}

/**
 * 快速创建页面级骨架屏
 */
export function showPageSkeleton(container: HTMLElement): ReturnType<typeof createSkeleton> {
  return createSkeleton(container, { mode: 'kpi' });
}
