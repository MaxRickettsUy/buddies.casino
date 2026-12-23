/**
 * Whether the Vault is open, as the server put it in the page (server/flags.ts). Missing means shut.
 * This only decides what's shown: the server refuses purchases itself while it's shut.
 */
export const VAULT_OPEN = on('vault');

/** Whether you can reset your own balance and stats here: in development, and on staging with TEST_TOOLS set. The server checks too. */
export const TEST_TOOLS = on('test-tools');

function on(name: string) {
  return document.querySelector<HTMLMetaElement>(`meta[name="${name}"]`)?.content === 'on';
}
