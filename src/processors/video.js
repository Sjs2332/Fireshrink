import fs from 'fs/promises';
import { createReadStream, createWriteStream } from 'fs';
import path from 'path';
import os from 'os';
import { spawn } from 'child_process';
import { pipeline } from 'stream/promises';
import config from '../config.js';
import { logger } from '../utils/logger.js';

export class VideoProcessor {
    constructor() {
        this.stats = {
            processed: 0,
            skipped: 0,
            errors: 0,
            savedBytes: 0,
            originalBytes: 0
        };
    }

    async process(file) {
        const fileName = file.name;

        if (!fileName.match(/\.(mp4|mov|m4v|avi|webm|mkv)$/i)) {
            return { status: 'skipped', reason: 'Not a video' };
        }

        // Check if already compressed
        if (file.metadata?.metadata?.optimized === 'true' || file.metadata?.metadata?.compressed === 'true') {
            logger.info(`Skipping ${fileName} (Already optimized)`);
            this.stats.skipped++;
            return { status: 'skipped', reason: 'Already optimized' };
        }

        let tempDir = null;

        try {
            // Create a unique temp folder
            tempDir = await fs.mkdtemp(path.join(os.tmpdir(), 'fireshrink-'));
            const inputPath = path.join(tempDir, path.basename(fileName));
            const outputPath = path.join(tempDir, `${path.parse(fileName).name}.optimized.mp4`);

            // Download
            logger.info(`Downloading ${fileName}...`);
            await file.download({ destination: inputPath });

            const originalSize = (await fs.stat(inputPath)).size;
            this.stats.originalBytes += originalSize;

            if (originalSize < 1_500_000) { // Skip files smaller than ~1.5MB
                this.stats.skipped++;
                return { status: 'skipped', reason: 'Small file' };
            }

            // Transcode
            logger.info(`Transcoding ${fileName}...`);
            await this._runFfmpeg(inputPath, outputPath);

            const compressedSize = (await fs.stat(outputPath)).size;
            const savings = originalSize - compressedSize;

            if (compressedSize >= originalSize) {
                logger.warn(`Optimization resulted in larger file for ${fileName}, skipping upload.`);
                this.stats.skipped++;
                return { status: 'skipped', reason: 'No savings' };
            }

            // Upload
            logger.info(`Uploading optimized version...`);
            await pipeline(
                createReadStream(outputPath),
                file.createWriteStream({
                    metadata: {
                        contentType: 'video/mp4',
                        metadata: { optimized: 'true' }
                    },
                    resumable: false,
                })
            );

            this.stats.processed++;
            this.stats.savedBytes += savings;
            const savedPercent = ((savings / originalSize) * 100).toFixed(1);
            logger.success(`Finished ${fileName}: Saved ${logger.formatBytes(savings)} (${savedPercent}%)`);

        } catch (error) {
            this.stats.errors++;
            logger.error(`Error processing video ${fileName}: ${error.message}`);
        } finally {
            // Cleanup
            if (tempDir) {
                await fs.rm(tempDir, { recursive: true, force: true }).catch(() => { });
            }
        }
    }

    _runFfmpeg(input, output) {
        return new Promise((resolve, reject) => {
            const args = [
                '-y',
                '-i', input,
                '-vf', `scale='min(${config.videos.maxWidth},iw)':-2:force_original_aspect_ratio=decrease`,
                '-c:v', 'libx264',
                '-preset', 'medium',
                '-crf', String(config.videos.crf),
                '-movflags', '+faststart',
                '-c:a', 'aac',
                '-b:a', '128k',
                output
            ];

            const ffmpeg = spawn(config.videos.ffmpegPath, args);

            // Timeout configuration (10 minutes)
            const timeout = setTimeout(() => {
                ffmpeg.kill('SIGKILL');
                reject(new Error('FFmpeg processing timeout'));
            }, 600 * 1000);

            ffmpeg.on('error', (err) => {
                clearTimeout(timeout);
                reject(err);
            });

            ffmpeg.on('close', (code) => {
                clearTimeout(timeout);
                if (code === 0) resolve();
                else reject(new Error(`FFmpeg exited with code ${code}`));
            });
        });
    }
}
