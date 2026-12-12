import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createSimulatorHandler } from './routes/simulatorRoutes.js';
import { defaultSimulationStore } from './services/simulationStore.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const FRONTEND_DIR = path.resolve(__dirname, '../../frontend');

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
};

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let totalBytes = 0;

    req.on('data', (chunk) => {
      totalBytes += chunk.length;
      if (totalBytes > 1024 * 1024) {
        const err = new Error('Payload too large.');
        err.statusCode = 413;
        reject(err);
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });

    req.on('end', () => {
      if (chunks.length === 0) {
        resolve({});
        return;
      }
      try {
        const text = Buffer.concat(chunks).toString('utf-8');
        resolve(text.trim() ? JSON.parse(text) : {});
      } catch {
        const err = new Error('Invalid JSON request body.');
        err.statusCode = 400;
        reject(err);
      }
    });

    req.on('error', reject);
  });
}

async function serveStaticFile(pathname, res) {
  const relPath = pathname === '/' ? 'index.html' : pathname.replace(/^\/+/, '');
  const resolved = path.resolve(FRONTEND_DIR, relPath);
  if (!resolved.startsWith(FRONTEND_DIR)) {
    res.writeHead(403, { 'Content-Type': 'text/plain' });
    res.end('Forbidden');
    return;
  }

  try {
    const data = await fs.readFile(resolved);
    const ext = path.extname(resolved).toLowerCase();
    res.writeHead(200, { 'Content-Type': MIME_TYPES[ext] || 'application/octet-stream' });
    res.end(data);
  } catch {
    res.writeHead(404, { 'Content-Type': 'text/plain' });
    res.end('Not Found');
  }
}

export function createApp({ simulationStore = defaultSimulationStore } = {}) {
  const handleSimulator = createSimulatorHandler(simulationStore);

  return http.createServer(async (req, res) => {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, DELETE, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

    if (req.method === 'OPTIONS') {
      res.writeHead(204);
      res.end();
      return;
    }

    const url = new URL(req.url || '/', 'http://localhost');
    const pathname = url.pathname;
    const method = (req.method || 'GET').toUpperCase();

    const sendJson = (status, data) => {
      res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify(data));
    };

    try {
      if (method === 'GET' && pathname === '/api/health') {
        sendJson(200, { status: 'ok', service: 'sanchaya-smart-member4-api' });
        return;
      }

      if (pathname.startsWith('/api/simulator')) {
        const body = method === 'POST' ? await readJsonBody(req) : {};
        const subPath = pathname.slice('/api/simulator'.length) || '/';
        const handled = await handleSimulator(method, subPath, body, sendJson);
        if (handled) return;
        sendJson(404, { error: 'Simulator endpoint not found.' });
        return;
      }

      await serveStaticFile(pathname, res);
    } catch (err) {
      const status = err.statusCode || 500;
      sendJson(status, {
        error: err.message || 'Internal Server Error',
        ...(err.details ? { details: err.details } : {}),
      });
    }
  });
}
