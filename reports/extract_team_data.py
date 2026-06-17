"""
Extract 2025-26 season data for all 30 teams into per-team JSON files.
Output: reports/data/{TEAM}.json
"""
import sys, io, json, os
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8')
import psycopg2
from collections import defaultdict

DB = dict(host='localhost', port=5433, dbname='nba', user='postgres', password='postgres')
OUT_DIR = os.path.join(os.path.dirname(__file__), 'data')
os.makedirs(OUT_DIR, exist_ok=True)

def sf(v, default=0.0):
    return float(v) if v is not None else default

conn = psycopg2.connect(**DB)
cur = conn.cursor()

# ── League averages (per_game) ──
cur.execute("""
SELECT pts, fg_percent, x3p_percent, x2p_percent, ft_percent,
       orb, drb, trb, ast, stl, blk, tov, pf,
       opp_fg_percent, opp_x3p_percent, opp_pts,
       fga, x3pa, fta
FROM league_averages WHERE season=2026 AND metric_type='per_game'
""")
l = cur.fetchone()
league = {
    'pts': float(l[0]), 'fg_pct': float(l[1]), 'x3p_pct': float(l[2]),
    'x2p_pct': float(l[3]), 'ft_pct': float(l[4]),
    'orb': float(l[5]), 'drb': float(l[6]), 'trb': float(l[7]),
    'ast': float(l[8]), 'stl': float(l[9]), 'blk': float(l[10]),
    'tov': float(l[11]), 'pf': float(l[12]),
    'opp_fg_pct': float(l[13]), 'opp_x3p_pct': float(l[14]), 'opp_pts': float(l[15]),
    'fga': float(l[16]), 'x3pa': float(l[17]), 'fta': float(l[18])
}

# ── Team summaries ──
cur.execute("""
SELECT abbreviation, team, w, l, mov, sos, srs, o_rtg, d_rtg, n_rtg, pace,
       ts_percent, e_fg_percent, x3p_ar, tov_percent, orb_percent,
       opp_e_fg_percent, opp_tov_percent, drb_percent, age, playoffs
FROM team_summaries WHERE season=2026 ORDER BY w DESC
""")
teams = {}
for r in cur.fetchall():
    abbr = r[0]
    teams[abbr] = {
        'abbr': abbr, 'name': r[1], 'w': int(r[2]), 'l': int(r[3]),
        'mov': sf(r[4]), 'sos': sf(r[5]), 'srs': sf(r[6]),
        'o_rtg': sf(r[7]), 'd_rtg': sf(r[8]), 'n_rtg': sf(r[9]),
        'pace': sf(r[10]), 'ts_pct': sf(r[11]), 'e_fg_pct': sf(r[12]),
        'x3p_ar': sf(r[13]), 'tov_pct': sf(r[14]), 'orb_pct': sf(r[15]),
        'opp_e_fg_pct': sf(r[16]), 'opp_tov_pct': sf(r[17]),
        'drb_pct': sf(r[18]), 'age': sf(r[19]), 'playoffs': r[20]
    }

# ── Team per-game stats ──
cur.execute("""
SELECT team, g, fg_per_game, fga_per_game, fg_percent, x3p_per_game, x3pa_per_game,
       x3p_percent, ft_per_game, fta_per_game, ft_percent,
       orb_per_game, drb_per_game, trb_per_game, ast_per_game, stl_per_game,
       blk_per_game, tov_per_game, pts_per_game,
       opp_fg_percent, opp_x3p_percent, opp_pts_per_game
FROM team_stats_per_game WHERE season=2026
""")
for r in cur.fetchall():
    abbr = r[0]
    if abbr in teams:
        teams[abbr]['pg'] = {
            'g': int(r[1]), 'fg': float(r[2]), 'fga': float(r[3]), 'fg_pct': float(r[4]),
            'x3p': float(r[5]), 'x3pa': float(r[6]), 'x3p_pct': float(r[7]),
            'ft': float(r[8]), 'fta': float(r[9]), 'ft_pct': float(r[10]),
            'orb': float(r[11]), 'drb': float(r[12]), 'trb': float(r[13]),
            'ast': float(r[14]), 'stl': float(r[15]), 'blk': float(r[16]),
            'tov': float(r[17]), 'pts': float(r[18]),
            'opp_fg_pct': float(r[19]), 'opp_x3p_pct': float(r[20]), 'opp_pts': float(r[21])
        }

