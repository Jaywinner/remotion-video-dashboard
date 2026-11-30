#!/usr/bin/env node
/**
 * Pre‑flight check for the Remotion video dashboard.
 *   - Ensures FFmpeg is available on PATH.
 *   - Verifies Node version >= 18.
 *   - Validates that all runtime dependencies can be loaded.
 *   - (Optionally) can be extended with other checks (e.g., GEMINI model ping).
 *
 * The script exits with code 0 on success; any failure prints a clear message
 * and exits with a non‑zero status, causing `npm run dev` to stop before the
 * server starts.
 */

import { execSync } from 'child_process';
import { createRequire } from 'module';
const require = createRequire(import.meta.url);

function checkNodeVersion() {
  const major = Number(process.versions.node.split('.')[0]);
  if (major < 18) {
    console.error(`❌ Node.js version ${process.versions.node} is too old. Require >= 18.`);
    process.exit(1);
  }
  console.log(`✅ Node.js version ${process.versions.node}`);
}

function checkFFmpeg() {
  try {
    const out = execSync('ffmpeg -version', { stdio: 'pipe' }).toString();
    const firstLine = out.split('\n')[0];
    console.log(`✅ FFmpeg found: ${firstLine}`);
  } catch (e) {
    console.error('❌ FFmpeg not found in PATH. Install it and ensure the `ffmpeg` command works.');
    process.exit(1);
  }
}

function checkDependencies() {
  const deps = [
    '@google/genai',
    '@remotion/bundler',
    '@remotion/renderer',
    'cors',
    'express',
    'react',
    'react-dom',
    'uuid',
  ];
  let ok = true;
  for (const d of deps) {
    try {
      require(d);
      console.log(`✅ Dependency loaded: ${d}`);
    } catch (e) {
      console.error(`❌ Failed to load dependency "${d}". Run 'npm install' first.`);
      ok = false;
    }
  }
  if (!ok) process.exit(1);
}

function main() {
  console.log('🔧 Running pre‑flight checks...');
  checkNodeVersion();
  checkFFmpeg();
  checkDependencies();
  console.log('✅ All checks passed. Starting dashboard...');
}

main();
