import { createServer } from 'node:http';
import { createApp } from './app.js';
import { db } from './db.js';
import { seedCatalogue } from './seed.js';

const dev = process.argv.includes('--dev');
const port = Number(process.env.PORT) || 3000;

await seedCatalogue();

const app = createApp({ dev });
const server = createServer(app);

if (dev) {
  const { createServer: createVite } = await import('vite');
  const vite = await createVite({ server: { middlewareMode: true, hmr: { server } }, appType: 'spa' });
  app.use(vite.middlewares);
}

// The dev server exposes source files, so it only answers this computer.
server.listen(port, dev ? 'localhost' : undefined, () => console.log(`AURA is running at http://localhost:${port}`));

for (const signal of ['SIGTERM', 'SIGINT']) {
  process.on(signal, () => {
    server.close(() => {
      db.close();
      process.exit(0);
    });
    server.closeIdleConnections();
    setTimeout(() => process.exit(0), 5000).unref();
  });
}
