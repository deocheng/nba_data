/**
 * NBA Data Platform — 页脚组件
 * 设计规范: nba-design-spec.html §5.6
 */

export interface FooterConfig {
  text?: string;
  links?: Array<{ label: string; href: string }>;
  showDivider?: boolean;
}

/**
 * 渲染页脚到容器
 */
export function renderFooter(
  container: HTMLElement,
  config: FooterConfig = {}
): void {
  const text = config.text || 'NBA Analytics · Data: 2025-26 Season · Built with WorkBuddy';
  const linksHtml = config.links
    ? config.links.map((l) => `<a href="${l.href}" class="footer-link">${l.label}</a>`).join(' · ')
    : '';

  container.className = `nba-footer${config.showDivider !== false ? '' : ' no-divider'}`;
  container.innerHTML = `
    <span>${text}</span>
    ${linksHtml ? `<span class="footer-links">${linksHtml}</span>` : ''}
  `;
}
