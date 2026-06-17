// components/team-standings/team-standings.js
Component({
  properties: {
    east: { type: Array, value: [] },
    west: { type: Array, value: [] },
  },

  data: {
    activeConf: 'east',
  },

  methods: {
    switchConf(e) {
      this.setData({ activeConf: e.currentTarget.dataset.conf });
    },
  },
});
