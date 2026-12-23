import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import { stat, readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const SERVICE_NAME = 'prime-galaxy-dj';
const SERVICE_VERSION = '1.0.0';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
// Compiled to dist-server/server/index.js -> project root is two levels up.
const PROJECT_ROOT = path.resolve(__dirname, '..', '..');
const DIST_DIR = path.join(PROJECT_ROOT, 'dist');
const INDEX_HTML = path.join(DIST_DIR, 'index.html');

const MIME_TYPES: Readonly<Record<string, string>> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.webp': 'image/webp',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
};

const SECURITY_HEADERS: Readonly<Record<string, string>> = {
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Permissions-Policy': 'microphone=(self), camera=(), geolocation=()',
  'Cross-Origin-Opener-Policy': 'same-origin',
  'Content-Security-Policy': [
    "default-src 'self'",
    "script-src 'self'",
    "style-src 'self' 'unsafe-inline'",
    "font-src 'self' data:",
    "img-src 'self' data: blob:",
    "media-src 'self' blob:",
    "connect-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "frame-ancestors 'none'",
  ].join('; '),
};

function applySecurityHeaders(res: ServerResponse): void {
  for (const [header, value] of Object.entries(SECURITY_HEADERS)) {
    res.setHeader(header, value);
  }
}

function sendJson(
  res: ServerResponse,
  statusCode: number,
  payload: Record<string, unknown>,
  headOnly: boolean,
): void {
  const body = JSON.stringify(payload);
  applySecurityHeaders(res);
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'Content-Length': Buffer.byteLength(body),
  });
  if (headOnly) {
    res.end();
  } else {
    res.end(body);
  }
}

async function sendFile(
  res: ServerResponse,
  filePath: string,
  cacheControl: string,
  headOnly: boolean,
): Promise<boolean> {
  try {
    const fileStat = await stat(filePath);
    if (!fileStat.isFile()) {
      return false;
    }
    const data = await readFile(filePath);
    const ext = path.extname(filePath).toLowerCase();
    const contentType = MIME_TYPES[ext] ?? 'application/octet-stream';

    applySecurityHeaders(res);
    res.writeHead(200, {
      'Content-Type': contentType,
      'Cache-Control': cacheControl,
      'Content-Length': data.byteLength,
    });
    if (headOnly) {
      res.end();
    } else {
      res.end(data);
    }
    return true;
  } catch {
    return false;
  }
}

async function handleRequest(
  req: IncomingMessage,
  res: ServerResponse,
): Promise<void> {
  const method = req.method ?? 'GET';
  if (method !== 'GET' && method !== 'HEAD') {
    sendJson(res, 405, { ok: false, error: 'Method Not Allowed' }, false);
    return;
  }

  const headOnly = method === 'HEAD';
  const rawUrl = req.url ?? '/';
  let pathname: string;
  try {
    pathname = decodeURIComponent(new URL(rawUrl, 'http://localhost').pathname);
  } catch {
    sendJson(res, 400, { ok: false, error: 'Bad Request' }, headOnly);
    return;
  }

  if (pathname === '/api/health') {
    sendJson(
      res,
      200,
      { ok: true, service: SERVICE_NAME, version: SERVICE_VERSION },
      headOnly,
    );
    return;
  }

  if (pathname.startsWith('/api/')) {
    sendJson(res, 404, { ok: false, error: 'Not Found' }, headOnly);
    return;
  }

  // Safely resolve static path inside DIST_DIR.
  const relativePath = pathname === '/' ? 'index.html' : pathname.replace(/^\/+/, '');
  const resolvedPath = path.resolve(DIST_DIR, relativePath);
  const insideDist =
    resolvedPath === DIST_DIR || resolvedPath.startsWith(`${DIST_DIR}${path.sep}`);

  if (insideDist) {
    const isHashedAsset = relativePath.startsWith('assets/');
    const cacheControl = isHashedAsset
      ? 'public, max-age=31536000, immutable'
      : relativePath === 'index.html'
        ? 'no-cache'
        : 'public, max-age=3600';

    const served = await sendFile(res, resolvedPath, cacheControl, headOnly);
    if (served) {
      return;
    }
  }

  // Missing file with explicit asset extension returns 404; routes fall back to SPA index.html.
  const ext = path.extname(pathname);
  if (ext && ext !== '.html') {
    applySecurityHeaders(res);
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end(headOnly ? undefined : 'Not Found');
    return;
  }

  const servedSpa = await sendFile(res, INDEX_HTML, 'no-cache', headOnly);
  if (!servedSpa) {
    sendJson(
      res,
      503,
      { ok: false, error: 'Frontend build missing. Run npm run build first.' },
      headOnly,
    );
  }
}

const portEnv = Number(process.env.PORT ?? '8080');
const PORT = Number.isFinite(portEnv) && portEnv > 0 ? portEnv : 8080;
const HOST = '0.0.0.0';

const server = createServer((req, res) => {
  void handleRequest(req, res).catch(() => {
    if (!res.headersSent) {
      sendJson(res, 500, { ok: false, error: 'Internal Server Error' }, false);
    } else {
      res.end();
    }
  });
});

server.listen(PORT, HOST, () => {
  console.log(`${SERVICE_NAME} v${SERVICE_VERSION} listening on http://${HOST}:${PORT}`);
});

function shutdown(signal: string): void {
  console.log(`Received ${signal}, shutting down ${SERVICE_NAME}...`);
  server.close(() => {
    process.exit(0);
  });
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
