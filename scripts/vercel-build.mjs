import { spawnSync } from 'node:child_process';
import { buildSteps } from './build-steps.mjs';

// Binários locais executados via node: funciona no Windows e na Vercel.
const bins = {
  prisma: 'node_modules/prisma/build/index.js',
  next: 'node_modules/next/dist/bin/next',
};

for (const [pacote, ...args] of buildSteps(process.env)) {
  console.log(`> ${pacote} ${args.join(' ')}`);
  const r = spawnSync(process.execPath, [bins[pacote], ...args], { stdio: 'inherit' });
  if (r.status !== 0) process.exit(r.status ?? 1);
}
