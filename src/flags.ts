/**
 * Whether the Vault is open, as the server put it in the page (server/flags.ts). Missing means shut.
 * This only decides what's shown: the server refuses purchases itself while it's shut.
 */
export const VAULT_OPEN = document.querySelector<HTMLMetaElement>('meta[name="vault"]')?.content === 'on';
