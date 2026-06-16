# NBA Data Platform - Code Wiki

## 项目概述

NBA数据平台是一个完整的数据采集、存储、处理和可视化系统，用于收集和分析NBA篮球比赛的各类数据，包括球员统计、球队战绩、比赛详情、play-by-play数据等。

---

## 1. 项目整体架构

### 1.1 技术栈

| 层级 | 技术 |
|------|------|
| Web框架 | Flask / FastAPI |
| 数据库 | PostgreSQL |
| 数据采集 | Requests + BeautifulSoup / Playwright |
| 数据处理 | Pandas, NumPy |
| 前端展示 | HTML + JavaScript + Chart.js |
| 爬虫框架 | 自定义反爬机制 |

### 1.2 核心目录结构

```
/workspace/
├── app.py                    # Flask主应用入口
├── api/                      # FastAPI路由模块
│   ├── player_profile.py     # 球员个人资料API
│   ├── player_career.py      # 球员生涯数据API
│   ├── player_compare.py      # 球员对比API
│   ├── spurs.py              # 马刺队专区API
│   ├── spurs_playoffs.py     # 马刺季后赛API
│   ├── teams.py              # 球队数据API
│   ├── team_history.py        # 球队历史API
│   ├── rankings.py           # 排行榜API
│   ├── league_leaders.py     # 联盟领袖API
│   ├── matchup.py            # 对位分析API
│   ├── player_cards.py       # 球员卡片API
│   ├── player_radar.py       # 雷达图API
│   ├── advanced_stats.py     # 进阶数据API
│   └── legendary_players.py  # 传奇球员API
├── storage/                  # 数据存储层
│   ├── database.py          # NBADatabase数据库管理类
│   ├── nba_storage.py       # NBA数据存储
│   ├── team_data_storage.py # 球队数据存储
│   └── file_storage.py      # 文件存储
├── crawler/                  # 数据采集模块
│   ├── base_scraper.py      # 爬虫基类(反爬机制)
│   ├── bbref_scraper.py      # Basketball-Reference爬虫
│   ├── bbref_player_scraper.py  # 球员数据爬虫
│   ├── schedule_scraper.py   # 赛程爬虫
│   ├── play_by_play_scraper.py   # PBP数据爬虫
│   └── nba_api_client.py    # NBA官方API客户端
├── processor/                # 数据处理模块
│   ├── nba_processor.py      # NBA数据处理器
│   └── data_cleaner.py      # 数据清洗
├── data_importer/            # 数据导入模块
│   ├── importers.py          # 导入器
│   ├── parsers.py            # 解析器
│   ├── database.py           # 数据库管理器
│   ├── validators.py         # 数据验证器
│   └── config.py             # 配置管理
├── updater/                  # 数据更新模块
│   ├── incremental_updater.py   # 增量更新
│   └── scheduled_updater.py  # 定时更新
├── templates/                # HTML模板
├── static/                   # 静态资源
├── CSV/                     # CSV数据文件
├── CSV_Clean/               # 清洗后的CSV数据
├── player_data/            # 球员数据
├── images/                  # 球员图片
├── playoffs/                # 季后赛数据
├── visualization_data/      # 可视化数据
└── visualizations/          # 可视化图表
```

---

## 2. 数据库架构

### 2.1 核心表结构

#### players 表 - 球员基础信息
```sql
CREATE TABLE players (
    player_id       VARCHAR(30) PRIMARY KEY,
    full_name       VARCHAR(100) NOT NULL,
    birth_date      DATE,
    draft_year      SMALLINT,
    draft_round     SMALLINT,
    draft_pick      SMALLINT,
    height_cm       SMALLINT,
    weight_kg       SMALLINT,
    primary_position VARCHAR(20),
    created_at      TIMESTAMPTZ DEFAULT NOW()
);
```

#### teams 表 - 球队信息
```sql
CREATE TABLE teams (
    team_id         VARCHAR(10) PRIMARY KEY,   -- LAL, GSW, MIA
    full_name       VARCHAR(100) NOT NULL,
    city            VARCHAR(50),
    abbreviation    VARCHAR(5),
    conference      VARCHAR(10),               -- Eastern / Western
    division        VARCHAR(30)
);
```

#### seasons 表 - 赛季维度表
```sql
CREATE TABLE seasons (
    season_id       VARCHAR(10) PRIMARY KEY,   -- '1996-97', '2025-26'
    start_year      SMALLINT NOT NULL,
    end_year        SMALLINT NOT NULL,
    is_playoff      BOOLEAN DEFAULT FALSE
);
```

