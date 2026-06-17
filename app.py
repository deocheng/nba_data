#!/usr/bin/env python3
"""NBA数据可视化前端展示 - Flask Web应用 (带Swagger文档和统一API响应)"""
from flask import Flask, render_template, jsonify, request, send_from_directory
from flasgger import Swagger, swag_from
import psycopg2
from psycopg2 import pool
import os
import sys
import logging
from datetime import datetime
from functools import wraps
from typing import Tuple, Any, Optional

# 添加项目路径
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

# 导入统一响应工具
from api.utils.response import api_success, api_error, handle_exception, error_codes
from api.utils.validator import (
    validate_required_params, validate_pagination,
    validate_season_format, normalize_season,
    validate_team_id, validate_game_id,
    ValidateError
)

# 日志配置
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s',
    handlers=[
        logging.FileHandler(
            os.path.join(os.path.dirname(__file__), 'logs', 'api.log'),
            encoding='utf-8'
        ),
        logging.StreamHandler()
    ]
)
logger = logging.getLogger(__name__)

app = Flask(__name__)
app.static_folder = 'static'
app.static_url_path = '/static'

# ─── Vite 构建产物路径 ───────────────────────────────────────────
VITE_DIST = os.path.join(os.path.dirname(__file__), 'static', 'dist')
VITE_PAGES = ['index.html', 'dashboard.html', 'players.html', 'teams.html', 'trends.html']

# ─── Swagger 配置 ────────────────────────────────────────────────
swagger_config = {
    'headers': [],
    'specs': [
        {
            'endpoint': 'apispec',
            'route': '/apispec.json',
            'rule_filter': lambda rule: True,
            'model_filter': lambda tag: True,
        }
    ],
    'static_url_path': '/flasgger_static',
    'swagger_ui': True,
    'specs_route': '/docs/'
}

swagger_template = {
    'swagger': '2.0',
    'info': {
        'title': 'NBA Data Platform API',
        'description': (
            'NBA数据平台 REST API 接口文档<br><br>'
            '<b>核心功能:</b><br>'
            '- 赛季数据查询<br>'
            '- 比赛事件统计<br>'
            '- 球员投篮数据<br>'
            '- 数据质量检查<br><br>'
            '<b>统一响应格式:</b><br>'
            '成功: <code>{"code": 200, "message": "success", "data": {...}}</code><br>'
            '错误: <code>{"code": 4xx/5xx, "message": "错误描述", "data": null}</code>'
        ),
        'version': '1.0.0',
        'contact': {
            'name': 'NBA Data Team',
        }
    },
    'basePath': '/',
    'schemes': ['http'],
    'tags': [
        {'name': '赛季数据', 'description': '赛季级别统计数据'},
        {'name': '比赛数据', 'description': '单场比赛相关数据'},
        {'name': '球员数据', 'description': '球员投篮和统计数据'},
        {'name': '数据质量', 'description': '数据库质量检查和验证'},
    ]
}

swagger = Swagger(app, config=swagger_config, template=swagger_template)

# ─── 数据库配置 ──────────────────────────────────────────────────
DB_CONFIG = {
    'dbname': 'nba',
    'user': 'postgres',
    'password': 'postgres',
    'host': 'localhost',
    'port': '5433'
}

# ─── 连接池 + Session 性能参数 ─────────────────────────────────
# 数据库总量 ~9GB, 系统 RAM 30GB
DB_POOL_MIN = 2
DB_POOL_MAX = 10

_connection_pool = None


def _init_pool():
    """延迟创建连接池，每个连接自动应用性能优化参数"""
    global _connection_pool
    if _connection_pool is None:
        _connection_pool = pool.ThreadedConnectionPool(
            DB_POOL_MIN, DB_POOL_MAX,
            **DB_CONFIG,
            options=(
                '-c work_mem=64MB '
                '-c random_page_cost=1.1 '
                '-c effective_cache_size=6GB '
                '-c maintenance_work_mem=512MB'
            )
        )
        logger.info(
            f'DB连接池已创建 (min={DB_POOL_MIN}, max={DB_POOL_MAX})'
        )


def get_db_connection():
    """从连接池获取数据库连接（带性能优化参数）"""
    _init_pool()
    return _connection_pool.getconn()


def release_db_connection(conn):
    """归还连接到池"""
    if _connection_pool and conn:
        _connection_pool.putconn(conn)


def db_error_handler(f):
    """数据库错误处理装饰器"""
    @wraps(f)
    def wrapper(*args, **kwargs):
        try:
            return f(*args, **kwargs)
        except ValidateError as e:
            return api_error(code=e.code, message=e.message)
        except Exception as e:
            logger.error(f"数据库操作失败 [{f.__name__}]: {e}", exc_info=True)
            return api_error(
                code=500,
                message="服务器内部错误，请稍后重试",
                details=str(e) if app.debug else None
            )
    return wrapper


