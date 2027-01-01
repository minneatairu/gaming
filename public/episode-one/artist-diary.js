import { curlAngle, curlShade, curlStrips, turnForEdge } from './page-curl.js';
import { readPreferences, volume } from './preferences.js';

const FILES = '/episode-one/diary/';
const STRIPS = 18, BOARD = 9, MARGIN = 40;
const SPREAD = { width: 620, height: 860 }, SINGLE = { width: 470, height: 980 };
// Below this width two pages side by side are too small to read.
const NARROW = 620;

const arrow = path => `<svg viewBox="0 0 160 76" aria-hidden="true"><path d="${path}" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
const photo = (name, label, alt, caption) => `<button type="button" class="photo ${name}" data-view="${name}" aria-label="${label}"><img src="${FILES}${name}.webp" alt="${alt}" draggable="false"><span>${caption}</span></button>`;

const PAGES = {
  cover: `<div class="foil"><small>Minne Atairu</small><strong>Studio diary</strong><i></i><small>The Home Leopards</small></div>`,
  end: `<p class="archive">Studio archive<br>Notes on the making of<br>The Home Leopards</p>`,
  blank: '',
  entry: `<time class="date" datetime="2027-01-01">1 January, 2027</time>
<h3>Wait… where are<br>the other legs?</h3>
<p>I was trying to generate a 3D model of a Benin bronze leopard. From the front, it looked fine. Then I turned it around.</p>
<p><u>It only had two legs.</u> The AI hadn’t understood the depth of the image, so instead of a quadruped, it gave me this little creature with a very unexpected backside.</p>
<p>I couldn't stop thinking about it. What if I didn’t fix it? What if this mistake was actually the birth of an entirely new species?</p>
<p>And what if, by 2097, one of them — Venus — was trying to figure out how to become quadrupedal?</p>
<p class="red aside">Maybe this is where the story begins.</p>
<p class="signature">— Minne</p><b class="number">01</b>`,
  experiment: `<h4>The experiment</h4>
${photo('front', 'Enlarge photograph of front view', 'Front view of the white AI-generated leopard model with two visible legs', 'From the front… convincing!')}
<div class="note one"><span>looks like a leopard</span>${arrow('M150 10 L12 62 M36 40 L12 62 L44 68')}</div>
${photo('side', 'Enlarge photograph of side view', 'Side view revealing missing hind legs and an exaggerated rear silhouette', 'Then I rotated the model.')}
<div class="note two">${arrow('M8 67 L151 10 M120 8 L151 10 L131 33')}<span>where are the back legs?!</span></div>
<p class="lab">An accident, or the beginning<br>of <em>a new species?</em></p><b class="number">02</b>`,
  venus: `<h4>Venus takes shape</h4>
