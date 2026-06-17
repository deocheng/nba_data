// components/scorer-list/scorer-list.js
Component({
  properties: {
    scorers: { type: Array, value: [] },
  },

  methods: {
    onPlayerTap(e) {
      const { name } = e.currentTarget.dataset;
      this.triggerEvent('playerTap', { name });
    },
  },
});
