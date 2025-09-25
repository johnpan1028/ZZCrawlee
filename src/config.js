import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PROJECT_ROOT = path.resolve(__dirname, '..');
const DEFAULT_CONFIG_PATH = path.resolve(PROJECT_ROOT, 'config', 'sites.json');

export function getDefaultConfigPath() {
    return DEFAULT_CONFIG_PATH;
}

export function slugify(value) {
    return String(value || '')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '')
        .substring(0, 50) || 'dataset';
}

function readJson(filePath) {
    if (!fs.existsSync(filePath)) {
        throw new Error(`配置文件未找到: ${filePath}`);
    }
    const raw = fs.readFileSync(filePath, 'utf-8');
    try {
        return JSON.parse(raw);
    } catch (error) {
        throw new Error(`解析 JSON 失败 (${filePath}): ${error.message}`);
    }
}

function ensureArray(value, label) {
    if (value == null) {
        return [];
    }
    if (!Array.isArray(value)) {
        throw new Error(`${label} 需要数组`);
    }
    return value;
}

function ensureStringArray(value, label) {
    return ensureArray(value, label)
        .map((entry) => String(entry || '').trim())
        .filter((entry) => entry.length > 0);
}

function parseOptionalNumber(value, label) {
    if (value == null || value === '') {
        return undefined;
    }
    const parsed = Number(value);
    if (!Number.isFinite(parsed)) {
        throw new Error(`${label} 需要数字，收到: ${value}`);
    }
    return parsed;
}

function sanitizeHeaders(headers) {
    if (headers == null) {
        return undefined;
    }
    if (typeof headers !== 'object' || Array.isArray(headers)) {
        throw new Error('headers 必须是对象');
    }
    const normalized = {};
    for (const [key, value] of Object.entries(headers)) {
        if (value == null) {
            continue;
        }
        normalized[key] = String(value);
    }
    return normalized;
}

function normalizeField(field, index, siteLabel) {
    if (!field || typeof field !== 'object') {
        throw new Error(`${siteLabel} 的 fields[${index}] 不是有效对象`);
    }
    const name = typeof field.name === 'string' && field.name.trim();
    const selector = typeof field.selector === 'string' && field.selector.trim();
    if (!name) {
        throw new Error(`${siteLabel} 的字段 #${index + 1} 缺少 name`);
    }
    if (!selector) {
        throw new Error(`${siteLabel} 的字段 "${name}" 缺少 selector`);
    }
    const attribute = typeof field.attribute === 'string' && field.attribute.trim() ? field.attribute.trim() : undefined;
    const many = Boolean(field.many);
    return { name, selector, attribute, many };
}

function sanitizePartialConfig(partial, label) {
    const sanitized = {};
    if (!partial || typeof partial !== 'object') {
        return sanitized;
    }

    if (partial.fields !== undefined) {
        const fields = ensureArray(partial.fields, `${label}.fields`)
            .map((field, index) => normalizeField(field, index, label));
        sanitized.fields = fields;
    }
    if (partial.contentSelectors !== undefined) {
        sanitized.contentSelectors = ensureStringArray(partial.contentSelectors, `${label}.contentSelectors`);
    }
    if (partial.linkPatterns !== undefined) {
        sanitized.linkPatterns = ensureStringArray(partial.linkPatterns, `${label}.linkPatterns`);
    }
    if (partial.linkRegExps !== undefined) {
        sanitized.linkRegExpSources = ensureStringArray(partial.linkRegExps, `${label}.linkRegExps`);
    }
    if (partial.titleSelector !== undefined) {
        const titleSelector = String(partial.titleSelector).trim();
        sanitized.titleSelector = titleSelector.length ? titleSelector : undefined;
    }
    if (partial.linkSelector !== undefined) {
        const linkSelector = String(partial.linkSelector).trim();
        sanitized.linkSelector = linkSelector.length ? linkSelector : undefined;
    }
    if (partial.userAgent !== undefined) {
        const ua = String(partial.userAgent).trim();
        sanitized.userAgent = ua.length ? ua : undefined;
    }
    if (partial.proxyUrl !== undefined) {
        const proxy = String(partial.proxyUrl).trim();
        sanitized.proxyUrl = proxy.length ? proxy : undefined;
    }

    sanitized.headers = sanitizeHeaders(partial.headers);
    sanitized.includeHtml = partial.includeHtml != null ? Boolean(partial.includeHtml) : undefined;
    sanitized.maxDepth = parseOptionalNumber(partial.maxDepth, `${label}.maxDepth`);
    sanitized.maxRequestsPerCrawl = parseOptionalNumber(partial.maxRequestsPerCrawl, `${label}.maxRequestsPerCrawl`);
    sanitized.maxConcurrency = parseOptionalNumber(partial.maxConcurrency, `${label}.maxConcurrency`);
    sanitized.requestDelayMs = parseOptionalNumber(partial.requestDelayMs, `${label}.requestDelayMs`);
    sanitized.requestHandlerTimeoutSecs = parseOptionalNumber(partial.requestHandlerTimeoutSecs, `${label}.requestHandlerTimeoutSecs`);
    sanitized.maxRequestRetries = parseOptionalNumber(partial.maxRequestRetries, `${label}.maxRequestRetries`);

    return sanitized;
}

