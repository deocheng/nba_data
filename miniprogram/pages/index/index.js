// pages/index/index.js - Dashboard Home Page
const api = require('../../utils/api');
const util = require('../../utils/util');

Page({
  data: {
    loading: true,
    activeTab: 'standings', // standings | scorers | trend | efficiency
    season: '2025-26',
    seasons: [],

    // KPI data
    kpi: {
      ppg: '-',
      rpg: '-',
      apg: '-',
      three_pct: '-',
    },

    // Standings
    standingsEast: [],
    standingsWest: [],

    // Scorers
    scorers: [],

    // Trend chart data
    trendData: null,

    // Efficiency chart data
    efficiencyData: null,
  },

  onLoad() {
    this.initPage();
  },

  onPullDownRefresh() {
    this.initPage().then(() => {
      wx.stopPullDownRefresh();
    });
  },

  onShareAppMessage() {
    return {
      title: 'NBA Data - League Stats & Analytics',
      path: '/pages/index/index',
    };
  },

  onShareTimeline() {
    return {
      title: 'NBA Data Platform',
    };
  },

  async initPage() {
    this.setData({ loading: true });
    try {
      await Promise.all([
        this.loadKPI(),
        this.loadStandings(),
        this.loadScorers(),
      ]);
    } catch (e) {
      console.error('Dashboard init failed:', e);
    }
    this.setData({ loading: false });
  },

  async loadKPI() {
    try {
      const data = await api.getDashboardKPI(this.data.season);
      if (data) {
        this.setData({
          kpi: {
            ppg: data.ppg ? data.ppg.toFixed(1) : '-',
            rpg: data.rpg ? data.rpg.toFixed(1) : '-',
            apg: data.apg ? data.apg.toFixed(1) : '-',
            three_pct: data.three_pct ? (data.three_pct * 100).toFixed(1) + '%' : '-',
          },
        });
      }
    } catch (e) {
      console.error('KPI load failed:', e);
    }
  },

  async loadStandings() {
    try {
      const data = await api.getDashboardStandings(this.data.season);
      if (data && Array.isArray(data)) {
        const east = data.filter(t => t.conference === 'East').sort((a, b) => (b.wins / (b.wins + b.losses)) - (a.wins / (a.wins + a.losses)));
        const west = data.filter(t => t.conference === 'West').sort((a, b) => (b.wins / (b.wins + b.losses)) - (a.wins / (a.wins + a.losses)));

        const addFields = (team) => ({
          ...team,
          winPct: team.wins + team.losses > 0 ? (team.wins / (team.wins + team.losses)).toFixed(3) : '.000',
          winPctWidth: util.winRateWidth(team.wins / (team.wins + team.losses)),
          abbr: util.TEAM_ABBR[team.team_name] || team.team_abbr || team.team_name?.slice(0, 3).toUpperCase(),
        });

        this.setData({
          standingsEast: east.map(addFields),
          standingsWest: west.map(addFields),
        });
      }
    } catch (e) {
      console.error('Standings load failed:', e);
    }
  },

  async loadScorers() {
    try {
      const data = await api.getDashboardScorers(this.data.season);
      if (data && Array.isArray(data)) {
        this.setData({
          scorers: data.slice(0, 20).map((p, i) => ({
            ...p,
            rank: i + 1,
            ppg: p.pts_per_g ? p.pts_per_g.toFixed(1) : p.ppg?.toFixed(1) || '-',
            team_abbr: util.TEAM_ABBR[p.team_name] || p.team_abbr || '?',
            medal: i === 0 ? 'gold' : i === 1 ? 'silver' : i === 2 ? 'bronze' : '',
          })),
        });
      }
    } catch (e) {
      console.error('Scorers load failed:', e);
    }
  },

  async loadTrend() {
    if (this.data.trendData) return;
    try {
      const data = await api.getDashboardTrend();
      if (data) {
        this.setData({ trendData: data });
        this.renderTrendChart(data);
      }
    } catch (e) {
      console.error('Trend load failed:', e);
    }
  },

  async loadEfficiency() {
    if (this.data.efficiencyData) return;
    try {
      const data = await api.getDashboardEfficiency();
      if (data) {
        this.setData({ efficiencyData: data });
        this.renderEfficiencyChart(data);
      }
    } catch (e) {
      console.error('Efficiency load failed:', e);
    }
  },

  // Tab switching
  switchTab(e) {
    const tab = e.currentTarget.dataset.tab;
    this.setData({ activeTab: tab });

    // Lazy load chart data
    if (tab === 'trend' && !this.data.trendData) {
      this.loadTrend();
    }
    if (tab === 'efficiency' && !this.data.efficiencyData) {
      this.loadEfficiency();
    }
  },

  // Render trend chart using Canvas 2D
  renderTrendChart(data) {
    const query = wx.createSelectorQuery();
    query.select('#trendCanvas')
      .fields({ node: true, size: true })
      .exec((res) => {
        if (!res[0]) return;
        const canvas = res[0].node;
        const ctx = canvas.getContext('2d');
        const dpr = wx.getWindowInfo().pixelRatio;
        canvas.width = res[0].width * dpr;
        canvas.height = res[0].height * dpr;
        ctx.scale(dpr, dpr);

        const width = res[0].width;
        const height = res[0].height;
        const padding = { top: 30, right: 50, bottom: 40, left: 45 };
        const chartW = width - padding.left - padding.right;
        const chartH = height - padding.top - padding.bottom;

        // Background
        ctx.fillStyle = '#16213e';
        ctx.fillRect(0, 0, width, height);

        // Sort by season
        const seasons = (data.seasons || []).sort();
        const ppgValues = data.ppg || [];
        const threeValues = data.three_pa || [];

        if (seasons.length === 0) return;

        const maxPPG = Math.max(...ppgValues, 100);
        const minPPG = Math.min(...ppgValues, 90);
        const maxThree = Math.max(...threeValues, 30);
        const minThree = Math.min(...threeValues, 10);

        // Grid lines
        ctx.strokeStyle = 'rgba(139, 139, 158, 0.2)';
        ctx.lineWidth = 0.5;
        for (let i = 0; i <= 4; i++) {
          const y = padding.top + (chartH / 4) * i;
          ctx.beginPath();
          ctx.moveTo(padding.left, y);
          ctx.lineTo(padding.left + chartW, y);
          ctx.stroke();
        }

        // PPG line (orange)
        ctx.strokeStyle = '#ff6b35';
        ctx.lineWidth = 2;
        ctx.beginPath();
        seasons.forEach((s, i) => {
          const x = padding.left + (chartW / (seasons.length - 1)) * i;
          const y = padding.top + chartH - ((ppgValues[i] - minPPG) / (maxPPG - minPPG)) * chartH;
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        });
        ctx.stroke();

        // 3PA line (blue)
        ctx.strokeStyle = '#4fc3f7';
        ctx.lineWidth = 2;
        ctx.beginPath();
        seasons.forEach((s, i) => {
          const x = padding.left + (chartW / (seasons.length - 1)) * i;
          const y = padding.top + chartH - ((threeValues[i] - minThree) / (maxThree - minThree)) * chartH;
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        });
        ctx.stroke();

        // X-axis labels (every 5 seasons)
        ctx.fillStyle = '#8b8b9e';
        ctx.font = '10px sans-serif';
        ctx.textAlign = 'center';
        seasons.forEach((s, i) => {
          if (i % 5 === 0 || i === seasons.length - 1) {
            const x = padding.left + (chartW / (seasons.length - 1)) * i;
            ctx.fillText(s, x, height - 10);
          }
        });

        // Legend
        ctx.fillStyle = '#ff6b35';
        ctx.fillRect(padding.left, 8, 16, 3);
        ctx.fillStyle = '#e8e8f0';
        ctx.font = '10px sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText('PPG', padding.left + 20, 13);

        ctx.fillStyle = '#4fc3f7';
        ctx.fillRect(padding.left + 60, 8, 16, 3);
        ctx.fillStyle = '#e8e8f0';
        ctx.fillText('3PA', padding.left + 80, 13);
      });
  },

  // Render efficiency scatter chart
  renderEfficiencyChart(data) {
    const query = wx.createSelectorQuery();
    query.select('#efficiencyCanvas')
      .fields({ node: true, size: true })
      .exec((res) => {
        if (!res[0]) return;
        const canvas = res[0].node;
        const ctx = canvas.getContext('2d');
        const dpr = wx.getWindowInfo().pixelRatio;
        canvas.width = res[0].width * dpr;
        canvas.height = res[0].height * dpr;
        ctx.scale(dpr, dpr);

        const width = res[0].width;
        const height = res[0].height;
        const padding = { top: 30, right: 20, bottom: 40, left: 45 };
        const chartW = width - padding.left - padding.right;
        const chartH = height - padding.top - padding.bottom;

        // Background
        ctx.fillStyle = '#16213e';
        ctx.fillRect(0, 0, width, height);

        const players = data.players || data;
        if (!Array.isArray(players) || players.length === 0) return;

        const perValues = players.map(p => p.per || p.PER || 0);
        const usgValues = players.map(p => p.usg_pct || p.usg_pct || 0);
        const maxPER = Math.max(...perValues, 30);
        const minPER = Math.min(...perValues, 5);
        const maxUSG = Math.max(...usgValues, 35);
        const minUSG = Math.min(...usgValues, 10);

        // Quadrant lines (median)
        const medPER = (maxPER + minPER) / 2;
        const medUSG = (maxUSG + minUSG) / 2;
        const medX = padding.left + ((medUSG - minUSG) / (maxUSG - minUSG)) * chartW;
        const medY = padding.top + chartH - ((medPER - minPER) / (maxPER - minPER)) * chartH;

        ctx.strokeStyle = 'rgba(139, 139, 158, 0.3)';
        ctx.lineWidth = 0.5;
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.moveTo(medX, padding.top);
        ctx.lineTo(medX, padding.top + chartH);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(padding.left, medY);
        ctx.lineTo(padding.left + chartW, medY);
        ctx.stroke();
        ctx.setLineDash([]);

        // Data points
        players.forEach((p, i) => {
          const per = p.per || p.PER || 0;
          const usg = p.usg_pct || p.usg_pct || 0;
          const x = padding.left + ((usg - minUSG) / (maxUSG - minUSG)) * chartW;
          const y = padding.top + chartH - ((per - minPER) / (maxPER - minPER)) * chartH;

          // Color by quadrant
          const isHighPer = per >= medPER;
          const isHighUsg = usg >= medUSG;
          ctx.fillStyle = isHighPer && isHighUsg ? '#ff6b35' : isHighPer ? '#00c853' : isHighUsg ? '#ffc107' : '#8b8b9e';

          ctx.beginPath();
          ctx.arc(x, y, 3, 0, Math.PI * 2);
          ctx.fill();
        });

        // Axis labels
        ctx.fillStyle = '#8b8b9e';
        ctx.font = '10px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('USG%', padding.left + chartW / 2, height - 8);

        ctx.save();
        ctx.translate(12, padding.top + chartH / 2);
        ctx.rotate(-Math.PI / 2);
        ctx.fillText('PER', 0, 0);
        ctx.restore();
      });
  },

  // Navigate to player detail
  goToPlayer(e) {
    const { name } = e.currentTarget.dataset;
    wx.navigateTo({
      url: `/subpackages/player/pages/player-detail/player-detail?name=${encodeURIComponent(name)}`,
    });
  },

  // Navigate to game
  goToGames() {
    wx.switchTab({ url: '/pages/games/games' });
  },
});
