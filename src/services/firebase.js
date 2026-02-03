import admin from 'firebase-admin';
import { readFileSync, existsSync } from 'fs';
import path from 'path';
import config from '../config.js';
import { logger } from '../utils/logger.js';

/**
 * Initializes and returns the Firebase Storage Bucket
 */
export async function getStorageBucket() {
    if (admin.apps.length) {
        return admin.storage().bucket();
    }

    try {
        const credentialsPath = path.resolve(config.firebase.credentialsPath);

        if (!existsSync(credentialsPath)) {
            throw new Error(`Credential file not found at: ${credentialsPath}`);
        }

        const serviceAccount = JSON.parse(readFileSync(credentialsPath, 'utf8'));

        admin.initializeApp({
            credential: admin.credential.cert(serviceAccount),
            storageBucket: config.firebase.bucketName
        });

        logger.success(`Connected to Firebase Storage: ${config.firebase.bucketName}`);
        return admin.storage().bucket();
    } catch (error) {
        logger.error(`Firebase Initialization Failed: ${error.message}`);
        process.exit(1);
    }
}
