"""提取NBA可视化仪表盘v2所需的全部数据"""
import psycopg2
import json
import sys

sys.stdout.reconfigure(encoding='utf-8')

conn = psycopg2.connect(host='localhost', port=5433, dbname='nba', user='postgres', password='postgres')
cur = conn.cursor()

def query(sql, params=None):
    cur.execute(sql, params)
    cols = [d[0] for d in cur.description]
    rows = [dict(zip(cols, row)) for row in cur.fetchall()]
    # Convert non-serializable types
    for row in rows:
        for k, v in row.items():
            if v is None:
                row[k] = None
            elif isinstance(v, (int, float, str, bool)):
                row[k] = v
            else:
                row[k] = str(v)
    return rows

data = {}

# ============================================================
# 1. 2025-26赛季球队数据 (team_summaries + team_stats_per_game)
# ============================================================
print("Extracting team data...")

cur.execute("""
SELECT s.season, s.team, s.abbreviation, s.w, s.l, s.pw, s.pl,
       s.mov, s.sos, s.srs, s.o_rtg, s.d_rtg, s.n_rtg, s.pace,
       s.ts_percent, s.e_fg_percent, s.tov_percent, s.orb_percent,
       s.opp_e_fg_percent, s.opp_tov_percent, s.drb_percent, s.playoffs,
       g.pts_per_game, g.opp_pts_per_game, g.x3pa_per_game, g.x3p_percent,
       g.fg_percent, g.ft_percent, g.trb_per_game, g.ast_per_game,
       g.stl_per_game, g.blk_per_game, g.tov_per_game, g.fga_per_game
FROM team_summaries s
JOIN team_stats_per_game g ON s.season = g.season AND s.abbreviation = g.abbreviation
WHERE s.season = 2026 AND s.lg = 'NBA'
ORDER BY s.n_rtg DESC NULLS LAST
""")
cols = [d[0] for d in cur.description]
data['teams'] = []
for row in cur.fetchall():
    r = dict(zip(cols, row))
    for k, v in r.items():
        if v is None: r[k] = None
        elif not isinstance(v, (int, float, str, bool)): r[k] = str(v)
    data['teams'].append(r)

# ============================================================
# 2. 球员数据 (per_game + advanced + shooting 合并)
# ============================================================
print("Extracting player data...")

cur.execute("""
SELECT p.season, p.player, p.team, p.pos, p.g, p.mp_per_game,
       p.pts_per_game, p.trb_per_game, p.ast_per_game, p.stl_per_game,
       p.blk_per_game, p.tov_per_game, p.fg_percent, p.x3p_per_game,
       p.x3pa_per_game, p.x3p_percent, p.ft_percent, p.e_fg_percent,
       a.per, a.ts_percent, a.usg_percent, a.ws, a.ws_48, a.bpm,
       a.vorp, a.ows, a.dws, a.obpm, a.dbpm
FROM player_per_game p
LEFT JOIN player_advanced a ON p.season = a.season AND p.player = a.player AND p.team = a.team
WHERE p.season = 2026 AND p.lg = 'NBA' AND p.g >= 20
ORDER BY p.pts_per_game DESC NULLS LAST
LIMIT 100
""")
cols = [d[0] for d in cur.description]
data['top_players'] = []
for row in cur.fetchall():
    r = dict(zip(cols, row))
    for k, v in r.items():
        if v is None: r[k] = None
        elif not isinstance(v, (int, float, str, bool)): r[k] = str(v)
    data['top_players'].append(r)

# ============================================================
# 3. 联盟历史趋势 (league_averages)
# ============================================================
print("Extracting league averages...")

cur.execute("""
SELECT season, pts, fga, fg_percent, x3pa, x3p_percent, ft_percent,
       trb, ast, stl, blk, tov
FROM league_averages
WHERE lg = 'NBA' AND season >= 1980 AND metric_type = 'per_game'
ORDER BY season
""")
cols = [d[0] for d in cur.description]
data['league_history'] = []
for row in cur.fetchall():
    r = dict(zip(cols, row))
    for k, v in r.items():
        if v is None: r[k] = None
        elif not isinstance(v, (int, float, str, bool)): r[k] = str(v)
    data['league_history'].append(r)

# ============================================================
# 4. 季后赛数据 (2025-26赛季)
# ============================================================
print("Extracting playoff data...")

cur.execute("""
SELECT g.game_id, g.season, g.game_date, g.home_team_abbr, g.away_team_abbr,
       g.home_pts, g.away_pts, g.home_wl, g.away_wl
FROM games g
WHERE g.game_id LIKE '4%%' AND g.season >= 2024
ORDER BY g.game_id
""")
cols = [d[0] for d in cur.description]
data['playoffs'] = []
for row in cur.fetchall():
    r = dict(zip(cols, row))
    for k, v in r.items():
        if v is None: r[k] = None
        elif not isinstance(v, (int, float, str, bool)): r[k] = str(v)
    data['playoffs'].append(r)

