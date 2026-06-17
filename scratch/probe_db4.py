import sys, io
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8')
import psycopg2

conn = psycopg2.connect(host='localhost', port=5433, dbname='nba', user='postgres', password='postgres')
cur = conn.cursor()

# 1. Top 25 by VORP
cur.execute("""
SELECT player, team, pos, g, per, ts_percent, usg_percent, ws, ws_48, bpm, obpm, dbpm, vorp
FROM player_advanced WHERE season=2026 AND g>=20 
ORDER BY vorp DESC LIMIT 25
""")
print(f"=== Top 25 by VORP ===")
for r in cur.fetchall():
    print(r)

# 2. Player shooting data
cur.execute("SELECT column_name FROM information_schema.columns WHERE table_name='player_shooting' ORDER BY ordinal_position")
print("\n=== player_shooting columns ===")
for r in cur.fetchall():
    print(r[0])

cur.execute("SELECT * FROM player_shooting WHERE season=2026 AND g>=20 AND player='Luka Dončić'")
print("\n=== Doncic shooting ===")
cols = [desc[0] for desc in cur.description]
print(f"Cols: {cols}")
for r in cur.fetchall():
    print(r)

# 3. For team-level scoring stats, use team_stats_per_game
cur.execute("""
SELECT team, g, fg_per_game, fga_per_game, fg_percent, x3p_per_game, x3pa_per_game, x3p_percent, 
       ft_per_game, fta_per_game, ft_percent, orb_per_game, drb_per_game, trb_per_game, 
       ast_per_game, stl_per_game, blk_per_game, tov_per_game, pts_per_game,
       opp_fg_percent, opp_x3p_percent, opp_pts_per_game
FROM team_stats_per_game WHERE season=2026 AND team='OKC'
""")
print(f"\n=== OKC team per-game stats ===")
cols = [desc[0] for desc in cur.description]
print(f"Cols: {cols}")
for r in cur.fetchall():
    print(r)

# 4. Get players for each team - check how many
cur.execute("""
SELECT team, COUNT(*) as cnt, 
       ROUND(AVG(pts_per_game)::numeric, 1) as avg_ppg
FROM player_per_game 
WHERE season=2026 AND g>=20
GROUP BY team ORDER BY cnt DESC
""")
print(f"\n=== Players per team (g>=20) ===")
for r in cur.fetchall():
    print(r)

# 5. Sample: all players for OKC  
cur.execute("""
SELECT p.player, p.pos, p.g, p.gs, p.mp_per_game, p.pts_per_game, p.trb_per_game, p.ast_per_game,
       p.stl_per_game, p.blk_per_game, p.fg_percent, p.x3p_percent, p.ft_percent, p.e_fg_percent,
       a.per, a.ts_percent, a.usg_percent, a.ws, a.bpm, a.vorp
FROM player_per_game p
JOIN player_advanced a ON p.season=a.season AND p.player_id=a.player_id
WHERE p.season=2026 AND p.team='OKC' AND p.g>=20
ORDER BY p.pts_per_game DESC
""")
print(f"\n=== OKC player profiles ===")
for r in cur.fetchall():
    print(r)

print(f"\n=== Total players: {cur.rowcount if hasattr(cur, 'rowcount') else 'N/A'}")

conn.close()
