// subpackages/player/pages/player-list/player-list.js
const api = require('../../../utils/api');
const util = require('../../../utils/util');

Page({
  data: {
    loading: true,
    players: [],
    filteredPlayers: [],
    searchQuery: '',
    positionFilter: 'All',
    positions: ['All', 'G', 'F', 'C', 'G-F', 'F-C'],
  },

  onLoad() {
    this.loadScorers();
  },

  async loadScorers() {
    try {
      const data = await api.getDashboardScorers();
      if (data && Array.isArray(data)) {
        const players = data.map((p, i) => ({
          ...p,
          rank: i + 1,
          ppg: p.pts_per_g ? p.pts_per_g.toFixed(1) : p.ppg?.toFixed(1) || '-',
          team_abbr: util.TEAM_ABBR[p.team_name] || p.team_abbr || '?',
        }));
        this.setData({ players, filteredPlayers: players });
      }
    } catch (e) {
      console.error('Player list load failed:', e);
    }
    this.setData({ loading: false });
  },

  onSearch(e) {
    const query = e.detail.value.toLowerCase();
    this.setData({ searchQuery: query });
    this.filterPlayers();
  },

  onPositionFilter(e) {
    const pos = e.currentTarget.dataset.position;
    this.setData({ positionFilter: pos });
    this.filterPlayers();
  },

  filterPlayers() {
    let filtered = this.data.players;
    if (this.data.searchQuery) {
      filtered = filtered.filter(p =>
        (p.player_name || '').toLowerCase().includes(this.data.searchQuery)
      );
    }
    if (this.data.positionFilter !== 'All') {
      filtered = filtered.filter(p =>
        (p.position || p.pos || '').includes(this.data.positionFilter)
      );
    }
    this.setData({ filteredPlayers: filtered });
  },

  goToDetail(e) {
    const { name } = e.currentTarget.dataset;
    wx.navigateTo({
      url: `../player-detail/player-detail?name=${encodeURIComponent(name)}`,
    });
  },
});
