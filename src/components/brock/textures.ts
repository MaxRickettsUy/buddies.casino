import * as THREE from 'three';

/** The mine's painted surfaces, drawn on canvases here so there's nothing to download. */

function paint(width: number, height: number, draw: (g: CanvasRenderingContext2D, random: () => number) => void) {
  const c = document.createElement('canvas');
  c.width = width;
  c.height = height;
  let s = 11;
  draw(c.getContext('2d')!, () => ((s = (s * 16807) % 2147483647) / 2147483647));
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

/** Orange earth with stones in it. One tile is 3 across in the mine, and meets itself at the edges. */
export function earthTexture() {
  const size = 1024;
  const t = paint(size, size, (g, random) => {
    g.fillStyle = '#c96a22';
    g.fillRect(0, 0, size, size);
    /** Draws something wherever it shows, wrapping round the edges. */
    const wrap = (x: number, y: number, r: number, draw: (x: number, y: number) => void) => {
      for (const dx of [-size, 0, size]) for (const dy of [-size, 0, size]) if (x + dx > -r && x + dx < size + r && y + dy > -r && y + dy < size + r) draw(x + dx, y + dy);
    };
    for (let i = 0; i < 260; i++) {
      const r = 20 + random() * 70;
      g.fillStyle = ['#b85a18', '#d97a2c', '#e08a38', '#a84f14'][i % 4] + '55';
      wrap(random() * size, random() * size, r, (x, y) => { g.beginPath(); g.ellipse(x, y, r, r * 0.6, i, 0, 7); g.fill(); });
    }
    for (let i = 0; i < 74; i++) {
      const [r, turn, squash] = [14 + random() ** 2 * 62, random() * 0.8 - 0.4, 0.55 + random() * 0.3];
      const [body, shine, edge] = [['#f2b968', '#ffdc9c', '#7c3a0e'], ['#e79a4a', '#ffc987', '#7c3a0e'], ['#a9561d', '#d07e3c', '#5f2a08']][i % 3];
      wrap(random() * size, random() * size, r + 8, (x, y) => {
        g.save();
        g.translate(x, y);
        g.rotate(turn);
        g.fillStyle = edge;
        g.beginPath(); g.ellipse(2, 5, r + 4, r * squash + 5, 0, 0, 7); g.fill();
        g.fillStyle = body;
        g.beginPath(); g.ellipse(0, 0, r, r * squash, 0, 0, 7); g.fill();
        g.fillStyle = shine;
        g.beginPath(); g.ellipse(-r * 0.22, -r * squash * 0.34, r * 0.55, r * squash * 0.36, 0, 0, 7); g.fill();
        g.restore();
      });
    }
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(1 / 3, 1 / 3);
  return t;
}

/** Light getting through the rock: thicker towards the diamonds. */
export const crackTexture = () =>
  paint(512, 512, (g, random) => {
    g.fillStyle = '#000';
    g.fillRect(0, 0, 512, 512);
    g.lineCap = 'round';
    const crack = (x: number, y: number, a: number, w: number, n: number) => {
      for (let i = 0; i < n && w > 0.6; i++) {
        const [nx, ny] = [x + Math.cos(a) * 30, y + Math.sin(a) * 30];
        for (const [width, colour] of [[w * 4, 'rgba(40,140,255,.18)'], [w * 2, 'rgba(90,210,255,.5)'], [w, '#fff']] as const) {
          g.strokeStyle = colour;
          g.lineWidth = width;
          g.beginPath(); g.moveTo(x, y); g.lineTo(nx, ny); g.stroke();
        }
        if (random() < 0.3) crack(nx, ny, a + (random() < 0.5 ? 0.9 : -0.9), w * 0.6, 5);
        [x, y, w] = [nx, ny, w * 0.88];
        a += (random() - 0.5) * 1.1;
      }
    };
    for (let i = 0; i < 9; i++) crack(530, 30 + i * 57, Math.PI + (random() - 0.5) * 0.7, 5 + random() * 5, 15);
  });

/** A four-pointed glint. */
export const glintTexture = () =>
  paint(128, 128, (g) => {
    g.translate(64, 64);
    const soft = g.createRadialGradient(0, 0, 0, 0, 0, 34);
    soft.addColorStop(0, '#ffffff');
    soft.addColorStop(0.3, 'rgba(160,240,255,.5)');
    soft.addColorStop(1, 'rgba(120,220,255,0)');
    g.fillStyle = soft;
    g.fillRect(-64, -64, 128, 128);
    g.fillStyle = '#fff';
    for (let i = 0; i < 4; i++) {
      g.rotate(Math.PI / 2);
      g.beginPath(); g.moveTo(0, -62); g.quadraticCurveTo(3, -7, 9, 0); g.lineTo(-9, 0); g.quadraticCurveTo(-3, -7, 0, -62); g.fill();
    }
  });
