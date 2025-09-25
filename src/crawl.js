import fs from 'fs/promises';
import path from 'path';
import { CheerioCrawler, Dataset, log, ProxyConfiguration } from 'crawlee';

function buildRequestHeaders(site) {
    const headers = { ...site.headers };
    if (site.userAgent) {
        headers['user-agent'] = site.userAgent;
    }
    return Object.keys(headers).length ? headers : undefined;
}

async function prepareDataset(configuration, slug, keepDataset) {
    const storageDir = configuration.get('storageDir');
    if (storageDir && !keepDataset) {
        const datasetDir = path.join(storageDir, 'datasets', slug);
        await fs.rm(datasetDir, { recursive: true, force: true });
    }
    return Dataset.open(slug, { configuration });
}

function normalizeWhitespace(text) {
    return text.replace(/\s+/g, ' ').trim();
}

function collectField($, selector, attribute, many) {
    const values = [];
    $(selector).each((_, element) => {
        let value = attribute ? $(element).attr(attribute) : $(element).text();
        if (typeof value === 'string') {
            value = normalizeWhitespace(value);
        }
        if (value && value.length !== 0) {
            values.push(value);
        }
    });
    if (many) {
        return values;
    }
    return values.length > 0 ? values[0] : null;
}

export async function crawlSite(site, { configuration, keepDataset = false, overrides = {} }) {
    const dataset = await prepareDataset(configuration, site.slug, keepDataset);

    let proxyConfiguration;
    if (site.proxyUrl) {
        proxyConfiguration = await ProxyConfiguration.create({ proxyUrls: [site.proxyUrl] });
    }

    const maxRequestsPerCrawl = overrides.maxRequestsPerCrawl ?? site.maxRequestsPerCrawl ?? undefined;
    const maxConcurrency = overrides.maxConcurrency ?? site.maxConcurrency ?? undefined;
    const maxDepth = overrides.maxDepth ?? site.maxDepth ?? null;

    const headers = buildRequestHeaders(site);

    const crawler = new CheerioCrawler({
        maxRequestsPerCrawl,
        maxConcurrency,
        maxRequestRetries: site.maxRequestRetries ?? undefined,
        requestHandlerTimeoutSecs: site.requestHandlerTimeoutSecs ?? undefined,
        proxyConfiguration,
        async requestHandler({ request, $, enqueueLinks }) {
            const depth = request.userData.depth || 0;
            const item = {
                site: site.name,
                url: request.loadedUrl || request.url,
                depth,
                title: collectField($, site.titleSelector, null, false),
                timestamp: new Date().toISOString(),
            };

            if (site.contentSelectors.length) {
                item.contents = site.contentSelectors
                    .map((selector) => collectField($, selector, null, true))
                    .flat();
            }

            for (const field of site.fields) {
                item[field.name] = collectField($, field.selector, field.attribute, field.many);
            }

            if (site.includeHtml) {
                item.html = $.html();
            }

            await dataset.pushData(item);
            log.debug(`保存数据: ${item.url}`);

            const hasLinks = site.linkPatterns.length || site.linkRegExps.length || site.linkSelector;
            const withinDepth = maxDepth == null || depth < maxDepth;
            if (hasLinks && withinDepth) {
                const options = {};
                if (site.linkPatterns.length) {
                    options.globs = site.linkPatterns;
                }
                if (site.linkRegExps.length) {
                    options.regexps = site.linkRegExps;
                }
                if (site.linkSelector) {
                    options.selector = site.linkSelector;
                }
                options.transformRequestFunction = (req) => {
                    req.userData.depth = depth + 1;
                    if (headers) {
                        req.headers = { ...headers, ...req.headers };
                    }
                    return req;
                };
                await enqueueLinks(options);
            }

            if (site.requestDelayMs) {
                await new Promise((resolve) => setTimeout(resolve, site.requestDelayMs));
            }
        },
        async failedRequestHandler({ request, error }) {
            log.error(`请求失败 (${request.url}): ${error.message}`);
        },
    }, configuration);

    await crawler.addRequests(site.startUrls.map((url) => ({
        url,
        userData: { depth: 0 },
        headers,
    })));

    const startTime = Date.now();
    await crawler.run();
    const durationMs = Date.now() - startTime;

    const info = await dataset.getInfo();
    const storageDir = configuration.get('storageDir');
    const datasetPath = storageDir ? path.join(storageDir, 'datasets', site.slug) : null;
    const stats = crawler.stats && typeof crawler.stats.getCurrent === 'function'
        ? crawler.stats.getCurrent()
        : null;

    return {
        site: { name: site.name, slug: site.slug },
        dataset: {
            id: dataset.datasetId ?? site.slug,
            path: datasetPath,
            itemCount: info?.itemCount ?? 0,
            cleanItemCount: info?.cleanItemCount ?? null,
        },
        stats,
        durationMs,
    };
}