#### player_team_seasons 表 - 球员-球队-赛季汇总（核心表）
```sql
CREATE TABLE player_team_seasons (
    id                  BIGSERIAL PRIMARY KEY,
    player_id           VARCHAR(30) NOT NULL,
    team_id             VARCHAR(10) NOT NULL,
    season_id           VARCHAR(10) NOT NULL,

    -- 基础统计（Total）
    pts_total           INTEGER,
    reb_total           INTEGER,
    ast_total           INTEGER,
    stl_total           INTEGER,
    blk_total           INTEGER,
    tov_total           INTEGER,
    fg_total            INTEGER,
    fga_total           INTEGER,
    fg3_total           INTEGER,
    fg3a_total          INTEGER,
    ft_total            INTEGER,
    fta_total           INTEGER,

    -- 进阶数据
    per                 NUMERIC(6,2),      -- Player Efficiency Rating
    bpm                 NUMERIC(5,2),       -- Box Plus/Minus
    ws                  NUMERIC(6,2),       -- Win Shares
    ws_per_48           NUMERIC(6,2),
    ts_pct              NUMERIC(5,4),       -- True Shooting%
    usg_pct             NUMERIC(5,4),       -- Usage Rate
    ortg                NUMERIC(6,2),       -- Offensive Rating
    drtg                NUMERIC(6,2),       -- Defensive Rating

    UNIQUE(player_id, team_id, season_id)
);
```

#### player_game_logs 表 - 逐场比赛明细
```sql
CREATE TABLE player_game_logs (
    id                  BIGSERIAL PRIMARY KEY,
    player_id           VARCHAR(30) NOT NULL,
    team_id             VARCHAR(10) NOT NULL,
    season_id           VARCHAR(10) NOT NULL,
    game_date           DATE NOT NULL,
    game_id             VARCHAR(30),
    opponent_id         VARCHAR(10),
    is_home             BOOLEAN,
    result              VARCHAR(5),         -- W / L

    mp                  VARCHAR(10),        -- "32:45"
    pts                 SMALLINT,
    reb                 SMALLINT,
    ast                 SMALLINT,
    stl                 SMALLINT,
    blk                 SMALLINT,
    fg                  SMALLINT,
    fga                 SMALLINT,
    fg3                 SMALLINT,
    fg3a                SMALLINT,
    ft                  SMALLINT,
    fta                 SMALLINT,
    plus_minus          INTEGER
);
```

---

## 3. 主要模块职责

### 3.1 API模块 (`api/`)

| 文件 | 功能 | 关键端点 |
|------|------|----------|
| `player_profile.py` | 球员完整个人资料 | `GET /api/player/{player_id}/profile` |
| `player_career.py` | 球员生涯数据 | `GET /api/player/{player_id}/career` |
| `player_compare.py` | 球员对比分析 | `GET /api/player/compare` |
| `spurs.py` | 马刺专区数据 | `GET /api/spurs/roster`, `GET /api/spurs/season/{season}` |
| `teams.py` | 球队数据 | `GET /api/teams` |
| `rankings.py` | 数据排行榜 | `GET /api/rankings` |
| `league_leaders.py` | 联盟领袖榜 | `GET /api/league_leaders` |

#### player_profile.py 关键函数

```python
@router.get("/api/player/{player_id}/profile")
def get_player_profile(player_id: str):
    """获取球员完整个人资料"""
    # 返回: profile, career_summary, career_averages, seasons, special_games
```

### 3.2 存储模块 (`storage/`)

#### database.py - NBADatabase类

| 方法 | 功能 |
|------|------|
| `connect()` | 连接PostgreSQL数据库 |
| `create_tables()` | 创建基础表 |
| `insert_team()` / `insert_player()` / `insert_game()` | 单条插入 |
| `insert_teams_batch()` / `insert_players_batch()` / `insert_games_batch()` | 批量插入 |
| `get_team_count()` / `get_player_count()` / `get_game_count()` | 获取统计 |
| `get_todays_games()` | 获取当日比赛 |

### 3.3 爬虫模块 (`crawler/`)

#### base_scraper.py - BaseScraper基类

反爬机制核心组件：

| 组件 | 功能 |
|------|------|
| `CookieManager` | Cookie管理，保持会话状态 |
| `SmartScheduler` | 智能调度，控制爬取节奏 |
| `USER_AGENTS` | 随机User-Agent列表 |
| `_smart_delay()` | 智能延迟（根据时段动态调整） |
| `_retry_with_backoff()` | 指数退避重试机制 |
| `_handle_rate_limit()` | 处理429速率限制 |
| `_handle_forbidden()` | 处理403禁止访问 |