# ─── 页面路由 ────────────────────────────────────────────────────

def _vite_page_exists(filename):
    """检查 Vite 构建的页面是否存在"""
    return os.path.exists(os.path.join(VITE_DIST, filename))

@app.route('/index.html')
@app.route('/dashboard.html')
@app.route('/players.html')
@app.route('/teams.html')
@app.route('/trends.html')
def vite_pages():
    """Vite 构建的 SPA 页面 — 优先从 static/dist/ 服务"""
    filename = request.path.lstrip('/')
    if _vite_page_exists(filename):
        return send_from_directory(VITE_DIST, filename)
    # 开发阶段回退: 如果 dist 不存在,尝试 Vite dev server
    return f'<p>Vite 页面未构建。请运行 <code>npm run build</code> 或在开发模式使用 <code>npm run dev</code></p>', 404

@app.route('/neo')
def neo_brutalism():
    """Neo-Brutalism 风格篮球数据展示页面"""
    return send_from_directory(os.path.dirname(__file__), 'nba_neo_brutalism.html')

@app.route('/m3')
def material3():
    """Material 3 风格篮球数据展示页面"""
    return send_from_directory(os.path.dirname(__file__), 'nba_material3.html')

@app.route('/')
def dashboard():
    """仪表盘主页 — 优先使用 Vite 构建版本"""
    # 生产模式: 服务 Vite 构建的静态页面
    if _vite_page_exists('index.html'):
        return send_from_directory(VITE_DIST, 'index.html')

    # 开发/回退模式: 使用 Flask 模板 (向后兼容)
    conn = get_db_connection()
    cursor = conn.cursor()

    # 数据统计
    cursor.execute("SELECT COUNT(*) FROM pbp_all;")
    total_events = cursor.fetchone()[0]

    cursor.execute("SELECT COUNT(DISTINCT gameid) FROM pbp_all;")
    total_games = cursor.fetchone()[0]

    cursor.execute(
        "SELECT COUNT(DISTINCT current_code) FROM team_mapping WHERE is_active = true;")
    total_teams = cursor.fetchone()[0]

    cursor.execute("SELECT MIN(season), MAX(season) FROM pbp_all;")
    seasons = cursor.fetchone()

    # 赛季分布数据
    cursor.execute("""
        SELECT season, COUNT(DISTINCT gameid) as games
        FROM pbp_all
        GROUP BY season
        ORDER BY season;
    """)
    season_data = cursor.fetchall()

    # 事件类型分布
    cursor.execute("""
        SELECT event_type, COUNT(*) as cnt
        FROM pbp_all
        WHERE event_type IS NOT NULL
        GROUP BY event_type
        ORDER BY cnt DESC
        LIMIT 8;
    """)
    event_data = cursor.fetchall()

    release_db_connection(conn)

    return render_template('dashboard.html',
                           total_events=total_events,
                           total_games=total_games,
                           total_teams=total_teams,
                           seasons=seasons,
                           season_data=season_data,
                           event_data=event_data)


@app.route('/games')
def games_list():
    """比赛列表页面"""
    conn = get_db_connection()
    cursor = conn.cursor()

    page = int(request.args.get('page', 1))
    per_page = 20
    offset = (page - 1) * per_page

    cursor.execute("""
        SELECT gameid, season,
               MAX(h_pts) as home_score, MAX(a_pts) as visitor_score,
               (SELECT team FROM pbp_all WHERE gameid = t.gameid
                AND team IS NOT NULL LIMIT 1) as home_team,
               (SELECT team FROM pbp_all WHERE gameid = t.gameid
                AND team IS NOT NULL LIMIT 1 OFFSET 1) as away_team
        FROM pbp_all t
        GROUP BY gameid, season
        ORDER BY season DESC, gameid DESC
        LIMIT %s OFFSET %s;
    """, (per_page, offset))

    games = []
    for row in cursor.fetchall():
        games.append({
            'gameid': row[0],
            'season': row[1],
            'home_score': row[2],
            'visitor_score': row[3],
            'home_team': row[4],
            'away_team': row[5]
        })

    # 总页数
    cursor.execute("SELECT COUNT(DISTINCT gameid) FROM pbp_all;")
    total_games = cursor.fetchone()[0]
    total_pages = (total_games + per_page - 1) // per_page

    release_db_connection(conn)

    return render_template('games.html',
                           games=games,
                           page=page,
                           total_pages=total_pages)


# ─── API 路由（带Swagger文档）───────────────────────────────────

