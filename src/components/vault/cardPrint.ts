import * as T from 'three';
import type { ChampionCard } from './championCards.ts';

type Ink = CanvasRenderingContext2D;

function print(w: number, h: number, paint: (c: Ink) => void) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const c = canvas.getContext('2d')!;
  c.lineJoin = 'round';
  c.textBaseline = 'middle';
  paint(c);
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 8;
  return map;
}

function spectrum(c: Ink, length: number, foil: ChampionCard['foil'] = 'rainbow') {
  const g = c.createLinearGradient(0, 0, length, length * .6);
  const colors = foil === 'ice'
    ? ['#7993af','#faffff','#87d5ff','#bcc8d6','#ffffff','#79bcef','#dfe9f4','#f4ffff','#8da6be']
    : ['#a7c9ed','#fff','#e2bafe','#94f6ff','#fffbdc','#f7b9cb','#bbcdf9','#ebffff','#cebbf9'];
  colors.forEach((color, i) => g.addColorStop(i/(colors.length-1), color));
  return g;
}

function frame(c: Ink, foil: ChampionCard['foil']) {
  c.fillStyle = spectrum(c, 1340, foil);
  c.fillRect(0,0,1000,1400);
  c.beginPath();
  c.roundRect(21,21,958,1358,39);
  c.strokeStyle = '#161937';
  c.lineWidth = 6;
  c.stroke();
  c.clip();
}

export function cardFace(card: ChampionCard, art: HTMLImageElement) {
  return print(1000,1400,c => {
    frame(c, card.foil);
    c.fillStyle = '#100e1c';
    c.fillRect(21,21,958,1358);
    const [x,y,width,height] = card.placement;
    c.drawImage(art,x,y,width,height);

    c.save();
    c.font = 'bold 78px "Helvetica Neue", Arial, sans-serif';
    c.letterSpacing = '-2px';
    c.lineWidth = 10;
    c.strokeStyle = '#fafaff';
    c.strokeText(card.name,64,88);
    c.fillStyle = '#181a29';
    c.fillText(card.name,64,88);
    c.restore();

    const shadow = c.createLinearGradient(0,1275,0,1316);
    shadow.addColorStop(0,'#100e1c00');
    shadow.addColorStop(1,'#100e1c');
    c.fillStyle = shadow;
    c.fillRect(21,1270,958,110);
    c.font = 'bold 29px Arial, sans-serif';
    c.fillStyle = '#fff2cf';
    c.fillText('SHOVELTOSS',62,1341);
    c.textAlign = 'right';
    c.fillText(card.roster+' / 020   ✦   1ST EDITION',938,1341);
  });
}

export function cardBack(art: HTMLImageElement, foil: ChampionCard['foil']) {
  return print(1000,1400,c => {
    frame(c, foil);
    c.drawImage(art,21,21,958,1358);
  });
}

// The roster number belongs to the character. The serial belongs to the slab.
export function gradingLabel(card: ChampionCard, edition: number, reverse = false) {
  const {year,roster,run} = card;
  const name = card.name.toUpperCase();
  const series = year.slice(-2) + roster;
  const number = String(edition).padStart(2,'0');
  return print(1440,400,c => {
    c.fillStyle = '#d22f3b';
    c.fillRect(0,0,1440,400);
    c.fillStyle = '#f9f9f5';
    c.fillRect(28,28,1384,344);
    c.fillStyle = '#151a29';
    c.font = 'bold 60px Arial';
    c.fillText(reverse ? 'VAULT GRADING' : year+' SHOVELTOSS',65,85);
    c.font = 'bold 68px Arial';
    c.fillText(reverse ? 'CHAMPION SERIES' : name,65,165);
    c.font = 'bold 50px Arial';
    c.fillText(reverse ? name+'   •   '+roster+' / 020' : '1ST EDITION   •   HOLO',65,240);
    c.textAlign = 'right';
    c.font = 'bold 54px Arial';
    c.fillText(reverse ? 'EDITION' : '#'+roster,1373,83);
    c.font = 'bold 50px Arial';
    c.fillText(reverse ? 'NO. '+number+' OF '+run : 'GEM MINT',1373,155);
    c.font = 'bold 91px Arial';
    c.fillText(reverse ? '10 / 10' : '10',1373,243);
    c.font = 'bold 43px monospace';
    c.fillText('VG-'+series+'-'+number,1373,332);
    // Decorative bars derived from the printed serial.
    let x=67;
    for (const digit of series+number) {
      const value = Number(digit);
      for (let bit=0; bit<4; bit++) {
        c.fillRect(x,290,(value >> bit) & 1 ? 13 : 6,58);
        x += 19;
      }
    }
    c.fillStyle = spectrum(c,1000);
    c.fillRect(620,284,209,116);
    c.textAlign = 'center';
    c.fillStyle = '#162c61';
    c.font = 'italic 900 66px Arial';
    c.fillText('VG',724,334);
    c.font = 'bold 18px Arial';
    c.fillText('VAULT GRADING',724,379);
  });
}
