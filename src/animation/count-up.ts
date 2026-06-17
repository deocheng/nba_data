/**
 * NBA Data Platform — 数字跳跃动画
 * requestAnimationFrame + easeOutExpo
 */

export function countUp(
  el: HTMLElement,
  target: number,
  options?: {
    duration?: number;
    decimals?: number;
    suffix?: string;
    prefix?: string;
  }
): Promise<void> {
  const duration = options?.duration ?? 800;
  const decimals = options?.decimals ?? 1;
  const suffix = options?.suffix ?? '';
  const prefix = options?.prefix ?? '';

  const current = parseFloat(el.textContent || '0');
  const start = performance.now();

  return new Promise((resolve) => {
    function animate(now: number): void {
      const elapsed = now - start;
      const progress = Math.min(elapsed / duration, 1);
      // easeOutExpo
      const eased = progress === 1 ? 1 : 1 - Math.pow(2, -10 * progress);
      const display = current + (target - current) * eased;

      el.textContent = `${prefix}${display.toFixed(decimals)}${suffix}`;

      if (progress < 1) {
        requestAnimationFrame(animate);
      } else {
        el.textContent = `${prefix}${target.toFixed(decimals)}${suffix}`;
        resolve();
      }
    }
    requestAnimationFrame(animate);
  });
}

/**
 * 批量 countUp
 */
export function countUpAll(
  targets: Array<{ el: HTMLElement; value: number; suffix?: string }>,
  stagger = 100
): Promise<void[]> {
  const promises = targets.map((t, i) => {
    return new Promise<void>((resolve) => {
      setTimeout(() => {
        countUp(t.el, t.value, { suffix: t.suffix }).then(resolve);
      }, i * stagger);
    });
  });
  return Promise.all(promises);
}
