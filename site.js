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
  move(parts.pupil, t > 8.95 && t < 9.5 ? -2 : (wristX - ex) / 11, (padY - ey) / 14);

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
  // A smaller leaf settles behind the courier on the return trip.
  const gold = progress(5, 9);
  flutter(parts.goldLeaf, 111 - 33 * gold + 7 * Math.sin(gold * Math.PI * 3),
    4 + 37 * gold, gold * 390);
  parts.goldLeaf.setAttribute('opacity', ease(5, 5.4) - ease(12, 13));

  if (t < 3.4) move(parts.cargo, truck + 18, 43 + fork);
  else if (t < 6.1) move(parts.cargo, courier - 16, feet + grip);
  else move(parts.cargo, 35, boxY);
}

const crew = document.querySelector('.crew');
const parts = Object.fromEntries(['canopy','mapleLeaf','goldLeaf','lift','fork','hopper','grip','cargo','armOutline','armMetal','armShine','magnet','elbow','lens','pupil','lamp','surprise'].map(id => [id, crew.querySelector('#' + id)]));
const track = document.querySelector('.sweep');
const vacuum = track.querySelector('svg');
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
    crumb.position = Math.min(.98, Math.max(.02, position + offset));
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
function sweep(seconds) {
  const pass = Math.floor(seconds / 10);
  const direction = pass % 2 ? -1 : 1;
  const fraction = seconds / 10 - pass;
  const position = direction > 0 ? fraction : 1 - fraction;
  if (pass !== lastPass) {
    lastPass = pass;
    sprinkle(direction > 0 ? .31 : .69);
    sprinkle(direction > 0 ? .81 : .19);
  }
  vacuum.style.left = (position * 100) + '%';
  vacuum.style.transform = 'translateX(-' + (position * 100) + '%) scaleX(' + direction + ')';
  const width = track.clientWidth;
  const botWidth = vacuum.clientWidth;
  const left = position * (width - botWidth);
  for (const crumb of crumbs) {
    const x = crumb.position * width;
    if (x >= left && x <= left + botWidth) crumb.hidden = true;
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
crew.onclick = () => { paused = !paused; syncCrew(); };
motionPreference.addEventListener('change', event => { paused = event.matches; syncCrew(); });
document.addEventListener('visibilitychange', syncCrew);
window.addEventListener('hashchange', syncCrew);
syncCrew();