```python
class BaseScraper:
    MAX_RETRIES = 10
    TIMEOUT = 90
    RATE_LIMIT_WAIT_MIN = 120  # 429等待
    FORBIDDEN_WAIT_MIN = 300  # 403等待

    def _make_request(self, url, params=None, headers=None):
        """发送请求 - 包含完善的反爬机制"""
```

### 3.4 数据导入模块 (`data_importer/`)

#### importers.py - 核心导入类

```python
class DataImporter:
    """通用数据导入器"""
    def import_file(self, file_path, table_name=None, validator=None)
    def import_directory(self, directory=None, validator=None)

class NBATeamImporter(DataImporter):
    """NBA球队数据导入器"""
    def import_excel_file(self, file_path)
```

#### parsers.py - 解析器工厂

```python
class ParserFactory:
    @staticmethod
    def get_parser(file_path):
        """根据文件扩展名返回对应解析器"""
        # 支持: .csv, .xlsx, .json 等
```

### 3.5 数据处理模块 (`processor/`)

#### nba_processor.py - NBAProcessor类

| 方法 | 功能 |
|------|------|
| `process_player_career_stats()` | 处理球员生涯统计 |
| `process_games_data()` | 处理比赛数据 |
| `process_team_info()` | 处理球队信息 |
| `process_multiple_players()` | 批量处理球员信息 |

### 3.6 更新模块 (`updater/`)

```python
class ScheduledUpdater:
    def update_daily()      # 每天凌晨2点
    def update_weekly()     # 每周一凌晨3点
    def update_monthly()    # 每月1号凌晨4点

class IncrementalUpdater:
    def incremental_update()  # 增量更新逻辑
```

---

## 4. 关键类与函数说明

### 4.1 Flask应用入口 (app.py)

```python
app = Flask(__name__)
DB_CONFIG = {
    'dbname': 'nba',
    'user': 'postgres',
    'password': 'postgres',
    'host': 'localhost',
    'port': '5433'
}

@app.route('/')                    # 仪表盘首页
@app.route('/games')               # 比赛列表
@app.route('/game/<int:game_id>')  # 比赛详情
@app.route('/player/<player_name>') # 球员投篮热区
@app.route('/players')             # 球员列表
@app.route('/api/season_data')    # 赛季数据API
@app.route('/api/event_data')      # 事件数据API
```

### 4.2 马刺专区API (spurs.py)

```python
@router.get("/spurs/roster")              # 获取马刺阵容
@router.get("/spurs/season/{season}")     # 获取赛季数据
@router.get("/spurs/season_summary/{season}")  # 赛季汇总
@router.get("/spurs/wembanyama")          # 文班比亚数据
@router.get("/spurs/seasons")             # 可用赛季列表

def convert_height_to_cm(height_str)  # 英制身高转厘米
def convert_weight_to_kg(weight_str)  # 英制体重转公斤
def name_to_player_id(name)           # 球员名字转ID
def parse_csv_file(filepath)          # 解析CSV文件
```

### 4.3 数据库工具 (storage/database.py)

```python
class NBADatabase:
    def connect(self)                  # 连接数据库
    def disconnect(self)              # 断开连接
    def create_tables(self)           # 创建基础表
    def insert_team() / insert_player() / insert_game()  # 单条插入
    def insert_teams_batch()          # 批量插入球队
    def insert_players_batch()        # 批量插入球员
    def insert_games_batch()          # 批量插入比赛
    def get_todays_games(date)        # 获取当日比赛
```

---

## 5. 依赖关系

### 5.1 外部依赖

```
Flask>=2.0
FastAPI>=0.100
psycopg2-binary>=2.9
pandas>=1.5
numpy>=1.21
requests>=2.28
beautifulsoup4>=4.11
playwright>=1.30
openpyxl>=3.0  # Excel支持
schedule>=1.1  # 定时任务
```

### 5.2 内部模块依赖

```
app.py (Flask)
    ├── storage/database.py (NBADatabase)
    ├── api/* (FastAPI Routes)
    └── templates/*

api/spurs.py
    ├── storage/database.py
    └── CSV/* (数据文件)

crawler/base_scraper.py
    ├── requests
    └── CookieManager, SmartScheduler

data_importer/importers.py
    ├── data_importer/config.py
    ├── data_importer/database.py
    ├── data_importer/parsers.py
    └── data_importer/validators.py

processor/nba_processor.py
    └── pandas, numpy
```

---

## 6. 项目运行方式

