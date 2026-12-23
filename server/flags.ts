/**
 * Switches read from the environment as the server starts.
 *
 * VAULT_ENABLED opens the Vault (docs/vault.md). Unset, it's shut in production, staging included,
 * and open in development. Anything but 1, true, on or yes keeps it shut, so a typo can't open it.
 */
export function vaultEnabled(env: NodeJS.ProcessEnv = process.env): boolean {
  const v = env.VAULT_ENABLED?.trim().toLowerCase();
  if (!v) return env.NODE_ENV !== 'production';
  return ['1', 'true', 'on', 'yes'].includes(v);
}

/**
 * TEST_TOOLS turns on the buttons for resetting your own balance, stats and collection
 * (docs/server.md), for staging. Unset, they're off in production builds, staging included, and on
 * in development. They hand out money, so Railway's production environment and branch never get
 * them, whatever the variable says.
 */
export function testTools(env: NodeJS.ProcessEnv = process.env): boolean {
  const live = [env.RAILWAY_ENVIRONMENT_NAME, env.RAILWAY_GIT_BRANCH].some((v) => v?.trim().toLowerCase() === 'production');
  if (live) return false;
  const v = env.TEST_TOOLS?.trim().toLowerCase();
  if (!v) return env.NODE_ENV !== 'production';
  return ['1', 'true', 'on', 'yes'].includes(v);
}

/** Tells the page what's switched on, in the HTML itself so it's right from the first paint (src/flags.ts). */
export function withFlags(html: string, flags: { vault: boolean; testTools: boolean }) {
  const metas = [flags.vault && 'vault', flags.testTools && 'test-tools'].filter(Boolean).map((name) => `  <meta name="${name}" content="on" />\n`);
  return metas.length ? html.replace('</head>', `${metas.join('')}  </head>`) : html;
}
