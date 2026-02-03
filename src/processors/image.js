import sharp from 'sharp';
import config from '../config.js';
import { logger } from '../utils/logger.js';

/**
 * Handles image compression using Sharp
 */
export class ImageProcessor {
    constructor() {
        this.stats = {
            processed: 0,
            skipped: 0,
            errors: 0,
            savedBytes: 0,
            originalBytes: 0
        };
    }

    /**
     * Process a single file from Firebase Storage
     * @param {object} file - The Firebase file object
     */
    async process(file) {
        const fileName = file.name;

        // Basic validation
        if (!fileName.match(/\.(jpg|jpeg|png|webp|gif|bmp|tiff)$/i)) {
            return { status: 'skipped', reason: 'Not an image' };
        }

        try {
            const [fileBuffer] = await file.download();
            const originalSize = fileBuffer.length;
            this.stats.originalBytes += originalSize;

            // Compress
            const compressedBuffer = await sharp(fileBuffer)
                .resize(config.images.maxDimension, config.images.maxDimension, {
                    fit: 'inside',
                    withoutEnlargement: true
                })
                .webp({ quality: config.images.quality })
                .toBuffer();

            const compressedSize = compressedBuffer.length;
            const savings = originalSize - compressedSize;

            if (savings <= 0) {
                logger.info(`Skipping ${fileName} (No savings)`);
                this.stats.skipped++;
                return { status: 'skipped', reason: 'No savings' };
            }

            // Upload
            await file.save(compressedBuffer, {
                metadata: {
                    contentType: 'image/webp',
                    metadata: { optimized: 'true' }
                },
                resumable: false
            });

            this.stats.processed++;
            this.stats.savedBytes += savings;

            const savedPercent = ((savings / originalSize) * 100).toFixed(1);
            logger.info(`Optimized ${fileName}: Saved ${logger.formatBytes(savings)} (${savedPercent}%)`);

            return { status: 'success' };

        } catch (error) {
            this.stats.errors++;
            logger.error(`Failed to process ${fileName}: ${error.message}`);
            return { status: 'error', error: error.message };
        }
    }
}
