// Builds with no .env (E2E_ISOLATED), the API and image buckets on the local server so nothing
// reaches production, then runs mobile and desktop separately (one lighthouserc can't hold both presets).
// Narrower runs: LH_PAGES="/ /classic", LH_RUNS=1, LH_DEVICES=mobile, LH_SKIP_BUILD=1 (reuse build/).
import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { summarizeDir, toMarkdown } from './summarize.mjs';
import { BACKEND_URL, startBackend, stopProcess } from './backend.mjs';

const FRONTEND = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const run = (cmd, env = {}) =>
  execSync(cmd, { cwd: FRONTEND, stdio: 'inherit', env: { ...process.env, ...env } });

const SERVER = 'https://localhost:4173';
const BUILD_ENV = {
  E2E_ISOLATED: 'true',
  PRERENDER_API_URL: BACKEND_URL,
  VITE_API_URL: SERVER,
  VITE_IMAGE_BUCKET_URL: `${SERVER}/__lh-images`,
  VITE_AVATARS_BUCKET_URL: `${SERVER}/__lh-images`,
  VITE_ENCRYPTION_KEY: 'lighthouse-only-dummy',
  VITE_COLLECTION_ENABLED: 'true',
  VITE_GLOBAL_NOTICE: 'true',
};

// The build prerenders from the test backend; lhci then starts its own (serve.mjs).
if (process.env.LH_SKIP_BUILD !== '1') {
  const backend = await startBackend();
  try {
    run('npm run build', BUILD_ENV);
  } finally {
    stopProcess(backend);
  }
  await new Promise((r) => setTimeout(r, 2_000)); // let the backend's port close before serve.mjs reopens it
}

const rows = [];
for (const device of (process.env.LH_DEVICES ?? 'mobile desktop').split(' ')) {
  const out = path.join(FRONTEND, '.lighthouseci', device);
  fs.rmSync(out, { recursive: true, force: true }); // previous run's reports
  const preset = device === 'desktop' ? ' --settings.preset=desktop' : '';
  run(`npx lhci collect --config=lighthouserc.cjs${preset}`);
  run('npx lhci assert --config=lighthouserc.cjs');
  run(`npx lhci upload --config=lighthouserc.cjs --outputDir=${JSON.stringify(path.join(out, 'reports'))}`);
  fs.mkdirSync(out, { recursive: true });
  for (const f of fs.readdirSync(path.join(FRONTEND, '.lighthouseci'))) {
    if (/^lhr-.*\.(json|html)$/.test(f)) fs.renameSync(path.join(FRONTEND, '.lighthouseci', f), path.join(out, f));
  }
  rows.push(...summarizeDir(out));
}
console.log(`\n${toMarkdown(rows)}`);