@app.route('/api/season_data', methods=['GET'])
@swag_from({
    'tags': ['赛季数据'],
    'summary': '获取赛季数据统计',
    'description': '返回所有赛季的比赛数量分布数据，用于赛季趋势分析图表',
    'responses': {
        '200': {
            'description': '成功返回赛季数据',
            'schema': {
                'type': 'object',
                'properties': {
                    'code': {'type': 'integer', 'example': 200},
                    'message': {'type': 'string', 'example': 'success'},
                    'data': {
                        'type': 'array',
                        'items': {
                            'type': 'object',
                            'properties': {
                                'season': {'type': 'string', 'example': '2025-26'},
                                'games': {'type': 'integer', 'example': 1230}
                            }
                        }
                    }
                }
            }
        },
        '500': {
            'description': '服务器内部错误',
            'schema': {
                'type': 'object',
                'properties': {
                    'code': {'type': 'integer', 'example': 500},
                    'message': {'type': 'string'},
                    'data': {'type': 'null'}
                }
            }
        }
    }
})
@db_error_handler
def api_season_data():
    """获取赛季数据API"""
    conn = get_db_connection()
    cursor = conn.cursor()

    cursor.execute("""
        SELECT season, COUNT(DISTINCT gameid) as games
        FROM pbp_all
        GROUP BY season
        ORDER BY season;
    """)
    data = [{'season': row[0], 'games': row[1]} for row in cursor.fetchall()]
    release_db_connection(conn)

    logger.info(f"赛季数据查询完成: {len(data)} 个赛季")
    return api_success(data)


@app.route('/api/event_data', methods=['GET'])
@swag_from({
    'tags': ['赛季数据'],
    'summary': '获取事件类型分布',
    'description': '返回所有比赛事件的类型分布统计（TOP 10）',
    'responses': {
        '200': {
            'description': '成功返回事件类型分布',
            'schema': {
                'type': 'object',
                'properties': {
                    'code': {'type': 'integer', 'example': 200},
                    'message': {'type': 'string', 'example': 'success'},
                    'data': {
                        'type': 'array',
                        'items': {
                            'type': 'object',
                            'properties': {
                                'type': {'type': 'string', 'example': 'Made Shot'},
                                'count': {'type': 'integer', 'example': 150000}
                            }
                        }
                    }
                }
            }
        }
    }
})
@db_error_handler
def api_event_data():
    """获取事件类型分布API"""
    conn = get_db_connection()
    cursor = conn.cursor()

    cursor.execute("""
        SELECT event_type, COUNT(*) as cnt
        FROM pbp_all
        WHERE event_type IS NOT NULL
        GROUP BY event_type
        ORDER BY cnt DESC
        LIMIT 10;
    """)
    data = [{'type': row[0], 'count': row[1]} for row in cursor.fetchall()]
    release_db_connection(conn)

    logger.info(f"事件类型查询完成: {len(data)} 种类型")
    return api_success(data)


@app.route('/api/games/<game_id>/pbp', methods=['GET'])
@swag_from({
    'tags': ['比赛数据'],
    'summary': '获取单场比赛PBP数据',
    'description': '返回指定比赛的逐回合(Play-by-Play)详细数据，包括事件、比分、球员信息',
    'parameters': [
        {
            'name': 'game_id',
            'in': 'path',
            'type': 'integer',
            'required': True,
            'description': '比赛ID（8-10位数字）',
            'example': 22500001
        }
    ],
    'responses': {
        '200': {
            'description': '成功返回PBP数据',
        },
        '400': {
            'description': '参数错误',
        },
        '404': {
            'description': '比赛不存在',
        },
        '500': {
            'description': '服务器内部错误',
        }
    }
})
@db_error_handler
def api_game_pbp(game_id):
    """获取单场比赛PBP数据API"""
    # 验证game_id
    validate_game_id(game_id)

    conn = get_db_connection()
    cursor = conn.cursor()

    # 获取比赛基本信息
    cursor.execute("""
        SELECT DISTINCT team FROM pbp_all
        WHERE gameid = %s AND team IS NOT NULL;
    """, (game_id,))
    teams = [t[0] for t in cursor.fetchall()]

    if not teams:
        release_db_connection(conn)
        return api_error(404, f"未找到比赛: {game_id}")

    cursor.execute("""
        SELECT MAX(h_pts), MAX(a_pts), MAX(season) FROM pbp_all
        WHERE gameid = %s AND h_pts IS NOT NULL;
    """, (game_id,))
    result = cursor.fetchone()
    home_score, visitor_score, season = result

    # 获取PBP数据
    cursor.execute("""
        SELECT period, eventnum, clock, clock_seconds, team, player,
               event_type, subtype, result, dist, x, y, description, h_pts, a_pts
        FROM pbp_all
        WHERE gameid = %s
        ORDER BY period, eventnum;
    """, (game_id,))

    pbp_data = []
    for row in cursor.fetchall():
        pbp_data.append({
            'period': int(row[0]) if row[0] else 0,
            'eventnum': int(row[1]) if row[1] else 0,
            'clock': str(row[2]) if row[2] else '',
            'clock_seconds': float(row[3]) if row[3] else 0.0,
            'team': str(row[4]) if row[4] else '',
            'player': str(row[5]) if row[5] else '',
            'event_type': str(row[6]) if row[6] else '',
            'subtype': str(row[7]) if row[7] else '',
            'result': str(row[8]) if row[8] else '',
            'dist': int(row[9]) if row[9] else 0,
            'x': int(row[10]) if row[10] else 0,
            'y': int(row[11]) if row[11] else 0,
            'description': str(row[12]) if row[12] else '',
            'h_pts': int(row[13]) if row[13] else 0,
            'a_pts': int(row[14]) if row[14] else 0
        })

    release_db_connection(conn)

    return api_success({
        'game_id': game_id,
        'season': season,
        'teams': teams,
        'home_score': home_score,
        'visitor_score': visitor_score,
        'events': pbp_data,
        'event_count': len(pbp_data)
    })


