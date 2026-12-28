const home = document.querySelector('#home');
const view = document.querySelector('#section');
const theme = document.querySelector('#theme');
function setDark(dark) {
  document.body.classList.toggle('light', !dark);
  theme.setAttribute('aria-pressed', String(dark));
}
try { setDark(localStorage.getItem('theme') === 'dark'); } catch {}
theme.onclick = () => {
  const dark = document.body.classList.contains('light');
  setDark(dark);
  try { localStorage.setItem('theme', dark ? 'dark' : 'light'); } catch {}
};

const pages = new Map([...document.querySelectorAll('nav a')].map(a => [a.hash.slice(1), a]));
let request;
async function render() {
  request?.abort();
  request = new AbortController();
  const {signal} = request;
  const [slug, file] = location.hash.slice(1).split('/');
  const page = pages.has(slug) ? slug : 'about';
  const article = page === 'post' && file && /^[\w-]+$/.test(file);
  pages.forEach((link, key) => {
    if (key === page) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  });
  document.title = page === 'about' ? 'Casper Liu · Robot learning' : pages.get(page).textContent + ' · Casper Liu';
  home.hidden = page !== 'about';
  view.hidden = !home.hidden;
  view.replaceChildren();
  window.scrollTo(0, 0);
  if (!home.hidden) return;
  if (page === 'drawings') {
    showSketchbook();
    return;
  }
  view.textContent = 'Loading…';
  try {
    const response = await fetch(article ? 'posts/' + file + '.html' : 'sections/' + page + '.html', {signal, cache: 'no-cache'});
    if (!response.ok) throw Error(response.status);
    const html = await response.text();
    if (signal.aborted) return;
    if (article) {
      view.innerHTML = '<article><a href="#post">← All writing</a>' + html + '</article>';
      document.title = view.querySelector('h3').textContent + ' · Casper Liu';
    } else {
      view.innerHTML = html;
      if (page === 'twelve') await initTwelveFromJson();
    }
  } catch (error) {
    if (!signal.aborted) view.innerHTML = '<p>This page could not be loaded. <a href="#about">Back home</a></p>';
  }
}
window.addEventListener('hashchange', () => {
  render();
  document.querySelector('main').focus({preventScroll:true});
});
render();

