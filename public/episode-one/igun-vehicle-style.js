export const IGUN_BUS_RED = '#8C2F27';
export const IGUN_PLATE_ASPECT = 2.5;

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

  ctx.fillStyle = '#232827';
  ctx.textAlign = 'center';
  ctx.font = '800 26px "Stick No Bills", "Arial Narrow", sans-serif';
  ctx.fillText('IGÙN STREET', 128, 30);

  ctx.font = '800 50px "Stick No Bills", "Arial Narrow", sans-serif';
  ctx.textAlign = 'left';
  const glyphs = Array.from(number, glyph => ({ glyph, width: ctx.measureText(glyph).width }));
  const idWidth = 210;
  const tracking = (idWidth - glyphs.reduce((total, glyph) => total + glyph.width, 0)) / (glyphs.length - 1);
  let x = (artwork.width - idWidth) / 2;
  for (const { glyph, width } of glyphs) {
    ctx.fillStyle = '#858986';
    ctx.fillText(glyph, x + 1, 82);
    ctx.fillStyle = '#1b1a39';
    ctx.fillText(glyph, x, 80);
    x += width + tracking;
  }
  ctx.fillStyle = '#848580';
  for (const x of [19, 237]) {
    for (const y of [10, plateHeight - 10]) {
      ctx.beginPath();
      ctx.arc(x, y, 2, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  return artwork;
}
