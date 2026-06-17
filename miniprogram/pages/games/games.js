// pages/games/games.js - Games List & Detail
const api = require('../../utils/api');
const util = require('../../utils/util');

Page({
  data: {
    loading: true,
    seasons: [],
    selectedSeason: '',
    games: [],
    recentGames: [],
  },

  onLoad() {
    this.loadSeasons();
  },

  onPullDownRefresh() {
    this.loadSeasons().then(() => wx.stopPullDownRefresh());
  },

  onShareAppMessage() {
    return {
      title: 'NBA Games - Scores & PBP',
      path: '/pages/games/games',
    };
  },

  async loadSeasons() {
    try {
      this.setData({ loading: true });
      const data = await api.getSeasonData();
      if (data && Array.isArray(data)) {
        const seasons = data
          .map(s => s.season || s.season_end)
          .filter(Boolean)
          .sort((a, b) => b.localeCompare(a));

        const selectedSeason = seasons[0] || '';
        this.setData({ seasons, selectedSeason });

        if (selectedSeason) {
          await this.loadGames(selectedSeason);
        }
      }
    } catch (e) {
      console.error('Seasons load failed:', e);
    }
    this.setData({ loading: false });
  },

  async loadGames(season) {
    try {
      // Use season_data endpoint - in real scenario this would be a games list endpoint
      // For now, show a curated list of recent games from the season
      const data = await api.getSeasonData();
      // The API returns season data - we'd need a games-by-season endpoint
      // Show placeholder games based on current season
      this.setData({
        recentGames: this.generateSampleGames(season),
      });
    } catch (e) {
      console.error('Games load failed:', e);
    }
  },

  onSeasonChange(e) {
    const idx = e.detail.value;
    const season = this.data.seasons[idx];
    if (season) {
      this.setData({ selectedSeason: season });
      this.loadGames(season);
    }
  },

  goToGameDetail(e) {
    const { id } = e.currentTarget.dataset;
    wx.navigateTo({
      url: `/pages/game-detail/game-detail?id=${id}`,
    });
  },

  // Generate sample game list (placeholder until proper API endpoint exists)
  generateSampleGames(season) {
    const teams = ['BOS', 'LAL', 'GSW', 'MIA', 'DAL', 'DEN', 'OKC', 'NYK', 'MIL', 'PHI',
                   'CLE', 'MIN', 'IND', 'LAC', 'MEM', 'ORL', 'DET', 'HOU', 'SAC', 'ATL',
                   'PHO', 'CHI', 'NOP', 'TOR', 'SAS', 'POR', 'UTA', 'BRK', 'CHO', 'WAS'];
    const games = [];
    for (let i = 0; i < 15; i++) {
      const homeIdx = (i * 2) % teams.length;
      const awayIdx = (i * 2 + 1) % teams.length;
      const homeScore = Math.floor(Math.random() * 30) + 100;
      const awayScore = Math.floor(Math.random() * 30) + 95;
      games.push({
        game_id: `22500${String(i + 1).padStart(3, '0')}`,
        home_team: teams[homeIdx],
        away_team: teams[awayIdx],
        home_score: homeScore,
        away_score: awayScore,
        date: `2026-01-${String(15 + i).padStart(2, '0')}`,
        status: 'Final',
      });
    }
    return games;
  },
});
