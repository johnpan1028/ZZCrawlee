# 配置说明

`config/sites.json` 描述每个站点的抓取策略。整体结构如下：

```json
{
  "storageDir": "data",
  "default": { ... },
  "sites": [ { ... } ]
}
```

- **storageDir**：Crawlee 的本地存储目录，默认 `data`。可被命令行 `--storage` 覆盖。
- **default**：默认配置，会与具体站点配置合并，用于设定请求并发、节流、默认字段等。
- **sites**：站点数组，每个元素定义一个独立的抓取任务。

## 站点字段一览

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `name` | `string` | 站点名称，仅用于展示。
| `slug` | `string` | 站点唯一标识，省略时会根据名称或 URL 自动生成。
| `startUrls` | `string[]` | **必填**。起始请求地址列表。
| `linkPatterns` | `string[]` | 使用 Glob 模式限定要跟进的链接列表。
| `linkRegExps` | `string[]` | 使用正则表达式字符串限定链接白名单。
| `linkSelector` | `string` | CSS 选择器，用于从页面提取链接后再与白名单规则叠加。
| `maxDepth` | `number` | 最大抓取深度，从 `startUrls` 记为 0 开始计算。
| `maxRequestsPerCrawl` | `number` | 单次运行的最大请求数，防止无限抓取。
| `maxConcurrency` | `number` | 最大并发数，可结合 `requestDelayMs` 控制速率。
| `maxRequestRetries` | `number` | 当请求失败时的最大重试次数。
| `requestHandlerTimeoutSecs` | `number` | 单次请求处理的最大耗时，超时将视为失败。
| `requestDelayMs` | `number` | 每个请求完成后额外等待的毫秒数，缓解目标站压力。
| `titleSelector` | `string` | 页面标题的 CSS 选择器，默认 `<title>`。
| `contentSelectors` | `string[]` | 额外需要提取的内容块，返回数组。
| `fields` | `object[]` | 要提取的字段列表（见下文）。
| `includeHtml` | `boolean` | 为 `true` 时将页面完整 HTML 一并写入结果。
| `userAgent` | `string` | 自定义 User-Agent，会自动注入到请求头。
| `headers` | `Record<string,string>` | 额外的请求头，例如自定义 Cookie。
| `proxyUrl` | `string` | 代理地址，使用静态代理时可直接填写。

### 字段（fields）配置

每个字段对象支持以下属性：

- **name** (`string`)：结果中的键名。
- **selector** (`string`)：CSS 选择器，用于定位目标元素。
- **attribute** (`string`)：可选。当设置时提取对应属性值（如 `href`、`src`）；不设置时默认读取文本。
- **many** (`boolean`)：默认为 `false`。为 `true` 时返回数组，可用于列表信息。

## 默认配置的合并规则

- 若站点未定义某个字段，则自动继承 `default` 中的配置。
- `fields`、`contentSelectors`、`linkPatterns`、`linkRegExps` 等数组字段会根据站点是否显式提供决定是否覆盖。
- 命令行选项 `--max-requests`、`--max-depth`、`--max-concurrency` 会在运行时覆盖所有站点的对应数值。

## 进阶技巧

- `requestDelayMs` 与 `maxConcurrency` 可用来实现“匀速”抓取，避免对目标站造成压力。
- 若站点需要登录或特殊 Header，可在 `headers` 中补全，例如 `{"cookie": "session=..."}`。
- `proxyUrl` 支持直接填写静态代理地址；如需更多代理策略可查阅 Crawlee 官方文档中的 `ProxyConfiguration`。
- 需要同时抓取多个站点时，可在命令行传入 `--site` 并使用逗号分隔多个 slug。
- 想要切换到浏览器爬虫（如 `PlaywrightCrawler`）时，可在 `src/crawl.js` 中复用配置解析逻辑，仅替换爬虫实现。

更多细节、扩展参数与最佳实践请参考 [Crawlee 快速上手指南](https://crawlee.dev/js/docs/quick-start) 及其 API 文档。