# ============================================================
# 5. 全明星 & 最佳阵容
# ============================================================
print("Extracting all-star & awards...")

cur.execute("""
SELECT season, player, team FROM all_star_selections
WHERE lg = 'NBA' AND season >= 2020
ORDER BY season DESC, player
""")
cols = [d[0] for d in cur.description]
data['all_stars'] = []
for row in cur.fetchall():
    r = dict(zip(cols, row))
    for k, v in r.items():
        if v is None: r[k] = None
        elif not isinstance(v, (int, float, str, bool)): r[k] = str(v)
    data['all_stars'].append(r)

cur.execute("""
SELECT season, type, player, position, x1st_tm, x2nd_tm, x3rd_tm, share
FROM end_of_season_teams
WHERE lg = 'NBA' AND season >= 2020
ORDER BY season DESC, type, share DESC NULLS LAST
""")
cols = [d[0] for d in cur.description]
data['season_teams'] = []
for row in cur.fetchall():
    r = dict(zip(cols, row))
    for k, v in r.items():
        if v is None: r[k] = None
        elif not isinstance(v, (int, float, str, bool)): r[k] = str(v)
    data['season_teams'].append(r)

# ============================================================
# 6. 选秀历史 (近10年)
# ============================================================
print("Extracting draft data...")

cur.execute("""
SELECT season, overall_pick, round, tm, player, college
FROM draft_pick_history
WHERE lg = 'NBA' AND season >= 2016
ORDER BY season DESC, overall_pick
""")
cols = [d[0] for d in cur.description]
data['drafts'] = []
for row in cur.fetchall():
    r = dict(zip(cols, row))
    for k, v in r.items():
        if v is None: r[k] = None
        elif not isinstance(v, (int, float, str, bool)): r[k] = str(v)
    data['drafts'].append(r)

# ============================================================
# 7. 球队历史战绩 (近20年)
# ============================================================
print("Extracting team history...")

cur.execute("""
SELECT season, abbreviation, team, w, l, o_rtg, d_rtg, n_rtg, pace, ts_percent, playoffs
FROM team_summaries
WHERE lg = 'NBA' AND season >= 2006 AND abbreviation IS NOT NULL
ORDER BY season, abbreviation
""")
cols = [d[0] for d in cur.description]
data['team_history'] = []
for row in cur.fetchall():
    r = dict(zip(cols, row))
    for k, v in r.items():
        if v is None: r[k] = None
        elif not isinstance(v, (int, float, str, bool)): r[k] = str(v)
    data['team_history'].append(r)

# ============================================================
# 8. 球员投篮分布 (shooting, top 50 scorers)
# ============================================================
print("Extracting shooting data...")

cur.execute("""
SELECT s.season, s.player, s.team,
       s.avg_dist_fga, s.percent_fga_from_x0_3_range,
       s.percent_fga_from_x3_10_range, s.percent_fga_from_x10_16_range,
       s.percent_fga_from_x16_3p_range, s.percent_fga_from_x3p_range,
       s.fg_percent_from_x0_3_range, s.fg_percent_from_x3_10_range,
       s.fg_percent_from_x10_16_range, s.fg_percent_from_x16_3p_range,
       s.fg_percent_from_x3p_range, s.percent_dunks_of_fga,
       s.percent_corner_3s_of_3pa, s.corner_3_point_percent
FROM player_shooting s
JOIN player_per_game p ON s.season = p.season AND s.player = p.player AND s.team = p.team
WHERE s.season = 2026 AND s.lg = 'NBA' AND p.g >= 20
ORDER BY p.pts_per_game DESC NULLS LAST
LIMIT 50
""")
cols = [d[0] for d in cur.description]
data['shooting'] = []
for row in cur.fetchall():
    r = dict(zip(cols, row))
    for k, v in r.items():
        if v is None: r[k] = None
        elif not isinstance(v, (int, float, str, bool)): r[k] = str(v)
    data['shooting'].append(r)

conn.close()

# Write to file
output_path = r'C:\autopick\AutoPick\nba_data\nba_viz_data_v2.json'
with open(output_path, 'w', encoding='utf-8') as f:
    json.dump(data, f, ensure_ascii=False)

# Stats
for k, v in data.items():
    print(f"  {k}: {len(v)} records")
print(f"\nSaved to {output_path}")
print(f"Total size: {len(json.dumps(data)):,} chars")
