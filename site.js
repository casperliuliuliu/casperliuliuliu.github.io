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
    const response = await fetch(article ? 'posts/' + file + '.html' : 'sections/' + page + '.html', {signal});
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

// Keep both robots and the ball in sync when visitors pause the scene.
const catchScene = document.querySelector('.catch');
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
function pauseCatch(paused) {
  catchScene.classList.toggle('paused', paused);
  catchScene.title = (paused ? 'Resume' : 'Pause') + ' robots playing catch';
  catchScene.setAttribute('aria-label', catchScene.title);
}
pauseCatch(reducedMotion.matches);
catchScene.hidden = false;
catchScene.addEventListener('click', () => pauseCatch(!catchScene.classList.contains('paused')));
reducedMotion.addEventListener('change', event => pauseCatch(event.matches));
