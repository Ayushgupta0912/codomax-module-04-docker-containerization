const http = require('node:http');
const fs = require('node:fs/promises');
const path = require('node:path');
const { randomUUID } = require('node:crypto');

const PORT = Number.parseInt(process.env.PORT || '3000', 10);
const APP_NAME = process.env.APP_NAME || 'Codomax Docker Task Board';
const APP_ENV = process.env.APP_ENV || 'development';
const DATA_FILE = process.env.DATA_FILE || path.join(__dirname, 'data', 'tasks.json');
const PUBLIC_DIR = path.join(__dirname, 'public');
const MAX_BODY_BYTES = 16 * 1024;

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
};

function log(level, message, extra = {}) {
  console.log(JSON.stringify({ timestamp: new Date().toISOString(), level, message, ...extra }));
}

async function readTasks() {
  try {
    const raw = await fs.readFile(DATA_FILE, 'utf8');
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch (error) {
    if (error.code === 'ENOENT') return [];
    throw error;
  }
}

async function writeTasks(tasks) {
  await fs.mkdir(path.dirname(DATA_FILE), { recursive: true });
  const temporaryFile = `${DATA_FILE}.${process.pid}.tmp`;
  await fs.writeFile(temporaryFile, `${JSON.stringify(tasks, null, 2)}\n`, { mode: 0o600 });
  await fs.rename(temporaryFile, DATA_FILE);
}

function sendJson(response, statusCode, value) {
  const body = JSON.stringify(value);
  response.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(body),
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
  });
  response.end(body);
}

async function readJsonBody(request) {
  const chunks = [];
  let bytes = 0;
  for await (const chunk of request) {
    bytes += chunk.length;
    if (bytes > MAX_BODY_BYTES) {
      const error = new Error('Request body is too large.');
      error.statusCode = 413;
      throw error;
    }
    chunks.push(chunk);
  }
  if (bytes === 0) return {};
  try {
    return JSON.parse(Buffer.concat(chunks).toString('utf8'));
  } catch {
    const error = new Error('Request body must contain valid JSON.');
    error.statusCode = 400;
    throw error;
  }
}

async function serveStatic(response, pathname) {
  const allowedFiles = {
    '/': 'index.html',
    '/index.html': 'index.html',
    '/styles.css': 'styles.css',
    '/app.js': 'app.js',
  };
  const fileName = allowedFiles[pathname];
  if (!fileName) return false;
  const filePath = path.join(PUBLIC_DIR, fileName);
  try {
    const contents = await fs.readFile(filePath);
    response.writeHead(200, {
      'Content-Type': MIME_TYPES[path.extname(filePath)] || 'application/octet-stream',
      'Content-Length': contents.length,
      'Cache-Control': 'no-cache',
      'X-Content-Type-Options': 'nosniff',
      'Content-Security-Policy': "default-src 'self'; style-src 'self'; script-src 'self'; connect-src 'self'; base-uri 'none'; frame-ancestors 'none'",
      'Referrer-Policy': 'no-referrer',
    });
    response.end(contents);
    return true;
  } catch (error) {
    if (error.code === 'ENOENT') return false;
    throw error;
  }
}

const server = http.createServer(async (request, response) => {
  try {
    const url = new URL(request.url, `http://${request.headers.host || 'localhost'}`);
    const pathname = decodeURIComponent(url.pathname);

    if (request.method === 'GET' && pathname === '/health') {
      return sendJson(response, 200, { status: 'ok', app: APP_NAME, environment: APP_ENV });
    }

    if (request.method === 'GET' && pathname === '/api/tasks') {
      const tasks = await readTasks();
      return sendJson(response, 200, { app: APP_NAME, tasks });
    }

    if (request.method === 'POST' && pathname === '/api/tasks') {
      const body = await readJsonBody(request);
      const title = typeof body.title === 'string' ? body.title.trim() : '';
      if (!title || title.length > 120) {
        return sendJson(response, 400, { error: 'Task title must be between 1 and 120 characters.' });
      }
      const tasks = await readTasks();
      const task = { id: randomUUID(), title, completed: false, createdAt: new Date().toISOString() };
      tasks.unshift(task);
      await writeTasks(tasks);
      log('info', 'Task created', { taskId: task.id });
      return sendJson(response, 201, { task });
    }

    const taskMatch = pathname.match(/^\/api\/tasks\/([0-9a-f-]+)$/i);
    if (taskMatch && request.method === 'PATCH') {
      const body = await readJsonBody(request);
      const tasks = await readTasks();
      const task = tasks.find((item) => item.id === taskMatch[1]);
      if (!task) return sendJson(response, 404, { error: 'Task not found.' });
      task.completed = typeof body.completed === 'boolean' ? body.completed : !task.completed;
      await writeTasks(tasks);
      return sendJson(response, 200, { task });
    }

    if (taskMatch && request.method === 'DELETE') {
      const tasks = await readTasks();
      const remaining = tasks.filter((item) => item.id !== taskMatch[1]);
      if (remaining.length === tasks.length) return sendJson(response, 404, { error: 'Task not found.' });
      await writeTasks(remaining);
      return sendJson(response, 200, { deleted: true });
    }

    if (request.method === 'GET' && await serveStatic(response, pathname)) return;
    return sendJson(response, 404, { error: 'Not found.' });
  } catch (error) {
    log('error', 'Request failed', { message: error.message });
    if (!response.headersSent) sendJson(response, error.statusCode || 500, { error: error.statusCode ? error.message : 'Internal server error.' });
    else response.destroy();
  }
});

server.listen(PORT, '0.0.0.0', () => {
  log('info', `${APP_NAME} listening`, { port: PORT, environment: APP_ENV });
});

function shutdown(signal) {
  log('info', 'Shutdown requested', { signal });
  server.close(() => process.exit(0));
  setTimeout(() => process.exit(1), 10000).unref();
}
process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));
