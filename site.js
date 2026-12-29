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

function updateCycleProgress(start, end, now = Date.now()) {
  const fraction = Math.max(0, Math.min(1, (now - start) / (end - start)));
  const percent = (Math.floor(fraction * 1000) / 10).toFixed(1);
  const bar = document.querySelector('.year-track');
  bar.style.setProperty('--elapsed', percent + '%');
  bar.setAttribute('aria-valuenow', percent);
  document.querySelector('.year-percent').textContent = percent + '%';
}
cycleData.then(data => {
  // Both boundaries are local midnight, including across daylight saving changes.
  const start = new Date(data.start + 'T00:00:00');
  if (!Number.isFinite(start.getTime())) return;
  const end = new Date(start);
  end.setDate(end.getDate() + cycleDays);
  const refresh = () => updateCycleProgress(start, end);
  refresh();
  document.querySelector('.year-progress').hidden = false;
  setInterval(refresh, 60000);
}).catch(() => {
  // Leave the bar hidden if the cycle dates are unavailable.
});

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
  document.title = page === 'about' ? 'Friendly Casper' : pages.get(page).textContent + ' · Friendly Casper';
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
      document.title = view.querySelector('h3').textContent + ' · Friendly Casper';
    } else {
      view.innerHTML = html;
      if (page === 'twelve') await initTwelveFromJson(file, signal);
      if (page === 'experience' && /^stop-\d+$/.test(file)) {
        const stop = view.querySelector('#' + file);
        if (stop) stop.checked = true;
      }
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
  const links = [...gallery.querySelectorAll('a')];
  // Use half the original pixel width for thumbnails, including optimized previews.
  for (const link of links) {
    const width = Number(link.querySelector('img').getAttribute('width'));
    if (width) link.style.maxWidth = (width / 2 + 14) + 'px'; // Include the frame.
  }
  view.querySelector('.blank-page').hidden = !!links.length;
  if (!viewer.showModal || !links.length) return;

  const stage = viewer.querySelector('.art-stage');
  const image = stage.querySelector('img');
  const details = viewer.querySelector('dl');
  const [themeName, styleName] = details.querySelectorAll('dd');
  let index = 0;

  function displayDrawing(position) {
    index = (position + links.length) % links.length;
    const link = links[index];
    const caption = link.closest('figure').querySelector('figcaption');
    const [theme, style] = (caption.dataset.details || '').split(' · ');
    image.alt = link.querySelector('img').alt;
    image.src = link.href;
    viewer.querySelector('h3').textContent = caption.textContent;
    details.hidden = !theme;
    themeName.textContent = theme;
    styleName.textContent = style || '';
    viewer.querySelector('.art-controls span').textContent =
      String(index + 1).padStart(2, '0') + ' / ' + links.length;
  }

  gallery.addEventListener('click', event => {
    const link = event.target.closest('a');
    if (!link || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    displayDrawing(links.indexOf(link));
    viewer.showModal();
  });
  viewer.querySelector('.art-close').onclick = () => viewer.close();
  viewer.querySelector('.art-prev').onclick = () => displayDrawing(index - 1);
  viewer.querySelector('.art-next').onclick = () => displayDrawing(index + 1);
  viewer.addEventListener('click', event => {
    if (event.target === viewer) viewer.close();
  });
  viewer.addEventListener('keydown', event => {
    if (event.metaKey || event.altKey || event.ctrlKey) return;
    if (event.key === 'ArrowLeft') displayDrawing(index - 1);
    if (event.key === 'ArrowRight') displayDrawing(index + 1);
  });

  let start;
  stage.addEventListener('touchstart', event => {
    start = event.touches.length === 1 ? event.touches[0] : null;
  }, {passive:true});
  stage.addEventListener('touchend', event => {
    if (!start) return;
    const end = event.changedTouches[0];
    const dx = end.clientX - start.clientX;
    const dy = end.clientY - start.clientY;
    start = null;
    if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy) * 1.5) {
      displayDrawing(index + (dx < 0 ? 1 : -1));
    }
  });
}