${photo('venus', 'Enlarge screenshot of Venus at Home', 'Venus in the Home scene, a black bipedal leopard silhouette with a silver nameplate bamboo earring and other leopards in the background', 'Venus, at Home.')}
<p>I decided to make her into an AI-born being. I gave her a name, her own look, and placed her among others like her.</p>
<p>What if this little computational accident is the beginning of an entire species?</p>
<p class="red last">She has a world now.</p><b class="number">03</b>`,
};

// Each sheet has a front (a right-hand page) and a back (the left-hand page once it is turned).
// On a narrow screen one page shows at a time, so every page gets a sheet of its own.
export function diarySheets(single) {
  return single
    ? { sheets: [['cover', 'end'], ['entry', 'blank'], ['experiment', 'blank']], last: 'venus' }
    : { sheets: [['cover', 'end'], ['entry', 'experiment']], last: 'venus' };
}

export function diaryStatus(turned, single) {
  if (!turned) return 'Cover';
  if (single) return `Page ${turned} of 3`;
  return turned === 1 ? 'Page 1 of 3' : 'Pages 2 and 3 of 3';
}

const STYLE = `
:host{display:block;height:100%;min-height:260px}
*{box-sizing:border-box}
.wrap{height:100%;display:grid;grid-template-rows:minmax(0,1fr) auto;color:#fffff0;font:500 14px/1.3 system-ui,sans-serif}
.stage{position:relative;min-width:0;min-height:0;overscroll-behavior:contain;outline:none;touch-action:pan-y;cursor:grab;user-select:none;-webkit-user-select:none;display:grid;place-items:center;scrollbar-width:none}
.stage.scrolls{overflow:auto}
.stage.held{cursor:grabbing}
.wrap:has(.stage:focus-visible) output{text-decoration:underline;text-underline-offset:5px}
.fit{position:relative}
.book{position:absolute;left:0;top:0;transform-origin:0 0}
.desk{position:absolute;inset:0;perspective:3600px;perspective-origin:50% 38%}
.desk>*{position:absolute}
.shadow{top:${MARGIN + 14}px;bottom:${MARGIN - 20}px;background:#000;filter:blur(20px);opacity:.75;border-radius:20px}
.board{top:${MARGIN - BOARD}px;background:#17171a url(${FILES}cloth.webp);border-radius:4px;box-shadow:inset 0 0 0 1px #ffffff14,inset 0 1px 1px #ffffff30}
.edges{background:repeating-linear-gradient(90deg,#d9cdb3 0 1px,#a8987a 1px 2px);top:${MARGIN + 1}px}
.page{position:absolute;left:0;top:0;overflow:hidden;color:#29364a;background:#f3ebd9 url(${FILES}paper.webp);font:300 20px/30px "Playwrite ES",cursive;text-align:left}
.page.lined::before{content:"";position:absolute;inset:0;background:linear-gradient(90deg,transparent 47px,#b5584a55 47px 48px,transparent 48px),repeating-linear-gradient(transparent 0 29px,#6f8ba06b 29px 30px);background-position:0 0,0 16px;-webkit-mask:linear-gradient(transparent 76px,#000 77px);mask:linear-gradient(transparent 76px,#000 77px)}
.page::after{content:"";position:absolute;inset:0;pointer-events:none}
.page.right::after{background:linear-gradient(90deg,#33241780 0,#5a463024 3.5%,#fff6 9%,transparent 20%,transparent 92%,#6b543318),radial-gradient(ellipse at 100% 100%,#8a6a3a30,transparent 42%)}
.page.left::after{background:linear-gradient(270deg,#33241780 0,#5a463024 3.5%,#fff6 9%,transparent 20%,transparent 92%,#6b543318),radial-gradient(ellipse at 0 100%,#8a6a3a30,transparent 42%)}
.ink{position:relative;height:100%;padding:60px 42px 0 62px}
.left .ink{padding:60px 50px 0 62px}
p,h3,h4{margin:0;font-weight:300}
.entry p{margin-bottom:30px}
.date{display:inline-block;color:#9a4438;font-size:18px;border-bottom:1.5px solid #a75445;line-height:28px;margin-bottom:22px}
h3{font-size:36px;line-height:50px;letter-spacing:-.03em;margin-bottom:20px;font-weight:400;color:#22304a}
u{font-weight:400;text-decoration-color:#a75445;text-decoration-thickness:2px;text-underline-offset:5px}
.red{color:#9a4438}
.entry .aside{font-size:18px;margin:0 0 0 24px}
.entry .signature{font-size:24px;text-align:right;margin:0;padding-right:18px}
h4{font-size:21px;color:#8b493f}
.number{position:absolute;bottom:20px;font-size:15px;font-weight:300;color:#8f806b}
.right .number{right:30px}.left .number{left:62px}
.photo{position:absolute;display:block;margin:0;padding:10px 10px 0;border:0;border-radius:1px;background:linear-gradient(160deg,#fffdf6,#f1ebdd);color:#29364a;font:300 15px/40px "Playwrite ES",cursive;text-align:center;cursor:zoom-in;box-shadow:0 1px 1px #40301f50,0 10px 16px -6px #40301f70,0 3px 6px #40301f35}
.photo:focus-visible{outline:2px solid #9a4438;outline-offset:3px}
.photo img{display:block;width:100%;object-fit:cover;pointer-events:none;box-shadow:inset 0 0 2px #000}
.photo span{display:block;white-space:nowrap}
.photo::before{content:"";position:absolute;left:50%;top:-13px;width:96px;height:25px;margin-left:-48px;background:repeating-linear-gradient(88deg,#ffffff14 0 1px,transparent 1px 4px),linear-gradient(100deg,#3a72b4e6,#4683c8d9 50%,#356cabe6);transform:rotate(4deg);box-shadow:0 1px 2px #18304e50;clip-path:polygon(0 0,98.5% 0,100% 12%,98.5% 25%,100% 38%,98.5% 50%,100% 63%,98.5% 76%,100% 88%,98.5% 100%,1.5% 100%,0 88%,1.5% 75%,0 62%,1.5% 50%,0 37%,1.5% 25%)}
.photo.front{left:74px;top:106px;width:318px;transform:rotate(-3.2deg)}.front img{height:238px;object-position:50% 5%}
.photo.side{left:230px;top:411px;width:330px;transform:rotate(3.6deg)}.side img{height:240px;object-position:50% 36%}
.photo.side::before{transform:rotate(-7deg)}
.photo.venus{left:114px;top:106px;width:330px;transform:rotate(-2deg)}.venus img{height:auto;aspect-ratio:964/1200}
.note{position:absolute;color:#a0473a;font-size:16px;line-height:22px;text-align:center;z-index:2;pointer-events:none}
.note svg{position:absolute;overflow:visible}.note span{display:block}
.note.one{left:446px;top:178px;width:118px;transform:rotate(5deg)}.note.one svg{width:150px;left:-104px;top:50px}
.note.two{left:62px;top:572px;width:120px;transform:rotate(-5deg)}.note.two svg{width:150px;left:60px;top:-74px}
.lab{position:absolute;left:62px;top:720px}
em{font-style:normal;text-decoration:underline wavy #9a4438 1.5px;text-underline-offset:5px}
.venus.page .ink{padding-top:60px}.venus.page h4{margin-bottom:480px}.venus.page p+p{margin-top:30px}.venus.page .last{margin-top:0!important}
.venus.page .last{text-align:right;padding-right:10px}
.cover{background:#17171a url(${FILES}cloth.webp);border-radius:2px 7px 7px 2px;box-shadow:inset 0 0 0 1px #ffffff12,inset 0 2px 2px #ffffff2b}
.cover.page::after{background:linear-gradient(90deg,#000a 0,#ffffff1c 2%,#0007 5%,#ffffff12 7%,transparent 12%),radial-gradient(ellipse at 30% 12%,#ffffff26,transparent 60%)}
.foil{position:absolute;left:12%;right:8%;top:31%;text-align:center;color:#d5d8dd}
.foil *{background:linear-gradient(115deg,#8b9098,#f6f8fb 32%,#9da2aa 50%,#eef1f5 68%,#8d929a);-webkit-background-clip:text;background-clip:text;color:transparent;filter:drop-shadow(0 1px 0 #000)}
.foil strong{display:block;font-weight:400;font-size:46px;line-height:96px}.foil small{display:block;font-size:19px;line-height:34px}
.foil i{display:block;height:1.5px;width:120px;margin:12px auto 20px;-webkit-background-clip:border-box;background-clip:border-box}
.end.board-page{background:#17171a url(${FILES}cloth.webp)}
.archive{position:absolute;left:0;right:0;bottom:84px;text-align:center;color:#8b7a61;font-size:16px;line-height:28px}
.leaf{transform-style:preserve-3d}
.strip{position:absolute;left:0;top:0;height:100%;transform-origin:0 50%;transform-style:preserve-3d}
.face{position:absolute;inset:0;overflow:hidden;backface-visibility:hidden;-webkit-backface-visibility:hidden}
.face.back{transform:rotateY(180deg)}
.face>s{position:absolute;inset:0}
.cast{top:${MARGIN}px;pointer-events:none}
.bar{display:flex;align-items:center;justify-content:center;gap:6px;padding-top:10px;min-height:46px}
.bar button{appearance:none;border:0;background:none;color:inherit;font:inherit;min-width:40px;height:36px;padding:0 10px;cursor:pointer;display:inline-flex;align-items:center;justify-content:center}
.bar button:is(:hover,:focus-visible){background:#fffff01f;outline:none}
.bar button:disabled{opacity:.25;cursor:default;background:none}
.bar output{min-width:150px;text-align:center;opacity:.8}
.bar .full{position:absolute;right:0}
.bar{position:relative}
.shut .bar button{display:none}.shut .stage{cursor:pointer}
dialog{border:0;padding:0;margin:0;max-width:none;max-height:none;width:100vw;height:100dvh;background:#0b0b0df2;color:#fffff0}
dialog::backdrop{background:#000a}
dialog.view[open]{display:block;padding:max(12px,env(safe-area-inset-top)) 12px max(10px,env(safe-area-inset-bottom))}
dialog.look[open]{display:grid;place-items:center}
dialog.look img{max-width:94vw;max-height:88dvh;display:block;background:#fdf9ed;padding:12px;box-shadow:0 20px 60px #000}
dialog.look button{position:fixed;top:14px;right:14px;width:44px;height:44px;border:0;border-radius:50%;background:#2228;color:#fff;font:24px/1 system-ui;cursor:pointer}
.single{--w:406px}
.single .ink,.single .left .ink{padding:60px 26px 0 40px}
.single .page.lined::before{background:linear-gradient(90deg,transparent 29px,#b5584a55 29px 30px,transparent 30px),repeating-linear-gradient(transparent 0 29px,#6f8ba06b 29px 30px);background-position:0 0,0 16px}
.single .photo.front{left:42px;top:106px;width:290px}.single .front img{height:262px;object-position:50% 2%}
.single .photo.side{left:140px;top:452px;width:300px}.single .side img{height:272px}
.single .note.one{left:344px;top:196px;width:100px}.single .note.one svg{width:120px;left:-82px;top:50px}
.single .note.two{left:24px;top:650px;width:106px}.single .note.two svg{width:120px;left:46px;top:-62px}
.single .lab{left:40px;top:810px}
.single .photo.venus{left:64px;top:112px;width:340px}
.single .venus.page h4{margin-bottom:481px}
.single .number,.single .left .number{left:auto;right:28px}
.single .foil strong{font-size:38px}
`;

let fontAdded = false;
function addFont() {
  if (fontAdded || typeof FontFace === 'undefined') return;
  fontAdded = true;
  // A font declared inside a shadow root is ignored, so it is added to the document.
  const font = new FontFace('Playwrite ES', `url(${FILES}playwrite-es.woff2)`, { weight: '100 400', display: 'swap' });
  document.fonts.add(font);
  font.load().catch(() => {});
}

function createSounds() {
  const load = name => Object.assign(new Audio(`${FILES}${name}.mp3`), { preload: 'auto' });
  const pages = ['page-1', 'page-2', 'page-3'].map(load), cover = load('cover');
  let last = -1;
  function play(clip, loud, rate) {
    const level = volume(readPreferences(), 'effects') * loud;
    if (!level) return;
    clip.volume = Math.min(1, level);
    clip.playbackRate = rate;
    clip.currentTime = 0;
    clip.play()?.catch?.(() => {});
  }
  return {
    // Never the same recording twice in a row.
    page() {
      last = (last + 1 + Math.floor(Math.random() * (pages.length - 1))) % pages.length;
      play(pages[last], 0.9, 0.94 + Math.random() * 0.14);
    },
    cover: () => play(cover, 0.8, 0.95),
    stop: () => [...pages, cover].forEach(clip => clip.pause()),
  };
}

// Puts the diary in `host`. It lives in a shadow root because the menus restyle everything inside
// them (one typeface, no shadows), which would flatten the book.
export function mountArtistDiary(host) {
  addFont();
  const root = host.shadowRoot ?? host.attachShadow({ mode: 'open' });
  root.innerHTML = `<style>${STYLE}</style><div class="wrap">
<div class="stage" tabindex="0" role="group" aria-label="Artist diary. Use the left and right arrow keys to turn the pages."><div class="fit"><div class="book"><div class="desk"></div></div></div></div>
<div class="bar"><button type="button" class="prev" aria-label="Turn back">&#8592;</button><output aria-live="polite"></output><button type="button" class="next" aria-label="Turn the page">&#8594;</button><button type="button" class="full">Full view</button></div>
</div><dialog class="view" aria-label="Artist diary, full view"></dialog><dialog class="look" aria-label="Enlarged photograph"><img alt=""><button type="button" aria-label="Close enlarged photograph">&#215;</button></dialog>`;
  const $ = selector => root.querySelector(selector);
  const wrap = $('.wrap'), stage = $('.stage'), fit = $('.fit'), book = $('.book'), desk = $('.desk');
  const prev = $('.prev'), next = $('.next'), status = $('output'), full = $('.full'), view = $('.view'), look = $('.look');
  const sounds = createSounds(), stop = new AbortController(), on = { signal: stop.signal };
  const still = () => readPreferences().reduced || matchMedia('(prefers-reduced-motion: reduce)').matches;
  let single = false, small = false, size = SPREAD, scale = 1, set = diarySheets(false);
  let turned = 0, turn = null, frame = 0, waiting = 0, nudged = new Set(), nudgeTimer = 0;

  const make = (className, style = {}) => {
    const element = document.createElement('div');
    element.className = className;
    Object.assign(element.style, style);
    return element;
  };
  const px = value => `${value}px`;
  const hinge = () => single ? MARGIN : MARGIN + size.width;

  // One side of a sheet, flat. The covers are boards, a little larger than the paper.
  function face(name, side, board = false) {
    const page = make(`page ${name} ${side}${['entry', 'experiment', 'venus', 'blank'].includes(name) ? ' lined' : ''}`,
      { width: px(size.width), height: px(size.height) });
    page.innerHTML = name === 'cover' || name === 'end' ? PAGES[name] : `<div class="ink">${PAGES[name]}</div>`;
    if (!board) return page;
    const w = px(size.width + BOARD), h = px(size.height + BOARD * 2);
    if (name === 'cover') { Object.assign(page.style, { width: w, height: h }); return page; }
    const back = make('page board-page end', { width: w, height: h });
    Object.assign(page.style, { left: px(BOARD), top: px(BOARD) });
    back.append(page);
    return back;
  }

  // Everything that lies still: the boards, the paper edges and the pages under the moving sheet.
  function lay(under = null) {
    const spine = hinge(), { width, height } = size, { sheets, last } = set;
    const right = under === null ? turned : under + 1, left = under === null ? turned : under;
    const parts = [];
    const shadow = make('shadow', { left: px(left && !single ? MARGIN - 4 : spine + 6), right: px(single ? MARGIN - 8 : MARGIN - 4) });
    const edges = (from, count) => make('edges', { left: px(from), width: px(count), height: px(height - 2) });
    parts.push(shadow, make('board', { left: px(spine), width: px(width + BOARD), height: px(height + BOARD * 2) }));
    parts.push(edges(spine + width - 1, 5));
    if (left && !single) {
      parts.push(make('board', { left: px(spine - width - BOARD), width: px(width + BOARD), height: px(height + BOARD * 2) }));
      if (left > 1) parts.push(edges(spine - width - 3, 4));
      const page = face(sheets[left - 1][1], 'left');
      Object.assign(page.style, { left: px(spine - width), top: px(MARGIN) });
      parts.push(page);
    }
    const name = sheets[right]?.[0] ?? last, board = name === 'cover', page = face(name, 'right', board);
    Object.assign(page.style, { left: px(spine), top: px(board ? MARGIN - BOARD : MARGIN) });
    parts.push(page);
    desk.replaceChildren(...parts);
  }

  function report() {
    status.textContent = small && !view.open ? 'Tap to open' : diaryStatus(turned, single);
    prev.disabled = !turned;
    next.disabled = turned >= set.sheets.length;
    full.textContent = view.open ? 'Close' : 'Full view';
    wrap.classList.toggle('shut', small && !view.open);
  }

  function raise(sheet, at) {
    const board = sheet === 0, count = board ? 1 : STRIPS, [front, back] = set.sheets[sheet];
    const width = size.width + (board ? BOARD : 0), height = size.height + (board ? BOARD * 2 : 0), top = MARGIN - (board ? BOARD : 0);
    lay(sheet);
    const casts = ['cast', 'cast'].map(name => make(name, { height: px(size.height) }));
    const leaf = make('leaf', { left: px(hinge()), top: px(top), width: px(width), height: px(height) });
    leaf.inert = true;
    leaf.setAttribute('aria-hidden', 'true');
    const each = width / count;
    const strips = Array.from({ length: count }, (_, i) => {
      // A hair of overlap hides the seams between strips.
      const over = i < count - 1 ? 1.6 : 0, strip = make('strip', { width: px(each + over) });
      const shades = [front, back].map((name, side) => {
        const holder = make(`face ${side ? 'back' : 'front'}`), page = face(name, side ? 'left' : 'right', board), shade = document.createElement('s');
        page.style.left = px(side ? -(width - (i + 1) * each) + over : -i * each);
        holder.append(page, shade);
        strip.append(holder);
        return shade;
      });
      leaf.append(strip);
      return { strip, shades };
    });
    desk.append(...casts, leaf);
    turn = { sheet, at, count, width, leaf, strips, casts };
    pose(at);
  }

  function pose(at) {
    turn.at = at;
    const { strips, count, width, casts, sheet } = turn, shape = curlStrips(at, count), spine = hinge();
    strips.forEach(({ strip, shades }, i) => {
      const { x, z, angle } = shape.strips[i];
      strip.style.transform = `translate3d(${x * width}px,0,${z * width + 0.5}px) rotateY(${-angle}rad)`;
      const from = count === 1 ? angle : curlAngle(at, i / count), to = count === 1 ? angle : curlAngle(at, (i + 1) / count);
      shades.forEach((shade, side) => {
        const near = curlShade(side ? to : from, Boolean(side)).toFixed(3), far = curlShade(side ? from : to, Boolean(side)).toFixed(3);
        shade.style.background = `linear-gradient(90deg,rgb(38 24 12/${near}),rgb(38 24 12/${far}))`;
      });
    });
    // The sheet's shadow on the pages beneath it, softer the higher it is.
    const reach = shape.edge.x * width, lift = Math.min(1, shape.edge.z * 2.2);
    casts.forEach((cast, side) => {
      const long = Math.min(size.width, Math.max(0, side ? -reach : reach) + lift * 90);
      Object.assign(cast.style, {
        left: px(side ? spine - long : spine), width: px(side && (single || sheet === 0) ? 0 : long),
        background: `linear-gradient(${side ? 270 : 90}deg,rgb(30 18 8/${0.42 * lift}) 0,rgb(30 18 8/${0.3 * lift}) 70%,transparent)`,
      });
    });
    place(sheet + at);
  }

  // A closed book sits in the middle of the desk and slides over as the cover opens.
  function place(open) {
    const shift = single ? 0 : -(size.width / 2) * (1 - Math.min(1, open));
    desk.style.transform = `translateX(${shift}px)`;
  }

  function settle() {
    cancelAnimationFrame(frame);
    turn = null;
    lay();
    place(turned);
    report();
  }

  function glide(to, time, done) {
    cancelAnimationFrame(frame);
    const from = turn.at, began = performance.now();
    (function step(now) {
      const part = Math.min(1, Math.max(0, (now - began) / time));
      pose(from + (to - from) * (part < 0.5 ? 4 * part ** 3 : 1 - (2 - 2 * part) ** 3 / 2));
      if (part < 1) frame = requestAnimationFrame(step); else done();
    })(began);
  }

  function finish(way) {
    const { sheet } = turn, to = way > 0 ? 1 : 0, far = Math.abs(to - turn.at);
    if (sheet && !turn.heard) sounds.page();
    turn.going = way;
    turned = sheet + to;
    report();
    glide(to, 320 + 620 * far, () => {
      if (!sheet) sounds.cover();
      settle();
      if (waiting) { const again = waiting; waiting = 0; go(again); } else nudge();
    });
  }

  function go(way) {
    clearTimeout(nudgeTimer);
    if (small && !view.open) { expand(); return; }
    // A key pressed while a page is still turning is kept for when it lands.
    if (turn?.going) { waiting = way; return; }
    const sheet = way > 0 ? turned : turned - 1;
    if (sheet < 0 || sheet >= set.sheets.length) return;
    if (still()) {
      turned += way;
      if (sheet) sounds.page(); else sounds.cover();
      settle();
      return;
    }
    if (turn && turn.sheet !== sheet) { cancelAnimationFrame(frame); turn = null; }
    if (!turn) raise(sheet, way > 0 ? 0 : 1);
    finish(way);
  }

  // The next page lifts a little to show that it can be turned.
  function peek(up) {
    if (still() || turned >= set.sheets.length || (small && !view.open)) return;
    if (up && !turn) { raise(turned, 0); turn.peek = true; }
    if (turn?.peek) glide(up ? (turn.sheet ? 0.2 : 0.07) : 0, 340, up ? () => {} : settle);
  }
  function nudge() {
    clearTimeout(nudgeTimer);
    if (nudged.has(turned) || turned >= set.sheets.length) return;
    nudgeTimer = setTimeout(() => {
      if (turn) return;
      nudged.add(turned);
      peek(true);
      nudgeTimer = setTimeout(() => peek(false), 620);
    }, 1100);
  }

  function measure() {
    const box = stage.getBoundingClientRect();
    if (!box.width || !box.height) return;
    small = box.width < 460;
    const one = box.width < NARROW || box.width < box.height * 0.82;
    if (one !== single || !desk.children.length) {
      // Pages 2 and 3 share an opening when two pages show.
      if (!one) turned = Math.min(turned, 2);
      single = one;
      size = single ? SINGLE : SPREAD;
      set = diarySheets(single);
      wrap.classList.toggle('single', single);
      settle();
    }
    const width = size.width * (single ? 1 : 2) + MARGIN * 2, height = size.height + MARGIN * 2;
    const whole = Math.min(box.width / width, box.height / height, 1.25);
    // In a short window the text would be tiny: fill the width and let the page scroll.
    scale = small && !view.open ? whole : Math.max(whole, Math.min(box.width / width, 0.5));
    stage.classList.toggle('scrolls', height * scale > box.height + 1);
    Object.assign(fit.style, { width: px(width * scale), height: px(height * scale) });
    Object.assign(book.style, { width: px(width), height: px(height), transform: `scale(${scale})` });
    report();
  }

  function expand() {
    view.append(wrap);
    view.showModal();
    const closed = small && !turned;
    settle();
    measure();
    stage.focus({ preventScroll: true });
    if (closed) go(1); else nudge();
  }
  function shrink() { if (view.open) view.close(); }
  view.addEventListener('close', () => {
    sounds.stop();
    root.insertBefore(wrap, view);
    settle();
    measure();
    (small ? stage : full).focus({ preventScroll: true });
  }, on);
  full.addEventListener('click', () => view.open ? shrink() : expand(), on);
  prev.addEventListener('click', () => go(-1), on);
  next.addEventListener('click', () => go(1), on);

  // Keys used here must not reach the menu or the game behind it.
  root.addEventListener('keydown', event => {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    if (look.open || view.open) event.stopPropagation();
    if (small && !view.open && (event.key === 'Enter' || event.key === ' ') && event.target === stage) { event.preventDefault(); expand(); return; }
    const way = { ArrowRight: 1, PageDown: 1, ArrowLeft: -1, PageUp: -1 }[event.key];
    if (!way || look.open) return;
    event.preventDefault();
    event.stopPropagation();
    if (!event.repeat) go(way);
  }, on);

  let hand = null, dragged = false;
  const local = event => (event.clientX - book.getBoundingClientRect().left) / scale;
  stage.addEventListener('pointerdown', event => {
    dragged = false;
    if (event.button || !event.isPrimary || (small && !view.open)) return;
    clearTimeout(nudgeTimer);
    hand = { id: event.pointerId, x: event.clientX, y: event.clientY, at: local(event), speed: 0, last: event.clientX, time: event.timeStamp };
  }, on);
  stage.addEventListener('pointermove', event => {
    if (!hand || event.pointerId !== hand.id) {
      if (event.pointerType === 'mouse' && !turn?.going) {
        const near = event.target.closest?.('.photo') ? false : local(event) > hinge() + size.width * 0.72;
        if (near !== Boolean(turn?.peek && !turn.down)) {
          clearTimeout(nudgeTimer);
          peek(near);
          if (turn) turn.down = !near;
        }
      }
      return;
    }
    const moved = event.clientX - hand.x;
    if (!hand.way) {
      if (Math.abs(moved) < 7 || Math.abs(moved) < Math.abs(event.clientY - hand.y)) return;
      const way = moved < 0 ? 1 : -1, sheet = way > 0 ? turned : turned - 1;
      dragged = true;
      if (still()) { go(way); hand = null; return; }
      if (turn?.going || sheet < 0 || sheet >= set.sheets.length) { hand = null; return; }
      cancelAnimationFrame(frame);
      if (!turn || turn.sheet !== sheet) raise(sheet, way > 0 ? 0 : 1);
      turn.peek = false;
      hand.way = way;
      hand.edge = curlStrips(turn.at, turn.count).edge.x;
      // Wherever the page is held, it lands when the hand has crossed the spine as far again.
      hand.pull = 1 / (single ? size.width * 0.5 : Math.max(size.width * 0.4, Math.abs(hand.at - hinge())));
      stage.setPointerCapture(hand.id);
      stage.classList.add('held');
    }
    const time = Math.max(1, event.timeStamp - hand.time);
    hand.speed = hand.speed * 0.6 + (event.clientX - hand.last) / time * 0.4;
    hand.last = event.clientX;
    hand.time = event.timeStamp;
    pose(turnForEdge(Math.max(-1, Math.min(1, hand.edge + moved / scale * hand.pull)), turn.count));
    if (turn.sheet && !turn.heard && Math.abs(moved) > 40) { turn.heard = true; sounds.page(); }
  }, on);
  function letGo(event) {
    if (!hand || event.pointerId !== hand.id) return;
    const { way, speed } = hand;
    hand = null;
    stage.classList.remove('held');
    if (!way || !turn) return;
    const x = curlStrips(turn.at, turn.count).edge.x;
    const turning = event.type === 'pointercancel' ? false : speed * way < -0.35 || (speed * way < 0.35 && x * way < 0.35);
    if (turning) finish(way);
    else glide(way > 0 ? 0 : 1, 360, settle);
  }
  stage.addEventListener('pointerup', letGo, on);
  stage.addEventListener('pointercancel', letGo, on);
  stage.addEventListener('pointerleave', () => { if (!hand && turn?.peek) peek(false); }, on);
  stage.addEventListener('click', event => {
    if (dragged) { dragged = false; return; }
    const shown = event.target.closest?.('.photo');
    if (small && !view.open) { expand(); return; }
    if (shown) {
      const from = shown.querySelector('img'), to = look.querySelector('img');
      to.src = from.src;
      to.alt = from.alt;
      look.showModal();
      return;
    }
    if (!event.target.closest?.('.desk')) return;
    const x = local(event);
    go(turned && (single ? x < hinge() + size.width * 0.3 : x < hinge()) ? -1 : 1);
  }, on);
  look.addEventListener('click', event => { if (!event.target.closest('img')) look.close(); }, on);

  const watch = new ResizeObserver(measure);
  watch.observe(stage);
  measure();
  nudge();

  return () => {
    stop.abort();
    watch.disconnect();
    clearTimeout(nudgeTimer);
    cancelAnimationFrame(frame);
    sounds.stop();
    shrink();
    root.replaceChildren();
  };
}
