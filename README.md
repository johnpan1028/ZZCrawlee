# ZZCrawlee 本地爬虫工具

基于开源框架 [Crawlee](https://crawlee.dev/) 打造的个人本地爬虫工具。通过 JSON 文件描述站点与字段规则，即可离线抓取指定网站并将整理后的数
据保存到独立的数据目录中，适合作为日常信息归档或二次分析的基石。

## 功能特性

- ⚙️ **Crawlee 核心**：使用 `CheerioCrawler` 实现稳定的 HTML 抓取与解析，内建失败重试与请求统计。
- 📁 **本地持久化**：所有数据集默认写入 `data/datasets/<slug>/`，支持 `--keep` 追加写入或自动清理旧数据。
- 🧩 **高度配置化**：支持为每个站点定义链接白名单、抓取深度、字段选择器、请求节流、User-Agent 等参数。
- 🧾 **命令行体验**：内置 `--site`、`--list`、`--summary`、`--max-requests` 等选项，可在不修改配置的情况下动态调度任务。
- 🧱 **模块化代码**：核心逻辑拆分为 CLI 解析、配置读取与爬取执行三个模块，方便后续扩展或替换爬虫类型。

## 快速开始

1. **安装依赖**

   ```bash
   npm install
   ```

   > 如需自定义 npm 镜像，可在安装前执行：`npm config set registry <your-registry>`。

2. **配置站点**

   修改 `config/sites.json`，为每个站点定义抓取规则。示例片段：

   ```json
   {
     "storageDir": "data",
     "default": {
       "maxRequestsPerCrawl": 40,
       "maxConcurrency": 4,
       "requestDelayMs": 250,
       "titleSelector": "title"
     },
     "sites": [
       {
         "name": "Quotes to Scrape",
         "slug": "quotes",
         "startUrls": ["https://quotes.toscrape.com/"],
         "linkPatterns": ["https://quotes.toscrape.com/*"],
         "maxDepth": 1,
         "fields": [
           { "name": "quotes", "selector": ".quote .text", "many": true },
           { "name": "authors", "selector": ".quote .author", "many": true },
           { "name": "tags", "selector": ".quote .tags .tag", "many": true }
         ],
         "requestDelayMs": 200
       },
       {
         "name": "Books to Scrape",
         "slug": "books",
         "startUrls": ["https://books.toscrape.com/"],
         "linkPatterns": ["https://books.toscrape.com/catalogue/*"],
         "linkSelector": "article.product_pod h3 a",
         "maxDepth": 1,
         "fields": [
           { "name": "title", "selector": ".product_main h1" },
           { "name": "price", "selector": ".product_main .price_color" },
           { "name": "availability", "selector": ".product_main .availability" },
           { "name": "category", "selector": "ul.breadcrumb li:nth-child(3) a" },
           { "name": "ratingClass", "selector": ".product_main .star-rating", "attribute": "class" }
         ],
         "requestDelayMs": 300,
         "userAgent": "ZZCrawlee/1.0 (+https://github.com/johnpan1028/ZZCrawlee)"
       }
     ]
   }
   ```

   更多字段说明请见 [docs/configuration.md](docs/configuration.md)。

3. **执行抓取**

   ```bash
   # 查看已配置站点（支持编号、名称、slug）
   npm run crawl -- --list

   # 抓取全部站点
   npm run crawl

   # 仅抓取指定站点并打印执行统计
   npm run crawl -- --site books --summary

   # 覆盖最大请求数与存储目录，保留旧数据集
   npm run crawl -- --site quotes --max-requests 10 --storage ./tmp/data --keep
   ```

4. **查看结果**

   运行完成后，数据默认位于 `data/datasets/<slug>/`，包含按行分隔的 `.jsonl` 文件。结合 `jq`、`pandas` 等工具即可进行二次处理。

## 命令行选项

| 选项 | 说明 |
| --- | --- |
| `-h, --help` | 打印帮助信息，并列出可用站点 |
| `-l, --list` | 仅列出站点，不执行爬取 |
| `-s, --site <值>` | 指定站点，支持名称、slug 或编号，逗号可分隔多个值 |
| `--config <路径>` | 使用自定义配置文件，默认 `config/sites.json` |
| `--storage <路径>` | 覆盖 Crawlee 的本地存储目录 |
| `--keep` | 不清理既有数据集，直接追加写入 |
| `--summary` | 任务结束后输出请求统计与数据集信息 |
| `--max-requests <n>` | 覆盖站点/默认配置的最大请求数 |
| `--max-depth <n>` | 临时调整抓取深度限制 |
| `--max-concurrency <n>` | 临时调整最大并发数 |
| `--quiet` / `--debug` | 快速切换日志级别为 WARNING / DEBUG |
| `--log-level <级别>` | 自定义 Crawlee 日志级别 (TRACE/DEBUG/INFO/WARNING/ERROR/OFF) |

## 配置字段速查

常用字段如下，更多细节及拓展场景请参阅 [配置文档](docs/configuration.md)：

- `startUrls`：入口页面列表，至少一个。
- `linkPatterns` / `linkRegExps` / `linkSelector`：控制链接白名单及选择策略，避免跑偏。
- `maxDepth`：从起始页开始的最大层级，默认不限制。
- `fields`：输出字段描述，支持 `attribute`、`many` 等属性。
- `contentSelectors`：额外需要收集的内容数组，可用于聚合正文片段。
- `requestDelayMs`：每个请求后主动延迟，降低对目标站的压力。
- `userAgent` / `headers` / `proxyUrl`：自定义请求标识或代理。
- `includeHtml`：为 `true` 时将完整 HTML 一并写入结果（体积较大时请酌情使用）。

## 项目结构

```
├── config/
│   └── sites.json          # 站点与爬取规则
├── data/                   # 运行时生成的数据目录（已被 .gitignore 排除）
├── docs/
│   ├── configuration.md    # 配置字段说明
│   └── release.md          # 推送与打包指南
├── src/
│   ├── cli.js              # 命令行参数解析与输出
│   ├── config.js           # 配置加载与规范化
│   ├── crawl.js            # 爬虫执行与数据写入
│   └── index.js            # 入口脚本，协调 CLI 与 Crawlee
└── README.md
```

## 常见问题

- **如何一次只抓取少量页面？** 使用 `--max-requests` 或在配置中设置 `maxRequestsPerCrawl`。
- **抓取太快被限流怎么办？** 调整 `requestDelayMs`、`maxConcurrency`，或在运行时传入 `--max-concurrency`。
- **需要同时抓多个站点？** 可以在命令中传入 `--site quotes,books`，或直接省略 `--site` 抓取全部。
- **想要扩展为 Playwright 等头less 浏览器？** 代码已拆分成独立模块，可在 `src/crawl.js` 中替换为 `PlaywrightCrawler` 并增加对应配置。

## 发布与推送 1.0.0 版本

- `package.json` 当前版本为 `1.0.0`，依赖锁定于 `package-lock.json`。
- 远程推送与打标签步骤详见《[发布与推送指南](docs/release.md)》。请确保已在本地配置远程仓库（`git remote add origin …`）。

> 项目定位为个人离线工具，不会主动推送到远程仓库；请结合自身权限安全地执行同步操作。

祝使用愉快，也欢迎继续阅读 [Crawlee 快速上手](https://crawlee.dev/js/docs/quick-start) 深入探索更多高级能力。
