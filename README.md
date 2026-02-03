# FireShrink 

![License](https://img.shields.io/badge/license-MIT-blue.svg)
![Node](https://img.shields.io/badge/node-%3E%3D18.0.0-brightgreen)
![Firebase](https://img.shields.io/badge/firebase-admin-orange)

**The heavy-duty media optimizer for your specific Firebase Storage needs.**

FireShrink is a CLI tool designed to drastically reduce your cloud storage costs and bandwidth usage by retroactively compressing images and videos stored in Firebase Storage. It connects directly to your bucket, identifies unoptimized assets, and compresses them in-place (or replaces them) using industry-standard algorithms (Sharp/WebP for images, FFmpeg/H.264 for videos).

## 🚀 Why this exists

Cloud storage bills scale silently. I built FireShrink to solve the "upload first, think later" problem common in MVP development. 

- **Save Money**: Shrinking a 5MB user upload to 200KB saves you storage costs *and* egress bandwidth fees every time it's viewed.
- **Improve UX**: Smaller assets load faster, improving your Core Web Vitals and user retention.
- **No Migration Needed**: Works directly on your existing bucket structure.

## ⚡ Quick Start

### 1. Installation

```bash
git clone https://github.com/yourusername/fireshrink.git
cd fireshrink
npm install
npm link # Optional: makes 'fireshrink' available globally
```

### 2. Configuration

Create a `.env` file in the root directory:

```env
# Required
FIREBASE_STORAGE_BUCKET=your-app.firebasestorage.app
FIREBASE_CREDENTIALS_PATH=./serviceAccountKey.json

# Optional: Tuning
IMG_QUALITY=75
IMG_MAX_DIMENSION=1600
VID_CRF=28
```

> **Note**: You will need a Service Account key from your Firebase Console (Project Settings -> Service Accounts). Save it as `serviceAccountKey.json` and **do not commit it**.

### 3. Usage

**Optimize Images:**
Scans for images, resizes them (default max 1600px), converts to WebP, and replaces the original if savings are found.

```bash
# Scan the entire bucket
fireshrink images

# Scan only a specific folder
fireshrink images --prefix users/avatars/
```

**Optimize Videos:**
Downloads, transcodes (H.264/AAC), and replaces videos if smaller. Uses FFmpeg.

```bash
fireshrink videos --prefix posts/videos/
```

## 🛠️ Architecture & Engineering Choices

FireShrink was built with **reliability** and **performance** as primary constraints.

*   **Stream-Based Processing**: We use Node.js streams where possible to keep memory footprint low, even when processing 4K video files.
*   **Concurrency Control**: Files are processed in batches (configurable via `IMG_CONCURRENCY` / `VID_CONCURRENCY`) to maximize throughput without hitting Firebase API rate limits or exhausting local CPU.
*   **Smart Skipping**:
    *   Checks metadata markers (`metadata.optimized = true`) to avoid re-processing.
    *   calculates file hash/size and only uploads if actual savings are achieved.
*   **Safety First**:
    *   Atomic writes aren't fully possible in GCS/Firebase, but we download to a temp workspace to ensure integrity before attempting an upload.
    *   Validates file types rigorously (Magic bytes/Extension checks).

## ⚠️ Requirements

- **Node.js 18+**
- **FFmpeg** installed on the system (for video compression).
    - macOS: `brew install ffmpeg`
    - Linux: `apt install ffmpeg`

## License

MIT © 2024
