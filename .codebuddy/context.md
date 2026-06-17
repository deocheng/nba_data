# NBA Data Platform — 项目上下文

> AI 会话自动加载。每次对话开始时，WorkBuddy 会读取此文件以了解项目全貌。

---

## 一、项目概述

NBA Data Platform 是一个全链路 NBA 数据采集、存储、分析与可视化平台。

- **数据规模**：26 张核心表，3390 万条记录，覆盖 1947-2026 共 80 个赛季
- **PBP 数据**：1830 万条（play_by_play + play_by_play_api）
- **所有者**：老程
- **主路径**：`C:\autopick\AutoPick\nba_data\`

---

## 二、技术栈

| 领域 | 技术 | 说明 |
|------|------|------|
| 爬虫 | Python 3.13 + Playwright | 无头 Chromium 爬 Basketball-Reference |
| 数据库 | PostgreSQL 14 | localhost:5433，nba 库 |
| Web 框架 | Flask + Flasgger | REST API + Swagger 文档 |
| 前端 | Chart.js / ECharts | 仪表盘和可视化 |
| 环境 | Python 3.13.12 (managed) | 托管运行时，隔离安装 |
| 数据源 | NBA API / BR HTML / CSV | 三方数据交叉验证 |

---

## 三、项目结构

```
nba_data/
├── crawler/              # 爬虫模块（Playwright + NBA API）
├── data_importer/        # 数据入库（PBP 验证 + 存储）
├── api/                  # REST API（Flask）
│   └── utils/            # 响应格式 / 参数验证 / 质量检查
├── etl/                  # ETL 管道
├── CSV/                  # 原始 CSV/JSON 数据（不计入 git）
├── app.py                # Flask 主应用（18 条路由）
├── .codebuddy/           # 项目配置
│   ├── settings.json     # 共享配置
│   ├── settings.local.json  # 本地覆盖（git-ignored）
│   └── context.md        # 本文件：项目上下文
├── .workbuddy/           # 工作数据（memory/ exports/）
└── .gitignore            # Git 忽略规则
```

---

## 四、编码约定

### Python
- 所有脚本使用 Python 3.13.12（managed runtime）
- 运行路径：`/c/Users/Administrator/.workbuddy/binaries/python/versions/3.13.12/python`
- 包安装到托管环境：`/c/Users/Administrator/.workbuddy/binaries/python/envs/default/`
- 数据库连接：`psycopg2.connect(dbname='nba', user='postgres', password='postgres', host='localhost', port='5433')`
- 日志文件：`logs/crawl_YYYYMMDD.log`

### API 响应格式
```json
{"code": 200, "message": "success", "data": {...}}
{"code": 400, "message": "参数错误", "data": null}
```

### 命名规范
- 表名：snake_case（如 `play_by_play`, `team_stats_per_game`）
- API 路由：`/api/<resource>`（如 `/api/teams`, `/api/legendary_players`）
- 文件：拖尾无空格，UTF-8 编码

---

## 五、关键数据规则

### 赛季计算
- 月份 >= 10 → `season_end = year + 1`（10 月开始的比赛属于下赛季）
- 例：2025 年 10 月的比赛 → 2025-26 赛季

### 球队映射
- **Nets**：NJN（新泽西，1978-2012）→ BRK（布鲁克林，2013 至今），不可混用
- **联盟平均**：`league_averages` 表独立存在，不计入 30 支球队统计

### Game ID 格式
| 类型 | 格式 | 示例 |
|------|------|------|
| 常规赛 | `2YYxxxxxx`（8 位数字） | `22500001` |
| 季后赛 | `4YY{series_id:03d}{game_num:02d}` | `42500101` |
| BR 格式 | `YYYYMMDD0TEAM` | `202604010CHI` |

### PBP 数据
- 去重：BR 格式与 8 位数字格式不能共存，需转换后删 BR 格式记录
- JSON 格式：`{"cells": ["Time", "Away", "", "Score", "", "Home"]}` 数组
- 入库字段名：`gameid`（非 `game_id`）
- 入库前验证：比分一致性、节次顺序、GameID 格式 → `data_importer/validation.py`

---

## 六、数据库核心表

| 领域 | 表名 | 记录数 |
|------|------|--------|
| 比赛 | games, game_metadata, game_id_mapping | ~6 万 |
| PBP | play_by_play, play_by_play_api | 1830 万 |
| 球员 | player_per_game, player_advanced, player_totals 等 7 张 | - |
| 球队 | team_stats_per_game, team_totals, team_summaries, team_stats_per_100_poss | - |
| 参考 | team_mapping, league_averages, draft_pick_history, all_star_selections, end_of_season_teams | - |

---

## 七、自动化任务

每日 10:00（上海时区）运行：
1. 填补 game_date 缺失
2. 检查新赛季数据
3. 回填历史 PBP
4. 去重校验
5. 导出备份 → 上传 GitHub（`deocheng/nba_data`）

---

## 八、2025-26 赛季快照

- 联盟场均 115.6 分，37.0 次三分出手
- 得分王：卢卡·东契奇（LAL）33.5 分/场
- 常规赛第一：OKC 雷霆 68-14，净效率 +12.7
- 防守最佳：MIN 灰狼 109.5
- 季后赛：15 系列（R1×8 + R2×4 + 会议决赛×2 + 总决赛×1），共 85 场

---

## 九、GitHub 备份

- 仓库：`deocheng/nba_data`
- Tag：`db_export_YYYYMMDD`
- 最新：`db_export_20260615`
- 格式：7z LZMA2（约 468MB 压缩）
