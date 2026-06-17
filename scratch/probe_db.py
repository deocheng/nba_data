import psycopg2
conn = psycopg2.connect(host='localhost', port=5433, dbname='nba', user='postgres', password='postgres')
cur = conn.cursor()

# 1. team_summaries: full data for 2026
cur.execute("SELECT abbreviation, w, l, mov, sos, srs, o_rtg, d_rtg, n_rtg, pace, ts_percent, e_fg_percent, x3p_ar, tov_percent, orb_percent, opp_e_fg_percent, opp_tov_percent, drb_percent, age, playoffs FROM team_summaries WHERE season=2026 ORDER BY w DESC")
print(f"=== 2025-26 Team Data ({cur.rowcount} teams) ===")
cols = [desc[0] for desc in cur.description]
print(f"Columns: {cols}")
for r in cur.fetchall():
    print(r)

# 2. League averages
cur.execute("SELECT * FROM league_averages WHERE season=2026")
print(f"\n=== League averages 2026 ===")
la_cols = [desc[0] for desc in cur.description]
print(f"Columns: {la_cols}")
for r in cur.fetchall():
    print(r)

# 3. Top 20 scorers with key stats
cur.execute("SELECT player_name, team_abbr, pts_per_game, ast_per_game, trb_per_game, stl_per_game, blk_per_game, fg_pct, fg3_pct, ft_pct, ts_pct, mp_per_game, g, gs, usg_pct FROM player_per_game WHERE season=2026 AND g>=20 ORDER BY pts_per_game DESC LIMIT 30")
print(f"\n=== Top 30 scorers 2025-26 ===")
for r in cur.fetchall():
    print(r)

# 4. Check player_advanced for key advanced stats
cur.execute("SELECT player_name, team_abbr, per, ws, ws_48, bpm, obpm, dbpm, vorp FROM player_advanced WHERE season=2026 AND g>=20 ORDER BY vorp DESC LIMIT 20")
print(f"\n=== Top 20 by VORP 2025-26 ===")
for r in cur.fetchall():
    print(r)

# 5. How many players per team?
cur.execute("SELECT team_abbr, COUNT(*) as cnt FROM player_per_game WHERE season=2026 GROUP BY team_abbr ORDER BY cnt DESC")
print(f"\n=== Players per team 2025-26 ===")
for r in cur.fetchall():
    print(r)

# 6. Player shooting table columns
cur.execute("SELECT column_name FROM information_schema.columns WHERE table_name='player_shooting' ORDER BY ordinal_position")
print(f"\n=== player_shooting columns ===")
for r in cur.fetchall():
    print(r[0])

conn.close()