@app.route('/api/games/<game_id>/summary', methods=['GET'])
@swag_from({
    'tags': ['比赛数据'],
    'summary': '获取比赛摘要',
    'description': '返回指定比赛的基本信息摘要，包括双方队伍、最终比分、各节得分等',
    'parameters': [
        {
            'name': 'game_id',
            'in': 'path',
            'type': 'integer',
            'required': True,
            'description': '比赛ID',
        }
    ],
    'responses': {
        '200': {'description': '成功返回比赛摘要'},
        '404': {'description': '比赛不存在'},
    }
})
@db_error_handler
def api_game_summary(game_id):
    """获取比赛摘要API"""
    validate_game_id(game_id)

    conn = get_db_connection()
    cursor = conn.cursor()

    # 基本信息
    cursor.execute("""
        SELECT MAX(h_pts), MAX(a_pts), MAX(season)
        FROM pbp_all WHERE gameid = %s AND h_pts IS NOT NULL;
    """, (game_id,))
    result = cursor.fetchone()

    if not result or not result[0]:
        release_db_connection(conn)
        return api_error(404, f"未找到比赛: {game_id}")

    home_score, visitor_score, season = result

    # 队伍信息
    cursor.execute("""
        SELECT DISTINCT team FROM pbp_all
        WHERE gameid = %s AND team IS NOT NULL;
    """, (game_id,))
    teams = [t[0] for t in cursor.fetchall()]

    # 事件统计
    cursor.execute("""
        SELECT event_type, COUNT(*) as cnt
        FROM pbp_all
        WHERE gameid = %s AND event_type IS NOT NULL
        GROUP BY event_type
        ORDER BY cnt DESC;
    """, (game_id,))
    event_stats = [{'type': r[0], 'count': r[1]} for r in cursor.fetchall()]

    release_db_connection(conn)

    return api_success({
        'game_id': game_id,
        'season': season,
        'teams': teams,
        'home_score': home_score,
        'visitor_score': visitor_score,
        'event_stats': event_stats
    })


@app.route('/api/players/<player_name>/shots', methods=['GET'])
@swag_from({
    'tags': ['球员数据'],
    'summary': '获取球员投篮数据',
    'description': (
        '返回指定球员的投篮数据，包括投篮位置(x, y)、距离、命中情况、'
        '赛季信息，以及禁区/中距离/三分区域统计'
    ),
    'parameters': [
        {
            'name': 'player_name',
            'in': 'path',
            'type': 'string',
            'required': True,
            'description': '球员姓名（支持模糊匹配）',
            'example': 'LeBron'
        }
    ],
    'responses': {
        '200': {'description': '成功返回球员投篮数据'},
        '404': {'description': '球员不存在或无投篮数据'},
    }
})
@db_error_handler
def api_player_shots(player_name):
    """获取球员投篮数据API"""
    if not player_name or not player_name.strip():
        return api_error(400, "球员名称不能为空")

    conn = get_db_connection()
    cursor = conn.cursor()

    # 获取投篮数据
    cursor.execute("""
        SELECT x, y, dist, result, season
        FROM pbp_all
        WHERE player ILIKE %s
        AND (event_type LIKE 'Made%%' OR event_type LIKE 'Missed%%')
        AND x IS NOT NULL AND y IS NOT NULL;
    """, (f"%{player_name}%",))

    shots = [
        {
            'x': float(r[0]),
            'y': float(r[1]),
            'dist': int(r[2]) if r[2] else 0,
            'made': r[3] == 'Made',
            'season': r[4]
        }
        for r in cursor.fetchall()
    ]

    if not shots:
        release_db_connection(conn)
        return api_error(404, f"未找到球员 '{player_name}' 的投篮数据")

    # 区域统计
    cursor.execute("""
        SELECT
            SUM(CASE WHEN dist <= 5 AND result = 'Made' THEN 1 ELSE 0 END),
            SUM(CASE WHEN dist <= 5 THEN 1 ELSE 0 END),
            SUM(CASE WHEN dist > 5 AND dist <= 18 AND result = 'Made' THEN 1 ELSE 0 END),
            SUM(CASE WHEN dist > 5 AND dist <= 18 THEN 1 ELSE 0 END),
            SUM(CASE WHEN dist > 22 AND result = 'Made' THEN 1 ELSE 0 END),
            SUM(CASE WHEN dist > 22 THEN 1 ELSE 0 END)
        FROM pbp_all
        WHERE player ILIKE %s
        AND (event_type LIKE 'Made%%' OR event_type LIKE 'Missed%%');
    """, (f"%{player_name}%",))

    row = cursor.fetchone()
    zone_stats = [
        {
            'name': '禁区',
            'made': row[0], 'att': row[1],
            'pct': round(row[0] / row[1] * 100, 1) if row[1] else 0
        },
        {
            'name': '中距离',
            'made': row[2], 'att': row[3],
            'pct': round(row[2] / row[3] * 100, 1) if row[3] else 0
        },
        {
            'name': '三分',
            'made': row[4], 'att': row[5],
            'pct': round(row[4] / row[5] * 100, 1) if row[5] else 0
        }
    ]

    release_db_connection(conn)

    total_shots = len(shots)
    made_count = sum(1 for s in shots if s['made'])
    fg_pct = round(made_count / total_shots * 100, 1) if total_shots else 0

    return api_success({
        'player_name': player_name,
        'total_shots': total_shots,
        'made_shots': made_count,
        'fg_pct': fg_pct,
        'zone_stats': zone_stats,
        'shots': shots
    })


