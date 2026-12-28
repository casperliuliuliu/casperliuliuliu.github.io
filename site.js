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

// One clock keeps both grippers on the same parcel through the handoff.
function paintDelivery(seconds, parts) {
  // Slow the relay, then give the arm time to inspect the delivery.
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

  // The ground is at y=43 and the bottom of the photograph is y=0.
  const truck = 17 + 47 * (ease(.5, 2.6) - ease(3.7, 5.8));
  const fork = -3 - 9 * (ease(2.6, 3.2) - ease(3.55, 4.1));
  const courier = 98 - 21 * progress(3.84, 4.55) - 26 * progress(4.85, 5.5) + 47 * progress(7.2, 8.25);
  const feet = 43 * (1 - progress(3.7, 4.55) + progress(7.2, 8.25))
    - arc(3.7, 4.55, 23) - arc(4.85, 5.5, 10) - arc(7.2, 8.25, 23);
  const grip = -12 + 12 * (ease(5.6, 6.05) - ease(6.3, 6.8));
  move(parts.lift, truck, 43);
  move(parts.fork, 0, fork);
  move(parts.hopper, courier, feet);
  move(parts.grip, 0, grip);
  // Approach, make a tentative tug, then lift and carefully lower the box.
  const approach = ease(7.1, 8.25);
  const retreat = ease(12.45, 13.8);
  const wristX = 24 + 11 * (approach - retreat);
  const boxY = -3 * arc(8.45, 8.95, 1) - 7 * ease(9.5, 10.15) + 47 * ease(10.35, 12.2);
  const padY = -10 - 2 * approach - arc(7.1, 8.25, 8)
    + boxY - 38 * retreat;
  move(parts.magnet, wristX, padY);
  parts.lamp.setAttribute('fill', t >= 8.25 && t < 12.4 ? '#67f4b5' : '#ffad46');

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
  parts.surprise.setAttribute('opacity', t > 8.88 && t < 9.5 ? 1 : 0);

  // The courier flicks a maple leaf to the truck, then the arm gets a hat.
  const wave = Math.sin(t * Math.PI * 2 / 4.8);
  parts.canopy.setAttribute('transform', 'translate(3 -4) rotate(' + (wave * 2) + ' 115 20)');
  const flutter = (leaf, x, y, angle) => {
    leaf.setAttribute('transform', 'translate(' + x + ' ' + y + ') rotate(' + angle + ')');
  };
  const fall = ease(0, 2.35);
  const toss = ease(3.4, 5.8);
  const gust = ease(7.15, 8.9);
  const drift = ease(10.35, 14.1);
  let x, y, tilt;
  if (t < 3.4) {
    x = 101 - 6 * fall - 10 * Math.sin(fall * Math.PI);
    y = 3 + 8 * fall;
    tilt = 30 * Math.cos(fall * Math.PI * 3);
  } else if (t < 7.15) {
    x = 95 + (truck - 96) * toss;
    y = 11 + 5 * toss - arc(3.4, 5.8, 17);
    tilt = -30 - 330 * toss;
  } else if (t < 10.35) {
    x = 16 + (ex - 16) * gust - arc(7.15, 8.9, 16);
    y = 16 + (ey - 26) * gust - arc(7.15, 8.9, 10);
    tilt = 340 * gust;
  } else {
    x = ex + (108 - ex) * drift + 6 * Math.sin(drift * Math.PI * 4);
    y = (ey - 10) * (1 - drift) + 39 * drift - arc(10.35, 14.1, 12);
    tilt = -20 + 50 * Math.sin(drift * Math.PI * 5);
  }
  flutter(parts.mapleLeaf, x, y, tilt);
  parts.mapleLeaf.setAttribute('opacity', 1 - ease(14.1, 14.4));
  // Watch the red leaf and look up when it lands on the arm.
  const distance = Math.max(1, Math.hypot(x - ex, y - ey));
  if (t < 10.7) move(parts.pupil, 2 * (x - ex) / distance, 2 * (y - ey) / distance);
  else move(parts.pupil, (wristX - ex) / 11, (padY - ey) / 14);
  parts.curious.setAttribute('opacity', ease(2, 2.3) - ease(3.4, 3.7));

  // A gold leaf tickles the sleeper awake. It clears the lane while the
  // courier is on the photo and reverses home before the courier lands.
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

  if (t < 3.4) move(parts.cargo, truck + 18, 43 + fork);
  else if (t < 6.1) move(parts.cargo, courier - 16, feet + grip);
  else move(parts.cargo, 35, boxY);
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
const parts = Object.fromEntries(Array.from(crew.querySelectorAll('[id]'), part => [part.id, part]));
const track = document.querySelector('.sweep');
const vacuum = track.querySelector('.vacuum');
const amr = track.querySelector('.amr');
const head = track.querySelector('.helper-head');
const eyes = track.querySelector('.helper-eyes');
const sweat = track.querySelector('.sweat');
const signal = track.querySelector('.signal');
const hand = track.querySelector('.helper-arm');
const leaf = track.querySelector('.delivery-leaf');
const lane = track.querySelector('.snow-lane');
const flakes = lane.querySelectorAll('i');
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
// The AMR waits under the tree for its cargo. The cleaner follows at a
// safe distance, turning back first to clear the drift near the tree.
function sweep(seconds) {
  const t = seconds % 18;
  const ease = (a, b) => {
    const u = Math.max(0, Math.min(1, (t - a) / (b - a)));
    return u * u * (3 - 2 * u);
  };
  const width = track.clientWidth;
  const dock = width - 99;
  const trip = ease(2.6, 8.6) - ease(11.5, 17.8);
  // The cautious AMR inches back, flashes twice, then tries again.
  const pause = ease(8, 8.3) - ease(8.6, 9);
  const cart = dock + (43 - dock) * trip + 9 * pause;
  const follow = ease(3.1, 9.1) - ease(11, 17.1);
  const cleaner = Math.max(cart + 50, width - 48 + (99 - (width - 48)) * follow);
  const translate = (el, x, y = 0) => {
    el.style.transform = 'translate(' + Math.round(x) + 'px,' + Math.round(y) + 'px)';
  };
  translate(amr, cart);
  const beep = (t > 8.06 && t < 8.22) || (t > 8.36 && t < 8.54);
  signal.setAttribute('opacity', beep ? 1 : 0);
  const hop = Math.sin(Math.PI * ease(10.4, 10.95));
  vacuum.style.transform = 'translate(' + Math.round(cleaner) + 'px,' + (-7 * hop) +
    'px) scaleX(' + (t < 10.68 ? -1 : 1) + ')';

  // The helper dozes off, jolts awake at the second beep and fumbles
  // the leaf. Its hand dips after the leaf and flips it up for a catch.
  const nap = ease(2.5, 4.3) - ease(8.36, 8.55);
  const startle = ease(8.36, 8.53) - ease(8.53, 8.93);
  const drop = ease(.1, 2.45);
  const take = ease(9, 9.55);
  const slip = ease(9.7, 10.2);
  const recover = ease(10.2, 10.6);
  const toss = ease(10.2, 11.25);
  const lift = ease(11.3, 11.95) - ease(12.35, 13.25);
  const wave = Math.sin((t - 14) * 6) * (ease(14, 14.5) - ease(16, 16.5));
  const angle = 65 * nap - 35 * startle + 58 * (ease(9.88, 10.2) - recover)
    - 46 * lift - 45 * (ease(13.6, 14.2) - ease(16.5, 17)) + 22 * wave;
  hand.setAttribute('transform', 'rotate(' + angle + ' 25 19)');
  const tilt = nap * (18 + 6 * Math.sin(t * 3)) - 16 * startle + 22 * (slip - recover)
    - 13 * Math.sin(toss * Math.PI) + 10 * lift;
  head.setAttribute('transform', 'translate(0 ' + Math.round(2 * nap - 3 * startle) + ') rotate(' + tilt + ' 17 15)');
  eyes.setAttribute('d', nap > .6 || (t > 11.24 && t < 11.4)
    ? 'M15 10h4v1h-4zm7 0h4v1h-4z' : 'M16 7h2v4h-2zm7 0h2v4h-2z');
  sweat.setAttribute('opacity', ease(9.85, 10.05) - ease(11.5, 11.85));
  sweat.setAttribute('transform', 'translate(0 ' + Math.round(6 * ease(10, 11.6)) + ')');
  const rad = angle * Math.PI / 180;
  const loadX = cart + 15 + (1 - drop) * 70 - 9 * Math.sin(drop * 2 * Math.PI);
  const loadY = 24 + (1 - drop) * 11;
  const airborne = Math.sin(toss * Math.PI);
  const pocket = ease(12.35, 13.15);
  const leafX = loadX * (1 - take) + (25 + 11 * Math.cos(rad)) * take + 6 * airborne - 14 * pocket;
  const leafY = loadY * (1 - take) + (33 - 11 * Math.sin(rad)) * take
    - 4 * (slip - recover) + 13 * airborne - 10 * pocket;
  leaf.style.transform = 'translate(' + (leafX - 7.5) + 'px,' + (7.5 - leafY) +
    'px) rotate(' + (drop * 360 + angle / 2 + toss * 360) + 'deg) scale(' + (1 - pocket) + ')';
  leaf.style.opacity = ease(0, .5) - pocket;

  const laneWidth = lane.clientWidth;
  const remaining = Math.min(1, Math.max(0, (width - 24 - cleaner - 32) / laneWidth));
  lane.style.setProperty('--bank', 100 * (t < 10 ? ease(.2, 6) : remaining) + '%');
  lane.style.opacity = 1 - ease(17.3, 18);
  flakes.forEach((flake, i) => {
    const phase = (t / 3 + i * .37) % 1;
    translate(flake, laneWidth * ((i + .5) / 6) + 4 * Math.sin(phase * 6), 36 * phase);
    flake.style.opacity = Math.sin(phase * Math.PI) * (1 - ease(10, 13));
  });
  const pass = Math.floor(seconds / 9);
  if (pass !== lastPass) {
    lastPass = pass;
    sprinkle(.31);
    sprinkle(.72);
  }
  for (const crumb of crumbs) {
    const x = crumb.position * width;
    if ((x >= cleaner && x <= cleaner + 32) || (x >= cart && x <= cart + 44)) crumb.hidden = true;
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
paintDelivery(0, parts);
sweep(0);
new ResizeObserver(() => { if (!home.hidden) sweep(elapsed); }).observe(track);
crew.onclick = () => { paused = !paused; syncCrew(); };
motionPreference.addEventListener('change', event => { paused = event.matches; syncCrew(); });
document.addEventListener('visibilitychange', syncCrew);
window.addEventListener('hashchange', syncCrew);
syncCrew();
