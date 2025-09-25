import fs from 'fs/promises';
import path from 'path';
import process from 'process';
import { Configuration, log } from 'crawlee';
import { parseCliArguments, printHelp, printSiteList, printRunSummary, resolveRequestedSites } from './cli.js';
import { loadProjectConfiguration } from './config.js';
import { crawlSite } from './crawl.js';

async function ensureStorageDir(directory) {
    if (!directory) {
        return;
    }
    await fs.mkdir(directory, { recursive: true });
}

async function main() {
    const cliOptions = parseCliArguments(process.argv.slice(2));

    let project;
    try {
        project = loadProjectConfiguration({ configPath: cliOptions.configPath });
    } catch (error) {
        if (cliOptions.help) {
            printHelp();
            return;
        }
        throw error;
    }

    log.setLevel(cliOptions.logLevel);

    if (cliOptions.help) {
        printHelp(project.sites);
        return;
    }

    if (cliOptions.list) {
        printSiteList(project.sites);
        return;
    }

    const storageDir = cliOptions.storageDir
        ? path.resolve(cliOptions.storageDir)
        : project.storageDir;
    await ensureStorageDir(storageDir);

    const configuration = new Configuration({ storageDir });

    const selectedSites = resolveRequestedSites(project.sites, cliOptions.sites);
    if (!selectedSites.length) {
        throw new Error('未找到任何可执行的站点');
    }

    for (const site of selectedSites) {
        log.info(`开始爬取: ${site.name} (${site.slug})`);
        const result = await crawlSite(site, {
            configuration,
            keepDataset: cliOptions.keepDataset,
            overrides: cliOptions.overrides,
        });
        if (cliOptions.showSummary) {
            printRunSummary(result);
        } else if (result.dataset.path) {
            log.info(`数据已保存到 ${result.dataset.path}`);
        }
    }

    log.info('所有任务已完成');
}

main().catch((error) => {
    log.error(error);
    process.exitCode = 1;
});
