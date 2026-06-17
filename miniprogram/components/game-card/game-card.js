// components/game-card/game-card.js
Component({
  properties: {
    game: { type: Object, value: {} },
  },

  methods: {
    onTap() {
      const gameId = this.data.game.game_id;
      if (gameId) {
        wx.navigateTo({
          url: `/pages/game-detail/game-detail?id=${gameId}`,
        });
      }
    },
  },
});
