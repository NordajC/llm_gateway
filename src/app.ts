import Fastify from 'fastify';
import cors from '@fastify/cors';
import { env } from './config/env';
import { initRedis, closeRedis, initCache } from './lib/cache'; // <--- 1. Import the cache logic
import chatController from './controllers/chat';
import metricsController from './controllers/metrics';
import observabilityController from './controllers/observability';


const app = Fastify({
  logger: {
    level: 'info',
    transport: {
      target: 'pino-pretty',
    },
  },
  requestIdHeader: 'x-request-id',
  genReqId: () => crypto.randomUUID(),
});

app.register(cors, { origin: '*' });
app.register(chatController);
app.register(metricsController);
app.register(observabilityController);

app.get('/health', async (request, reply) => {
  return {
    status: 'ok',
    uptime: process.uptime(),
    timestamp: new Date().toISOString()
  };
});

const start = async () => {
  try {
    // 2. Connect to Redis BEFORE listening
    // This ensures we fail fast if the DB is down
    await initRedis();
    await initCache();

    // 3. Start Server
    await app.listen({ port: env.PORT, host: '0.0.0.0' });
    app.log.info(`🚀 Gateway running on http://localhost:${env.PORT}`);
  } catch (err) {
    app.log.error(err);
    process.exit(1);
  }
};

// 4. Graceful Shutdown
// If you press Ctrl+C, this runs to close the Redis connection cleanly
process.on('SIGINT', async () => {
  app.log.info('Shutting down...');
  await closeRedis();
  process.exit(0);
});

start();