# ── Players: per_game + advanced (dedup by taking max games record) ──
cur.execute("""
SELECT DISTINCT ON (p.player_id) 
    p.player, p.pos, p.age, p.team, p.g, p.gs, p.mp_per_game,
    p.pts_per_game, p.trb_per_game, p.ast_per_game,
    p.stl_per_game, p.blk_per_game, p.tov_per_game,
    p.fg_percent, p.x3p_percent, p.ft_percent, p.e_fg_percent,
    a.per, a.ts_percent, a.usg_percent, a.ws, a.bpm, a.vorp,
    a.obpm, a.dbpm, a.ows, a.dws
FROM player_per_game p
JOIN player_advanced a ON p.season=a.season AND p.player_id=a.player_id
WHERE p.season=2026 AND p.g>=10
ORDER BY p.player_id, p.g DESC
""")
players_by_team = defaultdict(list)
for r in cur.fetchall():
    p = {
        'name': r[0], 'pos': r[1], 'age': int(r[2]), 'team': r[3],
        'g': int(r[4]), 'gs': int(r[5]), 'mp': sf(r[6]),
        'pts': sf(r[7]), 'trb': sf(r[8]), 'ast': sf(r[9]),
        'stl': sf(r[10]), 'blk': sf(r[11]), 'tov': sf(r[12]),
        'fg_pct': sf(r[13]), 'x3p_pct': sf(r[14]), 'ft_pct': sf(r[15]),
        'e_fg_pct': sf(r[16]),
        'per': sf(r[17]), 'ts_pct': sf(r[18]), 'usg_pct': sf(r[19]),
        'ws': sf(r[20]), 'bpm': sf(r[21]), 'vorp': sf(r[22]),
        'obpm': sf(r[23]), 'dbpm': sf(r[24]),
        'ows': sf(r[25]), 'dws': sf(r[26])
    }
    team = r[3]
    if team not in ('2TM', '3TM'):
        players_by_team[team].append(p)

# Sort players: starters first, then by minutes
for team in players_by_team:
    players_by_team[team].sort(key=lambda x: (-x['gs'], -x['mp']))

# ── Build final JSON ──
for abbr, team in teams.items():
    players = players_by_team.get(abbr, [])
    # Find core players (top 3 by VORP or top 3 scorers)
    top_vorp = sorted(players, key=lambda x: -x['vorp'])[:3]
    top_scorers = sorted(players, key=lambda x: -x['pts'])[:3]
    core_ids = set(p['name'] for p in top_vorp) | set(p['name'] for p in top_scorers)
    core_players = [p for p in players if p['name'] in core_ids][:5]

    output = {
        'team': team,
        'league': league,
        'players': players,
        'core_players': core_players,
        'all_players': players
    }

    # Calculate ranks (approximate)
    output['ranks'] = {
        'o_rtg': sum(1 for t in teams.values() if t['o_rtg'] > team['o_rtg']) + 1,
        'd_rtg': sum(1 for t in teams.values() if t['d_rtg'] < team['d_rtg']) + 1,
        'n_rtg': sum(1 for t in teams.values() if t['n_rtg'] > team['n_rtg']) + 1,
        'pace': sum(1 for t in teams.values() if t['pace'] > team['pace']) + 1,
        'wins': sum(1 for t in teams.values() if t['w'] > team['w']) + 1,
    }

    fpath = os.path.join(OUT_DIR, f'{abbr}.json')
    with open(fpath, 'w', encoding='utf-8') as f:
        json.dump(output, f, ensure_ascii=False, indent=2)
    print(f'  ✓ {abbr}: {team["w"]}-{team["l"]}, {len(players)} players')

conn.close()
print(f'\nDone! {len(teams)} team JSONs written to {OUT_DIR}')
