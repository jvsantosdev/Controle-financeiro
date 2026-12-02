// Passos do build. A migração só roda no deploy de produção da Vercel:
// previews e builds locais nunca tocam no banco.
export function buildSteps(env) {
  const steps = [['prisma', 'generate']];
  if (env.VERCEL_ENV === 'production') steps.push(['prisma', 'migrate', 'deploy']);
  steps.push(['next', 'build', '--webpack']);
  return steps;
}
