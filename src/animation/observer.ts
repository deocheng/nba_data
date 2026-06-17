/**
 * NBA Data Platform — 滚动触发动画系统
 * Intersection Observer + CSS class toggling
 * 设计规范: nba-svg-viz-spec.html §6
 */

type AnimTarget = HTMLElement | string;

export function initScrollAnimations(options?: {
  threshold?: number;
  rootMargin?: string;
}): void {
  const threshold = options?.threshold ?? 0.15;
  const rootMargin = options?.rootMargin ?? '0px 0px -50px 0px';

  const observer = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      if (entry.isIntersecting) {
        entry.target.classList.add('visible');
        observer.unobserve(entry.target);
      }
    }
  }, { threshold, rootMargin });

  // Observe all .anim-fade-up and .anim-scale-x elements
  document.querySelectorAll('.anim-fade-up, .anim-scale-x').forEach((el) => {
    observer.observe(el);
  });
}

/**
 * 手动触发单个元素入场
 */
export function animateElement(el: HTMLElement, className = 'anim-fade-up'): void {
  el.classList.add(className);
  requestAnimationFrame(() => {
    el.classList.add('visible');
  });
}

/**
 * 观察新添加的动态元素
 */
export function observeNewElements(container: HTMLElement): void {
  const observer = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      if (entry.isIntersecting) {
        entry.target.classList.add('visible');
        observer.unobserve(entry.target);
      }
    }
  }, { threshold: 0.15 });

  container.querySelectorAll('.anim-fade-up, .anim-scale-x').forEach((el) => {
    observer.observe(el);
  });
}
