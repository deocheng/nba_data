/**
 * NBA Data Platform — 侧边栏导航组件
 * 设计规范: nba-design-spec.html §5.4
 */

export interface NavItem {
  id: string;
  label: string;
  href: string;
  icon: string; // SVG inline or path
  iconColor: string; // CSS color
}

export interface NavConfig {
  brand: {
    logo: string; // URL path
    title: string;
    slogan?: string;
  };
  items: NavItem[];
  activeId: string;
}

/**
 * 渲染侧边栏导航到指定容器
 */
export function renderSidebar(container: HTMLElement, config: NavConfig): void {
  const itemsHtml = config.items.map((item) => {
    const isActive = item.id === config.activeId ? ' active' : '';
    return `
      <a href="${item.href}" class="nav-item${isActive}" data-nav="${item.id}">
        <span class="nav-icon" style="background:${item.iconColor}"></span>
        ${item.label}
      </a>
    `;
  }).join('');

  container.innerHTML = `
    <div class="sidebar-brand">
      <img src="${config.brand.logo}" alt="${config.brand.title}" onerror="this.style.display='none'">
      <div>
        <span>${config.brand.title}</span>
        ${config.brand.slogan ? `<div class="sidebar-slogan">${config.brand.slogan}</div>` : ''}
      </div>
    </div>
    <div class="sidebar-divider"></div>
    <nav class="nav-list">
      ${itemsHtml}
    </nav>
    <div class="sidebar-divider"></div>
    <div class="sidebar-footer">
      <span class="sidebar-version">v2.0 · 2026</span>
    </div>
  `;
}

/**
 * 设置当前活跃导航项
 */
export function setActiveNav(navId: string): void {
  document.querySelectorAll('.nav-item').forEach((el) => {
    el.classList.remove('active');
  });
  const target = document.querySelector(`[data-nav="${navId}"]`);
  if (target) target.classList.add('active');
}
