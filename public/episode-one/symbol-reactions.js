import { generateCupidReaction } from './reaction-ribbons.js?v=shared-ribbons-20261009';
const pick = list => list[Math.floor(Math.random() * list.length)];
// A CUPID interpretation of positive feedback, rather than eBay's score milestones.
export function sellerStarReaction(feedbackPercentage) {
  if (typeof feedbackPercentage !== 'string' && typeof feedbackPercentage !== 'number') return null;
  const value = String(feedbackPercentage).trim().replace(/%$/, '').trim();
  if (!value) return null;
  const percentage = Number(value);
  if (!Number.isFinite(percentage) || percentage < 0 || percentage > 100) return null;
  const stars = percentage >= 99 ? 5 : percentage >= 97 ? 4 : percentage >= 95 ? 3 : percentage >= 90 ? 2 : 1;
  return {
    symbols: '★'.repeat(stars) + '☆'.repeat(5 - stars),
    style: 'compact', mood: 'seller-rating',
    accessibleLabel: `Seller: ${percentage}% positive feedback. CUPID interpretation: ${stars} out of 5 stars.`,
  };
}
export function weatherSymbols(code, isDay) {
  if ([0, 1].includes(code)) return [isDay ? '☀' : '☾'];
  if ([2, 3, 45, 48].includes(code)) return ['☁'];
  if ([51,53,55,56,57,61,63,65,66,67,80,81,82].includes(code)) return ['☂', '💧'];
  if ([71,73,75,77,85,86].includes(code)) return ['❄'];
  if ([95,96,99].includes(code)) return ['⚡', '💧'];
  return [];
}
export function generateSymbols(mood = 'mixed', strong = false, weather = []) {
  const count = strong ? pick([7, 9]) : pick([5, 5, 5, 7, 7, 9]);
  const symbols = generateCupidReaction(mood === 'excited' ? 'delighted' : mood, 'compact', count).centers;
  if (weather.length) symbols.splice(1, weather.length, ...weather);
  return symbols;
}
const shuffle = list => {
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
};
export function chooseVenusReactions(count) {
  const lengths = shuffle(Array.from({ length: Math.max(count, 4) }, (_, i) => [5, 7, 9, 6][i] ?? i + 6)).slice(0, count);
  const moods = shuffle(['love', 'moonlit', 'floral', 'delighted', 'curious', 'mixed']);
  const styles = shuffle(['wavy', 'sprawling', 'compact']);
  return lengths.map((length, index) => generateCupidReaction(moods[index % moods.length], styles[index % styles.length], length));
}
export function chooseVenusResponses(count) {
  return chooseVenusReactions(count).map(reaction => reaction.centers);
}
function glyphNode(symbol) {
  const span = document.createElement('span');
  if (symbol !== '☁' && symbol !== '💧') {
    span.textContent = symbol + '\uFE0E';
    return span;
  }
  const drop = symbol === '💧';
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', drop ? '0 0 20 28' : '0 0 32 24');
  svg.setAttribute('class', drop ? 'symbol-droplet' : 'symbol-cloud');
  const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  path.setAttribute('d', drop ? 'M10 2C8 6 3 12 3 18a7 7 0 0 0 14 0C17 12 12 6 10 2Z' : 'M8 20a6 6 0 0 1-1-11.92A9 9 0 0 1 24 8a6 6 0 1 1 1 12Z');
  path.setAttribute('fill', 'none'); path.setAttribute('stroke', '#000'); path.setAttribute('stroke-width', '1.7');
  path.setAttribute('stroke-linejoin', 'round'); svg.append(path); span.append(svg); return span;
}
export function createSymbolReactions({ schedule, allowed, canReact = () => true, onShow = () => {} }) {
  let revision = 0;
  const active = new Map();
  let spoken = 0, target = pick([3, 4]);
  let weather = [], weatherAt = 0, inFlight = false;
  async function refreshWeather() {
    if (inFlight || Date.now() - weatherAt < 1800000) return;
    inFlight = true;
    try {
      const response = await fetch('/api/benin-weather', { signal: AbortSignal.timeout(10000) });
      if (!response.ok) throw new Error('Weather unavailable');
      const data = await response.json();
      weather = weatherSymbols(data.code, data.isDay === true);
    } catch { weather = []; }
    finally { weatherAt = Date.now(); inFlight = false; }
  }
  function clear() { revision++; active.forEach(node => node.remove()); active.clear(); }
  function show(guard, mood, strong = false, useWeather = false, keepOthers = false, chosenReaction = null) {
    if (!allowed() || !canReact(guard) || !guard?.hasLanded || !guard.model?.visible || guard.speechBubble?.classList.contains('visible')) return;
    if (!keepOthers) clear();
    active.get(guard)?.remove();
    const node = document.createElement('div'); node.className = 'speech-bubble dialogue-line visible cupid-symbol-reaction'; node.setAttribute('aria-hidden', 'true');
    const symbols = chosenReaction ? [] : generateSymbols(mood, strong, useWeather && Date.now() - weatherAt < 2100000 ? weather : []);
    const reaction = chosenReaction || generateCupidReaction(mood === 'excited' ? 'delighted' : mood, pick(['wavy', 'sprawling', 'compact']), symbols.length, symbols);
    if (reaction.accessibleLabel) {
      node.setAttribute('aria-hidden', 'false');
      node.setAttribute('aria-label', reaction.accessibleLabel);
    }
    node.setAttribute('data-reaction-style', reaction.style);
    node.setAttribute('data-reaction-mood', reaction.mood);
    const glyphs = reaction.symbols.match(/[^\uFE0E]\uFE0E?/gu) || [];
    glyphs.forEach((glyph, i) => {
      const symbol = glyph.replace(/\uFE0E/g, '');
      const span = glyphNode(symbol);
      if (reaction.style === 'wavy') {
        span.style.transform = `translateY(${Math.sin(i * .48 + reaction.phase) * .28}em) rotate(${Math.cos(i * .48 + reaction.phase) * 7}deg)`;
      }
      node.append(span);
    });
    const bubbleLayer = guard.speechBubble?.parentElement ?? document.body;
    bubbleLayer.append(node);
    active.set(guard, node);
    if (typeof window !== 'undefined' && node.scrollWidth > window.innerWidth - 24) {
      const fontSize = parseFloat(getComputedStyle(node).fontSize);
      node.style.fontSize = `${fontSize * (window.innerWidth - 24) / node.scrollWidth}px`;
    }
    onShow();
    schedule(() => { if (active.get(guard) === node) { node.remove(); active.delete(guard); } }, 3000 + Math.random() * 1000);
  }
  function afterSpoken(guard, mood, duration, valid, strong = false) {
    clear();
    if (++spoken < target) return;
    spoken = 0; target = pick([3, 4]);
    const expectedRevision = revision;
    schedule(() => { if (revision === expectedRevision && valid()) show(guard, mood, strong); }, duration + 30);
  }
  function replyToQuestion(guards, speaker, mood, duration, valid) {
    const others = guards.filter(guard => guard !== speaker && canReact(guard) && guard?.hasLanded && guard.model?.visible);
    if (!others.length || Math.random() >= .35) return false;
    clear();
    const expectedRevision = revision;
    const responder = pick(others);
    schedule(() => {
      if (revision === expectedRevision && valid()) show(responder, mood);
    }, duration + 30);
    return true;
  }
  function reactToSeller(guard, item, duration, valid) {
    const reaction = sellerStarReaction(item?.seller?.feedbackPercentage);
    if (!reaction || Math.random() >= .45) return false;
    clear();
    const expectedRevision = revision;
    schedule(() => {
      if (revision === expectedRevision && valid()) show(guard, 'seller-rating', false, false, false, reaction);
    }, duration + 30);
    return true;
  }
  function idle(guards) {
    refreshWeather();
    if (Math.random() < .35) show(pick(guards.filter(g => canReact(g) && g.hasLanded && g.model?.visible)), 'mixed', false, true);
  }
  function respondToVenus(guards) {
    clear();
    const visible = guards.filter(guard => canReact(guard) && guard?.hasLanded && guard.model?.visible);
    const responders = shuffle(visible.filter(guard => !guard.speechBubble?.classList.contains('visible'))).slice(0, pick([1, 2]));
    const responses = chooseVenusReactions(responders.length);
    responders.forEach((guard, index) => show(guard, 'mixed', false, false, true, responses[index]));
  }
  function position(guard, x, y) {
    if (!allowed()) { clear(); return; }
    const node = active.get(guard);
    if (!node) return;
    if (!canReact(guard) || !guard.model?.visible) { node.remove(); active.delete(guard); return; }
    const half = node.offsetWidth / 2 + 12;
    node.style.left = `${Math.max(half, Math.min(window.innerWidth - half, x))}px`;
    node.style.top = `${Math.max(28, y)}px`;
  }
  refreshWeather();
  return { clear, afterSpoken, replyToQuestion, reactToSeller, idle, position, respondToVenus, has: guard => active.has(guard) };
}
