/**
 * NBA Data Platform — KPI 卡片渲染
 */

interface KpiCardData {
  id: string;
  label: string;
  value: number | string;
  subtitle?: string;
  barTheme?: string;
  suffix?: string;
}

export function renderKpiCards(container: HTMLElement, cards: KpiCardData[]): void {
  container.innerHTML = cards.map((c, i) => `
    <div class="kpi-card ${c.barTheme || ''} anim-fade-up delay-${i + 1}">
      <div class="kpi-label">${c.label}</div>
      <div class="kpi-value" id="${c.id}">${formatValue(c.value, c.suffix)}</div>
      ${c.subtitle ? `<div class="kpi-subtitle">${c.subtitle}</div>` : ''}
    </div>
  `).join('');
}

export function updateKpiValue(id: string, value: number, suffix = ''): void {
  const el = document.getElementById(id);
  if (!el) return;

  const target = value;
  const current = parseFloat(el.textContent || '0');
  const duration = 800;
  const start = performance.now();

  function animate(now: number): void {
    const elapsed = now - start;
    const progress = Math.min(elapsed / duration, 1);
    // easeOutExpo
    const eased = progress === 1 ? 1 : 1 - Math.pow(2, -10 * progress);
    const display = current + (target - current) * eased;

    el!.textContent = formatNumber(display) + (suffix ? ` ${suffix}` : '');
    if (progress < 1) {
      requestAnimationFrame(animate);
    } else {
      el!.textContent = formatNumber(target) + (suffix ? ` ${suffix}` : '');
    }
  }

  requestAnimationFrame(animate);
}

function formatValue(value: number | string, suffix?: string): string {
  if (typeof value === 'string') return value;
  const formatted = formatNumber(value);
  return suffix ? `${formatted} ${suffix}` : formatted;
}

function formatNumber(n: number): string {
  if (Number.isInteger(n)) return n.toString();
  return n.toFixed(1);
}
