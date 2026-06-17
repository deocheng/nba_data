"""
Generate a single team's HTML season report from JSON data.
Usage: python generate_report.py reports/data/OKC.json reports/html/OKC.html
"""
import sys, io, json, os.path
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8')

TEAM_COLORS = {
    'OKC': ('#007ac1','#002d62'), 'SAS': ('#000000','#c4ced4'),
    'DET': ('#c8102e','#1d428a'), 'BOS': ('#007a33','#ba9653'),
    'DEN': ('#0e2240','#fec524'), 'LAL': ('#552583','#fdb927'),
    'NYK': ('#006bb6','#f58426'), 'CLE': ('#860038','#041e42'),
    'HOU': ('#ce1141','#000000'), 'MIN': ('#0c2340','#78be20'),
    'ATL': ('#c8102e','#fdb927'), 'TOR': ('#ce1141','#000000'),
    'ORL': ('#0077c0','#000000'), 'PHI': ('#006bb6','#ed174c'),
    'PHO': ('#e56020','#1d1160'), 'CHO': ('#00788c','#1d1160'),
    'MIA': ('#98002e','#f9a01b'), 'POR': ('#e03a3e','#000000'),
    'LAC': ('#c8102e','#1d428a'), 'GSW': ('#1d428a','#fdb927'),
    'MIL': ('#00471b','#0077c0'), 'CHI': ('#ce1141','#000000'),
    'DAL': ('#002b5e','#b8c4ca'), 'NOP': ('#002b5c','#b4975a'),
    'MEM': ('#5d76a9','#12173f'), 'UTA': ('#002b5c','#f9a01b'),
    'SAC': ('#5a2d81','#63727a'), 'BRK': ('#000000','#ffffff'),
    'IND': ('#002d62','#fdbb30'), 'WAS': ('#002b5c','#e31837')
}

DIRECTION = {True: '▲', False: '▼'}

def fmt(x, suffix=''):
    return f'{x:.1f}{suffix}'

def diff_label(val, league_val, fmt_fn=str, invert=False, suffix=''):
    """Return a label showing (value) and diff vs league."""
    d = val - league_val
    if invert:
        good = d < 0
    else:
        good = d > 0
    arrow = '▲' if good else '▼'
    color = '#16a34a' if good else '#dc2626'
    return f'<span style="color:{color}">{fmt_fn(val)}{suffix} {arrow}{abs(d):.1f}</span>'

