// subpackages/player/pages/player-detail/player-detail.js
const api = require('../../../utils/api');
const util = require('../../../utils/util');

Page({
  data: {
    loading: true,
    playerName: '',
    shots: null,
    zoneStats: null,
    activeTab: 'overview', // overview | shots
  },

  onLoad(options) {
    const name = decodeURIComponent(options.name || '');
    this.setData({ playerName: name });
    if (name) {
      this.loadPlayerData(name);
    }
  },

  onShareAppMessage() {
    return {
      title: `${this.data.playerName} - NBA Stats`,
      path: `/subpackages/player/pages/player-detail/player-detail?name=${encodeURIComponent(this.data.playerName)}`,
    };
  },

  async loadPlayerData(name) {
    this.setData({ loading: true });
    try {
      const shotsData = await api.getPlayerShots(name);
      if (shotsData) {
        const zoneStats = shotsData.zone_stats || shotsData.zones || null;
        this.setData({
          shots: shotsData.shots || shotsData,
          zoneStats,
        });

        if (this.data.activeTab === 'shots') {
          this.renderShotChart(shotsData);
        }
      }
    } catch (e) {
      console.error('Player data load failed:', e);
    }
    this.setData({ loading: false });
  },

  switchTab(e) {
    const tab = e.currentTarget.dataset.tab;
    this.setData({ activeTab: tab });
    if (tab === 'shots' && this.data.shots) {
      this.renderShotChart({ shots: this.data.shots });
    }
  },

  renderShotChart(data) {
    const query = wx.createSelectorQuery();
    query.select('#shotCanvas')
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

        // Background
        ctx.fillStyle = '#16213e';
        ctx.fillRect(0, 0, width, height);

        // Draw half court outline
        const cx = width / 2;
        const cy = height * 0.85;
        const courtScale = Math.min(width, height) * 0.4;

        // Three-point arc
        ctx.strokeStyle = 'rgba(139, 139, 158, 0.4)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(cx, cy, courtScale * 0.85, Math.PI, 0);
        ctx.stroke();

        // Free throw
        ctx.beginPath();
        ctx.arc(cx, cy, courtScale * 0.45, Math.PI, 0);
        ctx.stroke();

        // Paint
        ctx.strokeStyle = 'rgba(139, 139, 158, 0.3)';
        ctx.beginPath();
        ctx.rect(cx - courtScale * 0.25, cy - courtScale * 0.45, courtScale * 0.5, courtScale * 0.45);
        ctx.stroke();

        // Draw shots
        const shots = data.shots || [];
        if (Array.isArray(shots)) {
          shots.forEach((shot) => {
            const x = shot.loc_x || shot.x || 0;
            const y = shot.loc_y || shot.y || 0;
            const made = shot.shot_made || shot.made || false;

            // Normalize coordinates to canvas
            const px = cx + (x / 250) * courtScale;
            const py = cy - (y / 250) * courtScale;

            ctx.fillStyle = made ? 'rgba(0, 200, 83, 0.7)' : 'rgba(255, 23, 68, 0.5)';
            ctx.beginPath();
            ctx.arc(px, py, 3, 0, Math.PI * 2);
            ctx.fill();
          });
        }

        // Legend
        ctx.fillStyle = 'rgba(0, 200, 83, 0.7)';
        ctx.beginPath();
        ctx.arc(16, 16, 4, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#e8e8f0';
        ctx.font = '10px sans-serif';
        ctx.fillText('Made', 24, 20);

        ctx.fillStyle = 'rgba(255, 23, 68, 0.5)';
        ctx.beginPath();
        ctx.arc(64, 16, 4, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#e8e8f0';
        ctx.fillText('Missed', 72, 20);
      });
  },
});