# ─── Dashboard API ──────────────────────────────────────────────
# 为 /dashboard.html Vite 页面提供实时数据支持

@app.route('/api/dashboard/kpi', methods=['GET'])
@db_error_handler
def api_dashboard_kpi():
    """Dashboard KPI 数据 — 联盟场均统计"""
    conn = get_db_connection()
    try:
        cursor = conn.cursor()
        cursor.execute("""
            SELECT pts, trb, ast, x3p_percent FROM league_averages
            WHERE lg = 'NBA' AND season = 2026 AND metric_type = 'per_game'
            AND team = 'League Average'
        """)
        row = cursor.fetchone()
    finally:
        release_db_connection(conn)

    if not row:
        return api_error(404, "未找到 2025-26 赛季联盟平均数据")

    return api_success({
        'ppg':       float(row[0]),
        'rpg':       float(row[1]),
        'apg':       float(row[2]),
        'three_pct': float(row[3]) * 100,
    })


@app.route('/api/dashboard/standings', methods=['GET'])
@db_error_handler
def api_dashboard_standings():
    """Dashboard 球队战绩数据"""
    EAST = {'ATL','BOS','BKN','BRK','CHA','CHO','CHI','CLE','DET','IND',
            'MIA','MIL','NYK','ORL','PHI','TOR','WAS'}
    conn = get_db_connection()
    try:
        cursor = conn.cursor()
        cursor.execute("""
            SELECT abbreviation, team, w, l FROM team_summaries
            WHERE season = 2026
            ORDER BY w DESC
        """)
        rows = cursor.fetchall()
    finally:
        release_db_connection(conn)

    standings = []
    for abbr, name, w, l in rows:
        conf = 'East' if abbr in EAST else 'West'
        total = w + l
        pct = round(w / total * 100, 1) if total > 0 else 0.0
        standings.append({
            'abbr': abbr, 'name': name, 'w': int(w), 'l': int(l),
            'pct': pct, 'conf': conf,
        })
    return api_success(standings)


@app.route('/api/dashboard/scorers', methods=['GET'])
@db_error_handler
def api_dashboard_scorers():
    """Dashboard 得分榜 Top 20"""
    conn = get_db_connection()
    try:
        cursor = conn.cursor()
        cursor.execute("""
            SELECT player, team, pts_per_game, trb_per_game, ast_per_game
            FROM player_per_game
            WHERE season = 2026 AND g >= 58
            ORDER BY pts_per_game DESC LIMIT 20
        """)
        rows = cursor.fetchall()
    finally:
        release_db_connection(conn)

    scorers = [{
        'name': r[0], 'team': r[1],
        'ppg': float(r[2]), 'rpg': float(r[3]), 'apg': float(r[4]),
    } for r in rows]
    return api_success(scorers)


