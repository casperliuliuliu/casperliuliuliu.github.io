const cycleDays = 12 * 7;
const cycleData = fetch('twelve.json', {cache:'no-store'}).then(response => {
  if (!response.ok) throw Error('Journal unavailable');
  return response.json();
});

function setupCampsite(camp, signal) {
  const scenes = ['morning', 'noon', 'sunset', 'night'];
  let timer;
  function show(scene) {
    camp.dataset.sky = scene;
    const next = scenes[(scenes.indexOf(scene) + 1) % scenes.length];
    camp.title = 'Two robots at camp · ' + scene + '. Tap to preview ' + next + '.';
    camp.setAttribute('aria-label', camp.title);
  }
  function sync() {
    const hour = new Date().getHours();
    show(hour < 5 || hour >= 20 ? 'night' : hour < 11 ? 'morning' : hour < 17 ? 'noon' : 'sunset');
    timer = setTimeout(sync, 60000);
  }
  camp.onclick = () => {
    clearTimeout(timer);
    show(scenes[(scenes.indexOf(camp.dataset.sky) + 1) % scenes.length]);
    timer = setTimeout(sync, 12000);
  };
  signal.addEventListener('abort', () => clearTimeout(timer), {once:true});
  sync();
}

async function initTwelveFromJson(section, signal) {
  const root = document.querySelector('#twelve-weeks');
  const find = selector => root.querySelector(selector);
  setupCampsite(find('.campsite'), signal);
  const status = find('#journal-status');
  let data;
  try {
    data = await cycleData;
    if (!root.isConnected) return;
    if (!Number.isFinite(Date.parse(data.start))) throw Error('Invalid start date');
  } catch {
    status.textContent = 'Couldn’t open the journal. Please reload to try again.';
    return;
  }

  const icons = new Map([
    ['Website', 'blocks'], ['Art', 'sketchbook'], ['Movement', 'fire'],
    ['Learning', 'bulb'], ['Exchange', 'plane'], ['Routine', 'clock'],
    ['Leisure', 'island'], ['Research', 'microscope'], ['Interview', 'case'],
    ['PhD', 'graduation'], ['Exploration', 'maple-leaf'],
    ['Let go', 'maple-leaf'], ['Improve', 'blocks'], ['Enjoy', 'wildflower']
  ]);
  const icon = category => 'assets/pixels/' + (icons.get(category) || 'wildflower') + '.svg';
  const make = (tag, text) => {
    const el = document.createElement(tag);
    el.textContent = text;
    return el;
  };
  // Calendar arithmetic uses UTC dates so daylight saving never skips a page.
  const now = new Date();
  const today = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  const start = Date.parse(data.start);
  const dates = Array.from({length:cycleDays}, (_, i) => new Date(start + i * 86400000));
  const iso = i => dates[i].toISOString().slice(0, 10);
  const format = (i, options) => dates[i].toLocaleDateString('en-US', {timeZone:'UTC', ...options});
  const short = i => format(i, {month:'short', day:'numeric'});
  const full = i => format(i, {weekday:'long', month:'long', day:'numeric', year:'numeric'});
  const current = dates.findIndex(date => date.getTime() === today);
  // The calendar, archive and backpack all use the same 84 days.
  const logs = new Map(data.logs.map(day => [day.date, day.items]));
  const days = dates.map((_, i) => logs.get(iso(i)) || []);
  const hasEntry = i => days[i].length > 0;
  const recorded = dates.map((_, i) => i).filter(hasEntry).reverse();
  let selected = recorded[0] ?? Math.max(current, 0);
  const categories = [...new Set(days.flat().map(item => item.category))];

  const week = find('.journal-week select');
  const [prev, next] = root.querySelectorAll('.journal-week button');
  const jump = find('#journal-today');
  const daily = find('#journal-day');
  const all = find('#journal-all');
  const pack = find('#journal-pack');
  const filter = find('#journal-review select');
  const download = find('#journal-export');
  const entries = find('#journal-entries');
  categories.forEach(name => filter.add(new Option(name, name)));

  find('#journal-range').textContent = short(0) + ', ' + dates[0].getUTCFullYear() +
    ' — ' + short(cycleDays - 1) + ', ' + dates[cycleDays - 1].getUTCFullYear();
  for (let i = 0; i < dates.length; i += 7) {
    week.add(new Option('Week ' + (i / 7 + 1) + '   ·   ' + short(i) + ' – ' + short(i + 6), i));
  }
  const trail = find('#week-trail');
  const scout = find('.scout');
  const sprite = scout.querySelector('span');
  const gift = scout.querySelector('i');
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
  let greeting = 0;
  let hideGift;
  function hop(turn = 0) {
    if (reduceMotion.matches) return;
    sprite.getAnimations().forEach(animation => animation.cancel());
    sprite.animate([
      {transform:'none'},
      {transform:'translateY(3px) scale(1.1,.8)', offset:.12},
      {transform:'translateY(-13px) rotate(' + turn + 'deg)', offset:.48},
      {transform:'translateY(2px) scale(1.08,.9)', offset:.85},
      {transform:'none'}
    ], {duration:520, easing:'ease-in-out'});
  }
  // Hold the idle bounce still while sliding between weeks.
  scout.addEventListener('transitionstart', () => scout.classList.add('sliding'));
  for (const event of ['transitionend', 'transitioncancel']) {
    scout.addEventListener(event, () => scout.classList.remove('sliding'));
  }
  scout.onclick = () => {
    const surprises = ['wildflower', 'maple-leaf', 'bulb', 'sketchbook'];
    gift.style.backgroundImage = 'url(assets/pixels/' + surprises[greeting % surprises.length] + '.svg)';
    gift.style.opacity = '1';
    clearTimeout(hideGift);
    hideGift = setTimeout(() => { gift.style.opacity = '0'; }, 1200);
    hop(++greeting % 2 ? -16 : 16);
  };
  const stops = Array.from(week.options, (option, i) => {
    const stop = make('button', String(i + 1));
    stop.className = 'week-stop';
    stop.title = option.text;
    stop.setAttribute('aria-label', option.text);
    stop.onclick = () => openDay(i * 7 + selected % 7);
    trail.append(stop);
    return stop;
  });
  function markWeek(i) {
    const first = i * 7;
    const marked = dates.slice(first, first + 7).some((_, offset) => hasEntry(first + offset));
    stops[i].classList.toggle('has-note', Boolean(marked));
    stops[i].setAttribute('aria-label', stops[i].title + (marked ? ', has notes' : ''));
  }
  stops.forEach((_, i) => markWeek(i));

  const buttons = dates.slice(0, 7).map((_, offset) => {
    const button = make('button', '');
    button.append(make('span', ''), make('b', ''));
    button.onclick = () => openDay(Number(week.value) + offset);
    find('#journal-dates').append(button);
    return button;
  });

  function markDay(button, day) {
    const marked = Boolean(hasEntry(day));
    button.classList.toggle('has-note', marked);
    button.setAttribute('aria-label', full(day) + (marked ? ', has notes' : ''));
  }

  function dateButton(i) {
    const button = make('button', full(i));
    button.onclick = () => { openDay(i); buttons[i % 7].focus(); };
    return button;
  }

  function activityRows(items) {
    const rows = document.createDocumentFragment();
    for (const category of new Set(items.map(item => item.category))) {
      const row = make('div', '');
      row.className = 'journal-row';
      const img = document.createElement('img');
      img.src = icon(category);
      img.alt = '';
      const text = items.filter(item => item.category === category).map(item => item.text).join(' ');
      row.append(img, make('strong', category), make('p', text));
      rows.append(row);
    }
    return rows;
  }

  function switchView(tab) {
    const review = tab === all;
    pack.setAttribute('aria-pressed', String(tab === pack));
    find('#journal-keepsakes').hidden = tab !== pack;
    daily.setAttribute('aria-pressed', String(tab === daily));
    all.setAttribute('aria-pressed', String(review));
    find('#journal-calendar').hidden = find('#journal-page').hidden = tab !== daily;
    find('#journal-review').hidden = !review;
    jump.hidden = tab !== daily || current < 0;
    download.hidden = !review || !recorded.length;
  }

  function openDay(i) {
    const direction = Math.sign(Math.floor(i / 7) - Math.floor(selected / 7));
    if (direction) {
      scout.style.setProperty('--facing', direction);
      gift.style.opacity = '0';
      sprite.getAnimations().forEach(animation => animation.cancel());
    }
    scout.toggleAttribute('data-edge', i >= 77);
    selected = i;
    switchView(daily);
    const first = i - i % 7;
    week.value = first;
    trail.style.setProperty('--week', first / 7);
    stops.forEach((stop, index) => stop.setAttribute('aria-pressed', String(index === first / 7)));
    prev.disabled = first === 0;
    next.disabled = first + 7 === dates.length;
    buttons.forEach((button, offset) => {
      const day = first + offset;
      markDay(button, day);
      button.firstChild.textContent = format(day, {weekday:'short'});
      button.lastChild.textContent = dates[day].getUTCDate();
      button.setAttribute('aria-pressed', String(day === i));
      button.setAttribute('aria-current', day === current ? 'date' : 'false');
    });
    find('#journal-page h3').textContent = full(i);
    const notes = find('#journal-notes');
    notes.replaceChildren(activityRows(days[i]));
    if (!hasEntry(i)) notes.append(make('p', 'No notes for this day.'));
  }

  function review() {
    switchView(all);
    entries.replaceChildren();
    for (const i of recorded) {
      const items = days[i].filter(item => !filter.value || item.category === filter.value);
      if (!items.length) continue;
      const group = make('div', '');
      group.append(dateButton(i), activityRows(items));
      entries.append(group);
    }
    if (!entries.childElementCount) entries.append(make('p', 'No notes yet.'));
  }

  download.onclick = () => {
    const lines = ['# 12-week quest log'];
    days.forEach((items, i) => {
      if (!items.length) return;
      lines.push('## ' + full(i));
      for (const item of items) lines.push('- ' + item.category + ' — ' + item.text);
    });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(new Blob([lines.join('\n\n')], {type:'text/markdown'}));
    link.download = 'quest-log-' + data.start + '.md';
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  };

  const inventory = find('#pack-items');
  const story = find('.pack-story');
  const items = categories.map(category => {
    const item = make('button', '');
    const img = document.createElement('img');
    img.src = icon(category);
    img.alt = '';
    item.append(img, make('span', category));
    item.onclick = () => {
      items.forEach(other => other.setAttribute('aria-pressed', String(other === item)));
      story.querySelector('img').src = img.src;
      story.querySelector('h4').textContent = category;
      const notes = find('#pack-notes');
      notes.replaceChildren();
      for (const i of recorded) {
        const matches = days[i].filter(entry => entry.category === category);
        if (!matches.length) continue;
        notes.append(dateButton(i), make('p', matches.map(entry => entry.text).join(' ')));
      }
    };
    inventory.append(item);
    return item;
  });
  story.hidden = !items.length;
  if (items.length) items[0].click();
  else inventory.after(make('p', 'Keepsakes will appear here with the first entry.'));
  pack.onclick = () => switchView(pack);
  daily.onclick = () => openDay(selected);
  all.onclick = filter.onchange = review;
  jump.onclick = () => openDay(current);
  prev.onclick = () => openDay(selected - 7);
  next.onclick = () => openDay(selected + 7);
  week.onchange = () => openDay(Number(week.value) + selected % 7);
  status.hidden = true;
  find('#journal-book').hidden = false;
  openDay(selected);
  if (section === 'keepsakes') switchView(pack);
}
