// pages/profile/profile.js
const api = require('../../utils/api');

Page({
  data: {
    version: '1.0.0',
    apiStatus: 'checking',
    cacheSize: '0 KB',
    theme: 'dark',
    aboutItems: [
      { icon: '🏀', title: 'Data Source', desc: 'Basketball-Reference, NBA API' },
      { icon: '📊', title: 'Records', desc: '33.9M plays, 80 seasons' },
      { icon: '🔄', title: 'Update Cycle', desc: 'Daily auto-update' },
      { icon: '📐', title: 'API', desc: 'Flask REST + Swagger docs' },
    ],
  },

  onLoad() {
    this.checkApiHealth();
    this.loadCacheInfo();
    this.loadTheme();
  },

  onShareAppMessage() {
    return {
      title: 'NBA Data Platform - Stats & Analytics',
      path: '/pages/index/index',
    };
  },

  async checkApiHealth() {
    try {
      await api.healthCheck();
      this.setData({ apiStatus: 'online' });
    } catch (e) {
      this.setData({ apiStatus: 'offline' });
    }
  },

  loadCacheInfo() {
    try {
      const info = wx.getStorageInfoSync();
      const sizeKB = info.currentSize || 0;
      this.setData({
        cacheSize: sizeKB > 1024 ? (sizeKB / 1024).toFixed(1) + ' MB' : sizeKB + ' KB',
      });
    } catch (e) { /* ignore */ }
  },

  loadTheme() {
    try {
      const theme = wx.getStorageSync('theme') || 'dark';
      this.setData({ theme });
    } catch (e) { /* ignore */ }
  },

  toggleTheme() {
    const newTheme = this.data.theme === 'dark' ? 'light' : 'dark';
    this.setData({ theme: newTheme });
    try {
      wx.setStorageSync('theme', newTheme);
    } catch (e) { /* ignore */ }
    const app = getApp();
    if (app) app.globalData.theme = newTheme;

    wx.showToast({
      title: newTheme === 'dark' ? 'Dark mode' : 'Light mode',
      icon: 'none',
    });
  },

  clearCache() {
    wx.showModal({
      title: 'Clear Cache',
      content: 'This will remove all cached data. Continue?',
      success: (res) => {
        if (res.confirm) {
          api.clearCache();
          this.setData({ cacheSize: '0 KB' });
          wx.showToast({ title: 'Cache cleared', icon: 'success' });
        }
      },
    });
  },

  goToPlayerList() {
    wx.navigateTo({
      url: '/subpackages/player/pages/player-list/player-list',
    });
  },

  feedback() {
    // In production, use wx.requestSubscribeMessage or navigate to feedback form
    wx.showToast({
      title: 'Feedback feature coming soon',
      icon: 'none',
    });
  },
});