@app.route('/api/dashboard/trend', methods=['GET'])
@db_error_handler
def api_dashboard_trend():
    """Dashboard 历史趋势 — PPG + 3PA 数据"""
    conn = get_db_connection()
    try:
        cursor = conn.cursor()
        cursor.execute("""
            SELECT season, pts, x3pa FROM league_averages
            WHERE lg = 'NBA' AND metric_type = 'per_game'
            AND team = 'League Average' AND season >= 2000
            ORDER BY season
        """)
        rows = cursor.fetchall()
    finally:
        release_db_connection(conn)

    trend = []
    for season_int, pts, x3pa in rows:
        season_end = str(season_int)[-2:]
        season_start = str(season_int - 1)[-2:] if season_end != '00' else str(season_int - 1)
        trend.append({
            'season': f'{season_int-1}-{season_end}',
            'ppg': float(pts),
            'tpa': float(x3pa),
        })
    return api_success(trend)


@app.route('/api/dashboard/efficiency', methods=['GET'])
@db_error_handler
def api_dashboard_efficiency():
    """Dashboard 球员效率象限 — PER vs USG%"""
    conn = get_db_connection()
    try:
        cursor = conn.cursor()
        cursor.execute("""
            SELECT a.player, a.team, a.per, a.usg_percent, p.pts_per_game
            FROM player_advanced a
            JOIN player_per_game p ON a.player_id = p.player_id
              AND a.season = p.season AND a.team = p.team
            WHERE a.season = 2026 AND a.g >= 50
            ORDER BY a.per DESC LIMIT 50
        """)
        rows = cursor.fetchall()
    finally:
        release_db_connection(conn)

    efficiency = [{
        'name': r[0], 'team': r[1],
        'per': float(r[2]), 'usg': float(r[3]),
        'ppg': float(r[4]) if r[4] else 0,
    } for r in rows]
    return api_success(efficiency)


@app.route('/api/dashboard/team-advanced', methods=['GET'])
@db_error_handler
def api_dashboard_team_advanced():
    """Dashboard 球队效率 — ORtg vs DRtg"""
    conn = get_db_connection()
    try:
        cursor = conn.cursor()
        cursor.execute("""
            SELECT t.team, t.team_abbr, t.off_rtg, t.def_rtg, t.net_rtg
            FROM team_summaries t
            WHERE t.season = 2026
            ORDER BY t.net_rtg DESC
        """)
        rows = cursor.fetchall()
    finally:
        release_db_connection(conn)

    teams = [{
        'team': r[0],
        'team_abbr': r[1],
        'off_rtg': float(r[2]) if r[2] else 0,
        'def_rtg': float(r[3]) if r[3] else 0,
        'net_rtg': float(r[4]) if r[4] else 0,
    } for r in rows]
    return api_success(teams)


# ─── 数据质量检查API ────────────────────────────────────────────

@app.route('/api/quality/check', methods=['GET'])
@swag_from({
    'tags': ['数据质量'],
    'summary': '执行数据质量检查',
    'description': '运行所有数据质量检查项，返回检查结果和统计摘要',
    'responses': {
        '200': {
            'description': '质量检查完成',
            'schema': {
                'type': 'object',
                'properties': {
                    'code': {'type': 'integer', 'example': 200},
                    'message': {'type': 'string'},
                    'data': {
                        'type': 'object',
                        'properties': {
                            'timestamp': {'type': 'string'},
                            'summary': {
                                'type': 'object',
                                'properties': {
                                    'total_checks': {'type': 'integer'},
                                    'passed': {'type': 'integer'},
                                    'warnings': {'type': 'integer'},
                                    'errors': {'type': 'integer'}
                                }
                            },
                            'checks': {'type': 'array'}
                        }
                    }
                }
            }
        }
    }
})
@db_error_handler
def api_quality_check():
    """数据质量检查API"""
    from api.utils.quality_checker import DataQualityChecker

    checker = DataQualityChecker()
    results = checker.run_all_checks()
    checker.close()

    status = 'pass'
    if results['summary']['errors'] > 0:
        status = 'error'
    elif results['summary']['warnings'] > 0:
        status = 'warning'

    return api_success(results)


# ─── 健康检查 ────────────────────────────────────────────────────

@app.route('/api/health', methods=['GET'])
@swag_from({
    'tags': ['数据质量'],
    'summary': 'API健康检查',
    'description': '检查API服务和数据库连接状态',
    'responses': {
        '200': {'description': '服务正常'},
        '503': {'description': '服务不可用'},
    }
})
def api_health():
    """健康检查端点"""
    status = {
        'service': 'NBA Data Platform API',
        'version': '1.0.0',
        'timestamp': datetime.now().isoformat(),
        'status': 'healthy'
    }

    try:
        conn = get_db_connection()
        cursor = conn.cursor()
        cursor.execute("SELECT 1")
        cursor.fetchone()
        release_db_connection(conn)
        status['database'] = 'connected'
        return api_success(status)
    except Exception as e:
        status['database'] = 'disconnected'
        status['status'] = 'degraded'
        status['error'] = str(e)
        return api_error(503, "数据库连接失败", details=str(e))


# ─── 错误处理 ────────────────────────────────────────────────────

