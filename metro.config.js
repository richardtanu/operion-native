const http = require('http');
const { getDefaultConfig } = require('expo/metro-config');
const { withNativeWind } = require('nativewind/metro');

const config = withNativeWind(getDefaultConfig(__dirname), { input: './global.css' });

// Phone testing through one tunnel (tunnel.cmd sets OPERION_BACKEND_PROXY):
// Metro passes /api/... to the backend (without "/api") and /uploads-local...
// (photo links) as they are, so the phone reaches the backend on the same
// public address as the app. Unset, Metro behaves as usual.
const backend = process.env.OPERION_BACKEND_PROXY;
if (backend) {
  const target = new URL(backend);
  const previous = config.server?.enhanceMiddleware;
  config.server = {
    ...config.server,
    enhanceMiddleware: (middleware, server) => {
      const next = previous ? previous(middleware, server) : middleware;
      return (req, res, fallthrough) => {
        const isApi = req.url === '/api' || req.url.startsWith('/api/');
        const isFile = req.url.startsWith('/uploads-local');
        if (!isApi && !isFile) return next(req, res, fallthrough);
        proxyToBackend(req, res, target, isApi ? req.url.slice(4) || '/' : req.url);
      };
    },
  };
}

function proxyToBackend(req, res, target, path) {
  // The address the phone used. The backend builds photo and upload links
  // from the Host it receives; it sees plain http from here, so links to a
  // tunnel (https, no port) are turned back into https on the way out.
  const publicHost = req.headers['x-forwarded-host'] || req.headers.host || '';
  const secure = req.headers['x-forwarded-proto'] === 'https' || !/:\d+$/.test(publicHost);

  const upstream = http.request(
    {
      hostname: target.hostname,
      port: target.port,
      method: req.method,
      path,
      headers: { ...req.headers, host: publicHost },
    },
    (answer) => {
      const type = String(answer.headers['content-type'] || '');
      if (!secure || !type.includes('json')) {
        res.writeHead(answer.statusCode || 502, answer.headers);
        answer.pipe(res);
        return;
      }
      const chunks = [];
      answer.on('data', (c) => chunks.push(c));
      answer.on('end', () => {
        const body = Buffer.from(Buffer.concat(chunks).toString('utf8').split(`http://${publicHost}/`).join(`https://${publicHost}/`), 'utf8');
        const headers = { ...answer.headers, 'content-length': String(body.length) };
        delete headers['transfer-encoding'];
        res.writeHead(answer.statusCode || 502, headers);
        res.end(body);
      });
    },
  );
  upstream.on('error', () => {
    if (!res.headersSent) res.writeHead(502, { 'content-type': 'application/json' });
    res.end(JSON.stringify({ error: 'The backend is not running on the laptop (localhost:8080).' }));
  });
  req.pipe(upstream);
}

module.exports = config;
