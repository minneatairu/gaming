export const palettes = {
  mixed: { centers: ['♡', '♥', '☾', '☽', '✿', '✩', '☆', '✧'], frames: [['˚₊ ', ' ₊˚'], ['꒰ა ', ' ໒꒱'], ['⋆｡ ', ' ｡⋆']], trails: ['˚ · ₊', '◦ ˚ ‧', '₊ · ˚'] },
  delighted: { centers: ['✩', '☆', '✧'], frames: [['˚₊‧꒰ა ', ' ໒꒱‧₊˚'], ['⋆｡° ', ' °｡⋆'], ['✧･ﾟ ', ' ﾟ･✧']], trails: ['˚ ⋆ ˚', '₊˚ ✧ ˚₊'] },
  love: { centers: ['♡', '♥', '♡ ♥ ♡'], frames: [['꒰ა ', ' ໒꒱'], ['˚₊ ♡ ', ' ♡ ₊˚'], ['୨୧ ', ' ୨୧']], trails: ['♡ ˚ ♡', '˚₊ ♡ ₊˚', '♡ · ♥ · ♡'] },
  moonlit: { centers: ['☾', '☽', '☾ ◦ ☽'], frames: [['⋆｡˚ ', ' ˚｡⋆'], ['☾ ', ' ☽'], ['˚₊ ✧ ', ' ✧ ₊˚']], trails: ['· ☾ ·', '☽ ˚ ✩ ˚ ☾', '˚ ◦ ˚'] },
  floral: { centers: ['✿'], frames: [['˚₊ ', ' ₊˚'], ['✿ ', ' ✿'], ['♡ ', ' ♡']], trails: ['✿ · ✿', '˚ ✿ ˚', '♡ · ✿ · ♡'] },
  rainy: { centers: ['☂', '☔', '💧'], frames: [['˚ ', ' ˚'], ['· ', ' ·'], ['◦ ', ' ◦']], trails: ['💧 · 💧', '˚ ☂ · 💧', '◦ 💧 ◦'] },
  curious: { centers: ['◌', '◇', '∘'], frames: [['˚ ', ' ˚'], ['∘ ', ' ∘'], ['₊ ', ' ₊']], trails: ['· ◦ ·', '◌ · ◌'] },
  // No excited stars or hearts for distracted Cupids.
  distracted: { centers: ['﹏', '〰', '⋯'], frames: [['· ', ' ·'], ['◌ ', ' ◌'], ['∘ ', ' ∘']], trails: ['· · ·', '◦   ◦'] }
};
// Force text presentation for symbols that can otherwise become coloured emoji.
const asTextSymbols = value => value.replace(/[♥☾☽☂☔💧☀☁❄⚡]/gu, '$&\uFE0E');
const pick = list => list[Math.floor(Math.random() * list.length)];
export function generateCupidReaction(mood = 'mixed', style = 'wavy', length = 'varied', chosenCenters = null) {
  const selected = mood === 'random' ? pick(Object.keys(palettes)) : mood;
  const palette = palettes[selected];
  if (!palette) throw new Error('Unknown Cupid mood: ' + mood);
  const chosenLength = length === 'varied' ? pick(['short', 'short', 'short', 'medium', 'medium', 'long']) : length;
  const count = typeof chosenLength === 'number' ? chosenLength : chosenLength === 'short' ? 5 : chosenLength === 'medium' ? 7 : 9;
  const mixedGroups = [['♡', '♥'], ['☾', '☽'], ['✿'], ['✩', '☆', '✧']];
  const centers = chosenCenters ? [...chosenCenters] : selected === 'mixed'
    ? Array.from({ length: count }, (_, index) => pick(mixedGroups[index % mixedGroups.length]))
    : Array.from({ length: count }, () => pick(palette.centers).split(' ')[0]);
  for (let i = centers.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [centers[i], centers[j]] = [centers[j], centers[i]];
  }
  const accents = selected === 'distracted' ? ['·', '◦', '∘'] : ['˚', '·', '₊', '◦', '‧'];
  const gap = () => style === 'compact' ? ' ' : pick([' ', '  ']);
  let symbols = centers.map((symbol, index) => {
    if (index === centers.length - 1) return symbol;
    const decoration = style !== 'compact' && Math.random() < .4 ? pick(accents) + gap() : '';
    return symbol + gap() + decoration;
  }).join('');
  if (style === 'sprawling') {
    const frame = pick(palette.frames);
    symbols = frame[0] + symbols + frame[1] + '  ' + pick(palette.trails);
  }
  return { centers, mood: selected, style, length: chosenLength, phase: Math.random() * Math.PI * 2, symbols: asTextSymbols(symbols) };
}
