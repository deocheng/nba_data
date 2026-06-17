import psycopg2
conn = psycopg2.connect(host='localhost', port=5433, dbname='nba', user='postgres', password='postgres')
cur = conn.cursor()

# 1. player_per_game columns
cur.execute("SELECT column_name FROM information_schema.columns WHERE table_name='player_per_game' ORDER BY ordinal_position")
print("=== player_per_game columns ===")
ppg_cols = [r[0] for r in cur.fetchall()]
print(ppg_cols)

# 2. Player data sample - first row
cur.execute("SELECT * FROM player_per_game WHERE season=2026 AND g>=20 ORDER BY pts_per_game DESC LIMIT 3")
print("\n=== Top 3 scorers (all columns) ===")
for r in cur.fetchall():
    print(r)

# 3. Top 20 scorers - only available columns
cur.execute("SELECT player, pos, age, team_id, g, gs, mp_per_game, fg_per_game, fga_per_game, fg_pct, fg3_per_game, fg3a_per_game, fg3_pct, ft_per_game, fta_per_game, ft_pct, orb_per_game, drb_per_game, trb_per_game, ast_per_game, stl_per_game, blk_per_game, tov_per_game, pts_per_game FROM player_per_game WHERE season=2026 AND g>=20 ORDER BY pts_per_game DESC LIMIT 20")
print(f"\n=== Top 20 scorers 2025-26 ===")
for r in cur.fetchall():
    print(r)

# 4. player_advanced columns and sample
cur.execute("SELECT column_name FROM information_schema.columns WHERE table_name='player_advanced' ORDER BY ordinal_position")
print("\n=== player_advanced columns ===")
pa_cols = [r[0] for r in cur.fetchall()]
print(pa_cols)

cur.execute("SELECT * FROM player_advanced WHERE season=2026 AND g>=20 ORDER BY ws DESC LIMIT 5")
print("\n=== Top 5 by WS (all columns) ===")
for r in cur.fetchall():
    print(r)

# 5. How many unique teams?
cur.execute("SELECT DISTINCT team_id FROM player_per_game WHERE season=2026 ORDER BY team_id")
print("\n=== Teams with players for 2025-26 ===")
teams = [r[0] for r in cur.fetchall()]
print(teams, len(teams))

# 6. team_totals columns
cur.execute("SELECT column_name FROM information_schema.columns WHERE table_name='team_totals' ORDER BY ordinal_position")
print("\n=== team_totals columns ===")
tt_cols = [r[0] for r in cur.fetchall()]
print(tt_cols)

# 7. team_stats_per_game columns
cur.execute("SELECT column_name FROM information_schema.columns WHERE table_name='team_stats_per_game' ORDER BY ordinal_position")
print("\n=== team_stats_per_game columns ===")
tspg_cols = [r[0] for r in cur.fetchall()]
print(tspg_cols)

conn.close()
