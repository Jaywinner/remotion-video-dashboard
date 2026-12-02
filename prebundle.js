import { bundle } from '@remotion/bundler';
import { ensureBrowser } from '@remotion/renderer';
import { dirname, join } from 'path';
import { fileURLToPath } from 'url';
import fs from 'fs';
import { ensureAudioLibrary } from './audioLibrary.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const VIDEO_DIR = fs.existsSync(join(__dirname, 'video')) ? join(__dirname, 'video') : join(__dirname, '..', 'video');
const REMOTION_ENTRY = join(VIDEO_DIR, 'src', 'index.ts');
const OUT_DIR = join(__dirname, 'remotion-bundle');

async function main() {
  console.log('🎵 Pre-generating curated audio library...');
  ensureAudioLibrary();

  console.log('🌐 Ensuring Remotion headless browser executable...');
  const browserStatus = await ensureBrowser({
    onBrowserDownload: () => ({
      version: null,
      onProgress: ({ percent }) => {
        if (Math.round(percent * 100) % 25 === 0) {
          console.log(`Downloading browser: ${Math.round(percent * 100)}%`);
        }
      },
    }),
  });
  console.log('✅ Browser ready:', browserStatus.type, browserStatus.path || '');

  console.log('📦 Pre-bundling Remotion composition for instant low-RAM startup...');
  const out = await bundle({
    entryPoint: REMOTION_ENTRY,
    publicDir: join(VIDEO_DIR, 'public'),
    outDir: OUT_DIR,
    enableCaching: false,
  });
  console.log('✅ Pre-bundled successfully to:', out);
}

main().catch((err) => {
  console.error('❌ Pre-bundle error:', err);
  process.exit(1);
});
