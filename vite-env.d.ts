/// <reference types="vite/client" />

// NBA Data Platform - Global type declarations

declare interface Window {
  NBA_DATA?: {
    apiBase: string;
    currentTeam?: string;
    currentPlayer?: string;
  };
}

// Chart.js custom plugin type
declare module 'chartjs-plugin-datalabels' {
  export const ChartDataLabels: any;
}

// ECharts
declare module 'echarts' {
  export function init(dom: HTMLElement, theme?: string, opts?: any): EChartsInstance;
  export function use(locale: string): void;
}

interface EChartsInstance {
  setOption(option: any, notMerge?: boolean, lazyUpdate?: boolean): void;
  resize(): void;
  dispose(): void;
  on(event: string, handler: Function): void;
  showLoading(opts?: any): void;
  hideLoading(): void;
}

declare module '*.html' {
  const content: string;
  export default content;
}

declare module '*.css' {
  const classes: { readonly [key: string]: string };
  export default classes;
}

declare module '*.svg' {
  const content: string;
  export default content;
}

declare module '*.json' {
  const value: any;
  export default value;
}
