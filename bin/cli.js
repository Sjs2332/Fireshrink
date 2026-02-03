#!/usr/bin/env node

import { Command } from 'commander';
import { getStorageBucket } from '../src/services/firebase.js';
import { ImageProcessor } from '../src/processors/image.js';
import { VideoProcessor } from '../src/processors/video.js';
import config from '../src/config.js';
import { logger } from '../src/utils/logger.js';

const program = new Command();

program
    .name('fireshrink')
    .description('CLI to optimize media assets in Firebase Storage')
    .version('1.0.0');

// Shared concurrency runner
async function runBatch(processor, files, concurrency) {
    logger.info(`Processing ${files.length} files with concurrency ${concurrency}...`);

    for (let i = 0; i < files.length; i += concurrency) {
        const batch = files.slice(i, i + concurrency);
        await Promise.all(batch.map(file => processor.process(file)));

        // Optional: Simple progress indicator
        const percentage = Math.min(100, Math.round(((i + batch.length) / files.length) * 100));
        process.stdout.write(`\rProgress: ${percentage}%`);
    }
    process.stdout.write('\n');
}

async function getFiles(prefix) {
    const bucket = await getStorageBucket();
    logger.info(`Scanning bucket for files with prefix: "${prefix}"...`);
    const [files] = await bucket.getFiles({ prefix });
    return files;
}

function printStats(stats, type) {
    logger.header(`${type} Optimization Summary`);
    logger.info(`Total Processed: ${stats.processed}`);
    logger.info(`Skipped: ${stats.skipped}`);
    logger.info(`Errors: ${stats.errors}`);

    if (stats.savedBytes > 0) {
        logger.success(`Total Space Saved: ${logger.formatBytes(stats.savedBytes)}`);
    } else {
        logger.warn('No space saved.');
    }
}

// Image Command
program
    .command('images')
    .description('Optimize images in the bucket')
    .option('-p, --prefix <path>', 'Path prefix to scan', '')
    .action(async (options) => {
        logger.header('Starting Image Optimization');

        try {
            const files = await getFiles(options.prefix);
            const processor = new ImageProcessor();

            await runBatch(processor, files, config.images.concurrency);
            printStats(processor.stats, 'Image');

        } catch (error) {
            logger.error(`Fatal error: ${error.message}`);
            process.exit(1);
        }
    });

// Video Command
program
    .command('videos')
    .description('Optimize videos in the bucket')
    .option('-p, --prefix <path>', 'Path prefix to scan', '')
    .action(async (options) => {
        logger.header('Starting Video Optimization');

        try {
            const files = await getFiles(options.prefix);
            const processor = new VideoProcessor();

            await runBatch(processor, files, config.videos.concurrency);
            printStats(processor.stats, 'Video');

        } catch (error) {
            logger.error(`Fatal error: ${error.message}`);
            process.exit(1);
        }
    });

program.parse();