@app.errorhandler(404)
def not_found(error):
    """404错误处理"""
    if request.path.startswith('/api/'):
        return api_error(404, f"接口不存在: {request.path}")
    return render_template('404.html' if os.path.exists(
        os.path.join(app.template_folder, '404.html')) else 'dashboard.html'), 404


@app.errorhandler(500)
def internal_error(error):
    """500错误处理"""
    if request.path.startswith('/api/'):
        return api_error(500, "服务器内部错误")
    return "服务器内部错误", 500


# ─── 404 HTML 模板生成 ──────────────────────────────────────────

def _ensure_404_template():
    """确保404模板存在"""
    template_path = os.path.join(
        os.path.dirname(__file__), 'templates', '404.html'
    )
    if not os.path.exists(template_path):
        os.makedirs(os.path.dirname(template_path), exist_ok=True)


_ensure_404_template()

# ─── 页面路由（保留原有HTML模板页面）─────────────────────────────

@app.route('/game/<int:game_id>')
def game_detail_page(game_id):
    """单场比赛详情页面"""
    conn = get_db_connection()
    cursor = conn.cursor()

    cursor.execute("""
        SELECT DISTINCT team FROM pbp_all
        WHERE gameid = %s AND team IS NOT NULL;
    """, (game_id,))
    teams = [t[0] for t in cursor.fetchall()]

    cursor.execute("""
        SELECT MAX(h_pts), MAX(a_pts), season FROM pbp_all
        WHERE gameid = %s AND h_pts IS NOT NULL;
    """, (game_id,))
    result = cursor.fetchone()
    home_score, visitor_score, season = result

    cursor.execute("""
        SELECT period, clock_seconds, h_pts, a_pts
        FROM pbp_all
        WHERE gameid = %s AND h_pts IS NOT NULL
        ORDER BY period, clock_seconds DESC;
    """, (game_id,))
    score_data = []
    for row in cursor.fetchall():
        period, time, home, away = row
        game_seconds = (period - 1) * 720 + (720 - time)
        score_data.append({
            'time': game_seconds,
            'home': home,
            'away': away
        })

    cursor.execute("""
        SELECT event_type, COUNT(*) as cnt
        FROM pbp_all
        WHERE gameid = %s AND event_type IS NOT NULL
        GROUP BY event_type
        ORDER BY cnt DESC;
    """, (game_id,))
    event_stats = cursor.fetchall()

    cursor.execute("""
        SELECT team,
               SUM(CASE WHEN event_type = 'Made Shot' THEN 1 ELSE 0 END) as made,
               SUM(CASE WHEN event_type = 'Missed Shot' THEN 1 ELSE 0 END) as missed
        FROM pbp_all
        WHERE gameid = %s AND team IS NOT NULL
        GROUP BY team;
    """, (game_id,))
    shooting_stats = []
    for row in cursor.fetchall():
        team, made, missed = row
        total = made + missed
        rate = (made / total * 100) if total > 0 else 0
        shooting_stats.append({
            'team': team, 'made': made, 'missed': missed,
            'total': total, 'rate': round(rate, 1)
        })

    cursor.execute("""
        SELECT period, MAX(h_pts) as home, MAX(a_pts) as away
        FROM pbp_all
        WHERE gameid = %s AND period <= 4
        GROUP BY period ORDER BY period;
    """, (game_id,))
    period_scores = []
    for row in cursor.fetchall():
        period, home, away = row
        period_scores.append({
            'period': f'第{period}节',
            'home': home, 'away': away
        })

    release_db_connection(conn)

    return render_template('game_detail.html',
                           game_id=game_id, season=season,
                           teams=teams,
                           home_score=home_score,
                           visitor_score=visitor_score,
                           score_data=score_data,
                           event_stats=event_stats,
                           shooting_stats=shooting_stats,
                           period_scores=period_scores)