def build_html(data):
    t = data['team']
    lg = data['league']
    players = data['all_players']
    ranks = data['ranks']
    colors = TEAM_COLORS.get(t['abbr'], ('#333', '#666'))
    primary, secondary = colors

    # Core players: top 5 by (ws * vorp + pts)
    scored = [(p, p['ws'] * max(p['vorp'], 0.1) + p['pts'] * 0.3) for p in players]
    scored.sort(key=lambda x: -x[1])
    core = [s[0] for s in scored[:5]]

    # ── Offense Analysis ──
    off_strong, off_weak = [], []
    # Accurate league averages computed from 30 teams
    L_TS = 58.1   # league avg TS%
    L_EFG = 54.6  # league avg eFG%
    L_3PAR = 41.5 # league avg 3PA rate
    L_ORB = 26.0  # league avg ORB%
    L_TOV = 12.7  # league avg TOV%
    L_PACE = 99.4 # league avg pace
    L_ORTG = 115.8 # league avg ORtg
    L_DRTG = 115.7 # league avg DRtg

    off_metrics = [
        ('进攻效率', t['o_rtg'], L_ORTG, 0, lambda v: fmt(v), False),
        ('真实命中率', t['ts_pct']*100, L_TS, 1, lambda v: f'{v:.1f}%', False),
        ('有效命中率', t['e_fg_pct']*100, L_EFG, 1, lambda v: f'{v:.1f}%', False),
        ('三分出手占比', t['x3p_ar']*100, L_3PAR, 1, lambda v: f'{v:.1f}%', False),
        ('进攻篮板率', t['orb_pct'], L_ORB, 1, lambda v: f'{v:.1f}%', False),
        ('失误率', t['tov_pct'], L_TOV, 1, lambda v: f'{v:.1f}%', True),
        ('节奏', t['pace'], L_PACE, 1, lambda v: f'{fmt(v)}', False),
    ]
    for name, val, league_val, _, fmt_fn, invert in off_metrics:
        d = val - league_val
        good = d < 0 if invert else d > 0
        (off_strong if good else off_weak).append((name, val, league_val, fmt_fn(val)))

    # ── Defense Analysis ──
    def_strong, def_weak = [], []
    def_metrics = [
        ('防守效率', t['d_rtg'], L_DRTG, 0, lambda v: fmt(v), True),
        ('对手有效命中率', t['opp_e_fg_pct']*100, L_EFG, 1, lambda v: f'{v:.1f}%', True),
        ('对手失误率', t['opp_tov_pct'], L_TOV, 1, lambda v: f'{v:.1f}%', False),
        ('防守篮板率', t['drb_pct'], 74.0, 1, lambda v: f'{v:.1f}%', False),
    ]
    for name, val, league_val, _, fmt_fn, invert in def_metrics:
        d = val - league_val
        good = d < 0 if invert else d > 0
        (def_strong if good else def_weak).append((name, val, league_val, fmt_fn(val)))

    # ── Overall narrative ──
    if t['n_rtg'] > 5:
        tier = '顶级争冠球队'
    elif t['n_rtg'] > 2:
        tier = '季后赛强队'
    elif t['n_rtg'] > -2:
        tier = '季后赛边缘球队'
    elif t['n_rtg'] > -6:
        tier = '乐透区球队'
    else:
        tier = '重建中球队'

    # Offense/Defense quadrant
    if t['o_rtg'] > L_ORTG and t['d_rtg'] < L_DRTG:
        quadrant = '攻守兼备'
    elif t['o_rtg'] > 115.6:
        quadrant = '攻强守弱'
    elif t['d_rtg'] < 115.6:
        quadrant = '守强攻弱'
    else:
        quadrant = '攻守皆弱'

    # ── Build HTML ──
    html = f'''<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>{t['name']} 2025-26 赛季报告</title>
<style>
* {{ margin:0; padding:0; box-sizing:border-box; }}
body {{ font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; background:#f5f5f5; color:#1a1a2e; line-height:1.6; }}
.header {{ background: linear-gradient(135deg, {primary}, {secondary}); color:#fff; padding:48px 32px 36px; text-align:center; }}
.header h1 {{ font-size:42px; font-weight:800; letter-spacing:-1px; }}
.header .record {{ font-size:28px; margin-top:8px; font-weight:300; }}
.header .sub {{ margin-top:8px; opacity:0.85; font-size:16px; }}
.container {{ max-width:1100px; margin:0 auto; padding:32px 20px; }}
.section {{ background:#fff; border-radius:12px; padding:28px; margin-bottom:24px; box-shadow:0 1px 4px rgba(0,0,0,0.08); }}
.section h2 {{ font-size:22px; margin-bottom:20px; padding-bottom:12px; border-bottom:2px solid {primary}; color:{primary}; }}
.kpis {{ display:grid; grid-template-columns:repeat(auto-fit, minmax(140px, 1fr)); gap:16px; margin-bottom:20px; }}
.kpi {{ background:#f8fafc; border-radius:10px; padding:20px 16px; text-align:center; border:1px solid #e2e8f0; }}
.kpi .value {{ font-size:28px; font-weight:700; color:{primary}; }}
.kpi .label {{ font-size:13px; color:#64748b; margin-top:4px; }}
.metrics {{ display:grid; grid-template-columns: 1fr 1fr; gap:20px; }}
@media (max-width:768px) {{ .metrics {{ grid-template-columns: 1fr; }} }}
.metric-group h3 {{ font-size:16px; margin-bottom:12px; }}
.metric-group ul {{ list-style:none; }}
.metric-group li {{ padding:8px 12px; margin:4px 0; border-radius:8px; font-size:14px; display:flex; justify-content:space-between; }}
.metric-group li.good {{ background:#f0fdf4; border-left:3px solid #16a34a; }}
.metric-group li.bad {{ background:#fef2f2; border-left:3px solid #dc2626; }}
.metric-group .metric-name {{ font-weight:500; }}
.metric-group .metric-val {{ font-weight:600; }}
.players-grid {{ display:grid; grid-template-columns:repeat(auto-fit, minmax(320px, 1fr)); gap:16px; }}
.player-card {{ background:#f8fafc; border-radius:12px; padding:20px; border:1px solid #e2e8f0; }}
.player-card .pname {{ font-size:18px; font-weight:700; color:{primary}; }}
.player-card .pmeta {{ font-size:13px; color:#64748b; margin-bottom:12px; }}
.player-card .stats-row {{ display:flex; gap:8px; flex-wrap:wrap; }}
.player-card .stat-chip {{ background:#fff; border:1px solid #e2e8f0; border-radius:6px; padding:4px 10px; font-size:13px; font-weight:500; }}
.player-card .stat-chip strong {{ color:{primary}; }}
.player-table {{ width:100%; border-collapse:collapse; font-size:13px; }}
.player-table th {{ background:#f1f5f9; padding:10px 8px; text-align:left; font-weight:600; color:#475569; border-bottom:2px solid #e2e8f0; white-space:nowrap; }}
.player-table td {{ padding:8px; border-bottom:1px solid #e2e8f0; }}
.player-table tr:hover {{ background:#f8fafc; }}
.summary {{ font-size:15px; line-height:1.8; }}
.summary .tag {{ display:inline-block; padding:2px 10px; border-radius:12px; font-size:12px; font-weight:600; margin:0 4px; }}
.tag-green {{ background:#dcfce7; color:#16a34a; }}
.tag-red {{ background:#fee2e2; color:#dc2626; }}
.tag-blue {{ background:#dbeafe; color:#2563eb; }}
.footer {{ text-align:center; padding:24px; color:#94a3b8; font-size:13px; }}
</style>
</head>
<body>
<div class="header">
  <h1>{t['name']}</h1>
  <div class="record">{t['w']}胜 - {t['l']}负 · 胜率 {t['w']/82:.3f}</div>
  <div class="sub">
    NO.{ranks['wins']} 战绩 · 净效率 +{t['n_rtg']:.1f} (NO.{ranks['n_rtg']}) · 
    {tier} · {quadrant} · 节奏 NO.{ranks['pace']}
  </div>
</div>

<div class="container">
<!-- KPI -->
<div class="section">
  <h2>📊 关键数据</h2>
  <div class="kpis">
    <div class="kpi"><div class="value">{fmt(t['o_rtg'])}</div><div class="label">进攻效率 (NO.{ranks['o_rtg']})</div></div>
    <div class="kpi"><div class="value">{fmt(t['d_rtg'])}</div><div class="label">防守效率 (NO.{ranks['d_rtg']})</div></div>
    <div class="kpi"><div class="value">{t['n_rtg']:+.1f}</div><div class="label">净效率 (NO.{ranks['n_rtg']})</div></div>
    <div class="kpi"><div class="value">{fmt(t['pace'])}</div><div class="label">节奏 (NO.{ranks['pace']})</div></div>
    <div class="kpi"><div class="value">{t['w']/82:.1%}</div><div class="label">胜率</div></div>
    <div class="kpi"><div class="value">{t['mov']:+.1f}</div><div class="label">场均净胜分</div></div>
  </div>
</div>

<!-- Offense -->
<div class="section">
  <h2>🏀 进攻分析 — 联盟排名 NO.{ranks['o_rtg']}</h2>
  <div class="metrics">
    <div class="metric-group">
      <h3>✅ 进攻优势</h3>
      <ul>'''

    for name, val, lv, display in off_strong:
        d = val - lv
        html += f'<li class="good"><span class="metric-name">{name}</span><span class="metric-val">{display} (联盟 {lv:.1f}, {d:+.1f})</span></li>'

    html += '''</ul>
    </div>
    <div class="metric-group">
      <h3>⚠️ 进攻短板</h3>
      <ul>'''

    for name, val, lv, display in off_weak:
        d = val - lv
        html += f'<li class="bad"><span class="metric-name">{name}</span><span class="metric-val">{display} (联盟 {lv:.1f}, {d:+.1f})</span></li>'

    html += '''</ul>
    </div>
  </div>
</div>

<!-- Defense -->
<div class="section">
  <h2>🛡️ 防守分析 — 联盟排名 NO.''' + str(ranks['d_rtg']) + '''</h2>
  <div class="metrics">
    <div class="metric-group">
      <h3>✅ 防守优势</h3>
      <ul>'''

    for name, val, lv, display in def_strong:
        d = val - lv
        html += f'<li class="good"><span class="metric-name">{name}</span><span class="metric-val">{display} (联盟 {lv:.1f}, {d:+.1f})</span></li>'

    html += '''</ul>
    </div>
    <div class="metric-group">
      <h3>⚠️ 防守短板</h3>
      <ul>'''

    for name, val, lv, display in def_weak:
        d = val - lv
        html += f'<li class="bad"><span class="metric-name">{name}</span><span class="metric-val">{display} (联盟 {lv:.1f}, {d:+.1f})</span></li>'

    html += '''</ul>
    </div>
  </div>
</div>

<!-- Core Players -->
<div class="section">
  <h2>⭐ 核心球员</h2>
  <div class="players-grid">'''

    for p in core:
        # Determine strengths
        strengths = []
        if p['pts'] > 20: strengths.append(f'场均{p["pts"]:.1f}分')
        if p['ast'] > 5: strengths.append(f'{p["ast"]:.1f}助攻')
        if p['trb'] > 7: strengths.append(f'{p["trb"]:.1f}篮板')
        if p['vorp'] > 2: strengths.append(f'VORP {p["vorp"]:.1f}')
        if p['bpm'] > 3: strengths.append(f'BPM {p["bpm"]:+.1f}')
        if p['ts_pct'] > 0.6: strengths.append(f'TS% {p["ts_pct"]*100:.1f}%')
        if p['stl'] > 1.2: strengths.append(f'{p["stl"]:.1f}抢断')
        if p['blk'] > 1: strengths.append(f'{p["blk"]:.1f}盖帽')

        # Role label
        if p['usg_pct'] > 28:
            role = '进攻核心'
        elif p['usg_pct'] > 22:
            role = '主力得分手'
        elif p['usg_pct'] > 18:
            role = '稳定输出点'
        else:
            role = '角色球员'

        html += f'''
    <div class="player-card">
      <div class="pname">{p['name']}</div>
      <div class="pmeta">{p['pos']} · {p['age']}岁 · {p['g']}场 · {p['mp']:.1f}分钟 · {role}</div>
      <div class="stats-row">
        <div class="stat-chip"><strong>{p['pts']:.1f}</strong> 分</div>
        <div class="stat-chip"><strong>{p['trb']:.1f}</strong> 板</div>
        <div class="stat-chip"><strong>{p['ast']:.1f}</strong> 助</div>
        <div class="stat-chip"><strong>{p['stl']:.1f}</strong> 断</div>
        <div class="stat-chip"><strong>{p['blk']:.1f}</strong> 帽</div>
        <div class="stat-chip">FG <strong>{p["fg_pct"]*100:.1f}%</strong></div>
        <div class="stat-chip">3P <strong>{p["x3p_pct"]*100:.1f}%</strong></div>
        <div class="stat-chip">TS <strong>{p["ts_pct"]*100:.1f}%</strong></div>
        <div class="stat-chip">PER <strong>{p["per"]:.1f}</strong></div>
        <div class="stat-chip">BPM <strong>{p["bpm"]:+.1f}</strong></div>
        <div class="stat-chip">VORP <strong>{p["vorp"]:.1f}</strong></div>
      </div>
      <div style="margin-top:8px;font-size:12px;color:#64748b;">
        USG% {p["usg_pct"]:.1f} · WS {p["ws"]:.1f} · OBPM {p["obpm"]:+.1f} · DBPM {p["dbpm"]:+.1f}
      </div>
    </div>'''

    html += '''
  </div>
</div>

<!-- Full Roster -->
<div class="section">
  <h2>📋 完整阵容</h2>
  <table class="player-table">
    <thead><tr>
      <th>球员</th><th>位置</th><th>场次</th><th>首发</th><th>分钟</th>
      <th>得分</th><th>篮板</th><th>助攻</th><th>抢断</th><th>盖帽</th>
      <th>FG%</th><th>3P%</th><th>FT%</th><th>TS%</th>
      <th>USG%</th><th>BPM</th><th>VORP</th><th>WS</th>
    </tr></thead>
    <tbody>'''

    for p in players:
        html += f'''<tr>
      <td><strong>{p['name']}</strong></td><td>{p['pos']}</td><td>{p['g']}</td><td>{p['gs']}</td><td>{p['mp']:.1f}</td>
      <td>{p['pts']:.1f}</td><td>{p['trb']:.1f}</td><td>{p['ast']:.1f}</td><td>{p['stl']:.1f}</td><td>{p['blk']:.1f}</td>
      <td>{p["fg_pct"]*100:.1f}%</td><td>{p["x3p_pct"]*100:.1f}%</td><td>{p["ft_pct"]*100:.1f}%</td><td>{p["ts_pct"]*100:.1f}%</td>
      <td>{p["usg_pct"]:.1f}%</td><td>{p["bpm"]:+.1f}</td><td>{p["vorp"]:.1f}</td><td>{p["ws"]:.1f}</td>
    </tr>'''

    html += f'''
    </tbody>
  </table>
</div>
</div>

<div class="footer">
  数据来源: NBA 2025-26 赛季 · Basketball-Reference / NBA API · 
  生成于 AutoPick NBA Data Platform · 报告含{len(players)}名球员
</div>
</body>
</html>'''
    return html


if __name__ == '__main__':
    if len(sys.argv) < 3:
        print("Usage: python generate_report.py <input.json> <output.html>")
        sys.exit(1)

    inpath = sys.argv[1]
    outpath = sys.argv[2]
    os.makedirs(os.path.dirname(outpath), exist_ok=True)

    with open(inpath, 'r', encoding='utf-8') as f:
        data = json.load(f)

    html = build_html(data)
    with open(outpath, 'w', encoding='utf-8') as f:
        f.write(html)

    t = data['team']
    print(f'  ✓ {t["abbr"]} {t["name"]}: {t["w"]}-{t["l"]} → {outpath}')