// The Go2 and portrait share one pause control.
function paintDelivery(seconds, parts) {
  // The portrait animation runs on an 18-second loop.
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
const parts = Object.fromEntries(Array.from(home.querySelectorAll('.crew [id]'), part => [part.id, part]));
const track = document.querySelector('.sweep');
const dog = track.querySelector('.robot-dog');
const go2Frame = dog.querySelector('.go2-frame');
const frontHub = dog.querySelector('.front-hub');
const rearHub = dog.querySelector('.rear-hub');
const lidarRotor = dog.querySelector('.lidar-rotor');
const farPaws = dog.querySelector('.far-paws');
const nearPaws = dog.querySelector('.near-paws');
const legMetal = dog.querySelector('.leg-metal');
const face = track.querySelector('.cat-face');
const tail = track.querySelector('.tail');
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
// The robot dog carries a maple leaf to the helper at the computer.
function sweep(seconds) {
  // Extend each crossing without slowing the handoff or the LiDAR.
  const extraWalk = 5;
  const extraRoll = 9;
  const clock = seconds % (18 + extraWalk + extraRoll);
  const delay = (start, duration, extra) =>
    extra * Math.max(0, Math.min(1, (clock - start) / (duration + extra)));
  const t = clock - delay(2.6, 5.4, extraWalk) - delay(12.65 + extraWalk, 5, extraRoll);
  const ease = (a, b) => {
    const u = Math.max(0, Math.min(1, (t - a) / (b - a)));
    return u * u * (3 - 2 * u);
  };
  const width = track.clientWidth;
  const dock = width - 98; // Leave room for the tail beside the maple.
  const returning = t >= 12.35 && t < 17.85;
  // Short acceleration ramps keep the middle of each crossing at a steady trot.
  const crossing = (start, end) => {
    const u = Math.max(0, Math.min(1, (t - start) / (end - start)));
    const ramp = .1;
    const edge = Math.min(u, 1 - u);
    const distance = (edge < ramp ? edge * edge / (2 * ramp) : edge - ramp / 2) / (1 - ramp);
    return u < .5 ? distance : 1 - distance;
  };
  const drive = crossing(12.65, 17.65);
  const approach = crossing(2.6, 8);
  const pause = ease(8, 8.3) - ease(8.6, 9);
  const helperX = 19;
  const route = Math.max(0, dock - 69);
  const dogX = dock - route * (approach - drive) + 9 * pause;
  const translate = (el, x, y = 0) => {
    el.style.transform = 'translate(' + Math.round(x) + 'px,' + Math.round(y) + 'px)';
  };
  dog.style.transform = 'translateX(' + Math.round(dogX) + 'px) scaleX(' + (returning ? -1 : 1) + ')';

  // Lower the hip joints to the ground before lifting the feet. Reverse to stand.
  const squat = 1 - ease(.98, 2.35) + ease(11.25, 12.04);
  const tuck = 1 - ease(.65, .98) + ease(12.04, 12.3);
  const radius = 5; // Four-unit hub plus its one-unit outer rim.
  const sink = (24 - radius - 7) * squat;
  go2Frame.setAttribute('transform', 'translate(0 ' + sink + ')');
  const roll = returning ? -route * drive / radius * 180 / Math.PI : 0;
  frontHub.setAttribute('transform', 'rotate(' + roll + ' 14 7)');
  rearHub.setAttribute('transform', 'rotate(' + roll + ' 37 7)');

  // Each diagonal pair stays planted while the other swings to its next foothold.
  // Shorten the first and last steps so all four feet settle under the hips.
  const backing = t >= 8 && t < 9;
  const length = backing ? 9 : route;
  const steps = Math.max(1, Math.ceil(length / 15));
  const step = length / steps;
  const distance = steps * (backing ? pause : returning ? 1 : approach - drive);
  const beat = Math.round(distance);
  const start = Math.max(0, beat - .5);
  const end = Math.min(steps, beat + .5);
  const u = (distance - start) / (end - start);
  const from = Math.max(0, beat - 1);
  const to = Math.min(steps, beat + 1);
  const traveled = backing ? Math.round(dogX) - 69 : returning ? route : dock - Math.round(dogX);
  const paw = (hip, pair) => {
    const swing = beat % 2 === pair;
    const anchor = swing ? from + (to - from) * u * u * (3 - 2 * u) : beat;
    const dx = (backing ? -1 : 1) * (traveled - Math.round(step * anchor));
    const dy = 15 - sink - 2.5 * tuck - (swing ? Math.min(3, step * .4) * Math.sin(Math.PI * u) : 0);

    // Intersect two equal-length links so the knee follows the foot without stretching.
    const bend = Math.sqrt(9.5 ** 2 / (dx * dx + dy * dy) - .25);
    const kneeX = hip + dx / 2 + dy * bend;
    const kneeY = 7 + dy / 2 - dx * bend;
    return 'M' + hip + ' 7L' + kneeX + ' ' + kneeY + 'L' + (hip + dx) + ' ' + (7 + dy) + 'h-2';
  };
  farPaws.setAttribute('d', paw(19, 1) + paw(32, 0));
  const near = paw(14, 0) + paw(37, 1);
  nearPaws.setAttribute('d', near);
  legMetal.setAttribute('d', near);
  // Side view of a horizontal spin. The bright stripe disappears behind the drum.
  const scan = clock * 3 * Math.PI;
  lidarRotor.setAttribute('transform', 'translate(' + (3 * Math.sin(scan)) + ' 0)');
  lidarRotor.setAttribute('opacity', Math.min(1, Math.max(0, 4 * Math.cos(scan))));
  const beep = (t > 8.06 && t < 8.22) || (t > 8.36 && t < 8.54);
  signal.setAttribute('opacity', beep ? 1 : 0);

  // The tabby rides on the dog’s back and watches the leaf land and tumble.
  const watch = ease(.8, 2.35) - ease(3, 4) + ease(9.55, 10.2) - ease(10.2, 10.8);
  const perk = Math.sin(Math.PI * ease(8.06, 8.76));
  face.setAttribute('transform', 'rotate(' + (12 - 32 * watch + 10 * perk) + ' 10 14)');
  tail.setAttribute('transform', 'rotate(' + (10 * Math.sin(clock * Math.PI) - 18 * perk) + ' 25 20)');

  // Type facing left, pause at the beep, then rise and turn to the dog.
  const seated = 1 - ease(8.22, 8.95) + ease(17, 17.85);
  const typing = 1 - ease(7.95, 8.1) + ease(17.85, 18);
  const tap = (.5 + .5 * Math.cos(clock * Math.PI * 6)) * typing;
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
  const chars = t < 8 ? 1 + Math.floor(clock * 6) % 8 : 8;
  codeLine.setAttribute('d', 'M5 22h' + chars + 'v1H5z');

  // Reach only once upright. The dog holds the leaf until contact.
  const drop = ease(.1, 2.45);
  const take = ease(9.28, 9.69);
  const reach = ease(8.96, 9.28) - take;
  extension.setAttribute('d', 'M32 21h' + (2 + 10 * reach));
  glove.setAttribute('transform', 'translate(' + 10 * reach + ' 0)');
  const slip = ease(9.7, 10.2);
  const recover = ease(10.2, 10.6);
  const toss = ease(10.2, 11.25);
  const lift = ease(11.3, 11.95) - ease(12.35, 13.25);
  const wave = Math.sin((t - 14) * 6) * (ease(14, 14.5) - ease(16, 16.5));
  const angle = seated * 50 + 2 * reach + 58 * (ease(9.88, 10.2) - recover)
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
  // The leaf sails over the riders and lands on the front clip above the LiDAR.
  const loadX = Math.round(dogX) - 5 + 61 * (1 - ease(.1, 1.55));
  const loadY = 21 + 25 * (1 - ease(1.23, 2.45));
  const airborne = Math.sin(toss * Math.PI);
  const pocket = ease(12.35, 13.15);
  const leafX = loadX * (1 - take) + (helperX + 25 + 11 * Math.cos(rad)) * take + 6 * airborne - 14 * pocket;
  const leafY = loadY * (1 - take) + (33 - 11 * Math.sin(rad)) * take
    - 4 * (slip - recover) + 13 * airborne - 10 * pocket;
  leaf.style.transform = 'translate(' + (leafX - 7.5) + 'px,' + (7.5 - leafY) +
    'px) rotate(' + (drop * 360 + angle / 2 + toss * 360) + 'deg) scale(' + (1 - pocket) + ')';
  leaf.style.opacity = ease(0, .5) - pocket;

  // Snow falls across the whole divider. Only the ground under the
  // return route is cleared, so the drifts stay still as the Go2 passes.
  const count = Math.ceil(width / 23);
  while (flakes.length < count) flakes.push(lane.appendChild(document.createElement('i')));
  while (flakes.length > count) flakes.pop().remove();
  lane.style.setProperty('--depth', ease(.2, 7));
  const cleared = drive === 0 ? 0 : Math.round(dogX) + 31 - 43;
  lane.style.setProperty('--cleared', cleared + 'px');
  const snowfall = 1 - ease(8, 11.5) + ease(16.5, 18);
  flakes.forEach((flake, i) => {
    const phase = (seconds * (i % 2 ? 5 : 7) / 18 + i * .618) % 1;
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
    if (x >= dogX && x <= dogX + 44) crumb.hidden = true;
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
