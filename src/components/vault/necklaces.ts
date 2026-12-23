import type { VaultItemId } from '../../../shared/vault.ts';

/** The Vault's necklaces: the angles to see each from, and its scene, fetched when it's opened. */
export const necklaces = {
  'shovel-chain': {
    views: ['Front','Chain','Pendant','Clasp','Back'],
    scene: () => import('./shovelChainScene.ts').then(m => m.shovelChainScene),
  },
  'trough-chain': {
    views: ['Front','Chain','Trough','Clasp','Back'],
    scene: () => import('./troughChainScene.ts').then(m => m.troughChainScene),
  },
  'fizzball-chain': {
    views: ['Front','Chain','Fizzball','Clasp','Back'],
    scene: () => import('./fizzballChainScene.ts').then(m => m.fizzballChainScene),
  },
} as const satisfies Partial<Record<VaultItemId, unknown>>;

export type NecklaceId = keyof typeof necklaces;
export const isNecklace = (id: string): id is NecklaceId => Object.hasOwn(necklaces,id);
