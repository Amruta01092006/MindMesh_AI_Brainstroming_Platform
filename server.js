/**
 * MindMesh Creative Studio — Local-Only Static Server & Optional Ollama Bridge
 * Binds strictly to 127.0.0.1 (localhost) and communicates only with local Ollama
 * on 127.0.0.1:11434 when the user opts into Local AI (Ollama) mode.
 * No cloud AI services, no API keys, no external data transmission.
 */

const http = require('http');
const fs = require('fs');
const path = require('path');

const HOST = '127.0.0.1';
const PORT = Number(process.env.PORT || 3000);
const OLLAMA_ORIGIN = 'http://127.0.0.1:11434';
const ROOT_DIR = __dirname;

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon'
};

function sendJson(res, status, data) {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store'
  });
  res.end(JSON.stringify(data));
}

function readRawBody(req, maxBytes = 2 * 1024 * 1024) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > maxBytes) {
        reject(new Error('Request body too large'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}

function validateLocalOllamaBase(customBase) {
  if (!customBase) return OLLAMA_ORIGIN;
  try {
    const parsed = new URL(customBase);
    const host = parsed.hostname.toLowerCase();
    if (
      (parsed.protocol === 'http:' || parsed.protocol === 'https:') &&
      (host === 'localhost' || host === '127.0.0.1' || host === '[::1]')
    ) {
      return `${parsed.protocol}//${parsed.host}`;
    }
  } catch {
    // ignore invalid URL
  }
  return null;
}

async function handleOllamaProxy(req, res, subPath) {
  const reqUrl = new URL(req.url, `http://${HOST}:${PORT}`);
  const customTarget = reqUrl.searchParams.get('target');
  const base = validateLocalOllamaBase(customTarget);

  if (!base) {
    return sendJson(res, 400, {
      ok: false,
      error: 'Only local Ollama endpoints (localhost / 127.0.0.1) are permitted for privacy.'
    });
  }

  const allowedEndpoints = new Set(['/api/tags', '/api/chat', '/api/version']);
  if (!allowedEndpoints.has(subPath)) {
    return sendJson(res, 404, { ok: false, error: 'Unsupported Ollama endpoint' });
  }

  try {
    const method = req.method === 'GET' ? 'GET' : 'POST';
    const body = method === 'POST' ? await readRawBody(req) : undefined;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), method === 'GET' ? 5000 : 120000);

    const upstream = await fetch(`${base}${subPath}`, {
      method,
      headers: method === 'POST' ? { 'Content-Type': 'application/json' } : undefined,
      body,
      signal: controller.signal
    }).finally(() => clearTimeout(timeout));

    const text = await upstream.text();
    let json;
    try {
      json = text ? JSON.parse(text) : {};
    } catch {
      json = { error: text || `Ollama returned HTTP ${upstream.status}` };
    }

    return sendJson(res, upstream.status, json);
  } catch (err) {
    const isAbort = err.name === 'AbortError';
    return sendJson(res, 503, {
      ok: false,
      code: 'OLLAMA_UNREACHABLE',
      error: isAbort
        ? 'Local Ollama request timed out.'
        : 'Could not reach local Ollama on localhost:11434. Ensure Ollama is installed and running.'
    });
  }
}

function serveStaticFile(req, res) {
  const reqUrl = new URL(req.url, `http://${HOST}:${PORT}`);
  let relPath = decodeURIComponent(reqUrl.pathname);
  if (relPath === '/') relPath = '/index.html';

  const safePath = path.normalize(path.join(ROOT_DIR, relPath));
  if (!safePath.startsWith(ROOT_DIR)) {
    res.writeHead(403);
    res.end('Forbidden');
    return;
  }

  const baseName = path.basename(safePath).toLowerCase();
  if (baseName === '.env' || baseName === '.env.example' || baseName === 'server.js') {
    res.writeHead(404);
    res.end('Not found');
    return;
  }

  fs.stat(safePath, (err, stat) => {
    if (err || !stat.isFile()) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Not Found');
      return;
    }
    const ext = path.extname(safePath).toLowerCase();
    res.writeHead(200, {
      'Content-Type': MIME_TYPES[ext] || 'application/octet-stream'
    });
    fs.createReadStream(safePath).pipe(res);
  });
}

const server = http.createServer(async (req, res) => {
  const reqUrl = new URL(req.url, `http://${HOST}:${PORT}`);

  if (req.method === 'GET' && reqUrl.pathname === '/api/health') {
    return sendJson(res, 200, { ok: true, mode: 'local-only', ollamaDefault: OLLAMA_ORIGIN });
  }

  if (reqUrl.pathname.startsWith('/api/ollama/')) {
    const subPath = '/api/' + reqUrl.pathname.slice('/api/ollama/'.length);
    return handleOllamaProxy(req, res, subPath);
  }

  if (req.method === 'GET' || req.method === 'HEAD') {
    return serveStaticFile(req, res);
  }

  res.writeHead(405);
  res.end('Method Not Allowed');
});

server.listen(PORT, HOST, () => {
  console.log(`MindMesh Creative Studio running locally at http://${HOST}:${PORT}`);
  console.log('Default AI Mode: Demo Mode (zero installation required). Optional Local AI: Ollama on localhost:11434.');
});
