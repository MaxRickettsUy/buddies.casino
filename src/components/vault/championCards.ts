import buck from './buck.jpg';
import chuggo from './chuggo.jpg';
import { VAULT_BY_ID } from '../../../shared/vault.ts';

const series = {
  run: VAULT_BY_ID.chuggo.run, price: '$' + VAULT_BY_ID.chuggo.price.toLocaleString('en-US'), editionView: 'Grade',
  views: ['Front','Holo','Art','Grade','Back'],
} as const;

// Keep Chuggo's original ?item=card link. The roster number is independent
// of the order in which the champions enter the Vault.
export const championCards = {
  card: {
    ...series, name: 'Chuggo', file: 'chuggo', year: '2021', roster: '007', art: chuggo,
    alt: 'Chuggo sits beside his unicycle, resting an arm on a planted shovel as rain falls over a distant circus',
    // Keep the wheel hub just beyond the left edge.
    placement: [-1,-56,980,1372],
  },
  buck: {
    ...series, name: 'Buck', file: 'buck', year: '2018', roster: '004', art: buck,
    alt: 'Buck carries a shovel across his shoulder in a golden field, the horizon reflected in his sunglasses',
    placement: [21,-25,958,1341],
  },
} as const;

export type ChampionCard = typeof championCards[keyof typeof championCards];
