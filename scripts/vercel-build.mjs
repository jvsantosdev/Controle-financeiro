import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { buildSteps } from './build-steps.mjs';

// Binários locais executados via node (funciona no Windows e na Vercel), resolvidos a partir deste script e não do cwd.
const bins = {
  prisma: fileURLToPath(new URL('../node_modules/prisma/build/index.js', import.meta.url)),
  next: fileURLToPath(new URL('../node_modules/next/dist/bin/next', import.meta.url)),
};

for (const [pacote, ...args] of buildSteps(process.env)) {
  console.log(`> ${pacote} ${args.join(' ')}`);
  const r = spawnSync(process.execPath, [bins[pacote], ...args], { stdio: 'inherit' });
  if (r.error) console.error(r.error);
  if (r.status !== 0) process.exit(r.status ?? 1);
}
