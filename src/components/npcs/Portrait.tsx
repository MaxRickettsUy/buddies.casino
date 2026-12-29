/** Every portrait there is, by file name. Made by scripts/npc-portraits.sh, and fetched only as each is shown. */
const PICTURES = import.meta.glob<string>('./*.jpg', { eager: true, query: '?url', import: 'default' });

/**
 * An NPC's picture along the right side of their card, fading into it on the left. A second "Gus"
 * ("Gus 3") shares his picture. People, and names with no picture yet, have none: it's what marks
 * an NPC, so nobody mistakes one for a friend.
 */
export function Portrait({ p }: { p: { name: string; npc: boolean } }) {
  const url = p.npc && PICTURES[`./${p.name.replace(/ \d+$/, '').toLowerCase()}.jpg`];
  return url ? <img class="npc-portrait" src={url} alt="House player" draggable={false} /> : null;
}
