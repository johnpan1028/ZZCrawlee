import { log } from 'crawlee';
import { slugify } from './config.js';

const AVAILABLE_LOG_LEVELS = new Set(Object.keys(log.LEVELS));

function parseInteger(value, flagName) {
    const parsed = Number.parseInt(value, 10);
    if (Number.isNaN(parsed)) {
        throw new Error(`${flagName} 需要一个数字，收到: ${value}`);
    }
    return parsed;
}

function normalizeLogLevel(level) {
    if (!level) {
        return 'INFO';
    }
    const normalized = level.toUpperCase();
    if (!AVAILABLE_LOG_LEVELS.has(normalized)) {
        throw new Error(`不支持的日志级别: ${level}，可用值: ${Array.from(AVAILABLE_LOG_LEVELS).join(', ')}`);
    }
    return normalized;
}

function collectSites(value) {
    return value
        .split(',')
        .map((part) => part.trim())
        .filter((part) => part.length > 0);
}

export function parseCliArguments(argv) {
    const args = {
        help: false,
        list: false,
        showSummary: false,
        keepDataset: false,
        configPath: null,
        storageDir: null,
        sites: [],
        overrides: {},
        logLevel: 'INFO',
    };

    for (let i = 0; i < argv.length; i += 1) {
        const arg = argv[i];
        switch (arg) {
            case '--help':
            case '-h':
                args.help = true;
                break;
            case '--list':
            case '-l':
                args.list = true;
                break;
            case '--site':
            case '-s': {
                if (i + 1 >= argv.length) {
                    throw new Error('缺少 --site 参数的值');
                }
                const value = argv[i + 1];
                args.sites.push(...collectSites(value));
                i += 1;
                break;
            }
            case '--config': {
                if (i + 1 >= argv.length) {
                    throw new Error('缺少 --config 参数的值');
                }
                args.configPath = argv[i + 1];
                i += 1;
                break;
            }
            case '--storage': {
                if (i + 1 >= argv.length) {
                    throw new Error('缺少 --storage 参数的值');
                }
                args.storageDir = argv[i + 1];
                i += 1;
                break;
            }
            case '--max-requests': {
                if (i + 1 >= argv.length) {
                    throw new Error('缺少 --max-requests 参数的值');
                }
                const value = argv[i + 1];
                args.overrides.maxRequestsPerCrawl = parseInteger(value, '--max-requests');
                i += 1;
                break;
            }
            case '--max-depth': {
                if (i + 1 >= argv.length) {
                    throw new Error('缺少 --max-depth 参数的值');
                }
                const value = argv[i + 1];
                args.overrides.maxDepth = parseInteger(value, '--max-depth');
                i += 1;
                break;
            }
            case '--max-concurrency': {
                if (i + 1 >= argv.length) {
                    throw new Error('缺少 --max-concurrency 参数的值');
                }
                const value = argv[i + 1];
                args.overrides.maxConcurrency = parseInteger(value, '--max-concurrency');
                i += 1;
                break;
            }
            case '--keep':
                args.keepDataset = true;
                break;
            case '--summary':
                args.showSummary = true;
                break;
            case '--quiet':
                args.logLevel = 'WARNING';
                break;
            case '--debug':
                args.logLevel = 'DEBUG';
                break;
            case '--log-level': {
                if (i + 1 >= argv.length) {
                    throw new Error('缺少 --log-level 参数的值');
                }
                args.logLevel = normalizeLogLevel(argv[i + 1]);
                i += 1;
                break;
            }
            default:
                if (arg.startsWith('-')) {
                    throw new Error(`未知参数: ${arg}`);
                }
                args.sites.push(...collectSites(arg));
                break;
        }
    }

    return args;
}

export function printHelp(sites = []) {
    const lines = [
        '个人爬虫工具 (基于 Crawlee)',
        '',
        '用法:',
        '  npm run crawl -- [选项]',
        '',
        '常用选项:',
        '  -h, --help                显示此帮助',
        '  -l, --list                列出所有可配置站点',
        '  -s, --site <名称/slug>    仅运行指定站点，可用逗号分隔多个值',
        '      --config <路径>      指定自定义配置文件 (默认: config/sites.json)',
        '      --storage <路径>     覆盖 Crawlee 数据存储目录',
        '      --keep               保留已有数据集，追加写入',
        '      --summary            运行结束后打印执行统计',
        '      --max-requests <n>   限制最大请求数 (覆盖配置文件)',
        '      --max-depth <n>      限制抓取深度 (覆盖配置文件)',
        '      --max-concurrency <n> 设置最大并发 (覆盖配置文件)',
        '      --quiet              仅输出警告及错误',
        '      --debug              输出更详细的调试日志',
        '      --log-level <级别>  自定义日志级别 (TRACE/DEBUG/INFO/WARNING/ERROR/OFF)',
        '',
    ];

    if (sites.length) {
        lines.push('可用站点:');
        for (const site of sites) {
            lines.push(`  [${site.index}] ${site.name} (${site.slug})`);
        }
        lines.push('');
    }

    console.log(lines.join('\n'));
}

export function printSiteList(sites) {
    if (!sites.length) {
        console.log('当前配置中没有可用站点。');
        return;
    }

    console.log('已配置站点 (可使用编号、名称或 slug 选择):');
    for (const site of sites) {
        const firstUrl = site.startUrls[0];
        console.log(`  [${site.index}] ${site.name} (${site.slug})`);
        console.log(`      起始地址: ${firstUrl}`);
    }
}

function formatDuration(ms) {
    if (!Number.isFinite(ms)) {
        return '未知';
    }
    const seconds = Math.round(ms / 100) / 10;
    if (seconds < 60) {
        return `${seconds.toFixed(1)} 秒`;
    }
    const minutes = Math.floor(seconds / 60);
    const remain = Math.round((seconds % 60) * 10) / 10;
    return `${minutes} 分 ${remain.toFixed(1)} 秒`;
}

export function printRunSummary(result) {
    const {
        site,
        dataset,
        stats,
        durationMs,
    } = result;

    console.log('');
    console.log(`站点 "${site.name}" (${site.slug}) 完成`);
    console.log(`  数据集位置 : ${dataset.path}`);
    console.log(`  结果条目数 : ${dataset.itemCount}`);
    if (dataset.cleanItemCount != null) {
        console.log(`  清洗后条目 : ${dataset.cleanItemCount}`);
    }
    if (stats) {
        console.log(`  请求统计   : 总计 ${stats.requestsTotal}, 成功 ${stats.requestsFinished}, 失败 ${stats.requestsFailed}`);
    }
    console.log(`  运行耗时   : ${formatDuration(durationMs)}`);
}

export function resolveRequestedSites(sites, requested) {
    if (!requested || requested.length === 0) {
        return sites;
    }

    const matched = [];
    const missing = [];

    for (const token of requested) {
        const normalizedSlug = slugify(token);
        const lowerName = token.toLowerCase();
        const match = sites.find((site) => site.slug === normalizedSlug
            || site.name.toLowerCase() === lowerName
            || String(site.index) === token);
        if (!match) {
            missing.push(token);
            continue;
        }
        if (!matched.includes(match)) {
            matched.push(match);
        }
    }

    if (missing.length) {
        throw new Error(`未找到站点: ${missing.join(', ')}`);
    }

    return matched;
}
