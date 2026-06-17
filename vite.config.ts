// vite.config.ts — Vite 构建配置
// NBA Data Platform — Multi-page TypeScript Migration

import { defineConfig } from 'vite';
import { resolve, dirname } from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname  = dirname(__filename);

export default defineConfig({
  // 资源基础路径 (Flask 从 /static/dist/ 服务)
  base: '/static/dist/',

  // 开发服务器（代理 Flask API，避免 CORS）
  server: {
    port: 3000,
    open: false,
    proxy: {
      '/api': {
        target: 'http://localhost:5000',
        changeOrigin: true,
      },
      '/docs': {
        target: 'http://localhost:5000',
        changeOrigin: true,
      },
    },
  },

  // 构建配置 — 多页面应用
  build: {
    outDir: resolve(__dirname, 'static/dist'),
    assetsDir: 'assets',
    emptyOutDir: true,
    sourcemap: true,
    target: 'es2020',
    rollupOptions: {
      input: {
        // 全局工具入口 (JS-only，无 HTML)
        main:      resolve(__dirname, 'src/main.ts'),
        // 页面入口 (HTML → TS)
        index:     resolve(__dirname, 'index.html'),
        dashboard: resolve(__dirname, 'dashboard.html'),
        players:   resolve(__dirname, 'players.html'),
        teams:     resolve(__dirname, 'teams.html'),
        trends:    resolve(__dirname, 'trends.html'),
      },
      output: {
        entryFileNames:  'assets/[name].[hash].js',
        chunkFileNames:  'assets/[name].[hash].js',
        assetFileNames:  'assets/[name].[hash].[ext]',
        // Vendor 分包
        manualChunks(id) {
          if (id.includes('node_modules/chart.js')) return 'vendor-chart';
          if (id.includes('node_modules/echarts')) return 'vendor-echarts';
        },
      },
    },
    minify: 'esbuild',
  },

  // 路径别名
  resolve: {
    alias: {
      '@':            resolve(__dirname, 'src'),
      '@/types':      resolve(__dirname, 'src/types'),
      '@/utils':      resolve(__dirname, 'src/utils'),
      '@/charts':     resolve(__dirname, 'src/charts'),
      '@/components': resolve(__dirname, 'src/components'),
    },
  },

  // CSS modules
  css: {
    modules: {
      localsConvention: 'camelCaseOnly',
    },
  },

  // 依赖预构建
  optimizeDeps: {
    include: ['chart.js'],
  },

  envPrefix: 'VITE_',
});