function normalizeDefaults(rawDefaults = {}) {
    const sanitized = sanitizePartialConfig(rawDefaults, 'default');
    return {
        fields: sanitized.fields ? sanitized.fields.map((field) => ({ ...field })) : [],
        contentSelectors: sanitized.contentSelectors ? [...sanitized.contentSelectors] : [],
        linkPatterns: sanitized.linkPatterns ? [...sanitized.linkPatterns] : [],
        linkRegExpSources: sanitized.linkRegExpSources ? [...sanitized.linkRegExpSources] : [],
        titleSelector: sanitized.titleSelector || 'title',
        linkSelector: sanitized.linkSelector || null,
        maxDepth: sanitized.maxDepth ?? null,
        maxRequestsPerCrawl: sanitized.maxRequestsPerCrawl ?? null,
        maxConcurrency: sanitized.maxConcurrency ?? null,
        requestDelayMs: sanitized.requestDelayMs ?? 0,
        requestHandlerTimeoutSecs: sanitized.requestHandlerTimeoutSecs ?? null,
        maxRequestRetries: sanitized.maxRequestRetries ?? null,
        includeHtml: sanitized.includeHtml ?? false,
        userAgent: sanitized.userAgent ?? null,
        proxyUrl: sanitized.proxyUrl ?? null,
        headers: sanitized.headers ? { ...sanitized.headers } : {},
    };
}

function compileRegExp(pattern, label) {
    try {
        return new RegExp(pattern);
    } catch (error) {
        throw new Error(`${label} 中的正则表达式无效: ${pattern} (${error.message})`);
    }
}

function ensureUnique(values, keySelector, errorBuilder) {
    const seen = new Map();
    for (const value of values) {
        const key = keySelector(value);
        if (!key) {
            continue;
        }
        if (seen.has(key)) {
            throw new Error(errorBuilder(value, seen.get(key)));
        }
        seen.set(key, value);
    }
}

function normalizeSite(site, defaults, index) {
    if (!site || typeof site !== 'object') {
        throw new Error(`sites[${index}] 不是有效对象`);
    }
    const label = site.name ? `站点 "${site.name}"` : `sites[${index}]`;
    const sanitized = sanitizePartialConfig(site, label);

    const startUrls = ensureStringArray(site.startUrls, `${label}.startUrls`);
    if (!startUrls.length) {
        throw new Error(`${label} 必须至少提供一个 startUrl`);
    }

    const name = typeof site.name === 'string' && site.name.trim() ? site.name.trim() : `站点-${index + 1}`;
    const slug = slugify(site.slug || site.name || startUrls[0]);

    const fields = sanitized.fields !== undefined
        ? sanitized.fields.map((field) => ({ ...field }))
        : defaults.fields.map((field) => ({ ...field }));

    ensureUnique(fields, (field) => field.name, (field, previous) => `${label} 中字段 "${field.name}" 重复，已有选择器 ${previous.selector}`);

    const contentSelectors = sanitized.contentSelectors !== undefined
        ? [...sanitized.contentSelectors]
        : [...defaults.contentSelectors];

    const linkPatterns = sanitized.linkPatterns !== undefined
        ? [...sanitized.linkPatterns]
        : [...defaults.linkPatterns];

    const linkRegExpSources = sanitized.linkRegExpSources !== undefined
        ? [...sanitized.linkRegExpSources]
        : [...defaults.linkRegExpSources];

    const linkRegExps = linkRegExpSources.map((pattern) => compileRegExp(pattern, `${label}.linkRegExps`));

    const headers = sanitized.headers !== undefined
        ? { ...sanitized.headers }
        : { ...defaults.headers };

    return {
        index: index + 1,
        name,
        slug,
        startUrls,
        fields,
        contentSelectors,
        linkPatterns,
        linkRegExpSources,
        linkRegExps,
        linkSelector: sanitized.linkSelector ?? defaults.linkSelector,
        titleSelector: sanitized.titleSelector ?? defaults.titleSelector,
        maxDepth: sanitized.maxDepth ?? defaults.maxDepth,
        maxRequestsPerCrawl: sanitized.maxRequestsPerCrawl ?? defaults.maxRequestsPerCrawl,
        maxConcurrency: sanitized.maxConcurrency ?? defaults.maxConcurrency,
        requestDelayMs: sanitized.requestDelayMs ?? defaults.requestDelayMs,
        requestHandlerTimeoutSecs: sanitized.requestHandlerTimeoutSecs ?? defaults.requestHandlerTimeoutSecs,
        maxRequestRetries: sanitized.maxRequestRetries ?? defaults.maxRequestRetries,
        includeHtml: sanitized.includeHtml ?? defaults.includeHtml,
        userAgent: sanitized.userAgent ?? defaults.userAgent,
        proxyUrl: sanitized.proxyUrl ?? defaults.proxyUrl,
        headers,
    };
}

export function loadProjectConfiguration({ configPath } = {}) {
    const resolvedConfigPath = path.resolve(configPath || DEFAULT_CONFIG_PATH);
    const config = readJson(resolvedConfigPath);
    const defaults = normalizeDefaults(config.default || {});

    const sites = (config.sites || []).map((site, index) => normalizeSite(site, defaults, index));
    if (!sites.length) {
        throw new Error('配置文件中没有可用站点');
    }

    ensureUnique(sites, (site) => site.slug, (site) => `站点 slug 重复: ${site.slug}`);

    const configDir = path.dirname(resolvedConfigPath);
    const storageDirRaw = typeof config.storageDir === 'string' && config.storageDir.trim()
        ? config.storageDir.trim()
        : 'data';
    const storageDir = path.isAbsolute(storageDirRaw)
        ? storageDirRaw
        : path.resolve(configDir, '..', storageDirRaw);

    return {
        configPath: resolvedConfigPath,
        storageDir,
        defaults,
        sites,
    };
}
