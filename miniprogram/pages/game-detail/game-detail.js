// pages/game-detail/game-detail.js
const api = require('../../utils/api');
const util = require('../../utils/util');

Page({
  data: {
    loading: true,
    gameId: '',
    summary: null,
    pbpEvents: [],
    activeSection: 'summary', // summary | pbp
  },

  onLoad(options) {
    const { id } = options;
    this.setData({ gameId: id });
    this.loadGameData(id);
  },

  onShareAppMessage() {
    return {
      title: this.data.summary
        ? `${this.data.summary.away_team} vs ${this.data.summary.home_team}`
        : 'NBA Game Detail',
      path: `/pages/game-detail/game-detail?id=${this.data.gameId}`,
    };
  },

  async loadGameData(gameId) {
    this.setData({ loading: true });
    try {
      await Promise.all([
        this.loadSummary(gameId),
        this.loadPBP(gameId),
      ]);
    } catch (e) {
      console.error('Game data load failed:', e);
    }
    this.setData({ loading: false });
  },

  async loadSummary(gameId) {
    try {
      const data = await api.getGameSummary(gameId);
      if (data) {
        this.setData({ summary: data });
      }
    } catch (e) {
      console.error('Summary load failed:', e);
    }
  },

  async loadPBP(gameId) {
    try {
      const data = await api.getGamePBP(gameId);
      if (data && data.events) {
        // Group PBP events by quarter
        const quarters = {};
        data.events.forEach((event) => {
          const q = event.quarter || event.period || '1';
          if (!quarters[q]) quarters[q] = [];
          quarters[q].push(event);
        });
        this.setData({ pbpEvents: quarters });
      }
    } catch (e) {
      console.error('PBP load failed:', e);
    }
  },

  switchSection(e) {
    this.setData({ activeSection: e.currentTarget.dataset.section });
  },
});
