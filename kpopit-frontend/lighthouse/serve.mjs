// lhci starts one command, so this runs the test backend, vite preview (its proxy forwards /api to
// the backend) and, in front of them, an HTTP/2 + brotli server on :4173 like Vercel. HTTP/1.1 would
// queue the build's many small scripts and make every page look slower than it is.
import { execFileSync, spawn } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import http2 from 'node:http2';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import zlib from 'node:zlib';
import { BACKEND_URL, startBackend, stopProcess, waitFor } from './backend.mjs';

const FRONTEND = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const win = process.platform === 'win32';

const PREVIEW_PORT = 4174;
const COMPRESSIBLE = /^(text\/|application\/(javascript|json|manifest)|image\/svg)/;

// Photos come from the stand-ins below (run.mjs points the image buckets here), never from the CDN.
const IMAGE_PREFIX = '/__lh-images/';
const STAND_INS = fs.readdirSync(path.join(FRONTEND, 'public/major-patch'))
  .filter((f) => f.endsWith('.webp'))
  .map((f) => fs.readFileSync(path.join(FRONTEND, 'public/major-patch', f)));

// A first visit shows the patch popup over the page, and Lighthouse skips whatever sits behind it.
// LH_NOTICE=open keeps it, to measure what the popup costs.
const NOTICE_IDS = fs.readdirSync(path.join(FRONTEND, 'content/notices')).map((f) => f.replace(/\.md$/, ''));
const CLOSE_NOTICES = process.env.LH_NOTICE === 'open'
  ? ''
  : `<script>localStorage.setItem("kpopit-notices-closed",${JSON.stringify(NOTICE_IDS.join(','))})</script>`;

function selfSignedCert() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'kpopit-lh-'));
  const key = path.join(dir, 'key.pem');
  const cert = path.join(dir, 'cert.pem');
  execFileSync('openssl', ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-days', '2', '-keyout', key, '-out', cert,
    '-subj', '/CN=localhost', '-addext', 'subjectAltName=DNS:localhost'], { stdio: 'ignore', env: { ...process.env, MSYS_NO_PATHCONV: '1' } });
  return { key: fs.readFileSync(key), cert: fs.readFileSync(cert) };
}

const children = [];
function stopAll() {
  for (const c of children) stopProcess(c);
}
process.on('SIGINT', () => { stopAll(); process.exit(0); });
process.on('SIGTERM', () => { stopAll(); process.exit(0); });
process.on('exit', stopAll);

children.push(await startBackend());
children.push(spawn('npx', ['vite', 'preview', '--port', String(PREVIEW_PORT), '--strictPort'], { cwd: FRONTEND, stdio: 'ignore', shell: win, env: { ...process.env, DEV_API_TARGET: BACKEND_URL } }));
await waitFor(`http://localhost:${PREVIEW_PORT}/api/gamemodes-count`);

function standIn(url) {
  let hash = 0;
  for (const c of url.split('?')[0]) hash = (hash * 31 + c.charCodeAt(0)) >>> 0;
  return STAND_INS[hash % STAND_INS.length];
}

const server = http2.createSecureServer({ ...selfSignedCert(), allowHTTP1: true }, (req, res) => {
  // Vercel's analytics scripts exist only on Vercel; their 404 here would count as a console error.
  if (req.url.startsWith('/_vercel/')) {
    res.writeHead(200, { 'content-type': 'application/javascript' });
    res.end();
    return;
  }
  if (req.url.startsWith(IMAGE_PREFIX)) {
    res.writeHead(200, { 'content-type': 'image/webp', 'cache-control': 'public, max-age=31536000' });
    res.end(standIn(req.url));
    return;
  }

  // HTTP/2 pseudo-headers and hop-by-hop headers can't be forwarded to an HTTP/1.1 upstream.
  const headers = Object.fromEntries(Object.entries(req.headers).filter(([k]) => !k.startsWith(':') && !/^(accept-encoding|connection)$/.test(k)));
  headers.host = 'localhost:4173';

  const upstream = http.request({ host: 'localhost', port: PREVIEW_PORT, path: req.url, method: req.method, headers }, (reply) => {
    const chunks = [];
    reply.on('data', (c) => chunks.push(c));
    reply.on('end', () => {
      let body = Buffer.concat(chunks);
      const type = reply.headers['content-type'] ?? '';
      const out = { ...reply.headers };
      for (const k of ['connection', 'keep-alive', 'transfer-encoding', 'content-length']) delete out[k];

      if (type.startsWith('text/html')) body = Buffer.from(body.toString().replace('<head>', `<head>${CLOSE_NOTICES}`));
      if (COMPRESSIBLE.test(type) && body.length && /\bbr\b/.test(req.headers['accept-encoding'] ?? '')) {
        body = zlib.brotliCompressSync(body, { params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 5 } });
        out['content-encoding'] = 'br';
        out.vary = 'Accept-Encoding';
      }
      res.writeHead(reply.statusCode, out);
      res.end(body);
    });
  });
  upstream.on('error', () => {
    res.writeHead(502);
    res.end();
  });
  req.pipe(upstream);
});
await new Promise((resolve) => server.listen(4173, resolve));

console.log('LIGHTHOUSE_SERVER_READY');
setInterval(() => {}, 1 << 30);
