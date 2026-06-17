# NBA Data Mini Program

> 微信小程序版 NBA 数据平台 — 基于 Flask API + Canvas 2D 图表

## 项目结构

```
miniprogram/
├── app.js                    # 应用入口（全局数据、更新检查、主题管理）
├── app.json                  # 页面路由 + TabBar + 分包配置
├── app.wxss                  # 全局样式（深色/浅色主题 CSS 变量体系）
├── project.config.json       # 微信开发者工具项目配置
├── sitemap.json              # 微信搜索索引
│
├── pages/                    # 主包页面
│   ├── index/                # 首页 Dashboard
│   │   ├── index.js          # KPI + 战绩 + 得分榜 + 趋势图 + 效率象限
│   │   ├── index.json        # 组件注册
│   │   ├── index.wxml        # 4 Tab 切换布局
│   │   └── index.wxss        # KPI Grid + Tab Bar + Chart 样式
│   ├── games/                # 比赛列表
│   │   ├── games.js          # 赛季选择 + 比赛列表 + 跳转详情
│   │   ├── games.json
│   │   ├── games.wxml        # 赛季 Picker + 比赛卡片列表
│   │   └── games.wxss
│   ├── game-detail/          # 比赛详情（非 Tab 页）
│   │   ├── game-detail.js    # 比赛摘要 + PBP 逐回合
│   │   ├── game-detail.json
│   │   ├── game-detail.wxml  # 记分板 + Summary/PBP 切换
│   │   └── game-detail.wxss
│   └── profile/              # 我的
│       ├── profile.js        # API 状态 + 主题切换 + 缓存管理
│       ├── profile.json
│       ├── profile.wxml      # 关于 + 快捷入口 + 设置
│       └── profile.wxss
│
├── subpackages/              # 分包（按需加载）
│   └── player/
│       ├── app.json          # 分包配置
│       └── pages/
│           ├── player-list/  # 球员列表（搜索 + 位置筛选）
│           └── player-detail/# 球员详情（概览 + 投篮热图 Canvas）
│
├── components/               # 自定义组件
│   ├── kpi-card/             # KPI 指标卡片（数字动画）
│   ├── team-standings/      # 球队战绩表（东/西部切换）
│   ├── scorer-list/         # 得分排行榜（金/银/铜牌）
│   ├── game-card/           # 比赛卡片
│   └── chart-container/     # Canvas 2D 图表容器
│
├── utils/
│   ├── api.js               # 统一请求封装（缓存 + 重试 + 错误处理）
│   └── util.js              # 工具函数（格式化 + 球队映射）
│
├── styles/
│   └── variables.wxss       # 30 球队品牌色 CSS 变量
│
└── images/                  # TabBar 图标（PNG 占位，需替换为正式设计稿）
```

## 页面功能一览

| 页面 | 路径 | 功能 | API 对接 |
|------|------|------|---------|
| Dashboard | `/pages/index/index` | 4 KPI + 战绩 + 得分榜 + 趋势图 + 效率象限 | `/api/dashboard/*` |
| Games | `/pages/games/games` | 赛季选择 + 比赛列表 | `/api/season_data` |
| Game Detail | `/pages/game-detail/game-detail` | 记分板 + 摘要 + PBP | `/api/games/{id}/*` |
| Profile | `/pages/profile/profile` | API 状态 + 主题 + 缓存 + 关于 | `/api/health` |
| Player List | `/subpackages/player/.../player-list` | 搜索 + 位置筛选 | `/api/dashboard/scorers` |
| Player Detail | `/subpackages/player/.../player-detail` | 概览 + 投篮热图 Canvas | `/api/players/{name}/shots` |

## 技术要点

### 图表方案
- 使用 **Canvas 2D** 原生绘图（非 ECharts/Chart.js 小程序版）
- 趋势图：双 Y 轴折线图（PPG + 3PA）
- 效率象限：散点图（PER vs USG%）
- 投篮热图：半场示意图 + 射点标注
- 自动适配 DPR，高清渲染

### 性能策略
- **分包加载**：球员页面在 subpackages 中，按需加载
- **API 缓存**：5-60 分钟本地缓存，减少网络请求
- **懒加载图表**：Tab 切换时才请求和渲染图表数据
- **setData 优化**：仅传递视图所需字段，避免大对象传递
- **主包体积**：235KB（含占位图标），远低于 2MB 限制

### 深色/浅色主题
- 基于 CSS 变量体系（`--color-bg-primary` 等 30+ 变量）
- Profile 页可切换，持久化到 localStorage
- 30 支球队各有品牌色（`team-ATL` ~ `team-WAS`）

## 接入现有 Flask API

### 1. 域名白名单
在微信公众平台 → 开发管理 → 开发设置 → 服务器域名中添加：
```
request 合法域名: https://your-domain.com
```

### 2. 修改 API 基础地址
编辑 `utils/api.js` 中 `app.globalData.apiBase`：
```javascript
apiBase: 'https://your-domain.com'
```

### 3. 需要补充的 API 端点
当前比赛列表使用了模拟数据，建议新增：
```
GET /api/games?season=2025-26&page=1&limit=20  # 按赛季查比赛列表
GET /api/games/recent                           # 最近比赛
```

## 提交审核前检查清单

- [ ] 替换 TabBar 图标为正式设计 PNG（81×81）
- [ ] 填入正式 AppID（替换 `wx0000000000000000`）
- [ ] 配置服务器域名白名单
- [ ] 补充用户隐私协议页面
- [ ] 检查所有 API 在真机上可达性
- [ ] iOS + Android 真机测试
- [ ] 无虚拟支付/诱导分享等违规内容
- [ ] sitemap.json 配置是否允许搜索

## 开发调试

1. 使用微信开发者工具打开 `miniprogram/` 目录
2. 在 `app.js` 中设置 `apiBase` 为本地 Flask 地址（仅开发环境）
3. 开发工具 → 详情 → 本地设置 → 勾选「不校验合法域名」
4. 真机预览：工具栏 → 预览 → 扫码

## 下一步迭代方向

1. **球员雷达图**：8 维能力雷达图（对接 `/api/player/{id}/radar`）
2. **球队详情页**：赛程 + 阵容 + 薪资（对接 `team_payroll` / `player_contracts`）
3. **订阅消息**：比赛开始/结束时推送
4. **分享卡片**：自定义分享图片（Canvas 生成）
5. **数据对比**：两名球员赛季对比
6. **小程序云开发**：用户收藏/历史浏览记录
