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

/** Tells the page the Vault is open, in the HTML itself so its door is right from the first paint (src/flags.ts). */
export const withFlags = (html: string, vault: boolean) =>
  vault ? html.replace('</head>', '  <meta name="vault" content="on" />\n  </head>') : html;