function showSketchbook() {
  view.append(document.querySelector('#sketchbook').content.cloneNode(true));
  const gallery = view.querySelector('.gallery');
  const viewer = view.querySelector('dialog');
  view.querySelector('.blank-page').hidden = !!gallery.childElementCount;
  gallery.addEventListener('click', event => {
    const link = event.target.closest('a');
    if (!link || !viewer.showModal || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    const image = viewer.querySelector('img');
    image.src = link.href;
    image.alt = link.querySelector('img').alt;
    viewer.querySelector('p').textContent = link.closest('figure').querySelector('figcaption')?.textContent || '';
    viewer.showModal();
  });
}

// The writing desk and portrait share one pause control.
function paintDelivery(seconds, parts) {
  // Keep both scenes on the same gentle 18-second loop.
  const t = seconds / 1.25;
  const progress = (a, b) => Math.max(0, Math.min(1, (t - a) / (b - a)));
  const ease = (a, b) => {
    const u = progress(a, b);
    return u * u * (3 - 2 * u);
  };
  const arc = (a, b, height) => {
    const u = progress(a, b);
    return height * 4 * u * (1 - u);
  };
  const move = (part, x, y) => part.setAttribute('transform', 'translate(' + Math.round(x) + ' ' + Math.round(y) + ')');

  // At the writing desk the forklift passes a parcel to the hopper.
  // The hopper tries two jumps, then returns it on the way back.
  const reach = ease(.5, 2.6) - ease(4, 5.8) + ease(8, 10) - ease(11.8, 13.9);
  const truck = 17 + 47 * reach;
  const fork = -3 - 9 * (ease(2.6, 3.2) - ease(3.7, 4.1) + ease(10, 10.6) - ease(11.3, 11.8));
  const feet = 59 - arc(4.4, 5.2, 10) - arc(6.3, 7.6, 26);
  move(parts.lift, truck, 59);
  move(parts.fork, 0, fork);
  move(parts.hopper, 98, feet);
  move(parts.grip, 0, -12);
  if (t >= 3.45 && t < 11) move(parts.cargo, 82, feet - 12);
  else move(parts.cargo, truck + 18, 59 + fork);

  // Miss once, follow the leaf down, lift it for a look, then let it go.
  const reachOut = ease(2.7, 4.15);
  const catchUp = ease(5.25, 6.75);
  const inspect = ease(7.35, 8.95);
  const offer = ease(9.5, 10.55);
  const rest = ease(11.25, 13.25);
  const wristX = 24 + 20 * reachOut - 12 * catchUp - 3 * inspect + 20 * offer - 25 * rest;
  const padY = -10 + 20 * reachOut + 8 * catchUp - 29 * inspect + 14 * offer - 13 * rest;
  const pinch = ease(4.12, 4.38) - ease(4.95, 5.35)
    + ease(6.74, 7.02) - ease(10.55, 10.94);
  const gap = 7 - 4 * pinch;
  const jaws = 'M-3 -1L-' + gap + ' 3v5h2M3 -1L' + gap + ' 3v5h-2';
  for (const line of [parts.jawRim, parts.jawTips]) line.setAttribute('d', jaws);
  move(parts.claw, wristX, padY);
  parts.lamp.setAttribute('fill', t >= 7 && t < 10.8 ? '#67f4b5' : '#ffad46');

  // Solve for the elbow of two equal 22-unit links from the frame to the wrist.
  const dx = wristX - 12;
  const dy = padY - 5 + 6;
  const h = Math.sqrt(22 ** 2 / (dx * dx + dy * dy) - .25);
  const ex = 12 + dx / 2 + dy * h;
  const ey = -6 + dy / 2 - dx * h;
  const path = 'M12 -6L' + ex + ' ' + ey + 'L' + wristX + ' ' + (padY - 5);
  for (const line of [parts.armOutline, parts.armMetal, parts.armShine]) line.setAttribute('d', path);
  move(parts.elbow, ex, ey);
  const blink = (t > 2 && t < 2.14) || (t > 9 && t < 9.16);
  parts.lens.setAttribute('transform', blink ? 'scale(1 .16)' : 'scale(1)');
  parts.surprise.setAttribute('opacity', t > 4.38 && t < 4.95 ? 1 : 0);

  // A gust carries the leaf just beyond the first reach.
  const wave = Math.sin(t * Math.PI * 2 / 4.8);
  parts.canopy.setAttribute('transform', 'translate(3 -4) rotate(' + (wave * 2) + ' 115 20)');
  const flutter = (leaf, x, y, angle) => {
    leaf.setAttribute('transform', 'translate(' + x + ' ' + y + ') rotate(' + angle + ')');
  };
  let x, y, tilt;
  if (t < 6.75) {
    const float = ease(0, 4.08);
    const gust = ease(4.08, 4.92);
    const settle = ease(5.1, 6.47);
    x = 101 - 48 * float + 10 * gust - 31 * settle + 4 * Math.sin(4 * Math.PI * float);
    y = 3 + 18 * float - 10 * gust + 12 * settle + 11 * arc(5.1, 6.75, 1) + 3 * Math.sin(3 * Math.PI * float);
    tilt = 45 * Math.sin(4 * Math.PI * float) + 180 * (gust + settle);
  } else if (t < 10.94) {
    // Match the rounded wrist coordinates so the leaf never slips in the grip.
    x = Math.round(wristX);
    y = Math.round(padY) + 5;
    tilt = 0;
  } else {
    const drift = ease(11.42, 14.1);
    x = 49 + 55 * drift + 5 * Math.sin(4 * Math.PI * drift);
    y = 8 + 13 * ease(10.94, 11.55) + 18 * drift - arc(11.55, 14.1, 6);
    tilt = 360 * drift;
  }
  flutter(parts.mapleLeaf, x, y, tilt);
  parts.mapleLeaf.setAttribute('opacity', 1 - ease(14.1, 14.4));
  const distance = Math.max(1, Math.hypot(x - ex, y - ey));
  move(parts.pupil, 2 * (x - ex) / distance, 2 * (y - ey) / distance);
  parts.curious.setAttribute('opacity', ease(2, 2.3) - ease(3.4, 3.7));

  // A gold leaf tickles the sleeper awake.
  const gold = ease(1, 4.1);
  const bounce = arc(4.1, 4.7, 4);
  const outward = ease(4.8, 6.4);
  const back = ease(6.65, 8.1);
  const plowX = 116 - 60 * (outward - back);
  const awake = t >= 4.1 && t < 9.3;
  const nod = awake ? 0 : Math.round(1 + Math.sin(t * Math.PI * 2 / 2.4));
  move(parts.plow, plowX, 43 - bounce);
  move(parts.plowHead, 0, nod);
  parts.plowEyes.setAttribute('d', awake && !(t > 8.6 && t < 8.8)
    ? 'M-5-8h2v3h-2zm5 0h2v3H0z' : 'M-5-6h3v1h-3zm5 0h2v1H0z');
  move(parts.snooze, 9, -2 * Math.sin(t * Math.PI * 2 / 2.4));
  parts.snooze.setAttribute('opacity', 1 - ease(1.6, 2.3) + ease(9.3, 9.9));
  parts.wake.setAttribute('opacity', t >= 4.1 && t < 4.8 ? 1 : 0);
  flutter(parts.goldLeaf, 110 + 5 * gold + 7 * Math.sin(gold * Math.PI * 2) - 10 * ease(4.1, 4.9),
    5 + 24 * gold - 10 * arc(4.1, 4.9, 1) + 12 * ease(4.9, 5.7), gold * 360 + 240 * ease(4.1, 4.9));
  parts.goldLeaf.setAttribute('opacity', ease(1, 1.4) - ease(5.35, 5.7));
  paintSnow(t, parts, ease, outward);

}

// Two staggered layers of pixel flakes. Build one path per depth, with no
// particle timers or layout reads, so pause and reduced motion freeze both.
function paintSnow(t, parts, ease, outward) {
  if (t < 5.3 || t > 13) {
    const snowTime = t > 13 ? t - 14.4 : t;
    for (const [layer, count, speed, size] of [[parts.flakesFar, 21, 12, 1], [parts.flakesNear, 13, 17, 2]]) {
      let flakes = '';
      for (let i = 0; i < count; i++) {
        const y = (i * 17 + 61 + snowTime * speed) % 61 - 20;
        const x = 29 + (i * 37 + i * i * 4 + speed) % 82 + 4 * Math.sin(i + snowTime * 2 + y / 10);
        flakes += 'M' + Math.round(x) + ' ' + Math.round(y) + 'h' + size + 'v' + size + 'h-' + size + 'z';
      }
      layer.setAttribute('d', flakes);
    }
  }
  parts.flurry.setAttribute('opacity', 1 - ease(4.3, 5.3) + ease(13, 14.4));

  // Keep the unplowed bank stationary and shorten it at the moving blade.
  const edge = Math.round(106 - 60 * outward);
  const depth = ease(0, 4.8);
  let bank = '';
  if (edge > 46 && depth > 0) {
    bank = 'M46 43';
    for (let x = 46; x < edge; x += 4) {
      const height = Math.round(depth * (4 + 1.5 * Math.sin(x / 4)));
      bank += 'V' + (43 - height) + 'H' + Math.min(x + 4, edge);
    }
    bank += 'V43Z';
  }
  parts.drift.setAttribute('d', bank);
  let spray = '';
  if (t > 4.8 && t < 6.8) {
    for (let i = 0; i < 7; i++) {
      const u = (i / 7 + t * 2) % 1;
      const x = edge - Math.round(1 + u * 6);
      const y = 40 - Math.round(4 * u * (1 - u) * (5 + i));
      spray += 'M' + x + ' ' + y + 'h2v2h-2z';
    }
  }
  parts.powder.setAttribute('d', spray);
}

const crew = document.querySelector('.crew');
const relay = document.querySelector('.relay');
const parts = Object.fromEntries(Array.from(home.querySelectorAll('.crew [id], .relay [id]'), part => [part.id, part]));
const track = document.querySelector('.sweep');
const amr = track.querySelector('.amr');
const blade = amr.querySelector('.blade');
const cat = track.querySelector('.tabby');
const face = track.querySelector('.cat-face');
const tail = track.querySelector('.tail');
const bird = track.querySelector('.bluebird');
const wing = track.querySelector('.wing');
const torso = track.querySelector('.torso');
const typingPose = torso.querySelector('.typing-pose');
const standingPose = torso.querySelector('.standing-pose');
const farArm = torso.querySelector('.far-arm');
const nearArm = torso.querySelector('.near-arm');
const profileHead = torso.querySelector('.profile-head');
const profileEye = torso.querySelector('.profile-eye');
const legs = track.querySelector('.legs');
const shins = track.querySelector('.shins');
const codeLine = track.querySelector('.code-line');
const extension = track.querySelector('.extension');
const glove = track.querySelector('.glove');
const head = track.querySelector('.helper-head');
const eyes = track.querySelector('.helper-eyes');
const sweat = track.querySelector('.sweat');
const signal = track.querySelector('.signal');
const hand = track.querySelector('.helper-arm');
const leaf = track.querySelector('.delivery-leaf');
const lane = track.querySelector('.snow-lane');
const flakes = [];
const crumbs = Array.from({length: 12}, () => {
  const crumb = document.createElement('i');
  crumb.hidden = true;
  track.prepend(crumb);
  return crumb;
});
let nextCrumb = 0;
function sprinkle(position) {
  for (const offset of [-.019, 0, .012]) {
    const crumb = crumbs[nextCrumb++ % crumbs.length];
    crumb.position = Math.min(.9, Math.max(.18, position + offset));
    crumb.style.left = (crumb.position * 100) + '%';
    crumb.hidden = false;
  }
}
const columns = document.querySelector('.columns');
function leaveCrumbs(event) {
  const link = event.target.closest('a');
  if (!running || !link || link.contains(event.relatedTarget)) return;
  const bounds = track.getBoundingClientRect();
  const box = link.getBoundingClientRect();
  if (bounds.width) sprinkle((box.left + box.width / 2 - bounds.left) / bounds.width);
}
columns.addEventListener('pointerover', leaveCrumbs);
columns.addEventListener('focusin', leaveCrumbs);

let lastPass = -1;
// The AMR carries a maple leaf to the helper at the computer.
function sweep(seconds) {
  const t = seconds % 18;
  const ease = (a, b) => {
    const u = Math.max(0, Math.min(1, (t - a) / (b - a)));
    return u * u * (3 - 2 * u);
  };
  const width = track.clientWidth;
  const dock = width - 84;
  // Wait for the bird to take off before turning the scanner and cab.
  const returning = t >= 12.35 && t < 17.85;
  const drive = ease(12.65, 17.65);
  const trip = ease(2.6, 8.6) - drive;
  const lower = ease(12.35, 12.65) - ease(17.48, 17.78);
  // The cautious AMR inches back, flashes twice, then tries again.
  const pause = ease(8, 8.3) - ease(8.6, 9);
  const helperX = 19;
  const cart = dock + (49 - dock) * trip + 9 * pause;
  const translate = (el, x, y = 0) => {
    el.style.transform = 'translate(' + Math.round(x) + 'px,' + Math.round(y) + 'px)';
  };
  amr.style.transform = 'translateX(' + Math.round(cart) + 'px) scaleX(' + (returning ? -1 : 1) + ')';
  blade.setAttribute('transform', 'translate(' + (6 * (1 - lower)) + ' 0)');
  blade.setAttribute('opacity', lower);
  const beep = (t > 8.06 && t < 8.22) || (t > 8.36 && t < 8.54);
  signal.setAttribute('opacity', beep ? 1 : 0);

  // Give the AMR a head start. The cat follows, stops to watch, then
  // trots back with its passenger before the vehicle reaches the tree.
  const follow = ease(3.6, 7.3) - ease(14.1, 16.95);
  const catX = width - 34 - Math.min(260, width * .34, (width - 182) * .72) * follow;
  const stride = Math.abs(Math.sin(follow * Math.PI * 9));
  const homeward = t >= 14.15 && t < 17.25;
  const look = ease(12.1, 13.2) - ease(13.6, 14);
  const bob = 3 * stride;
  cat.style.transform = 'translate(' + Math.round(catX) + 'px,' + -Math.round(bob) +
    'px) scaleX(' + (homeward ? -1 : 1) + ')';
  face.setAttribute('transform', 'rotate(' + (15 * look - 12 * (ease(1, 1.6) - ease(2, 2.6))) + ' 10 14)');
  tail.setAttribute('transform', 'rotate(' + (9 * Math.sin(t * Math.PI) - 8 * look) + ' 25 20)');

  // Hop off the cat onto the scanner, startle at the double beep,
  // then fly ahead for a nose-to-beak greeting before perching again.
  const board = ease(2.1, 3.02);
  const greet = ease(12, 13.22);
  const perch = ease(13.55, 14.04);
  // Hop between ears as the cat turns, rather than sliding across its face.
  const turn = ease(14, 14.3) - ease(17.1, 17.4);
  const flap = Math.sin(Math.PI * board) + Math.sin(Math.PI * greet)
    + Math.sin(Math.PI * perch) + .45 * Math.sin(Math.PI * turn);
  const startled = Math.sin(Math.PI * ease(8.08, 8.85));
  const catEar = catX + 10 + 12 * turn;
  const birdX = (catEar * (1 - board) + (cart + 36) * board) * (1 - greet)
    + (catX - 6 + (catEar - catX + 6) * perch) * greet;
  const birdY = ((17 + bob) * (1 - board) + 22 * board) * (1 - greet)
    + (6 + (11 + bob) * perch) * greet + 14 * flap + 9 * startled;
  bird.style.transform = 'translate(' + Math.round(birdX - 9) + 'px,' + -Math.round(birdY) +
    'px) scaleX(' + (t > 11.65 && t < 17.25 ? -1 : 1) + ')';
  wing.setAttribute('d', flap + startled > .1 && Math.sin(38 * t) > 0
    ? 'M9 10V5h2V1h4v6h-2v3z' : 'M9 8h5v4H9z');

  // Type facing left, pause at the beep, then rise and turn to the cart.
  const seated = 1 - ease(8.22, 8.95) + ease(17, 17.85);
  const typing = 1 - ease(7.95, 8.1) + ease(17.85, 18);
  const tap = (.5 + .5 * Math.cos(t * Math.PI * 6)) * typing;
  const glance = ease(8.06, 8.25) - ease(8.55, 8.95);
  const left = t < 8.6 || t >= 17.4;
  torso.setAttribute('transform', 'translate(' + (helperX + (left ? 34 : 0)) + ' ' +
    (6 * seated) + ') scale(' + (left ? -1 : 1) + ' 1)');
  typingPose.setAttribute('opacity', left ? 1 : 0);
  standingPose.setAttribute('opacity', left ? 0 : 1);
  if (left) {
    // Stagger the wrists so each glove reaches the keys on its own beat.
    farArm.setAttribute('transform', 'rotate(' + (9 * tap) + ' 21 18)');
    nearArm.setAttribute('transform', 'rotate(' + (11 * (typing - tap) - 3) + ' 17 19)');
    profileHead.setAttribute('transform', 'rotate(' + (8 + 3 * tap - 19 * glance) + ' 17 15)');
    profileEye.setAttribute('opacity', t > 4.2 && t < 4.35 ? 0 : 1);
  }
  const hip = 27 + 6 * seated;
  const joints = 'M14 ' + hip + 'L' + (13 - 7 * seated) + ' 33V41h-3' +
    'M22 ' + hip + 'L' + (22 - 10 * seated) + ' 33V41h' + (4 - 7 * seated);
  for (const leg of [legs, shins]) {
    leg.setAttribute('transform', 'translate(' + helperX + ' 0)');
    leg.setAttribute('d', joints);
  }
  const chars = t < 8 ? 1 + Math.floor(t * 6) % 8 : 8;
  codeLine.setAttribute('d', 'M5 22h' + chars + 'v1H5z');

  // Reach only once upright. The leaf stays on the deck until contact.
  const drop = ease(.1, 2.45);
  const take = ease(9.28, 9.69);
  const reach = ease(8.96, 9.28) - take;
  extension.setAttribute('d', 'M32 21h' + (2 + 7 * reach));
  glove.setAttribute('transform', 'translate(' + 7 * reach + ' 0)');
  const slip = ease(9.7, 10.2);
  const recover = ease(10.2, 10.6);
  const toss = ease(10.2, 11.25);
  const lift = ease(11.3, 11.95) - ease(12.35, 13.25);
  const wave = Math.sin((t - 14) * 6) * (ease(14, 14.5) - ease(16, 16.5));
  const angle = seated * 50 + 7 * reach + 58 * (ease(9.88, 10.2) - recover)
    - 46 * lift - 45 * (ease(13.6, 14.2) - ease(16.5, 17)) + 22 * wave;
  hand.setAttribute('transform', 'rotate(' + angle + ' 25 19)');
  const tilt = seated * 9 - 19 * glance + 22 * (slip - recover)
    - 13 * Math.sin(toss * Math.PI) + 10 * lift;
  head.setAttribute('transform', 'rotate(' + tilt + ' 17 15)');
  eyes.setAttribute('d', t > 11.24 && t < 11.4
    ? 'M15 10h4v1h-4zm7 0h4v1h-4z' : 'M16 7h2v4h-2zm7 0h2v4h-2z');
  sweat.setAttribute('opacity', ease(9.85, 10.05) - ease(11.5, 11.85));
  sweat.setAttribute('transform', 'translate(0 ' + Math.round(6 * ease(10, 11.6)) + ')');
  const rad = angle * Math.PI / 180;
  const loadX = cart + 15 + (1 - drop) * 27 - 6 * Math.sin(drop * 2 * Math.PI);
  const loadY = 24 + (1 - drop) * 12;
  const airborne = Math.sin(toss * Math.PI);
  const pocket = ease(12.35, 13.15);
  const leafX = loadX * (1 - take) + (helperX + 25 + 11 * Math.cos(rad)) * take + 6 * airborne - 14 * pocket;
  const leafY = loadY * (1 - take) + (33 - 11 * Math.sin(rad)) * take
    - 4 * (slip - recover) + 13 * airborne - 10 * pocket;
  leaf.style.transform = 'translate(' + (leafX - 7.5) + 'px,' + (7.5 - leafY) +
    'px) rotate(' + (drop * 360 + angle / 2 + toss * 360) + 'deg) scale(' + (1 - pocket) + ')';
  leaf.style.opacity = ease(0, .5) - pocket;

  // Snow falls across the whole divider. Only the ground under the
  // return route is cleared, so the drifts stay still as the AMR passes.
  const count = Math.ceil(width / 23);
  while (flakes.length < count) flakes.push(lane.appendChild(document.createElement('i')));
  while (flakes.length > count) flakes.pop().remove();
  lane.style.setProperty('--depth', ease(.2, 7));
  const cleared = drive === 0 ? 0 : Math.min(width - 83, Math.round(cart) + 44 + 6 - 43);
  lane.style.setProperty('--cleared', cleared + 'px');
  const snowfall = 1 - ease(8, 11.5) + ease(16.5, 18);
  flakes.forEach((flake, i) => {
    const phase = (t * (i % 2 ? 5 : 7) / 18 + i * .618) % 1;
    const sway = 6 * Math.sin(phase * 4 + i);
    translate(flake, width * ((i + .5) / count) + sway, 49 * phase);
    flake.style.opacity = Math.sin(phase * Math.PI) * snowfall;
  });
  const pass = Math.floor(seconds / 9);
  if (pass !== lastPass) {
    lastPass = pass;
    sprinkle(.31);
    sprinkle(.72);
  }
  for (const crumb of crumbs) {
    const x = crumb.position * width;
    if (x >= cart && x <= cart + 44) crumb.hidden = true;
  }
}

const motionPreference = window.matchMedia('(prefers-reduced-motion: reduce)');
let paused = motionPreference.matches;
let running = false;
let elapsed = 0;
let frame, previous;
function tick(now) {
  if (!running) return;
  elapsed += Math.min(64, now - (previous ?? now)) / 1000;
  previous = now;
  paintDelivery(elapsed % 18, parts);
  sweep(elapsed);
  frame = requestAnimationFrame(tick);
}
function syncCrew() {
  cancelAnimationFrame(frame);
  previous = undefined;
  running = !paused && !home.hidden && !document.hidden;
  crew.classList.toggle('paused', paused);
  crew.title = (paused ? 'Play' : 'Pause') + ' the robot crew';
  crew.setAttribute('aria-label', crew.title);
  if (running) frame = requestAnimationFrame(tick);
}
crew.hidden = track.hidden = false;
relay.removeAttribute("hidden");
paintDelivery(0, parts);
sweep(0);
new ResizeObserver(() => { if (!home.hidden) sweep(elapsed); }).observe(track);
crew.onclick = () => { paused = !paused; syncCrew(); };
motionPreference.addEventListener('change', event => { paused = event.matches; syncCrew(); });
document.addEventListener('visibilitychange', syncCrew);
window.addEventListener('hashchange', syncCrew);
syncCrew();
