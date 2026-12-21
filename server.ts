import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

const app = express();
app.disable('x-powered-by');
app.use(express.json({ limit: '128kb' }));

// Health check & ready-to-extend bridge contract stub
app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    app: 'PiDeck',
    mode: 'demo-local',
    apiVersion: 'v1',
    timestamp: new Date().toISOString(),
  });
});

async function start() {
  if (!IS_PROD) {
    const disableHmr = process.env.DISABLE_HMR === 'true' || Boolean(process.env.K_SERVICE);
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: disableHmr
        ? {
            middlewareMode: true,
            hmr: false,
            ws: false as const,
            watch: null,
          }
        : {
            middlewareMode: true,
            hmr: true,
            watch: {},
          },
      appType: 'spa',
    });
    app.use(async (req, res, next) => {
      if (disableHmr && req.path === '/@vite/client') {
        try {
          const result = await vite.transformRequest('/@vite/client');
          if (result?.code) {
            const patched = result.code
              .replace(
                'transport.connect(createHMRHandler(handleMessage));',
                '/* HMR WebSocket disabled in preview environment */'
              )
              .replace(
                'else throw new SendBeforeConnectError("send was called before connect");',
                'else return;'
              );
            res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
            res.setHeader('Cache-Control', 'no-cache');
            res.end(patched);
            return;
          }
        } catch {
          // Fall through to default Vite middleware on error
        }
      }
      next();
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`PiDeck server running on http://0.0.0.0:${PORT}`);
  });
}

start();
