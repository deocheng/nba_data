#!/usr/bin/env python3
"""Generate dashboard data JSON from PostgreSQL."""
import psycopg2, json, os

conn = psycopg2.connect(dbname='nba', user='postgres', password='postgres', host='localhost', port='5433')
cur = conn.cursor()

# Team name mapping
cur.execute("SELECT current_code, team_name FROM team_mapping WHERE is_active=true")
team_names = {r[0]: r[1] for r in cur.fetchall()}

east = {'ATL','BOS','BKN','CHA','CHI','CLE','DET','IND','MIA','MIL','NYK','ORL','PHI','TOR','WAS'}

# KPI
cur.execute("SELECT pts, ast, trb, x3p_percent FROM league_averages WHERE metric_type='per_game' ORDER BY season DESC LIMIT 1")
r = cur.fetchone()
kpi = {'ppg': round(float(r[0]),1), 'apg': round(float(r[1]),1), 'rpg': round(float(r[2]),1), 'three_pct': round(float(r[3])*100,1)}

# Team standings
cur.execute("SELECT abbreviation, w, l FROM team_summaries WHERE season=2026 ORDER BY w*1.0/(w+l) DESC")
standings = []
for r in cur.fetchall():
    abbr = r[0]
    conf = 'East' if abbr in east else 'West'
    standings.append({'abbr':abbr,'name':team_names.get(abbr,abbr),'w':int(r[1]),'l':int(r[2]),'pct':round(int(r[1])*100.0/(int(r[1])+int(r[2])),1),'conf':conf})

# Top scorers
cur.execute("SELECT player, pts_per_game, trb_per_game, ast_per_game, team FROM player_per_game WHERE season=2026 AND g>=58 ORDER BY pts_per_game DESC LIMIT 20")
scorers = [{'name':r[0],'ppg':round(float(r[1]),1),'rpg':round(float(r[2]),1),'apg':round(float(r[3]),1),'team':r[4]} for r in cur.fetchall()]

# Historical trend (last 30 seasons)
cur.execute("SELECT season, pts, x3pa FROM league_averages WHERE metric_type='per_game' AND season BETWEEN 1997 AND 2026 ORDER BY season")
trend = [{'season':str(r[0]-1)+'-'+str(r[0])[-2:],'ppg':round(float(r[1]),1),'tpa':round(float(r[2]),1)} for r in cur.fetchall()]

# Player efficiency
cur.execute("SELECT player, per, usg_percent, team FROM player_advanced WHERE season=2026 AND g>=41 AND per IS NOT NULL AND usg_percent IS NOT NULL ORDER BY per DESC LIMIT 50")
eff = [{'name':r[0],'per':round(float(r[1]),1),'usg':round(float(r[2]),1),'team':r[3]} for r in cur.fetchall()]

conn.close()

data = {'kpi':kpi,'standings':standings,'scorers':scorers,'trend':trend,'efficiency':eff}
os.makedirs('nba_viz_data', exist_ok=True)
with open('nba_viz_data/dashboard_data.json','w',encoding='utf-8') as f:
    json.dump(data,f,ensure_ascii=False)

print(f'OK: {len(standings)} teams, {len(scorers)} scorers, {len(trend)} seasons, {len(eff)} players')
print(f'KPI: PPG={kpi["ppg"]}, APG={kpi["apg"]}, RPG={kpi["rpg"]}, 3PT%={kpi["three_pct"]}%')