@app.route('/game/<int:game_id>/pbp')
def game_pbp_page(game_id):
    """单场比赛PBP数据展示"""
    conn = get_db_connection()
    cursor = conn.cursor()

    try:
        cursor.execute("""
            SELECT DISTINCT team FROM pbp_all
            WHERE gameid = %s AND team IS NOT NULL;
        """, (game_id,))
        teams = [t[0] for t in cursor.fetchall()]

        cursor.execute("""
            SELECT MAX(h_pts), MAX(a_pts), MAX(season) FROM pbp_all
            WHERE gameid = %s AND h_pts IS NOT NULL;
        """, (game_id,))
        result = cursor.fetchone()
        home_score, visitor_score, season = result

        cursor.execute("""
            SELECT period, eventnum, clock, clock_seconds, team, player,
                   event_type, subtype, result, dist, x, y, description, h_pts, a_pts
            FROM pbp_all
            WHERE gameid = %s
            ORDER BY period, eventnum;
        """, (game_id,))

        pbp_data = []
        for row in cursor.fetchall():
            pbp_data.append({
                'period': int(row[0]) if row[0] else 0,
                'eventnum': int(row[1]) if row[1] else 0,
                'clock': str(row[2]) if row[2] else '',
                'clock_seconds': float(row[3]) if row[3] else 0.0,
                'team': str(row[4]) if row[4] else '',
                'player': str(row[5]) if row[5] else '',
                'event_type': str(row[6]) if row[6] else '',
                'subtype': str(row[7]) if row[7] else '',
                'result': str(row[8]) if row[8] else '',
                'dist': int(row[9]) if row[9] else 0,
                'x': int(row[10]) if row[10] else 0,
                'y': int(row[11]) if row[11] else 0,
                'description': str(row[12]) if row[12] else '',
                'h_pts': int(row[13]) if row[13] else 0,
                'a_pts': int(row[14]) if row[14] else 0
            })

        release_db_connection(conn)

        return render_template('game_pbp.html',
                               game_id=game_id, season=season,
                               teams=teams,
                               home_score=home_score,
                               visitor_score=visitor_score,
                               pbp_data=pbp_data)

    except Exception as e:
        release_db_connection(conn)
        return f"Error: {str(e)}", 500


@app.route('/player/<player_name>')
def player_shot_chart_page(player_name):
    """球员投篮热区展示"""
    import json
    conn = get_db_connection()
    cursor = conn.cursor()

    cursor.execute("""
        SELECT x, y, dist, result, season
        FROM pbp_all
        WHERE player ILIKE %s
        AND (event_type LIKE 'Made%%' OR event_type LIKE 'Missed%%')
        AND x IS NOT NULL AND y IS NOT NULL;
    """, (f"%{player_name}%",))

    shots = []
    for row in cursor.fetchall():
        x, y, dist, result, season = row
        shots.append({
            'x': float(x), 'y': float(y),
            'dist': int(dist) if dist else 0,
            'made': result == 'Made',
            'season': season
        })

    cursor.execute("""
        SELECT
            SUM(CASE WHEN dist <= 5 AND result = 'Made' THEN 1 ELSE 0 END),
            SUM(CASE WHEN dist <= 5 THEN 1 ELSE 0 END),
            SUM(CASE WHEN dist > 5 AND dist <= 18 AND result = 'Made' THEN 1 ELSE 0 END),
            SUM(CASE WHEN dist > 5 AND dist <= 18 THEN 1 ELSE 0 END),
            SUM(CASE WHEN dist > 22 AND result = 'Made' THEN 1 ELSE 0 END),
            SUM(CASE WHEN dist > 22 THEN 1 ELSE 0 END)
        FROM pbp_all
        WHERE player ILIKE %s
        AND (event_type LIKE 'Made%%' OR event_type LIKE 'Missed%%');
    """, (f"%{player_name}%",))

    row = cursor.fetchone()
    zone_stats = [
        {'name': '禁区', 'made': row[0], 'att': row[1],
         'pct': round(row[0]/row[1]*100,1) if row[1] else 0},
        {'name': '中距离', 'made': row[2], 'att': row[3],
         'pct': round(row[2]/row[3]*100,1) if row[3] else 0},
        {'name': '三分', 'made': row[4], 'att': row[5],
         'pct': round(row[4]/row[5]*100,1) if row[5] else 0}
    ]

    release_db_connection(conn)

    total_shots = len(shots)
    made_count = sum(1 for s in shots if s['made'])
    fg_pct = round(made_count / total_shots * 100, 1) if total_shots else 0

    return render_template('player_shot_chart.html',
                           player_name=player_name,
                           shots=json.dumps(shots),
                           total_shots=total_shots,
                           made_count=made_count,
                           fg_pct=fg_pct,
                           zone_stats=zone_stats)


@app.route('/players')
def players_list_page():
    """球员列表页面"""
    conn = get_db_connection()
    cursor = conn.cursor()

    cursor.execute("""
        SELECT player, COUNT(*) as shots
        FROM pbp_all
        WHERE player IS NOT NULL
        AND (event_type LIKE 'Made%%' OR event_type LIKE 'Missed%%')
        GROUP BY player
        ORDER BY shots DESC
        LIMIT 50;
    """)

    players = [{'name': row[0], 'shots': row[1]} for row in cursor.fetchall()]
    release_db_connection(conn)

    return render_template('players_list.html', players=players)


# ─── 启动 ────────────────────────────────────────────────────────

if __name__ == '__main__':
    logger.info("NBA Data Platform API 启动...")
    logger.info(f"API文档: http://localhost:5000/docs/")
    logger.info(f"Swagger JSON: http://localhost:5000/apispec.json")
    logger.info(f"健康检查: http://localhost:5000/api/health")
    app.run(debug=True, host='0.0.0.0', port=5000)
