import { bootstrap } from './bootstrap.js';
const { pool, runtime } = await bootstrap();
let working = false;
const tick = async () => {
  if (working) return;
  working = true;
  try {
    await runtime.recover();
  } catch {
    process.stderr.write('Recovery failed; retrying next interval.\n');
  } finally {
    working = false;
  }
};
const timer = setInterval(() => void tick(), 10000);
await tick();
for (const signal of ['SIGINT', 'SIGTERM'])
  process.on(signal, () => {
    clearInterval(timer);
    void pool.end().then(() => process.exit(0));
  });
