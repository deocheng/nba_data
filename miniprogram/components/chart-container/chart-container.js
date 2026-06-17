// components/chart-container/chart-container.js
// Reusable Canvas 2D chart wrapper with touch interaction support
Component({
  properties: {
    chartId: { type: String, value: 'chart' },
    height: { type: String, value: '400rpx' },
  },

  data: {
    canvasWidth: 0,
    canvasHeight: 0,
  },

  lifetimes: {
    attached() {
      this.getCanvasSize();
    },
  },

  methods: {
    getCanvasSize() {
      const query = this.createSelectorQuery();
      query.select('.chart-canvas').boundingClientRect();
      query.exec((res) => {
        if (res[0]) {
          this.setData({
            canvasWidth: res[0].width,
            canvasHeight: res[0].height,
          });
        }
      });
    },

    getCanvasContext() {
      return new Promise((resolve) => {
        const query = this.createSelectorQuery();
        query.select('.chart-canvas')
          .fields({ node: true, size: true })
          .exec((res) => {
            if (res[0]) {
              const canvas = res[0].node;
              const ctx = canvas.getContext('2d');
              const dpr = wx.getWindowInfo().pixelRatio;
              canvas.width = res[0].width * dpr;
              canvas.height = res[0].height * dpr;
              ctx.scale(dpr, dpr);
              resolve({ ctx, width: res[0].width, height: res[0].height, canvas });
            }
          });
      });
    },

    onTouchStart(e) {
      this.triggerEvent('chartTouchStart', e.detail);
    },

    onTouchMove(e) {
      this.triggerEvent('chartTouchMove', e.detail);
    },

    onTouchEnd(e) {
      this.triggerEvent('chartTouchEnd', e.detail);
    },
  },
});
