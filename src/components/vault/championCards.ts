import alexsama from './alexsama.jpg';
import buck from './buck.jpg';
import chuggo from './chuggo.jpg';
import wagie from './wagie.jpg';
import { VAULT_BY_ID } from '../../../shared/vault.ts';

function series(id: 'chuggo' | 'buck' | 'alexsama' | 'wagie') {
  const { shortName, run, price, alt } = VAULT_BY_ID[id];
  return {
    name: shortName, file: id, run, price: '$' + price.toLocaleString('en-US'), alt,
    foil: 'rainbow', editionView: 'Grade', views: ['Front','Holo','Art','Grade','Back'],
  } as const;
}

// Keep Chuggo's original ?item=card link. The roster number is independent
// of the order in which the champions enter the Vault.
export const championCards = {
  card: {
    ...series('chuggo'), year: '2021', roster: '007', art: chuggo,
    // Keep the wheel hub just beyond the left edge.
    placement: [-1,-56,980,1372],
  },
  buck: {
    ...series('buck'), year: '2018', roster: '004', art: buck,
    placement: [21,-25,958,1341],
  },
  alexsama: {
    ...series('alexsama'), year: '2017', roster: '001', art: alexsama, foil: 'ice',
    placement: [21,-25,958,1341],
  },
  wagie: {
    ...series('wagie'), year: '2016', roster: '018', art: wagie,
    placement: [21,8,958,1341],
  },
} as const;

export type ChampionCard = typeof championCards[keyof typeof championCards];
