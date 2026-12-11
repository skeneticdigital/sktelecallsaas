import http from 'http';
import { createApp } from './app';
import { connectDatabase } from './config/db';
import { env } from './config/env';
import { initSocketServer } from './sockets/socket';

async function bootstrap() {
  const app = createApp();
  const server = http.createServer(app);
  initSocketServer(server);

  server.listen(env.port, () => {
    console.log(`[Skenetic CallFlow] API listening on port ${env.port} (${env.nodeEnv})`);
  });

  // Connect to MongoDB without crashing the HTTP server if Atlas is slow or needs retry
  connectDatabase()
    .then(() => console.log('[DB] Connected and seeded successfully'))
    .catch((err) => {
      console.error('[DB] Initial MongoDB connection failed (will retry on requests):', err.message);
    });
}

bootstrap().catch((err) => {
  console.error('[FATAL] Failed to start Skenetic CallFlow backend:', err);
  process.exit(1);
});
