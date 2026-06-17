/**
 * NBA Data Platform — 数据卡片包装组件
 * 设计规范: nba-design-spec.html §5.2
 * 统一的外框、标题、徽章结构，内嵌图表/列表
 */

export interface DataCardConfig {
  title: string;
  badge?: string;
  subtitle?: string;
  animationDelay?: number; // 交错延迟编号 1-10
  chartId?: string;       // 图表容器 DOM ID
  height?: 'sm' | 'md' | 'lg'; // 图表容器高度
}

/**
 * 渲染数据卡片到容器，返回内部的图表容器元素
 */
export function renderDataCard(
  parent: HTMLElement,
  config: DataCardConfig,
  innerHTML?: string
): HTMLElement {
  const delayClass = config.animationDelay ? ` delay-${config.animationDelay}` : '';
  const chartClass = config.height ? ` ${config.height}` : '';

  const wrapper = document.createElement('div');
  wrapper.className = `data-card anim-fade-up${delayClass}`;
  wrapper.innerHTML = `
    <div class="card-header">
      <span class="card-title">${config.title}</span>
      ${config.badge ? `<span class="card-badge">${config.badge}</span>` : ''}
    </div>
    ${config.subtitle ? `<div class="card-subtitle">${config.subtitle}</div>` : ''}
    <div class="chart-container${chartClass}"${config.chartId ? ` id="${config.chartId}"` : ''}>
      ${innerHTML || ''}
    </div>
  `;

  parent.appendChild(wrapper);
  return wrapper.querySelector('.chart-container') as HTMLElement;
}

/**
 * 渲染多个数据卡片到容器（数组快捷方式）
 */
export function renderDataCards(
  parent: HTMLElement,
  cards: DataCardConfig[]
): Map<string, HTMLElement> {
  const chartEls = new Map<string, HTMLElement>();
  for (const card of cards) {
    const el = renderDataCard(parent, card);
    if (card.chartId) chartEls.set(card.chartId, el);
  }
  return chartEls;
}
