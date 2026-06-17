// app.js - NBA Data Mini Program
App({
  onLaunch() {
    // Check for updates
    this.checkUpdate();
    // Initialize global data
    this.globalData = {
      apiBase: 'https://nba-api.example.com', // Replace with actual domain
      userInfo: null,
      theme: 'dark',
      currentSeason: '2025-26',
      standings: null,
      scorers: null,
    };
    // Load saved theme
    try {
      const theme = wx.getStorageSync('theme');
      if (theme) this.globalData.theme = theme;
    } catch (e) { /* ignore */ }
  },

  onShow() {},

  onHide() {},

  checkUpdate() {
    if (wx.canIUse('getUpdateManager')) {
      const updateManager = wx.getUpdateManager();
      updateManager.onCheckForUpdate((res) => {
        if (res.hasUpdate) {
          updateManager.onUpdateReady(() => {
            wx.showModal({
              title: 'Update Available',
              content: 'A new version is ready. Restart to apply?',
              success: (modalRes) => {
                if (modalRes.confirm) updateManager.applyUpdate();
              },
            });
          });
          updateManager.onUpdateFailed(() => {
            wx.showModal({
              title: 'Update Failed',
              content: 'Please delete and reinstall the Mini Program.',
              showCancel: false,
            });
          });
        }
      });
    }
  },
});
