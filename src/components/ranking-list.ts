/**
 * NBA Data Platform — 排名列表组件
 * 含 Logo、交替行色、排名编号
 */

export interface RankItem {
  rank: number;
  name: string;
  teamAbbr?: string;
  logo?: string;
  value: number | string;
  subtitle?: string;
  barWidth?: number; // 0-100 进度条宽度百分比
}

export function renderRankList(container: HTMLElement, items: RankItem[], ctx: {
  showBar?: boolean;
  logoBasePath?: string;
} = {}): void {
  const base = ctx.logoBasePath || '/static/logos/';
  const showBar = ctx.showBar !== false;

  container.innerHTML = items.map((item, i) => {
    const firstClass = item.rank === 1 ? ' first' : '';
    const logoPath = item.logo || (item.teamAbbr ? `${base}${item.teamAbbr.toLowerCase()}.png` : '');

    return `
      <div class="rank-row anim-fade-up delay-${Math.min(i + 1, 10)}${firstClass}">
        <span class="rank-num">${item.rank}</span>
        ${logoPath ? `<img class="rank-logo" src="${logoPath}" alt="${item.name}" onerror="this.style.display='none'">` : ''}
        <span class="rank-name">
          ${item.name}
          ${item.teamAbbr ? `<span class="rank-team-tag">${item.teamAbbr}</span>` : ''}
        </span>
        <span class="rank-value">${item.value}</span>
        ${showBar && item.barWidth !== undefined ? `
          <div class="rank-bar">
            <div class="rank-bar-fill" style="width:${item.barWidth}%"></div>
          </div>
        ` : ''}
      </div>
    `;
  }).join('');
}

export function animateRankBars(container: HTMLElement): void {
  const fills = container.querySelectorAll('.rank-bar-fill');
  fills.forEach((fill, i) => {
    setTimeout(() => {
      (fill as HTMLElement).style.width = (fill as HTMLElement).style.width; // trigger reflow
    }, i * 50);
  });
}
