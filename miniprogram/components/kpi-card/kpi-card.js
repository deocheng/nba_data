// components/kpi-card/kpi-card.js
Component({
  properties: {
    title: { type: String, value: '' },
    value: { type: String, value: '-' },
    icon: { type: String, value: '' },
    color: { type: String, value: '#ff6b35' },
  },

  data: {
    displayValue: '-',
  },

  observers: {
    'value': function(val) {
      if (val && val !== '-') {
        this.animateNumber(val);
      } else {
        this.setData({ displayValue: '-' });
      }
    },
  },

  methods: {
    animateNumber(target) {
      const num = parseFloat(target);
      if (isNaN(num)) {
        this.setData({ displayValue: target });
        return;
      }
      const hasPercent = target.includes('%');
      const duration = 800;
      const steps = 20;
      const increment = num / steps;
      let current = 0;
      let step = 0;

      const timer = setInterval(() => {
        step++;
        current += increment;
        if (step >= steps) {
          current = num;
          clearInterval(timer);
        }
        const display = hasPercent
          ? current.toFixed(1) + '%'
          : current.toFixed(1);
        this.setData({ displayValue: display });
      }, duration / steps);
    },
  },
});
