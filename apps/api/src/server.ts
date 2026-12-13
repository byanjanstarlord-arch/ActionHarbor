import { bootstrap } from './bootstrap.js';
import { createApp } from './app.js';
const { env, db, pool, runtime } = await bootstrap();
const app = createApp(db, runtime, env.WEB_ORIGIN);
const server = app.listen(env.PORT, () =>
  process.stdout.write(`ActionHarbor API: http://localhost:${env.PORT}/api/v1\n`),
);
let working = false;
const tick = async () => {
  if (working) return;
  working = true;
  try {
    await runtime.recover();
  } catch {
    process.stderr.write('Workflow recovery unavailable; will retry.\n');
  } finally {
    working = false;
  }
};
const timer = setInterval(() => void tick(), 10000);
void tick();
for (const signal of ['SIGINT', 'SIGTERM'])
  process.on(signal, () => {
    clearInterval(timer);
    server.close(() => {
      void pool.end().then(() => process.exit(0));
    });
  });
