# NBA Data Platform — 项目知识库

> **版本**: v2.2 | **更新日期**: 2026-06-17 | **维护者**: 老程
> 本文档合并自项目中 9 个散落文档 + .trae 计划文档，是项目的唯一参考入口。

---

## 目录

- [一、项目概述](#一项目概述)
- [二、技术栈与运行环境](#二技术栈与运行环境)
- [三、数据库连接与核心表](#三数据库连接与核心表)
- [四、关键数据规则](#四关键数据规则)
- [五、API 完整参考](#五api-完整参考)
- [六、爬虫系统](#六爬虫系统)
- [七、PBP 数据导入系统](#七pbp-数据导入系统)
- [八、统计类别全表 (89 种)](#八统计类别全表-89-种)
- [九、前端架构与模块化](#九前端架构与模块化)
- [十、项目结构与文件说明](#十项目结构与文件说明)
- [十一、已完成的历史修复与优化](#十一已完成的历史修复与优化)
- [十二、待办与演进路线](#十二待办与演进路线)

---

## 一、项目概述

NBA Data Platform 是一个全链路 NBA 数据采集、存储、分析与可视化平台。

- **数据规模**：26 张核心表，3390 万条记录，覆盖 1947-2026 共 80 个赛季
- **PBP 数据**：1830 万条（play_by_play + play_by_play_api）
- **所有者**：老程
- **主路径**：`C:\autopick\AutoPick\nba_data\`

### 核心原则

1. **所有前端展示的数据必须通过 API 从数据库获取**
2. **禁止直接读取 JSON 文件作为数据源**
3. **CSV 文件仅作为原始数据导入源**

### 数据源优先级

1. PostgreSQL 数据库（主数据源）
2. SQLite 数据库（备用）
3. CSV 文件（仅导入用）

---

## 二、技术栈与运行环境

| 领域 | 技术 | 说明 |
|------|------|------|
| 后端 | Flask + Flasgger | REST API + Swagger 文档 `/docs/` |
| 数据库 | PostgreSQL 15+ (8.5 GB) | `localhost:5433`，库名 `nba`，连接池 min=2 max=10 |
| 索引策略 | 7 个复合 B-tree 索引 | player_per_game(3), player_advanced(2), team_summaries(1), league_averages(1) |
| 爬虫 | Python 3.13 + Playwright | 无头 Chromium 爬 Basketball-Reference |
| NBA API | nba_api 库 | JSON 数据源，指数退避重试 3 次，基础延迟 2s |
| 前端 | TypeScript + Vite | 模块化多页面构建，产出到 `static/dist/` |
| 图表库 | ECharts 5.5 / Chart.js 4 | 交互式可视化 |
| 运行时 (Python) | Python 3.10.11 (system) | 系统 Python，已安装 flask/psycopg2-binary/flasgger/uvicorn |
| 运行时 (Node.js) | Node.js 22.22.2 (managed) | 托管运行时，Vite 构建 / HMR 开发 |
| 包安装 (Python) | `pip install` 至系统 site-packages | 实际使用 Python 3.10 |
| 包安装 (Node.js) | `npm install` 至项目 `node_modules/` | `package.json` 管理依赖 |

### 数据库连接

```
Host: localhost    Port: 5433
Database: nba      User: postgres    Password: postgres
```

连接池配置（`app.py`）：
```python
# psycopg2 ThreadedConnectionPool (min=2, max=10)
pool.ThreadedConnectionPool(2, 10, **DB_CONFIG,
    options='-c work_mem=64MB -c random_page_cost=1.1 '
            '-c effective_cache_size=6GB -c maintenance_work_mem=512MB')
```

**PG 配置调优**（已写入 `postgresql.auto.conf`，重启后全面生效）：
| 参数 | 旧值 | 新值 |
|------|------|------|
| `shared_buffers` | 128 MB | **2 GB** |
| `work_mem` | 4 MB | **64 MB** |
| `random_page_cost` | 4.0 (HDD) | **1.1** (SSD) |
| `effective_cache_size` | 4 GB | **6 GB** |

### 启动服务

**生产模式**（Flask 直接服务 Vite 构建产物）：
```powershell
cd C:\autopick\AutoPick\nba_data
C:\Users\Administrator\AppData\Local\Programs\Python\Python310\python.exe app.py
# → http://localhost:5000/ (Flask 优先从 static/dist/ 读取 HTML)
```

**开发模式**（Vite HMR + Flask API 代理）：
```powershell
cd C:\autopick\AutoPick\nba_data
npm run dev
# → http://localhost:3000/ (Vite 开发服务器，/api → Flask :5000)
```

**构建**（TypeScript → JS + 打包）：
```powershell
npm run build
# → static/dist/ (dashboard.html, viz-01/02/03.html + assets/)
```

### API 响应格式（统一）

```json
{"code": 200, "message": "success", "data": {...}}
{"code": 400, "message": "参数错误", "data": null}
```

---

## 三、数据库连接与核心表

### 3.1 26 张核心表（按领域）

| 领域 | 表名 | 记录数 | 说明 |
|------|------|--------|------|
| **Games(6)** | games | ~6万 | 比赛主表 |
| | game_metadata | - | 比赛元数据（比分/日期/PBP状态） |
| | game_id_mapping | - | Game ID 格式映射 |
| | pbp_g5_raw | - | PBP 原始数据 |
| | g5_boxscore | - | Boxscore 数据 |
| | player_game_details | - | 球员逐场明细 |
| **PBP(2)** | play_by_play | 1829万 | BR 格式 PBP |
| | play_by_play_api | 1459万 | NBA API 格式 PBP |
| **Player(7)** | player_per_game | - | 场均数据 |
| | player_advanced | - | 高阶数据 |
| | player_totals | - | 累计数据 |
| | player_per_100_poss | - | 每 100 回合 |
| | player_per_36_minutes | - | 每 36 分钟 |
| | player_shooting | - | 投篮分布 |
| | player_play_by_play | - | 球员 PBP |
| **Team(4)** | team_stats_per_game | - | 球队场均 |
| | team_totals | - | 球队累计 |
| | team_summaries | - | 球队汇总 |
| | team_stats_per_100_poss | - | 每 100 回合 |
| **Reference(5)** | team_mapping | - | 球队缩写映射 |
| | league_averages | - | 联盟平均（不计入 30 支球队统计） |
| | draft_pick_history | - | 选秀历史 |
| | all_star_selections | - | 全明星入选 |
| | end_of_season_teams | - | 赛季最佳阵容 |
| **Contract(2)** | team_payroll | - | 球队薪资汇总（主键 team_abbr+season） |
| | player_contracts | - | 球员合同（19列含6年薪资/option/notes JSONB） |

### 3.2 早期表结构（PROJECT_SPEC 定义，部分已迁移）

```sql
-- 维度表
players (player_id PK, player_name, position, height, weight, draft_year...)
teams (team_id PK, team_abbr, conference, division, city, arena...)
seasons (season_id PK, season_type, start_date, end_date, is_current)

-- 核心事实表
player_team_seasons (id SERIAL, player_id, team_id, season_id, games_played,
  avg_points, avg_rebounds, avg_assists, per, ts_pct, usg_pct, ws, ws_per_48, bpm, vorp...)
  -- UNIQUE(player_id, team_id, season_id)

player_game_logs (id SERIAL, player_id, team_id, game_id, game_date, points, rebounds...)

team_games (id SERIAL, game_id, team_id, season_id, game_date, game_type, team_score, opp_score, result...)
  -- UNIQUE(game_id, team_id)
  -- game_type: regular / playin / playoff
```

### 3.3 索引

```sql
-- player_team_seasons
idx_pts_player_id, idx_pts_team_id, idx_pts_season_id, idx_pts_player_season

-- player_game_logs
idx_pgl_player_id, idx_pgl_game_id, idx_pgl_season_id, idx_pgl_game_date

-- team_games
idx_tg_team_id, idx_tg_game_id, idx_tg_season_id, idx_tg_game_date
```

### 3.4 数据格式规范

| 字段 | 格式 | 示例 |
|------|------|------|
| URL 参数赛季 | `2025-26` | `?season=2025-26` |
| 数据库赛季 | `2025-2026` | `season_id = '2025-2026'` |
| 百分比存储 | 小数 0.0-1.0 | `0.498` = 49.8% |
| 百分比显示 | 乘 100，保留 1 位 | `49.8%` |
| 场均数据前缀 | `avg_` | `avg_points`, `avg_rebounds` |
| 球队 ID | `team_abbr` | `LAL`, `SAS`, `OKC` |
| 身高体重 | 公制 | `224 cm`, `107 kg` |
| 时间 | 分钟 | `32.5 min` |

**赛季格式转换**（`app.py` 第 208-215 行）：
```python
def normalize_season(season: str) -> str:
    if not season:
        return season
    parts = season.split('-')
    if len(parts) == 2 and len(parts[0]) == 4 and len(parts[1]) == 2:
        return f"{parts[0]}-20{parts[1]}"
    return season
```

---

## 四、关键数据规则

### 4.1 赛季计算

- 月份 >= 10 → `season_end = year + 1`（10 月开始的比赛属于下赛季）
- 例：2025 年 10 月的比赛 → 2025-26 赛季

### 4.2 球队映射

- **Nets**：NJN（新泽西，1978-2012）→ BRK（布鲁克林，2013 至今），**不可混用**
- **联盟平均**：`league_averages` 表独立存在，不计入 30 支球队统计

### 4.3 Game ID 格式

| 类型 | 格式 | 示例 |
|------|------|------|
| 常规赛 | `2YYxxxxxx`（8 位数字） | `22500001` |
| 季后赛 | `4YY{series_id:03d}{game_num:02d}` | `42500101` |
| BR 格式 | `YYYYMMDD0TEAM` | `202604010CHI` |

- 2025-26 季后赛：15 系列（R1×8 + R2×4 + 会议决赛×2 + 总决赛×1），共 85 场

### 4.4 PBP 数据去重

- BR 格式（`YYYYMMDD0TEAM`）与 8 位数字格式不能共存，需转换后删 BR 格式记录
- JSON 格式：`{"cells": ["Time", "Away", "", "Score", "", "Home"]}` 数组
- 入库字段名：**`gameid`**（非 `game_id`）
- 入库前验证：比分一致性、节次顺序、GameID 格式 → `data_importer/validation.py`

### 4.5 比赛类型颜色规则

| 比赛类型 | 胜 | 负 |
|---------|-----|-----|
| regular（常规赛） | `#3B82F6` 蓝色 | `#EF4444` 红色 |
| playin（附加赛） | `#FFD700` 金色 | `#4B5563` 灰色 |
| playoff（季后赛） | `#FFD700` 金色 | `#4B5563` 灰色 |

```javascript
const barColors = games.map(g => {
    if (g.is_special) { return g.is_win ? '#FFD700' : '#4B5563'; }
    return g.is_win ? '#3B82F6' : '#EF4444';
});
```

---

## 五、API 完整参考

### 5.1 API 命名规范

- 路径：小写 + 连字符，复数形式，RESTful 风格
- 字段：蛇形命名（snake_case）
- Swagger 文档：`/docs/`

### 5.2 球队 API — `/api/teams`

| 路径 | 方法 | 说明 | 数据源 |
|------|------|------|--------|
| `/api/teams` | GET | 所有球队列表 | `teams` |
| `/api/teams/search` | GET | 搜索球队（模糊匹配） | `teams` |
| `/api/teams/{team_id}` | GET | 球队详情 | `teams` |
| `/api/teams/{team_id}/games` | GET | 球队比赛数据 | `team_games` |
| `/api/teams/{team_id}/recent_games` | GET | 近 N 场比赛 | `team_games` |
| `/api/teams/{team_id}/record` | GET | 赛季战绩统计 | `team_games` |
| `/api/teams/{team_id}/games_chart` | GET | 比赛图表数据 | `team_games` |
| `/api/teams/{team_id}/roster` | GET | 球队阵容 | `players` + `player_team_seasons` |
| `/api/teams/{team_id}/transactions` | GET | 交易记录 | `transactions`（暂无） |
| `/api/teams/{team_id}/history` | GET | 历史战绩 | `historical_games`（备用 CSV） |
| `/api/teams/{team_id}/season/{season_id}` | GET | 特定赛季详情 | `team_games` |
| `/api/teams/{team_id}/season_chart/{season_id}` | GET | 赛季图表数据 | `team_games` |

**season_chart 返回字段**：
```python
{
    "game_date": "2025-10-22",
    "team_score": 110, "opp_score": 98,
    "opp_team": "OKC",
    "is_win": True,
    "game_type": "regular",  # regular/playin/playoff
    "is_special": False,     # game_type in ['playin', 'playoff']
    "display_score": 110,    # 胜为正分，负为负分
    "month": 10
}
```

### 5.3 赛季 API — `/api/seasons`

| 路径 | 方法 | 说明 |
|------|------|------|
| `/api/seasons` | GET | 可用赛季列表（DISTINCT season_id） |

### 5.4 传奇球员 API — `/api/legendary_players`

| 路径 | 方法 | 说明 | 数据源 |
|------|------|------|--------|
| `/api/legendary_players` | GET | 传奇球员列表 | `players` + `player_team_seasons` |
| `/api/legendary_players/{player_id}` | GET | 球员详情 | `players` |
| `/api/legendary_players/{player_id}/stats` | GET | 生涯统计（SUM/AVG） | `player_team_seasons` |
| `/api/legendary_players/{player_id}/seasons` | GET | 赛季数据 | `player_team_seasons` |
| `/api/legendary_players/{player_id}/timeline` | GET | 时间线 | `player_team_seasons` + `player_game_logs` |

### 5.5 球员对比 API — `/api/players`

| 路径 | 方法 | 说明 | 数据源 |
|------|------|------|--------|
| `/api/players/list` | GET | 球员列表 | `players` |
| `/api/players/compare` | GET | 对比两球员 | `player_team_seasons` |
| `/api/players/{player_id}/seasons` | GET | 球员赛季列表 | `player_team_seasons` |

### 5.6 其他 API

| 路径 | 方法 | 说明 | 数据源 |
|------|------|------|--------|
| `/api/advanced_stats` | GET | 高阶数据 | `player_team_seasons` |
| `/api/matchup` | GET | 对阵数据 | `team_games` |
| `/api/player_radar` | GET | 雷达图数据 | `player_team_seasons` |
| `/api/rankings` | GET | 排行榜数据 | `player_team_seasons` |
| `/api/spurs` | GET | 马刺专属 | `spurs_2025_2026_roster`, `tbl_*` |

### 5.7 2026-06-17 新增 API

| 路径 | 方法 | 说明 |
|------|------|------|
| `/api/games/{game_id}/pbp` | GET | 单场 PBP 数据 |
| `/api/games/{game_id}/summary` | GET | 比赛摘要 |
| `/api/players/{player_name}/shots` | GET | 球员投篮数据 |
| `/api/quality/check` | GET | 数据质量检查 |
| `/api/health` | GET | API 健康检查 |
| `/api/dashboard/kpi` | GET | 仪表盘 KPI — 联盟场均 (PPG/RPG/APG/3P%) |
| `/api/dashboard/standings` | GET | 仪表盘战绩 — **全部 30 队** W-L 排名（⚠️ 禁止加 `playoffs=false` 过滤） |
| `/api/dashboard/scorers` | GET | 仪表盘得分榜 — Top 20 得分手 (name/team/ppg 字段) |
| `/api/dashboard/trend` | GET | 仪表盘趋势 — 2000年至今 PPG+3PA |
| `/api/dashboard/efficiency` | GET | 仪表盘效率 — PER vs USG% 象限 |
| `/api/dashboard/team-advanced` | GET | 球队高阶数据 |
| `/neo` | GET | Neo-Brutalism 风格展示页 (`nba_neo_brutalism.html`) |
| `/m3` | GET | Material 3 风格展示页 (`nba_material3.html`) |
| `/docs/` | GET | Swagger API 文档 |

### 5.8 已废弃 API（已清理）

- ~~`/api/players`~~ → 已删除
- ~~`/api/players/{player_name}`~~ → 已删除
- ~~`/api/players/{player_name}/stats`~~ → 已删除

### 5.9 常用字段映射

| 字段名 | 说明 | 示例 |
|--------|------|------|
| avg_points | 场均得分 | 30.1 |
| avg_rebounds | 场均篮板 | 6.2 |
| avg_assists | 场均助攻 | 5.3 |
| avg_steals | 场均抢断 | 2.3 |
| avg_blocks | 场均盖帽 | 0.8 |
| fg_pct | 投篮命中率 | 0.498 |
| three_p_pct | 三分命中率 | 0.327 |
| ft_pct | 罚球命中率 | 0.835 |

### 5.10 数据验证模块

- `data_importer/validation.py` — PBP 入库前验证（Game ID / 元数据 / 比分一致性）
- `api/utils/validator.py` — API 参数验证
- `api/utils/quality_checker.py` — 数据库质量检查
- `api/utils/response.py` — 统一 API 响应格式

---

## 六、爬虫系统

### 6.1 NBA API 爬虫

- **脚本**：`crawler/nba_api_client.py`
- **策略**：指数退避重试 3 次，基础延迟 2s
- **数据格式**：JSON，覆盖 1946-2023

### 6.2 Basketball-Reference 爬虫

- **脚本**：`scrape_single_game.py`
- **策略**：Playwright 无头 Chromium，1 req/s 限速
- **数据格式**：HTML 解析
- **反爬机制**：
  - User-Agent 轮换（8 个预定义 UA）
  - 请求延迟 3-5 秒
  - 429 状态码自动延长 10-15 秒
  - 指数退避重试（2^attempt 秒）
  - 断点续传（`crawler_progress.json`）

### 6.3 球队数据爬虫

- **脚本**：`crawl_team_data.py`
- **功能**：所有 30 支球队最近 4 年比赛数据
- **存储**：SQLite 数据库（`nba_data.db`）
- **菜单**：
  1. 爬取所有球队最近 4 年数据（推荐）
  2. 爬取单个球队所有赛季数据
  3. 爬取单个赛季所有球队数据
  4. 显示数据库统计信息
  5. 测试爬虫（1 个球队 1 个赛季）

### 6.4 球队合同爬虫

- **数据源**：`https://www.basketball-reference.com/contracts/{ABBR}.html`
- **脚本**：`crawler/import_contracts.py`（BeautifulSoup + lxml）
- **目标表**：`team_payroll`, `player_contracts`
- **标记规则**：
  - `csk` 字段 = 数值
  - `salary-pl` class = player option
  - `salary-tm` class = team option
  - `<em>` 标签 = 已离队

### 6.5 脚本命名规范

| 类型 | 命名规则 | 用途 |
|------|---------|------|
| 检查 | `check_*.py` | 验证数据格式、统计数量 |
| 导入 | `import_*.py` | CSV/JSON 数据入库 |
| 修复 | `fix_*.py` | 去重、更正错误 |
| 更新 | `update_*.py` | 更新中间文件 |

脚本模板：
```python
#!/usr/bin/env python3
"""脚本功能描述：[简要说明]"""
import psycopg2, os
DB_CONFIG = {
    'dbname': os.getenv('POSTGRES_DB', 'nba'),
    'user': os.getenv('POSTGRES_USER', 'postgres'),
    'password': os.getenv('POSTGRES_PASSWORD', 'postgres'),
    'host': os.getenv('POSTGRES_HOST', 'localhost'),
    'port': os.getenv('POSTGRES_PORT', '5433')
}
```

---

## 七、PBP 数据导入系统

### 7.1 架构

```
data_importer/
├── pbp_storage.py    # 核心存储管理模块
├── database.py       # 数据库操作
├── config.py         # 配置管理
└── validation.py     # 入库前验证

crawler_with_storage.py  # 带存储的爬虫主程序
```

### 7.2 核心表

**game_metadata**（比赛元数据）：

| 字段 | 类型 | 说明 |
|------|------|------|
| game_id | VARCHAR(50) | 比赛唯一 ID |
| season_end | INTEGER | 赛季结束年份 |
| visitor_team / home_team | VARCHAR(50) | 客/主队 |
| visitor_score / home_score | INTEGER | 客/主队得分 |
| game_date | DATE | 比赛日期 |
| pbp_saved | BOOLEAN | PBP 已存文件 |
| pbp_imported | BOOLEAN | PBP 已入库 |

**play_by_play**（逐回合数据）：

| 字段 | 类型 | 说明 |
|------|------|------|
| gameid | VARCHAR(50) | 比赛 ID（注意：非 game_id） |
| season_end | INTEGER | 赛季结束年份 |
| period | INTEGER | 节次 |
| game_clock | VARCHAR(20) | 比赛时间 |
| visitor_action / home_action | TEXT | 客/主队动作 |
| visitor_score / home_score | INTEGER | 累计比分 |
| score_change | INTEGER | 本次得分变化 |
| row_num | INTEGER | 行号 |

### 7.3 使用方法

```bash
# 导入已有 PBP 数据
python crawler_with_storage.py --season 2026 --max-games 10 --delay 40

# 检查进度
from data_importer.pbp_storage import PBPDataStorage
storage = PBPDataStorage()
summary = storage.get_import_summary()
```

### 7.4 命令行参数

| 参数 | 默认值 | 说明 |
|------|--------|------|
| --season | 2026 | 赛季结束年份 |
| --max-games | 5 | 最大爬取数量 |
| --delay | 40 | 请求间隔秒数 |
| --no-headless | False | 显示浏览器窗口 |
| --run-minutes | 30 | 单次运行分钟数 |
| --rest-minutes | 5 | 休息分钟数 |

### 7.5 注意事项

1. 不要删除 `full_progress.json` 和 `import_status.json`
2. PBP 入库字段名是 `gameid`（不是 `game_id`）
3. 导入前自动验证：比分单调性、节次顺序、GameID 格式

---

## 八、统计类别全表 (89 种)

### 基础统计类（7 种）

1. Points / 2. Rebounds / 3. Assists / 4. Steals / 5. Blocks / 6. Minutes Played / 7. Games

### 场均数据类（7 种）

8. Points Per Game / 9. Rebounds Per Game / 10. Assists Per Game / 11. Steals Per Game / 12. Blocks Per Game / 13. Minutes Per Game / 14. Personal Fouls

### 投篮统计类（12 种）

15. Field Goals / 16. Field Goal Attempts / 17. Field Goal Pct / 18. FG Per Game / 19. FGA Per Game / 20. FG Missed / 21-24. FG per 36min / per 100poss / 25. eFG% / 26. TS%

### 三分统计类（5 种）

27. 3PM / 28. 3PA / 29. 3P% / 30. 3PM Per Game / 31. 3PA Per Game

### 罚球统计类（9 种）

32. FT / 33. FTA / 34. FT% / 35. FT Per Game / 36. FTA Per Game / 37-40. FT per 36min / per 100poss

### 篮板统计类（15 种）

41. ORB / 42. DRB / 43. TRB / 44-46. ORB/DRB/TRB Per Game / 47-49. per 36min / 50-52. per 100poss / 53. ORB% / 54. DRB% / 55. TRB%

### 助攻/抢断/盖帽/失误统计类（19 种）

56-60. Assists: AST / AST/G / AST% / per 36min / per 100poss
61-65. Steals: STL / STL/G / STL% / per 36min / per 100poss
66-70. Blocks: BLK / BLK/G / BLK% / per 36min / per 100poss
71-75. Turnovers: TOV / TOV/G / TOV% / per 36min / per 100poss

### 进攻/防守效率类（6 种）

76. Offensive Rating / 77. Defensive Rating / 78. OWS / 79. DWS / 80. WS / 81. WS/48

### 高阶数据类（6 种）

82. PER / 83. USG% / 84. BPM / 85. OBPM / 86. DBPM / 87. VORP

### 其他统计类（2 种）

88. PF per 36min / 89. PF per 100poss

---

## 九、前端架构与工程化

### 9.1 TypeScript + Vite 工程化（✅ 100% 完成）

项目已完成 TypeScript 模块化迁移和 Vite 构建工具引入，形成完整的生产闭环。

```
src/                        # TypeScript 源文件
├── types/index.ts          # 20+ 类型接口 (DashboardData, TeamStanding, Scorer...)
├── utils/
│   ├── constants.ts        # 30 队信息 / API 端点 / 颜色常量
│   ├── utils.ts            # 格式化 / 空值处理 / Toast 通知 / 数字动画
│   └── api.ts              # RESTful API 封装 + fetchData<T> 泛型
├── pages/
│   ├── dashboard.ts        # 首页仪表盘 (KPI / 战绩 / 得分榜 / 趋势 / 效率象限)
│   ├── viz-player-efficiency.ts  # 球员效率象限图 (PER vs USG%)
│   ├── viz-team-standings.ts     # 球队战绩横向对比
│   └── viz-scoring-trend.ts      # 联盟历史得分趋势
└── styles/base.css         # 全局样式 (dark 主题 / 响应式)
```

**Vite 入口 (HTML → TS)**：`dashboard.html`, `viz-01.html`, `viz-02.html`, `viz-03.html`

**构建产出**：`static/dist/`（`npm run build`）
```
static/dist/
├── dashboard.html, viz-01.html, viz-02.html, viz-03.html
└── assets/
    ├── dashboard.xxxxxx.js      # 仪表盘 JS (含 Chart.js)
    ├── viz-01.xxxxxx.js         # 球员效率图
    ├── viz-02.xxxxxx.js         # 球队战绩图
    ├── viz-03.xxxxxx.js         # 得分趋势图
    ├── vendor-chart.xxxxxx.js   # Chart.js vendor 分包
    └── base.xxxxxx.css          # 全局样式
```

### 9.2 Flask 集成 — 生产闭环

`app.py` 中 `index()` 路由优先从 `static/dist/` 读取 Vite 构建产物：

```python
# 生产环境：优先读取 Vite 构建的 HTML
dist_dir = os.path.join(app.static_folder, 'dist')
dist_file = os.path.join(dist_dir, f'{page_name}.html')
if os.path.exists(dist_file):
    return send_from_directory(dist_dir, f'{page_name}.html')
# 回退：Flask 模板
return render_template(f'{page_name}.html')
```

### 9.3 Vite 配置要点

| 配置项 | 值 | 说明 |
|--------|------|------|
| `base` | `/static/dist/` | 资源基础路径，Flask 从此目录服务 |
| `build.outDir` | `static/dist` | 构建产出目录 |
| `server.proxy./api` | `http://localhost:5000` | 开发时代理 Flask API |
| `rollupOptions.input` | 5 入口 (main + 4 HTML) | 多页面构建 |
| `manualChunks` | `vendor-chart` (Chart.js) | Vendor 分包优化 |

### 9.4 命令速查

```bash
npm run dev      # Vite HMR 开发服务器 → http://localhost:3000
npm run build    # TypeScript 编译 + Vite 打包 → static/dist/
npm run preview  # 预览构建产物
```

### 9.5 已完成的 UX 优化

- [x] TypeScript 类型安全（零 `any` 类型错误）
- [x] Vite 多页面构建（4 个独立页面入口）
- [x] Chart.js vendor 分包（优化缓存命中率）
- [x] 图片懒加载（Intersection Observer）
- [x] 骨架屏组件
- [x] 响应式导航优化
- [x] 球员搜索功能
- [x] 深色/浅色主题切换
- [x] 多球员对比功能
- [x] Toast 消息通知系统
- [x] API 调用 fallback 机制（API 不可用时使用硬编码数据）

---

## 十、项目结构与文件说明

```
nba_data/
├── app.py                    # Flask 主应用（Swagger 集成 + Vite dist 优先服务）
├── dashboard.html            # Vite 入口 — 首页仪表盘
├── nba_neo_brutalism.html    # Neo-Brutalism 风格展示页 (/neo)
├── nba_material3.html        # Material 3 风格展示页 (/m3)
├── viz-01.html               # Vite 入口 — 球员效率象限
├── viz-02.html               # Vite 入口 — 球队战绩
├── viz-03.html               # Vite 入口 — 得分趋势
├── package.json              # Node.js 依赖 (vite, typescript, chart.js, echarts...)
├── tsconfig.json             # TypeScript 编译配置
├── vite.config.ts            # Vite 构建配置（多页面 + API 代理）
├── vite-env.d.ts             # Vite 环境类型声明
├── src/                       # TypeScript 源文件
│   ├── types/index.ts        # 20+ 类型接口
│   ├── utils/                # constants.ts / utils.ts / api.ts
│   ├── pages/                # dashboard.ts + 3 viz-*.ts
│   └── styles/base.css       # 全局样式
├── static/
│   ├── dist/                 # Vite 构建产出（npm run build）
│   │   ├── dashboard.html, viz-01/02/03.html
│   │   └── assets/           # JS chunks + CSS
│   ├── modules/              # 旧版 JS 模块（保留兼容）
│   ├── pages/                # 旧版二级页面
│   ├── {team_abbr}.html      # 30 支球队专区页面
│   └── {player}.html         # 传奇球员页面
├── api/                       # REST API 路由
│   ├── player_profile.py      # 球员个人页面 API
│   ├── player_career.py       # 球员生涯 API
│   ├── spurs.py               # 马刺队专属 API（含单位转换）
│   ├── team_history.py        # 球队历史 API
│   └── utils/                 # 响应格式 / 参数验证 / 质量检查
├── crawler/                   # 爬虫模块
│   ├── nba_api_client.py       # NBA API 爬虫
│   ├── base_scraper.py        # 爬虫基类（反爬机制）
│   ├── team_data_crawler.py   # 球队数据爬虫
│   └── import_contracts.py    # 球队合同爬虫
├── data_importer/              # 数据入库
│   ├── pbp_storage.py         # PBP 核心存储模块
│   ├── database.py            # 数据库操作
│   ├── config.py              # 配置管理
│   └── validation.py          # PBP 入库前验证
├── etl/                        # ETL 管道
├── CSV/                        # 原始数据
│   ├── export/season_YYYY/    # 每赛季 CSV（80 个目录，~1520 文件）
│   └── {season}_season/pbp/   # 逐场 PBP JSON（BR 格式）
├── docs/                       # 文档与数据
│   ├── database_schema.sql    # DDL 定义
│   └── player_gamelog/        # 球员逐场日志 JSON
├── nba-project-tech-doc/       # 项目技术文档（HTML）
├── players/                    # 球员分析页面
├── playoffs/                   # 季后赛 bracket 页面
├── backups/                    # 数据库备份
├── logs/                       # 爬取日志
├── .codebuddy/                 # 项目配置
│   ├── settings.json          # 共享配置
│   └── context.md             # 项目上下文
└── .workbuddy/                 # 工作数据（memory/ artifacts/）
```

---

## 十一、已完成的历史修复与优化

> 以下为历史修复记录摘要，具体细节已融入各章节。原始单独文档已合并删除。

### 2026-05-12 ~ 2026-05-17

- **数据获取规范**：明确规定所有前端数据必须通过 API 从数据库获取，禁止 JSON 直读
- **赛季格式统一**：URL 用 `2025-26`，DB 用 `2025-2026`，`normalize_season()` 自动转换
- **game_type 统一**：废弃 `is_playoff`，统一用 `game_type`（regular/playin/playoff）
- **单位转换**：身高英制→cm，体重磅→kg
- **球员卡片链接**：所有球员卡片点击跳转球员详情页
- **赛程选择器**：下拉菜单 + 上下赛季按钮
- **前端路由修复**：补全 /rockets, /legendary-players, /rankings 等页面路由
- **文班亚马名字修正**：修复 3 处前端 + 2 处后端名字错误
- **球队专区扩展**：以马刺为模板建立湖人、火箭专区，统一风格
- **表结构规范化**：从 `tbl_*` 前缀迁移到统一 `team_games`/`player_team_seasons`

### 2026-06-17

- **API 管理规范化**：Swagger 文档、统一响应格式、参数验证
- **废弃 API 清理**：删除旧版 `/api/players` 等 3 个端点
- **数据验证模块**：PBP 入库前验证 + 数据库质量检查
- **球队合同数据**：新增 `team_payroll` + `player_contracts` 表（NYK 2025-26 已入库）
- **可视化自动化**：每日设计 1 款交互图表（Day 1-3: PER象限 / 战绩对比 / 得分趋势）
- **TypeScript + Vite 工程化（✅ 100%）**：
  - `src/` 目录 TypeScript 模块化（types / utils / pages / styles）
  - Vite 多页面构建（4 HTML 入口 + Chart.js vendor 分包）
  - Flask 生产闭环（`npm run build` → `static/dist/`，Flask 自动优先读取）
  - Vite HMR 开发代理（port 3000 → Flask API port 5000）
- **Dashboard API 端点新增**（5 个）：kpi / standings / scorers / trend / efficiency
- **导航链接修复**：`/` 首页指向 Vite 构建的 `viz-01/02/03.html`
- **数据库性能优化（✅ 完成）**：
  - 新增 7 个复合 B-tree 索引（~4.7 MB），覆盖 Dashboard 全部 5 个查询
  - 查询提速：SCORERS 167×（9.87ms→0.059ms），EFFICIENCY 17.7×（12.81ms→0.72ms），STANDINGS 16×
  - PG 配置调优（已重启生效）：`shared_buffers 128MB→2GB`，`work_mem 4MB→64MB`，`random_page_cost 4→1.1`，`wal_buffers→64MB`，`effective_cache_size→6GB`，`maintenance_work_mem→512MB`
  - psycopg2 `ThreadedConnectionPool` 替代每请求新建连接（min=2, max=10）
  - try/finally 保证连接归还，防止泄漏
  - PostgreSQL 17 服务重启，全部 `ALTER SYSTEM` 配置生效验证通过
- **设计风格探索**：
  - Neo-Brutalism 风格 (`/neo`)：粗边框+硬阴影(5px 位移)+饱和糖果色(粉/黄/蓝/绿)+Archivo Black/Space Mono 字体+CSS 噪点纹理
  - Material 3 风格 (`/m3`)：MD3 动态色调(indigo/amber/teal)+柔和 elevation 阴影+Roboto Flex 字体+Top app bar 导航
  - 两套页面共用同一组 Dashboard API，可实时切换对比
- **Bug 修复 — 球队战绩排名错误**：
  - 根因：`app.py` 第 717 行 `WHERE playoffs = false` 过滤掉了前三名（OKC 64-18 / SAS 62-20 / DET 60-22）
  - `team_summaries.playoffs` 列数据不完整：仅 3 队标为 True，其余 27 队为 False
  - 修复：移除 `AND playoffs = false`，战绩 API 返回完整 30 队排名

---

## 十二、待办与演进路线

### ✅ 已完成 (2026-06-17)

- [x] TypeScript 类型定义迁移（20+ 接口，零类型错误）
- [x] Vite 构建工具引入（多页面入口，vendor 分包）
- [x] Dashboard API 端点（kpi / standings / scorers / trend / efficiency）
- [x] `dashboard.html` 内联代码迁移到 TypeScript 模块
- [x] Flask + Vite 生产闭环打通（`npm run build` → `static/dist/`）
- [x] Swagger API 文档（`/docs/`）
- [x] 统一 API 响应格式 `{code, message, data}`
- [x] 数据质量检查模块（`api/utils/quality_checker.py`）
- [x] PBP 入库前验证（`data_importer/validation.py`）
- [x] 球队合同数据入库（`team_payroll` + `player_contracts`）
- [x] 可视化自动化 Day 1-3（PER象限 / 战绩对比 / 得分趋势）
- [x] 数据库性能优化（7 索引 + 连接池 + PG 配置调优）
- [x] Dashboard 查询提速 167×（SCORERS: 9.87ms → 0.059ms）

### 待完成

- [ ] 添加 API 版本管理（如 `/api/v1/` 前缀）
- [ ] 核心模块单元测试
- [ ] CSS Modules 全面启用（当前仅基础配置）

### 数据层面

- [ ] 30 支球队合同数据完整入库（目前仅 NYK）
- [ ] 历史队史数据统一导入 `team_games` 表
- [ ] 清理残留 `tbl_*` 前缀旧表

### 可视化层面

- [ ] 69 种图表类型规划（9 类，推荐 ECharts）
- [ ] 每日可视化自动化（Day N: `nba-viz-{day:02d}-{chart-name}.html`）

### GitHub 备份

- 仓库：`deocheng/nba_data`
- Tag 格式：`db_export_YYYYMMDD`
- 最新：`db_export_20260615`
- 格式：7z LZMA2（约 468MB 压缩）

### 自动化任务

每日 10:00（上海时区）运行：
1. 填补 game_date 缺失
2. 检查新赛季数据
3. 回填历史 PBP
4. 去重校验
5. 导出备份 → 上传 GitHub

---

> **文档来源说明**：本文件合并自以下原始文档——
> - `README.md` — 操作说明
> - `PROJECT_SPEC.md` — 项目规范
> - `API_DB_MAPPING.md` — API 与数据库映射
> - `API_MANAGEMENT.md` — API 管理
> - `NBA_STATS_CATEGORIES.md` — 统计类别
> - `PBP_IMPORTER_README.md` — PBP 导入说明
> - `TEAM_CRAWLER_README.md` — 爬虫说明
> - `2026-05-17更新总结.md` — 更新记录
> - `单位修复说明.md` — 修复记录
> - `.trae/documents/*` — 8 份历史计划文档
> - `.trae/specs/*` — 4 份评估/规范文档
> - `docs/database_schema.sql` — DDL 定义
> - `.codebuddy/context.md` — 项目上下文（保留原位）
