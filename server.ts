import { app } from './server/app.js';
import express from 'express';
import path from 'node:path';
import { createServer as createViteServer } from 'vite';
const PORT = Number(process.env.PORT || 3000);
async function startServer() {
  if (process.env.NODE_ENV !== 'production' && !process.argv.includes('--production')) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(path.join(distPath, 'client')));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'client', 'index.html'));
    });
  }

  app.listen(PORT, process.env.HOST || '0.0.0.0', () => {
    console.log(`FitAI Server running on http://localhost:${PORT}`);
  });
}

if (process.env.NODE_ENV !== 'test') startServer();
export { app };
