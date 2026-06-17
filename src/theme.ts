/**
 * NBA Data Platform — 暗色/浅色主题管理
 * 设计规范: nba-design-spec.html §8.3
 */

const THEME_KEY = 'nba-theme';
type Theme = 'light' | 'dark';

export function initTheme(): void {
  const saved = (localStorage.getItem(THEME_KEY) as Theme) || 'light';
  applyTheme(saved);

  // 绑定切换按钮
  const btn = document.getElementById('theme-toggle');
  if (btn) {
    btn.addEventListener('click', toggleTheme);
  }
}

function toggleTheme(): void {
  const current = document.documentElement.getAttribute('data-theme') as Theme || 'light';
  const next: Theme = current === 'light' ? 'dark' : 'light';
  applyTheme(next);
}

function applyTheme(theme: Theme): void {
  document.documentElement.setAttribute('data-theme', theme);
  localStorage.setItem(THEME_KEY, theme);

  const btn = document.getElementById('theme-toggle');
  if (btn) {
    btn.textContent = theme === 'dark' ? '☀️' : '🌓';
  }
}
