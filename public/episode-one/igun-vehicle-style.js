export const IGUN_BUS_RED = '#8C2F27';
export const IGUN_PLATE_ASPECT = 2.5;
// Screw centres, as fractions across and down the plate.
export const IGUN_PLATE_SCREWS = [[0.06, 0.16], [0.94, 0.16], [0.06, 0.84], [0.94, 0.84]];

export function drawIgunPlate(number) {
  const artwork = document.createElement('canvas');
  artwork.width = 256;
  artwork.height = 128;
  const ctx = artwork.getContext('2d');
  const plateHeight = artwork.width / IGUN_PLATE_ASPECT;
  // Keep a power-of-two texture for mipmaps, but draw in the plate's proportions.
  ctx.scale(1, artwork.height / plateHeight);
  ctx.beginPath();
  ctx.roundRect(2, 2, 252, plateHeight - 4, 9);
  const enamel = ctx.createLinearGradient(0, 0, 0, plateHeight);
  enamel.addColorStop(0, '#e4d5b4');
  enamel.addColorStop(0.55, '#ddcb9f');
  enamel.addColorStop(1, '#b9a47e');
  ctx.fillStyle = enamel;
  ctx.fill();

  ctx.save();
  ctx.clip();
  for (const [x, y, radius] of [[17, 13, 23], [235, 14, 28], [23, plateHeight - 13, 27], [236, plateHeight - 10, 28]]) {
    const stain = ctx.createRadialGradient(x, y, 0, x, y, radius);
    stain.addColorStop(0, 'rgba(93, 65, 36, 0.34)');
    stain.addColorStop(1, 'rgba(93, 65, 36, 0)');
    ctx.fillStyle = stain;
    ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
  }
  ctx.fillStyle = 'rgba(84, 61, 40, 0.18)';
  for (let i = 0; i < 150; i++) {
    const x = (i * 97 + 13) % 256;
    const y = (i * 43 + 11) % Math.floor(plateHeight);
    ctx.fillRect(x, y, 1 + i % 3, 1);
  }
  ctx.restore();

  ctx.strokeStyle = '#8d7b5f';
  ctx.lineWidth = 3;
  ctx.stroke();

  // Sun-bleached paint rather than fresh black.
  ctx.fillStyle = '#76705f';
  ctx.textAlign = 'center';
  ctx.font = '800 26px "Stick No Bills", "Arial Narrow", sans-serif';
  ctx.fillText('IGÙN STREET', 128, 30);

  ctx.font = '800 50px "Stick No Bills", "Arial Narrow", sans-serif';
  ctx.textAlign = 'left';
  const glyphs = Array.from(number, glyph => ({ glyph, width: ctx.measureText(glyph).width }));
  const idWidth = 176;
  const tracking = (idWidth - glyphs.reduce((total, glyph) => total + glyph.width, 0)) / (glyphs.length - 1);
  let x = (artwork.width - idWidth) / 2;
  for (const { glyph, width } of glyphs) {
    ctx.fillStyle = 'rgba(255, 246, 219, 0.55)';
    ctx.fillText(glyph, x + 1, 82);
    ctx.fillStyle = '#5f6378';
    ctx.fillText(glyph, x, 80);
    x += width + tracking;
  }
  // Chips and rubbed patches where the enamel shows through the lettering.
  ctx.fillStyle = 'rgba(221, 203, 159, 0.6)';
  for (let i = 0; i < 90; i++) {
    ctx.fillRect(30 + (i * 71 + 5) % 196, 12 + (i * 37 + 3) % 74, 1 + i % 4, 1 + i % 2);
  }
  for (const [u, v] of IGUN_PLATE_SCREWS) {
    const x = u * artwork.width, y = v * plateHeight;
    // Rust weeping down from the hole, the shade round the head, then the head itself.
    const weep = ctx.createLinearGradient(0, y, 0, y + 20);
    weep.addColorStop(0, 'rgba(122, 62, 28, 0.6)');
    weep.addColorStop(1, 'rgba(122, 62, 28, 0)');
    ctx.fillStyle = weep;
    ctx.fillRect(x - 3, y, 6, Math.min(20, plateHeight - 4 - y));
    for (const [radius, color] of [[7.5, 'rgba(52, 36, 22, 0.45)'], [5.4, '#7b7e7c']]) {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(x, y, radius, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  return artwork;
}
