import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

// Load env vars
dotenv.config();

/**
 * Global configuration object
 * Validates critical environment variables immediately
 */
const config = {
    firebase: {
        bucketName: process.env.FIREBASE_STORAGE_BUCKET,
        credentialsPath: process.env.FIREBASE_CREDENTIALS_PATH || 'serviceAccountKey.json',
    },
    images: {
        maxDimension: parseInt(process.env.IMG_MAX_DIMENSION) || 1600,
        quality: parseInt(process.env.IMG_QUALITY) || 75,
        concurrency: parseInt(process.env.IMG_CONCURRENCY) || 4,
    },
    videos: {
        maxWidth: parseInt(process.env.VID_MAX_WIDTH) || 1920,
        crf: parseInt(process.env.VID_CRF) || 28,
        ffmpegPath: process.env.FFMPEG_PATH || 'ffmpeg',
        concurrency: parseInt(process.env.VID_CONCURRENCY) || 1,
    }
};

// Validation
if (!config.firebase.bucketName) {
    console.error('❌ Error: FIREBASE_STORAGE_BUCKET environment variable is undefined.');
    process.exit(1);
}

export default config;
