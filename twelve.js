async function initTwelveFromJson(section) {
  const root = document.querySelector('#twelve-weeks');
  const find = selector => root.querySelector(selector);
  const status = find('#journal-status');
  let data;
  try {
    const response = await fetch('twelve.json', {cache:'no-store'});
    if (!response.ok) throw Error('Journal unavailable');
    data = await response.json();
    if (!root.isConnected) return;
    if (!Number.isFinite(Date.parse(data.start))) throw Error('Invalid start date');
  } catch {
    status.textContent = 'Couldn’t open the journal. Please reload to try again.';
    return;
  }

  const prompts = [
    ['gain', 'Gain', 'What did I learn, try, or discover?', 'bulb'],
    ['letGo', 'Let go', 'What would I like to do less of?', 'maple-leaf'],
    ['improve', 'Improve', 'What could I try differently next time?', 'blocks'],
    ['enjoy', 'Enjoy', 'What made me feel alive?', 'wildflower']
  ];
  const make = (tag, text) => {
    const el = document.createElement(tag);
    el.textContent = text;
    return el;
  };
  // Calendar arithmetic uses UTC dates so daylight saving never skips a page.
  const now = new Date();
  const today = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  const start = Date.parse(data.start);
  const dates = Array.from({length:84}, (_, i) => new Date(start + i * 86400000));
  const iso = i => dates[i].toISOString().slice(0, 10);
  const format = (i, options) => dates[i].toLocaleDateString('en-US', {timeZone:'UTC', ...options});
  const short = i => format(i, {month:'short', day:'numeric'});
  const full = i => format(i, {weekday:'long', month:'long', day:'numeric', year:'numeric'});
  const current = dates.findIndex(date => date.getTime() === today);
  let selected = current >= 0 ? current : today < start ? 0 : dates.length - 1;

  const storageKey = 'friendly-casper:journal:' + data.start;
  const storage = find('.journal-storage');
  const hint = 'Saved in this browser only. Clearing site data removes your notes.';
  let notes = {};
  let readable = true;
  try {
    notes = JSON.parse(localStorage.getItem(storageKey) || '{}');
    if (!notes || typeof notes !== 'object' || Array.isArray(notes)) throw Error();
    storage.textContent = hint;
  } catch {
    notes = {};
    readable = false;
    storage.textContent = 'Storage unavailable. Export your notes before leaving this page.';
  }
  // Existing published logs remain read-only. Ignore legacy scores.
  const published = new Map((data.logs || []).map(day => [
    day.date, (day.items || []).map(item => item.thing || item.name).filter(Boolean)
  ]));
  const hasEntry = i => published.get(iso(i))?.length ||
    prompts.some(([key]) => notes[iso(i)]?.[key]?.trim());

  const week = find('.journal-week select');
  const [prev, next] = root.querySelectorAll('.journal-week button');
  const jump = find('#journal-today');
  const daily = find('#journal-day');
  const all = find('#journal-all');
  const pack = find('#journal-pack');
  const filter = find('#journal-review select');
  const download = find('#journal-export');
  const entries = find('#journal-entries');
  const fields = new Map();
  const savedLog = make('p', '');
  savedLog.className = 'journal-published';
  find('#journal-prompts').before(savedLog);

  find('#journal-range').textContent = short(0) + ', ' + dates[0].getUTCFullYear() +
    ' — ' + short(83) + ', ' + dates[83].getUTCFullYear();
  for (let i = 0; i < dates.length; i += 7) {
    week.add(new Option('Week ' + (i / 7 + 1) + '   ·   ' + short(i) + ' – ' + short(i + 6), i));
  }
  const trail = find('#week-trail');
  const stops = Array.from(week.options, (option, i) => {
    const stop = make('button', String(i + 1));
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

  function save() {
    const entry = {};
    for (const [key, field] of fields) {
      if (field.value.trim()) entry[key] = field.value;
    }
    if (Object.keys(entry).length) notes[iso(selected)] = entry;
    else delete notes[iso(selected)];
    markDay(buttons[selected % 7], selected);
    markWeek(Math.floor(selected / 7));
    try {
      if (!readable) throw Error();
      localStorage.setItem(storageKey, JSON.stringify(notes));
      storage.textContent = hint;
    } catch {
      storage.textContent = 'Unable to save. Use Looking back → Export notes before leaving.';
    }
  }

  function resize(field) {
    field.style.height = 'auto';
    field.style.height = field.scrollHeight + 'px';
  }
  for (const [key, name, question, icon] of prompts) {
    filter.add(new Option(name, key));
    const label = make('label', '');
    const img = document.createElement('img');
    img.src = 'assets/pixels/' + icon + '.svg';
    img.alt = '';
    const field = document.createElement('textarea');
    field.rows = 1;
    field.placeholder = question;
    field.setAttribute('aria-label', name + ' — ' + question);
    field.oninput = () => { resize(field); save(); };
    fields.set(key, field);
    label.append(img, make('span', name), field);
    find('#journal-prompts').append(label);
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
    download.hidden = !review || !dates.some((_, i) => hasEntry(i));
  }

  function openDay(i) {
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
    savedLog.textContent = (published.get(iso(i)) || []).join('\n');
    savedLog.hidden = !savedLog.textContent;
    for (const [key, field] of fields) {
      field.value = notes[iso(i)]?.[key] || '';
      resize(field);
    }
  }

  function review() {
    switchView(all);
    entries.replaceChildren();
    for (let i = dates.length - 1; i >= 0; i--) {
      if (!hasEntry(i)) continue;
      const group = make('div', '');
      const date = make('button', full(i));
      date.onclick = () => { openDay(i); buttons[i % 7].focus(); };
      group.append(date);
      if (!filter.value && published.get(iso(i))?.length) {
        group.append(make('p', published.get(iso(i)).join('\n')));
      }
      for (const [key, name] of prompts) {
        const text = notes[iso(i)]?.[key];
        if (!text || (filter.value && filter.value !== key)) continue;
        const line = make('p', '');
        line.append(make('strong', name), make('span', text));
        group.append(line);
      }
      if (group.childElementCount > 1) entries.append(group);
    }
    if (!entries.childElementCount) {
      entries.append(make('p', filter.value ? 'No notes in this category yet.' :
        'Your reflections will appear here as you write. A single sentence is enough.'));
    }
  }

  download.onclick = () => {
    const lines = ['# 12-week quest log'];
    dates.forEach((_, i) => {
      if (!hasEntry(i)) return;
      lines.push('## ' + full(i), ...(published.get(iso(i)) || []));
      for (const [key, name] of prompts) {
        const text = notes[iso(i)]?.[key];
        if (text) lines.push('### ' + name, text);
      }
    });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(new Blob([lines.join('\n\n')], {type:'text/markdown'}));
    link.download = 'quest-log-' + data.start + '.md';
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  };
  // Each souvenir leads back to its story in the portfolio.
  const memories = [
    ['case', 'Toolkit', '2023 · NXP', 'Building tools at NXP',
      'I built tools that prepared data and checked the results automatically.', 'See my internship', 'experience/stop-2'],
    ['graduation', 'Cap', '2024 · NSYSU → NCKU', 'A new field',
      'I graduated in computer science and started a master’s in artificial intelligence at NCKU.', 'See my journey', 'experience/stop-3'],
    ['award', 'Trophy', '2024 · Taiwan Datathon', 'Best Team Award',
      'My teammates and I won the Best Team Award for our work with intensive care data.', 'See my journey', 'experience/stop-3'],
    ['microscope', 'Lens', '2025 · MIDL', 'Presenting PathGenIC',
      'I presented our work on helping a model describe a pathology image using examples of other images and reports.', 'Read the paper summary', 'publications'],
    ['conference', 'Badge', '2026 · CVPR', 'My first CVPR paper',
      'Could I store several images in one matrix and recover each at a different frequency? That question grew into Free Sinewich.', 'Read the paper summary', 'publications'],
    ['plane', 'Flight', '2026 · Berkeley', 'A summer at BAIR',
      'A summer grant took me to Berkeley, where I explored how to merge robot policies while preserving the skills each had learned.', 'See my Berkeley story', 'experience/stop-6'],
    ['maple-leaf', 'Maple leaf', '2026 · Toronto', 'Visiting Vector',
      'At the University of Toronto and Vector Institute, I explored how robots could combine familiar skills to solve unfamiliar tasks.', 'See my Toronto story', 'experience/stop-7'],
    ['sketchbook', 'Sketch', 'Sketchbook', 'Everyday life, in drawings',
      'I collected drawings of friends, strangers, animals and little moments, from a tea break to a squirrel in Toronto.', 'Open my sketchbook', 'drawings']
  ];
  const inventory = find('#pack-items');
  const story = find('.pack-story');
  const items = memories.map(([icon, label, place, title, text, action, route]) => {
    const item = make('button', '');
    const img = document.createElement('img');
    img.src = 'assets/pixels/' + icon + '.svg';
    img.alt = '';
    item.append(img, make('span', label));
    item.title = title;
    item.onclick = () => {
      items.forEach(other => other.setAttribute('aria-pressed', String(other === item)));
      story.querySelector('img').src = img.src;
      story.querySelector('small').textContent = place;
      story.querySelector('h4').textContent = title;
      story.querySelector('p').textContent = text;
      const link = story.querySelector('a');
      link.href = '#' + route;
      link.textContent = action + ' →';
    };
    inventory.append(item);
    return item;
  });
  items[4].click(); // Open on the CVPR badge.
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
