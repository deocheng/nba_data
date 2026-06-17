import sys, io
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8')
import psycopg2

conn = psycopg2.connect(host='localhost', port=5433, dbname='nba', user='postgres', password='postgres')
cur = conn.cursor()

# 1. Top 25 scorers
cur.execute("""
SELECT player, team, pos, g, mp_per_game, pts_per_game, trb_per_game, ast_per_game, 
       stl_per_game, blk_per_game, fg_percent, x3p_percent, ft_percent, e_fg_percent
FROM player_per_game WHERE season=2026 AND g>=20 
ORDER BY pts_per_game DESC LIMIT 25
""")
print(f"=== Top 25 scorers 2025-26 ===")
for r in cur.fetchall():
    print(r)

# 2. Player advanced
cur.execute("SELECT column_name FROM information_schema.columns WHERE table_name='player_advanced' ORDER BY ordinal_position")
print("\n=== player_advanced columns ===")
for r in cur.fetchall():
    print(r[0])

cur.execute("""
SELECT player, team, pos, g, per, ts_pct, usg_pct, ws, ws_48, bpm, obpm, dbpm, vorp
FROM player_advanced WHERE season=2026 AND g>=20 
ORDER BY vorp DESC LIMIT 20
""")
print(f"\n=== Top 20 by VORP ===")
for r in cur.fetchall():
    print(r)

# 3. team_stats_per_game sample for one team
cur.execute("""
SELECT * FROM team_stats_per_game WHERE season=2026 AND team='OKC'
""")
print(f"\n=== OKC team stats per game ===")
cols = [desc[0] for desc in cur.description]
print(f"Cols: {cols}")
for r in cur.fetchall():
    print(r)

# 4. Check team_totals for 2026
cur.execute("SELECT DISTINCT season FROM team_totals ORDER BY season DESC LIMIT 5")
print(f"\n=== team_totals seasons ===")
for r in cur.fetchall():
    print(r)

# 5. All teams and abbreviations mapping
cur.execute("""
SELECT DISTINCT ts.abbreviation, ts.team 
FROM team_summaries ts 
WHERE ts.season=2026 
ORDER BY ts.abbreviation
""")
print(f"\n=== Team abbreviations 2025-26 ===")
for r in cur.fetchall():
    print(r)

conn.close()
