/**
 * NBA Data Platform — 搜索框组件
 * 设计规范: nba-design-spec.html §5.5
 */

export interface SearchConfig {
  placeholder?: string;
  onInput?: (query: string) => void;
  onSubmit?: (query: string) => void;
  debounceMs?: number;
}

/**
 * 渲染搜索框并绑定事件
 */
export function renderSearchBox(
  container: HTMLElement,
  config: SearchConfig = {}
): { input: HTMLInputElement; clear: () => void } {
  const placeholder = config.placeholder || '搜索球员、球队...';
  const debounceMs = config.debounceMs ?? 300;

  container.innerHTML = `
    <div class="search-box">
      <svg class="search-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
        <circle cx="11" cy="11" r="8"/>
        <line x1="21" y1="21" x2="16.65" y2="16.65"/>
      </svg>
      <input type="text" placeholder="${placeholder}" autocomplete="off">
    </div>
  `;

  const input = container.querySelector('input')!;
  let debounceTimer: ReturnType<typeof setTimeout>;

  if (config.onInput || config.onSubmit) {
    input.addEventListener('input', () => {
      const q = input.value.trim();
      if (config.onInput) {
        clearTimeout(debounceTimer);
        debounceTimer = setTimeout(() => config.onInput!(q), debounceMs);
      }
    });

    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && config.onSubmit) {
        config.onSubmit(input.value.trim());
      }
    });
  }

  return {
    input,
    clear: () => {
      input.value = '';
      if (config.onInput) config.onInput('');
    },
  };
}