### 6.1 环境要求

- Python 3.8+
- PostgreSQL 13+
- 操作系统: Windows / Linux / macOS

### 6.2 数据库配置

```bash
# PostgreSQL连接配置
POSTGRES_DB=nba
POSTGRES_USER=postgres
POSTGRES_PASSWORD=postgres
POSTGRES_HOST=localhost
POSTGRES_PORT=5433
```

### 6.3 启动服务

#### Flask应用（端口5000）
```bash
cd /workspace
python app.py
# 访问: http://localhost:5000
```

#### FastAPI应用（端口8000，推荐）
```bash
cd /workspace
python -m uvicorn app:app --host 0.0.0.0 --port 8000
# 访问: http://localhost:8000
# API文档: http://localhost:8000/docs
```

#### Windows启动脚本
```bash
# 一键启动
start_server.bat

# 停止服务
stop_server.bat
```

### 6.4 定时任务

```bash
# 启动定时更新
python -m nba_data.updater.scheduled_updater

# 定时规则:
# - 每日凌晨2点: 每日更新
# - 每周一凌晨3点: 每周更新
# - 每月1号凌晨4点: 每月更新
```

### 6.5 数据导入

```bash
# 使用CLI导入数据
python -m nba_data.data_importer.cli --input ./CSV --overwrite

# 或直接运行
python data_importer/cli.py
```

---

## 7. 静态资源

### 7.1 目录结构

| 目录 | 内容 |
|------|------|
| `static/` | HTML页面和JS/CSS |
| `templates/` | Jinja2模板 |
| `images/` | 球员头像图片 |
| `NBAlogo/` | 30支NBA球队SVG图标 |

### 7.2 关键页面

| 页面 | 路由 | 功能 |
|------|------|------|
| 仪表盘 | `/` | 数据总览 |
| 马刺专区 | `/spurs` | 马刺队专属页面 |
| 球员生涯 | `/player-career` | 球员生涯时间线 |
| 球员详情 | `/player-profile?id=xxx` | 球员详细统计 |
| 球员对比 | `/player-compare` | 球员数据对比 |
| 传奇球员 | `/legendary-players` | 传奇球星展示 |

---

## 8. 数据源

### 8.1 主要数据源

| 来源 | 说明 |
|------|------|
| Basketball Reference | 核心统计数据源 |
| NBA官方API | 实时数据接口 |
| 腾讯体育 | 简体中文数据 |
| 虎扑 | 中国社区数据 |

### 8.2 数据类型

| 类型 | 说明 |
|------|------|
| 球员基础信息 | 身高、体重、出生日期等 |
| 生涯统计 | 场均数据、总数据 |
| 进阶数据 | PER、BPM、WS、TS%等 |
| 比赛数据 | 赛程、比分、胜负 |
| Play-by-Play | 逐回合事件数据 |
| 投篮热区 | 投篮位置和命中率分布 |

---

## 9. 配置管理

### 9.1 数据库配置 (data_importer/config.py)

```python
class ImportConfig:
    input_dir: str           # 输入目录
    backup_dir: str          # 备份目录
    create_backup: bool      # 是否创建备份
    overwrite_existing: bool  # 是否覆盖现有数据

class TeamConfig:
    @staticmethod
    def get_team_name(abbr)  # 获取球队名称
```

### 9.2 环境变量

```bash
POSTGRES_DB=nba
POSTGRES_USER=postgres
POSTGRES_PASSWORD=postgres
POSTGRES_HOST=localhost
POSTGRES_PORT=5433
```

---

## 10. 常用操作

### 10.1 数据采集

```python
from crawler.base_scraper import BaseScraper

scraper = BaseScraper(delay_min=20, delay_max=40)
response = scraper._make_request("https://example.com")
```

### 10.2 数据导入

```python
from data_importer.importers import NBATeamImporter

importer = NBATeamImporter("SAS")
results = importer.import_excel_file("path/to/2025-2026SAS.xlsx")
```

### 10.3 数据查询

```python
from storage.database import NBADatabase

db = NBADatabase()
db.connect()
count = db.get_player_count()
print(f"球员总数: {count}")
db.disconnect()
```

---

## 11. 注意事项

1. **反爬机制**: 爬虫模块实现了完善的反爬机制，包括随机User-Agent、Cookie管理、智能延迟等
2. **数据验证**: 导入数据时自动进行验证，确保数据完整性
3. **备份策略**: 导入前自动备份现有数据
4. **增量更新**: 支持增量更新，避免重复采集
5. **时区处理**: 日期时间数据需注意时区转换
