/* Fashion Study, phase 1: garment library and technique cards.
 * Local-first: everything (including photos) is stored in this browser's IndexedDB.
 */
(function () {
  'use strict';

  const CATEGORIES = ['Top', 'Skirt', 'Trousers', 'Dress', 'Outerwear'];
  const STATUSES = ['Saved', 'Studied', 'In progress', 'Made'];
  const PHOTO_LABELS = ['Front', 'Back', 'Detail', 'Inside', 'Other'];
  const LOCATIONS = ['Front', 'Back', 'Sleeve', 'Other'];
  const TECH = Object.fromEntries(TECHNIQUES.map((t) => [t.id, t]));

  const app = document.getElementById('app');
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => (
    { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
  const slug = (s) => s.toLowerCase().replace(/\s+/g, '-');
  const options = (list, selected) => list.map((v) =>
    `<option${v === selected ? ' selected' : ''}>${esc(v)}</option>`).join('');
  const statusChip = (s) => `<span class="chip status ${slug(s)}">${esc(s)}</span>`;

  /* ---------- Storage ---------- */

  const dbReady = new Promise((resolve, reject) => {
    const req = indexedDB.open('fashion-study', 5);
    req.onupgradeneeded = (e) => {
      const d = req.result;
      if (e.oldVersion < 1) {
        d.createObjectStore('garments', { keyPath: 'id' });
        d.createObjectStore('photos', { keyPath: 'id' });
        d.createObjectStore('cardUser', { keyPath: 'id' });
      }
      // Textbook PDFs, keyed by BOOKS id. Kept out of backups (they're large).
      if (e.oldVersion < 2) d.createObjectStore('books', { keyPath: 'id' });
      // Casual "what should I make" chats with reference photos.
      if (e.oldVersion < 3) d.createObjectStore('ideas', { keyPath: 'id' });
      // Saved links, pictures and videos to try later (separate from ideas).
      if (e.oldVersion < 4) d.createObjectStore('inspo', { keyPath: 'id' });
      // Course lesson notes (BAFD), with their photos and files inline.
      if (e.oldVersion < 5) d.createObjectStore('lessons', { keyPath: 'id' });
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });

  // Run fn against one or more stores in a single transaction.
  async function tx(names, mode, fn) {
    const d = await dbReady;
    return new Promise((resolve, reject) => {
      const t = d.transaction(names, mode);
      const stores = [].concat(names).map((n) => t.objectStore(n));
      const req = fn(...stores);
      t.oncomplete = () => resolve(req ? req.result : undefined);
      t.onerror = t.onabort = () => reject(t.error);
    });
  }
  const db = {
    all: (name) => tx(name, 'readonly', (s) => s.getAll()),
    get: (name, id) => tx(name, 'readonly', (s) => s.get(id)),
    put: (name, value) => tx(name, 'readwrite', (s) => s.put(value)),
  };

  /* ---------- Images ---------- */

  let objectUrls = [];
  function urlFor(blob) {
    const u = URL.createObjectURL(blob);
    objectUrls.push(u);
    return u;
  }

  // Draw an image file onto a canvas no bigger than `max` on its longest side.
  async function toCanvas(blob, max) {
    const url = URL.createObjectURL(blob);
    try {
      const img = new Image();
      img.src = url;
      await img.decode();
      const scale = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(img.naturalWidth * scale);
      canvas.height = Math.round(img.naturalHeight * scale);
      canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
      return canvas;
    } finally {
      URL.revokeObjectURL(url);
    }
  }
  // Phone photos are large; keep a 1600px JPEG so the library stays small.
  async function shrink(file) {
    const canvas = await toCanvas(file, 1600);
    return new Promise((resolve, reject) => canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error('Could not save image'))), 'image/jpeg', 0.85));
  }
  const thumbOf = async (blob) => (await toCanvas(blob, 480)).toDataURL('image/jpeg', 0.8);

  /* ---------- Router ---------- */

  let cleanups = [];
  const routes = [
    [/^\/library$/, viewLibrary, 'library'],
    [/^\/garment\/new$/, () => viewGarmentForm(null), 'library'],
    [/^\/garment\/([^/]+)\/edit$/, (id) => viewGarmentForm(id), 'library'],
    [/^\/garment\/([^/]+)$/, viewGarment, 'library'],
    [/^\/skills$/, viewSkills, 'skills'],
    [/^\/course$/, viewCourse, 'course'],
    [/^\/lesson\/new$/, () => viewLessonForm(null), 'course'],
    [/^\/lesson\/([^/]+)\/edit$/, (id) => viewLessonForm(id), 'course'],
    [/^\/lesson\/([^/]+)$/, viewLesson, 'course'],
    [/^\/technique\/([^/]+)$/, viewTechnique, 'skills'],
    [/^\/ideas$/, viewIdeas, 'ideas'],
    [/^\/inspo$/, viewInspo, 'inspo'],
    [/^\/settings$/, viewSettings, 'settings'],
    [/^\/idea\/new$/, viewIdeaNew, 'ideas'],
    [/^\/idea\/([^/]+)$/, viewIdea, 'ideas'],
  ];

  async function render() {
    cleanups.forEach((fn) => fn());
    cleanups = [];
    objectUrls.forEach((u) => URL.revokeObjectURL(u));
    objectUrls = [];

    const path = decodeURIComponent(location.hash.slice(1)) || '/skills';
    for (const [pattern, view, tab] of routes) {
      const m = path.match(pattern);
      if (!m) continue;
      $$('.top nav a').forEach((a) => a.classList.toggle('on', a.dataset.tab === tab));
      try {
        await view(...m.slice(1));
      } catch (err) {
        console.error(err);
        app.innerHTML = `<p>This page didn't load: ${esc(err.message || err)}. Reload to try again.</p>`;
      }
      window.scrollTo(0, 0);
      return;
    }
    location.hash = '#/skills';
  }
  window.addEventListener('hashchange', render);

  function notFound(what) {
    app.innerHTML = `<p>We couldn't find that ${esc(what.toLowerCase())}. It may have been deleted. <a href="#/skills">Back to Skills</a></p>`;
  }

  /* ---------- Library ---------- */

  const filters = { category: '', status: '', technique: '' };

  async function viewLibrary() {
    const garments = (await db.all('garments')).sort((a, b) => b.updated - a.updated);
    const usedTechniques = TECHNIQUES.filter((t) =>
      garments.some((g) => g.features.some((f) => f.techniqueId === t.id)));
    if (!usedTechniques.some((t) => t.id === filters.technique)) filters.technique = '';

    app.innerHTML = `
      <div class="row spread">
        <h1>Garments</h1>
        <a class="btn primary" href="#/garment/new">Add garment</a>
      </div>
      <p class="muted">Garments you study or make. Photograph a piece, tag how it's constructed, and link each feature to a technique in Skills.</p>
      ${garments.length ? `
      <div class="filters">
        <select id="f-category" aria-label="Filter by category">
          <option value="">All categories</option>${options(CATEGORIES, filters.category)}
        </select>
        <select id="f-status" aria-label="Filter by status">
          <option value="">Any status</option>${options(STATUSES, filters.status)}
        </select>
        <select id="f-technique" aria-label="Filter by technique" ${usedTechniques.length ? '' : 'disabled'}>
          <option value="">${usedTechniques.length ? 'Any technique' : 'No techniques tagged yet'}</option>
          ${usedTechniques.map((t) => `<option value="${t.id}"${t.id === filters.technique ? ' selected' : ''}>${esc(t.name)}</option>`).join('')}
        </select>
      </div>` : ''}
      <div id="grid"></div>`;

    const paint = () => {
      const shown = garments.filter((g) =>
        (!filters.category || g.category === filters.category) &&
        (!filters.status || g.status === filters.status) &&
        (!filters.technique || g.features.some((f) => f.techniqueId === filters.technique)));
      const grid = $('#grid');
      if (!garments.length) {
        grid.innerHTML = `<div class="empty"><p>Your library is empty, for now.</p>
          <p>Add your first garment. A photo from your camera roll or a screenshot is enough to start.</p></div>`;
      } else if (!shown.length) {
        grid.innerHTML = '<div class="empty">Nothing matches these filters. Try loosening one.</div>';
      } else {
        grid.innerHTML = `<div class="grid">${shown.map((g) => `
          <a class="tile" href="#/garment/${g.id}">
            <div class="pic">${g.thumb ? `<img src="${g.thumb}" alt="">` : 'No photo'}</div>
            <div class="info">
              <span class="name">${esc(g.name)}</span>
              ${statusChip(g.status)} <span class="chip">${esc(g.category)}</span>
            </div>
          </a>`).join('')}</div>`;
      }
    };
    paint();

    for (const key of ['category', 'status', 'technique']) {
      const el = $('#f-' + key);
      if (el) el.onchange = () => { filters[key] = el.value; paint(); };
    }
  }

  /* ---------- Garment detail ---------- */

  async function viewGarment(id) {
    const g = await db.get('garments', id);
    if (!g) return notFound('Garment');
    const photos = (await Promise.all(g.photos.map(async (p) => {
      const rec = await db.get('photos', p.id);
      return rec && { ...p, url: urlFor(rec.blob) };
    }))).filter(Boolean);

    const isLink = /^https?:\/\//i.test(g.source);
    app.innerHTML = `
      <p class="small"><a href="#/library">← Garments</a></p>
      <div class="row spread">
        <h1>${esc(g.name)}</h1>
        <div class="row">
          <a class="btn" href="#/garment/${g.id}/edit">Edit</a>
          <button class="danger" id="delete">Delete</button>
        </div>
      </div>
      <div class="row">
        <span class="chip">${esc(g.category)}</span>
        <select id="status" aria-label="Status" style="width:auto">${options(STATUSES, g.status)}</select>
      </div>
      ${g.tags.length ? `<div class="chips" style="margin-top:10px">${g.tags.map((t) => `<span class="chip">${esc(t)}</span>`).join('')}</div>` : ''}
      ${g.source ? `<p class="small muted" style="margin-top:10px">Source: ${isLink
        ? `<a href="${esc(g.source)}" target="_blank" rel="noopener noreferrer">${esc(g.source)}</a>` : esc(g.source)}</p>` : ''}

      ${photos.length ? `<div class="gallery" style="margin-top:16px">${photos.map((p) => `
        <figure><img src="${p.url}" alt="${esc(p.label)} view of ${esc(g.name)}"><figcaption>${esc(p.label)}</figcaption></figure>`).join('')}</div>`
        : '<p class="muted" style="margin-top:16px">No photos yet. Add some with Edit.</p>'}

      <h2>Construction features</h2>
      <p class="muted small">Tag the techniques this garment uses. Each one links to its card, and on a garment marked Made it counts as Sewn on your skill tree.</p>
      <ul class="list" id="features"></ul>
      <form class="addrow" id="add-feature">
        <select id="feat-technique" aria-label="Technique" required>
          <option value="">Add a feature…</option>
          ${Object.entries(TIERS).map(([n, label]) => `
            <optgroup label="Tier ${n}: ${esc(label)}">
              ${TECHNIQUES.filter((t) => t.track === 'construction' && t.tier === +n)
                .map((t) => `<option value="${t.id}">${esc(t.name)}</option>`).join('')}
            </optgroup>`).join('')}
        </select>
        <select id="feat-location" aria-label="Location">${options(LOCATIONS)}</select>
        <button class="primary">Add</button>
      </form>

      ${g.notes ? `<h2>Notes</h2><p class="notes">${esc(g.notes)}</p>` : ''}`;

    const save = () => { g.updated = Date.now(); return db.put('garments', g); };

    const paintFeatures = () => {
      $('#features').innerHTML = g.features.length ? g.features.map((f) => `
        <li>
          <span class="grow"><a href="#/technique/${f.techniqueId}">${esc(TECH[f.techniqueId]?.name || f.techniqueId)}</a></span>
          <span class="chip">${esc(f.location)}</span>
          <button class="link small" data-remove="${f.id}">Remove</button>
        </li>`).join('') : '<li class="muted">No techniques tagged yet. Add the first one below.</li>';
    };
    paintFeatures();

    $('#features').onclick = async (e) => {
      const fid = e.target.dataset.remove;
      if (!fid) return;
      g.features = g.features.filter((f) => f.id !== fid);
      await save();
      paintFeatures();
      checkProgress();
    };
    $('#add-feature').onsubmit = async (e) => {
      e.preventDefault();
      const techniqueId = $('#feat-technique').value;
      if (!techniqueId) return;
      // confidence/confirmed match the spec's data model, ready for the AI breakdown in phase 2
      g.features.push({ id: uid(), techniqueId, location: $('#feat-location').value, confidence: null, confirmed: true });
      await save();
      $('#feat-technique').value = '';
      paintFeatures();
      checkProgress();
    };
    $('#status').onchange = async (e) => { g.status = e.target.value; await save(); checkProgress(); };
    $('#delete').onclick = async () => {
      if (!confirm(`Delete "${g.name}" and its photos? This can't be undone.`)) return;
      await tx(['garments', 'photos'], 'readwrite', (gs, ps) => {
        g.photos.forEach((p) => ps.delete(p.id));
        gs.delete(g.id);
      });
      location.hash = '#/library';
    };
    $$('.gallery img').forEach((img) => { img.onclick = () => openLightbox(img.src, img.alt); });
  }

  const lightbox = $('#lightbox');
  function openLightbox(src, alt) {
    const img = $('img', lightbox);
    img.src = src;
    img.alt = alt;
    lightbox.showModal();
  }
  lightbox.onclick = () => lightbox.close();

  /* ---------- Garment form (add / edit) ---------- */

  async function viewGarmentForm(id) {
    const existing = id ? await db.get('garments', id) : null;
    if (id && !existing) return notFound('Garment');
    const g = existing || { name: '', category: CATEGORIES[0], source: '', status: 'Saved', notes: '', tags: [], photos: [], features: [] };

    // Working copy of the photos; nothing touches storage until Save.
    const draft = [];
    for (const p of g.photos) {
      const rec = await db.get('photos', p.id);
      if (rec) draft.push({ id: p.id, label: p.label, blob: rec.blob, url: urlFor(rec.blob), isNew: false });
    }
    const originalFirst = draft[0]?.id;

    app.innerHTML = `
      <p class="small"><a href="${existing ? `#/garment/${g.id}` : '#/library'}">← Cancel</a></p>
      <h1>${existing ? 'Edit garment' : 'Add garment'}</h1>
      <form id="garment-form">
        <label for="photo-input">Photos (front, back, details, inside seams)</label>
        <input id="photo-input" type="file" accept="image/*" multiple>
        <p class="muted small" style="margin-top:4px">On a computer you can also paste a screenshot here.</p>
        <div class="photos" id="photos"></div>

        <label for="name">Name</label>
        <input id="name" type="text" required value="${esc(g.name)}" placeholder="e.g. Wool wrap coat">
        <div class="two">
          <div><label for="category">Category</label><select id="category">${options(CATEGORIES, g.category)}</select></div>
          <div><label for="g-status">Status</label><select id="g-status">${options(STATUSES, g.status)}</select></div>
        </div>
        <label for="source">Source (link, shop, designer, "my wardrobe")</label>
        <input id="source" type="text" value="${esc(g.source)}">
        <label for="tags">Tags, separated by commas</label>
        <input id="tags" type="text" value="${esc(g.tags.join(', '))}" placeholder="e.g. tailoring, AW26, wool">
        <label for="notes">Notes</label>
        <textarea id="notes">${esc(g.notes)}</textarea>
        <div class="row" style="margin-top:18px">
          <button class="primary" id="save">Save</button>
          <a class="btn" href="${existing ? `#/garment/${g.id}` : '#/library'}">Cancel</a>
        </div>
      </form>`;

    const paintPhotos = () => {
      $('#photos').innerHTML = draft.map((p, i) => `
        <div class="photo">
          <img src="${p.url}" alt="Photo ${i + 1}">
          <select data-label="${i}" aria-label="Photo ${i + 1} view">${options(PHOTO_LABELS, p.label)}</select>
          <button type="button" class="link small" data-remove="${i}">Remove</button>
        </div>`).join('');
    };
    paintPhotos();

    const addFiles = async (files) => {
      for (const file of files) {
        if (!file.type.startsWith('image/')) continue;
        try {
          const blob = await shrink(file);
          // First photo defaults to Front, second to Back, the rest to Detail
          const label = PHOTO_LABELS[Math.min(draft.length, 2)];
          draft.push({ id: uid(), label, blob, url: urlFor(blob), isNew: true });
        } catch (err) {
          alert(`Couldn't read "${file.name || 'that image'}". Try a JPEG or PNG.`);
        }
      }
      paintPhotos();
    };
    $('#photo-input').onchange = async (e) => { await addFiles([...e.target.files]); e.target.value = ''; };
    const onPaste = (e) => {
      const files = [...(e.clipboardData?.files || [])].filter((f) => f.type.startsWith('image/'));
      if (files.length) { e.preventDefault(); addFiles(files); }
    };
    document.addEventListener('paste', onPaste);
    cleanups.push(() => document.removeEventListener('paste', onPaste));

    $('#photos').onchange = (e) => {
      const i = e.target.dataset.label;
      if (i !== undefined) draft[i].label = e.target.value;
    };
    $('#photos').onclick = (e) => {
      const i = e.target.dataset.remove;
      if (i === undefined) return;
      draft.splice(+i, 1);
      paintPhotos();
    };

    $('#garment-form').onsubmit = async (e) => {
      e.preventDefault();
      $('#save').disabled = true;
      const now = Date.now();
      const record = {
        ...g,
        id: g.id || uid(),
        name: $('#name').value.trim(),
        category: $('#category').value,
        status: $('#g-status').value,
        source: $('#source').value.trim(),
        tags: [...new Set($('#tags').value.split(',').map((t) => t.trim()).filter(Boolean))],
        notes: $('#notes').value.trim(),
        photos: draft.map(({ id: pid, label }) => ({ id: pid, label })),
        created: g.created || now,
        updated: now,
      };
      if (!draft.length) record.thumb = null;
      else if (draft[0].id !== originalFirst || !g.thumb) record.thumb = await thumbOf(draft[0].blob);

      const kept = new Set(draft.map((p) => p.id));
      await tx(['garments', 'photos'], 'readwrite', (gs, ps) => {
        g.photos.filter((p) => !kept.has(p.id)).forEach((p) => ps.delete(p.id));
        draft.filter((p) => p.isNew).forEach((p) => ps.put({ id: p.id, garmentId: record.id, blob: p.blob }));
        gs.put(record);
      });
      // Ask the browser not to clear this site's storage when space runs low
      navigator.storage?.persist?.().catch(() => {});
      await checkProgress();
      location.hash = `#/garment/${record.id}`;
    };
  }

  /* ---------- Skill progress ---------- */

  // Locked: prerequisites not yet Studied. Ready: all prerequisites Studied or Sewn.
  // Studied: ticked on the card. Sewn: tagged on a garment with status "Made".
  const STATE_LABEL = { locked: 'Locked', ready: 'Ready', studied: 'Studied', sewn: 'Sewn' };
  const PROGRESS_ID = '_progress';
  // Newly unlocked techniques get a one-time pulse the next time the skill tree is shown.
  const justUnlocked = new Set();

  async function skillStates() {
    const [users, garments] = await Promise.all([db.all('cardUser'), db.all('garments')]);
    const studied = new Set(users.filter((u) => u.studied).map((u) => u.id));
    const sewn = new Set();
    garments.filter((g) => g.status === 'Made').forEach((g) => g.features.forEach((f) => sewn.add(f.techniqueId)));
    const done = (id) => sewn.has(id) || studied.has(id);
    const st = {};
    TECHNIQUES.forEach((t) => {
      st[t.id] = sewn.has(t.id) ? 'sewn' : studied.has(t.id) ? 'studied' : t.prerequisites.every(done) ? 'ready' : 'locked';
    });
    return st;
  }

  // Compare against what was seen last time and celebrate anything new.
  // Unlocks are remembered, so unticking and re-ticking doesn't celebrate twice.
  async function checkProgress() {
    const st = await skillStates();
    const open = TECHNIQUES.filter((t) => st[t.id] !== 'locked').map((t) => t.id);
    const anySewn = Object.values(st).includes('sewn');
    const seen = await db.get('cardUser', PROGRESS_ID);
    if (!seen) { // first run: set a baseline quietly
      await db.put('cardUser', { id: PROGRESS_ID, open, sewnEver: anySewn });
      return st;
    }
    const unlocked = TECHNIQUES.filter((t) => st[t.id] === 'ready' && !seen.open.includes(t.id));
    const firstSewn = !seen.sewnEver && anySewn;
    if (firstSewn) {
      const t = TECHNIQUES.find((x) => st[x.id] === 'sewn');
      celebrate({ big: true, title: 'Your first sewn technique 🎉', text: `${t.name}, on a real garment. That's real garment-making.` });
    }
    unlocked.forEach((t) => justUnlocked.add(t.id));
    if (unlocked.length) {
      const names = unlocked.map((t) => t.name);
      const list = names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names.at(-1)}` : names[0];
      celebrate({ title: 'Unlocked', text: `${list} ${names.length > 1 ? 'are' : 'is'} ready for you. Your groundwork got you here.`, href: `#/technique/${unlocked[0].id}` });
    }
    await db.put('cardUser', { id: PROGRESS_ID, open: [...new Set([...seen.open, ...open])], sewnEver: seen.sewnEver || anySewn });
    return st;
  }

  function celebrate({ big, title, text, href }) {
    let box = $('#toasts');
    if (!box) {
      document.body.insertAdjacentHTML('beforeend', '<div id="toasts" role="status" aria-live="polite"></div>');
      box = $('#toasts');
    }
    const el = document.createElement('div');
    el.className = 'toast' + (big ? ' big' : '');
    el.innerHTML = `${big ? `<div class="burst" aria-hidden="true">${'<i></i>'.repeat(12)}</div>` : ''}
      <strong>${esc(title)}</strong><p>${esc(text)}</p>
      <div class="row">${href ? `<a class="small" href="${href}">Take a look</a>` : ''}<button class="link small">Close</button></div>`;
    const close = () => el.remove();
    $('button', el).onclick = close;
    if (href) $('a', el).onclick = close;
    box.appendChild(el);
    setTimeout(close, big ? 9000 : 6000);
  }

  const stateIcon = (state) => ({
    locked: '<path d="M6 10 V7 a4 4 0 0 1 8 0 V10" class="si-line"/><rect x="4.5" y="10" width="11" height="8" rx="1.5" class="si-fill"/>',
    ready: '<circle cx="10" cy="10" r="7" class="si-line"/>',
    studied: '<circle cx="10" cy="10" r="7" class="si-line"/><path d="M10 3 A7 7 0 0 1 10 17 Z" class="si-fill"/>',
    sewn: '<circle cx="10" cy="10" r="8" class="si-fill"/><path d="M6 10.5 L9 13.5 L14.5 7.5" class="si-check"/>',
  }[state]);
  const stateBadge = (state) => `<span class="state state-${state}"><svg viewBox="0 0 20 20" aria-hidden="true">${stateIcon(state)}</svg>${STATE_LABEL[state]}</span>`;

  /* ---------- Skills (skill tree) ---------- */

  async function viewSkills() {
    const [garments, st] = await Promise.all([db.all('garments'), checkProgress()]);
    const uses = {};
    garments.forEach((g) => new Set(g.features.map((f) => f.techniqueId)).forEach((tid) => { uses[tid] = (uses[tid] || 0) + 1; }));
    const count = (s) => TECHNIQUES.filter((t) => st[t.id] === s).length;

    const node = (t) => {
      const s = st[t.id];
      const needs = s === 'locked' ? t.prerequisites.filter((p) => !['studied', 'sewn'].includes(st[p])).map((p) => TECH[p].name) : [];
      return `
      <li><a class="node node-${s}${justUnlocked.has(t.id) ? ' node-pop' : ''}" href="#/technique/${t.id}">
        ${stateBadge(s)}
        <span class="node-name">${esc(t.name)}</span>
        <span class="node-meta">${needs.length ? `Needs: ${esc(needs.join(', '))}` : ''}${uses[t.id] ? `${needs.length ? ' · ' : ''}${uses[t.id]} garment${uses[t.id] > 1 ? 's' : ''}` : ''}${CARDS[t.id] ? '' : `${needs.length || uses[t.id] ? ' · ' : ''}no card yet`}</span>
      </a></li>`;
    };
    const tier = (track, n) => {
      const list = TECHNIQUES.filter((t) => t.track === track && t.tier === n);
      return list.length ? `<ul class="nodes">${list.map(node).join('')}</ul>` : '';
    };
    const total = TECHNIQUES.length;
    const bar = ['sewn', 'studied', 'ready', 'locked'].map((s) => `<span class="seg seg-${s}" style="flex:${count(s)}"></span>`).join('');

    app.innerHTML = `
      <h1>Skills</h1>
      <p class="muted">Tick "I've studied this" on a card to mark it Studied. Tag it on a garment marked Made and it becomes Sewn. Each step opens up the techniques that build on it.</p>
      <div class="progress-summary">
        <div class="progress-bar" role="img" aria-label="${count('sewn')} sewn, ${count('studied')} studied, ${count('ready')} ready, ${count('locked')} locked, out of ${total}">${bar}</div>
        <div class="progress-legend">${['sewn', 'studied', 'ready', 'locked'].map((s) => `${stateBadge(s)} <b>${count(s)}</b>`).join('')}</div>
      </div>
      ${Object.entries(TIERS).map(([n, label]) => `<h2>Tier ${n}: ${esc(label)}</h2>${tier('construction', +n)}`).join('')}
      <h2>Pattern-making track</h2>
      <ul class="nodes">${TECHNIQUES.filter((t) => t.track === 'pattern').map(node).join('')}</ul>`;
    justUnlocked.clear();
  }

  /* ---------- Technique card ---------- */

  const bundledCache = {};
  function bundledExists(path) {
    if (!(path in bundledCache)) {
      bundledCache[path] = location.protocol === 'file:'
        ? Promise.resolve(true) // can't probe from file://; assume the local copy is there
        : fetch(path, { method: 'HEAD' }).then((r) => r.ok).catch(() => false);
    }
    return bundledCache[path];
  }

  async function viewTechnique(id) {
    const t = TECH[id];
    if (!t) return notFound('Technique');
    const card = CARDS[id];
    const user = (await db.get('cardUser', id)) || { id, chapter: '', pdfPage: '', videoUrl: '', notes: '' };
    const garments = (await db.all('garments')).filter((g) => g.features.some((f) => f.techniqueId === id));
    const lessons = (await allLessons()).filter((l) => l.techniques.includes(id))
      .sort((a, b) => (b.date || '').localeCompare(a.date || ''));
    const state = (await skillStates())[id];
    const bookId = card && card.sources.book;
    const book = card && BOOKS[bookId];
    // A bundled PDF (BOOKS[id].pdf) wins when it's actually present (it's gitignored, so the
    // public site doesn't have it); otherwise fall back to one the user added.
    const pdf = card && ((book.pdf && await bundledExists(book.pdf)) ? { name: book.pdf, bundled: true } : await db.get('books', bookId));
    const pdfUrl = pdf && (pdf.bundled ? book.pdf : urlFor(pdf.blob));
    const suggested = card && BOOK_PAGES[bookId]?.[id];
    if (!user.pdfPage && suggested) user.pdfPage = String(suggested);
    const page = parseInt(user.pdfPage, 10);
    const pdfAt = (n) => pdfUrl + (n > 0 ? `#page=${n}` : '');
    const lesson = card && LESSONS[id];
    const list = (items, tag) => `<${tag}>${items.map((s) => `<li>${esc(s)}</li>`).join('')}</${tag}>`;
    const ext = (url, label) => `<a href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(label)}</a>`;

    app.innerHTML = `
      <p class="small"><a href="#/skills">← Skills</a></p>
      <h1>${esc(t.name)}</h1>
      <div class="chips">
        <span class="chip">${t.track === 'pattern' ? 'Pattern track · tier ' + t.tier : `Tier ${t.tier}: ${esc(TIERS[t.tier])}`}</span>
        ${t.seenIn ? `<span class="chip">Seen in: ${esc(t.seenIn)}</span>` : ''}
        ${t.unlocks ? `<span class="chip">Unlocks route: ${esc(t.unlocks)}</span>` : ''}
      </div>
      <div class="studied-row">
        ${stateBadge(state)}
        <label class="studied-toggle"><input type="checkbox" id="studied"${user.studied ? ' checked' : ''}> I've studied this</label>
      </div>
      <p class="small" style="margin-top:10px">Prerequisites: ${t.prerequisites.length
        ? t.prerequisites.map((p) => `<a href="#/technique/${p}">${esc(TECH[p].name)}</a>`).join(', ') : 'none'}</p>

      ${card ? `
      <h2>Learn from</h2>
      <div class="box">
        <h3>Textbook</h3>
        <p><strong>${esc(book.title)}</strong>, ${esc(book.author)}</p>
        <label for="chapter">Chapter and pages in my copy</label>
        <input id="chapter" type="text" value="${esc(user.chapter)}" placeholder="Look it up in the contents and note it here">
        ${pdf ? `
        <label for="pdf-page">Open the PDF at page (the PDF viewer's page number)</label>
        <div class="row">
          <input id="pdf-page" type="number" min="1" value="${esc(user.pdfPage)}" placeholder="e.g. 42" style="max-width:120px">
          <button type="button" id="pdf-go">Go</button>
          ${suggested && String(suggested) !== String(user.pdfPage) ? `<button type="button" id="pdf-suggested">Back to p. ${suggested}</button>` : ''}
          <a class="btn" id="pdf-full" href="${pdfAt(page)}" target="_blank" rel="noopener">Open full screen</a>
        </div>
        <iframe class="pdf-reader" id="pdf-frame" src="${pdfAt(page)}" title="${esc(book.title)}"></iframe>
        ${pdf.bundled ? '' : `<p class="small muted">PDF: ${esc(pdf.name)} · <label class="link small" style="display:inline">Replace<input type="file" accept="application/pdf" id="pdf-file" hidden></label></p>`}` : `
        <p class="small muted" style="margin-top:8px">Add your PDF of this book to read it here. It's stored only in this browser, once for all cards that use the book.</p>
        <label class="btn">Choose PDF…<input type="file" accept="application/pdf" id="pdf-file" hidden></label>`}
        <h3>Video</h3>
        <ul>${card.sources.videos.map((v) => `<li>${ext(v.url, v.label)}</li>`).join('')}</ul>
        <label for="video-url">The video I watched and would use again (paste link)</label>
        <input id="video-url" type="url" value="${esc(user.videoUrl)}" placeholder="https://…">
        ${/^https?:\/\//i.test(user.videoUrl) ? `<p class="small" style="margin-top:6px">${ext(user.videoUrl, 'Open my saved video')}</p>` : ''}
        <h3>Article</h3>
        <p>${ext(card.sources.article.url, card.sources.article.label)}</p>
      </div>

      <h2>The technique <span class="ai-label">AI summary</span></h2>
      <p class="muted small">Written by AI as a study aid. Check it against ${esc(book.title)} before relying on it.</p>
      <div class="card-body">
        <h3>What it is</h3><p>${esc(card.what)}</p>
        <h3>Why it's used</h3><p>${esc(card.why)}</p>
        ${lesson ? `</div>
      <h2>How it's sewn</h2>
      <div id="stepcard"></div>
      <h2>Common mistakes</h2>
      <div class="card-body mistakes">${lesson.mistakes.map((m) => `
        <div class="mistake">${m.compare || ''}<p${m.compare ? ' class="dg-compare-caption"' : ''}>${Glossary.linkify(m.text)}</p></div>`).join('')}
      </div>
      <h2>My questions</h2>
      <div id="asked"></div>
      <div class="card-body">` : `
        <h3>How it's sewn</h3>${list(card.steps, 'ol')}
        <h3>Common mistakes</h3>${list(card.mistakes, 'ul')}`}
        <h3>Fabrics</h3><p>${esc(card.fabrics)}</p>
      </div>` : `
      <div class="box"><p>No card for this one yet. You can still tag it on garments, tick it off as studied, and keep class notes below.</p></div>`}

      <h2>My class notes</h2>
      <textarea id="user-notes" placeholder="What my instructor said, what the textbook adds, what I'd do differently…">${esc(user.notes)}</textarea>
      <div class="row" style="margin-top:10px">
        <button class="primary" id="save-card">Save</button>
        <span class="saved-note" id="saved-note" role="status"></span>
      </div>

      <h2>Learned at BAFD</h2>
      ${lessons.length ? `<ul class="lesson-list">${lessons.map((l) => `<li><a href="#/lesson/${l.id}">
        <span class="lesson-title">${esc(l.title || 'Untitled lesson')}</span>
        <span class="small muted">${esc(fmtDate(l.date))}</span></a></li>`).join('')}</ul>`
        : '<p class="muted">No course lessons tagged with this yet. Tag it on a lesson in Course and it\'ll show up here.</p>'}

      <h2>Garments that use it</h2>
      ${garments.length ? `<div class="grid">${garments.map((g) => `
        <a class="tile" href="#/garment/${g.id}">
          <div class="pic">${g.thumb ? `<img src="${g.thumb}" alt="">` : 'No photo'}</div>
          <div class="info"><span class="name">${esc(g.name)}</span>${statusChip(g.status)}</div>
        </a>`).join('')}</div>` : '<p class="muted">No garments use this yet. Tag it on one in Garments and it\'ll show up here.</p>'}`;

    if (lesson) {
      user.questions ||= [];
      const qa = stepQuestions({ id, t, card, book, lesson, user, paintAsked: () => paintAsked() });
      const sc = StepCard.mount($('#stepcard'), { title: t.name, steps: lesson.steps, done: lesson.done, extra: qa.render });
      const paintAsked = () => askedList($('#asked'), { lesson, user, qa, goTo: sc.show });
      paintAsked();
    }

    $('#studied').onchange = async (e) => {
      const fresh = (await db.get('cardUser', id)) || user;
      fresh.studied = e.target.checked;
      user.studied = fresh.studied;
      await db.put('cardUser', fresh);
      const st = await checkProgress();
      $('.studied-row .state').outerHTML = stateBadge(st[id]);
    };

    $('#save-card').onclick = async () => {
      user.notes = $('#user-notes').value;
      if (card) {
        user.chapter = $('#chapter').value.trim();
        if ($('#pdf-page')) user.pdfPage = $('#pdf-page').value.trim();
        user.videoUrl = $('#video-url').value.trim();
      }
      await db.put('cardUser', user);
      $('#saved-note').textContent = 'Saved';
      setTimeout(() => { const n = $('#saved-note'); if (n) n.textContent = ''; }, 2000);
    };

    if (!card) return;
    if ($('#pdf-file')) $('#pdf-file').onchange = async (e) => {
      const file = e.target.files[0];
      if (!file) return;
      try {
        // Copy the bytes into a standalone Blob: some browsers (Safari) store a File as a
        // reference to the original on disk, which stops working after a reload.
        const blob = new Blob([await file.arrayBuffer()], { type: 'application/pdf' });
        await db.put('books', { id: bookId, name: file.name, blob });
        // Ask the browser not to evict this site's storage, so the PDF survives between visits.
        navigator.storage?.persist?.().catch(() => {});
        render();
      } catch (err) {
        alert(`Couldn't store that PDF: ${err.message || err}. Check there's space on this device and try again.`);
      }
    };
    if (pdf) {
      // Blob URLs only re-navigate on a new src, so reset it to jump pages.
      const go = () => {
        const n = parseInt($('#pdf-page').value, 10);
        const frame = $('#pdf-frame');
        frame.src = 'about:blank';
        setTimeout(() => { frame.src = pdfAt(n); }, 0);
        $('#pdf-full').href = pdfAt(n);
      };
      $('#pdf-go').onclick = go;
      if ($('#pdf-suggested')) $('#pdf-suggested').onclick = () => { $('#pdf-page').value = suggested; go(); };
      $('#pdf-page').onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); go(); } };
    }
  }

  /* ---------- Questions on lesson steps ----------
   * A question box under every picture step. Claude answers with the whole lesson
   * as context; questions and answers are kept on the card's cardUser record
   * (user.questions: { id, step, q, a, stepCaption, created }), so backups include them.
   */

  const STEP_TUTOR_SYSTEM = `You are a patient sewing tutor helping an absolute beginner work through one step of a picture lesson in their study app. They are a fashion design student who has never sewn or made patterns before.

- Answer their question about the step they're on, in plain everyday words. When you use a sewing term, explain it in brackets the first time.
- Keep it short: usually 2 to 5 short sentences, or a few bullets. Say what their hands actually do.
- Refer to the picture when that helps (you're given a description of what it shows). In the app's pictures, purple marks this step's action, striped fabric is the right side, plain fabric is the wrong side and a dashed line is stitching.
- Stay consistent with the lesson's steps and measurements. If the answer depends on their own pattern, fabric or machine, or their question suggests the lesson could be wrong, say so plainly and suggest checking the textbook or asking their instructor rather than guessing.
- If they ask about something a later step covers, answer briefly and say which step it is.
- Warm and encouraging, no forced cheer, no emoji.`;

  // What the picture shows, from its alt text.
  const altOf = (svg) => {
    const box = document.createElement('div');
    box.innerHTML = svg;
    return box.querySelector('svg')?.getAttribute('aria-label') || '';
  };

  function stepContext({ t, card, book, lesson }, i) {
    const s = lesson.steps[i];
    const outline = lesson.steps.map((x, k) => `${k + 1}. ${x.plain || x.caption}${x.plain ? ` (sewing-class wording: ${x.caption})` : ''}`).join('\n');
    return `Technique: ${t.name}
${card?.what ? `What it is: ${card.what}\n` : ''}${book ? `Their textbook: ${book.title}, ${book.author}\n` : ''}
All the steps in this lesson:
${outline}

They are on step ${i + 1} of ${lesson.steps.length}.
Step ${i + 1}${s.plain ? `, in plain words: ${s.plain}\nSewing-class wording: ${s.caption}` : `: ${s.caption}`}
${s.why ? `Why this matters: ${s.why}\n` : ''}The picture for this step shows: ${altOf(s.svg)}`;
  }

  async function askStep(ctx, i, question, onText) {
    // Earlier questions on this step come along, so follow-ups make sense.
    const history = ctx.user.questions.filter((x) => x.step === i && x.a)
      .flatMap((x) => [{ role: 'user', content: x.q }, { role: 'assistant', content: x.a }]);
    return aiStream({
      system: `${STEP_TUTOR_SYSTEM}\n\n---\n\n${stepContext(ctx, i)}`,
      messages: [...history, { role: 'user', content: question }],
      maxTokens: 8000,
      effort: 'low',
      onText,
    });
  }

  // A plain-words explanation of why a question failed, and what to do next.
  function askError(err) {
    const st = err?.status;
    const p = provider(), msg = err?.message || '';
    if (err?.badModel) return `Your OpenAI key can't use any of the models this app tried. At platform.openai.com, open your project's Limits and allow ${OPENAI_DEFAULT_MODEL}, or enter a model you can use in <a href="#/settings">Settings</a>.`;
    if (st === 401 || st === 403) return `Your ${p.company} API key wasn't accepted. Open <a href="#/settings">Settings</a>, paste the key again (it starts with ${p.keyHint.replace('…', '')}) and save. If it still fails, make a new key at ${p.console}.`;
    if (st === 402 || /credit|billing|quota/i.test(msg)) return `Your ${p.company} account is out of credit. Add some at ${p.console.split('/')[0]}, then try again.`;
    if (st === 404) return `${p.name} doesn't recognise the model name. Check it in <a href="#/settings">Settings</a>.`;
    if (st === 429) return 'Too many questions at once. Wait a minute, then try again.';
    if (st >= 500) return `${p.name} is busy right now. Wait a moment, then try again.`;
    if (!getKey()) return `Add your ${p.company} API key in <a href="#/settings">Settings</a> first.`;
    if (err instanceof TypeError || /network|fetch|connection/i.test(msg)) return `Couldn't reach ${p.name}. Check your internet connection, then try again.`;
    return `That question didn't go through: ${esc(err?.message || err)}. Try again in a moment.`;
  }

  const qaItem = (x) => `
    <div class="qa">
      <p class="qa-q"><span class="qa-tag">You asked</span> ${esc(x.q)}</p>
      <div class="qa-a"><span class="ai-label">AI answer</span>${fmt(x.a)}</div>
      <button type="button" class="link small" data-qdel="${x.id}">Delete</button>
    </div>`;

  async function deleteQuestion(ctx, qid) {
    if (!confirm('Delete this question and its answer? This can\'t be undone.')) return false;
    const fresh = (await db.get('cardUser', ctx.id)) || ctx.user;
    fresh.questions = (fresh.questions || []).filter((x) => x.id !== qid);
    await db.put('cardUser', fresh);
    ctx.user.questions = fresh.questions;
    return true;
  }

  function stepQuestions(ctx) {
    let current = 0;
    const live = {}; // step -> { q, text } while an answer is streaming

    function render(i, el) {
      current = i;
      const mine = ctx.user.questions.filter((x) => x.step === i);
      const busy = live[i];
      el.innerHTML = `
        <div class="sc-ask">
          ${mine.map(qaItem).join('')}
          ${busy ? `<div class="qa"><p class="qa-q"><span class="qa-tag">You asked</span> ${esc(busy.q)}</p>
            <div class="qa-a" id="qa-live"><span class="ai-label">AI answer</span>${busy.text ? fmt(busy.text) : '<p class="muted">Thinking…</p>'}</div></div>` : ''}
          <form class="sc-ask-form">
            <label for="sc-q">${mine.length ? 'Another question about this step?' : 'Got a question about this step?'}</label>
            <textarea id="sc-q" rows="2" placeholder="e.g. Which edge is the raw edge here?"${busy ? ' disabled' : ''}></textarea>
            <div class="row">
              <button type="submit" class="primary"${busy ? ' disabled' : ''}>Ask</button>
              <span class="small muted" role="status" id="sc-q-status"></span>
            </div>
            ${keyHint()}
          </form>
        </div>`;
      const form = el.querySelector('form');
      const ta = el.querySelector('textarea');
      ta.onkeydown = (e) => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) { e.preventDefault(); form.requestSubmit(); } };
      form.onsubmit = (e) => { e.preventDefault(); submit(i, ta.value.trim(), el); };
      el.querySelectorAll('[data-qdel]').forEach((b) => b.onclick = async () => {
        if (await deleteQuestion(ctx, b.dataset.qdel)) { render(current, el); ctx.paintAsked(); }
      });
    }

    async function submit(i, question, el) {
      if (!question) return;
      live[i] = { q: question, text: '' };
      render(i, el);
      try {
        const a = await askStep(ctx, i, question, (text) => {
          live[i].text = text;
          const box = current === i && document.getElementById('qa-live');
          if (box) box.innerHTML = `<span class="ai-label">AI answer</span>${fmt(text)}`;
        });
        const item = { id: uid(), step: i, q: question, a, stepCaption: ctx.lesson.steps[i].caption, created: Date.now() };
        const fresh = (await db.get('cardUser', ctx.id)) || ctx.user;
        fresh.questions = [...(fresh.questions || []), item];
        await db.put('cardUser', fresh);
        ctx.user.questions = fresh.questions;
        delete live[i];
        if (el.isConnected && current === i) render(i, el);
        ctx.paintAsked();
      } catch (err) {
        delete live[i];
        if (!el.isConnected || current !== i) return;
        render(i, el);
        el.querySelector('textarea').value = question;
        el.querySelector('#sc-q-status').innerHTML = askError(err);
      }
    }

    return { render, delete: deleteQuestion };
  }

  // "My questions": everything asked on this technique, by step, plus a copy button.
  function askedList(root, { lesson, user, qa, goTo }) {
    const all = user.questions || [];
    if (!all.length) {
      root.innerHTML = '<p class="muted">No questions yet. Ask one under any picture step above and it\'ll be saved here.</p>';
      return;
    }
    const steps = [...new Set(all.map((x) => x.step))].sort((a, b) => a - b);
    root.innerHTML = `
      <p class="small muted">Everything you've asked about this technique, step by step. Copy them to bring to class, or paste them to Claude when you'd like the lesson's beginner text to cover them.</p>
      <div class="row"><button type="button" id="asked-copy">Copy all my questions</button><span class="small muted" id="asked-note" role="status"></span></div>
      ${steps.map((n) => {
        const s = lesson.steps[n];
        return `<div class="asked-step">
          <h3>Step ${n + 1}${s ? `: ${esc(s.caption.split(/(?<=[.?!])\s/)[0])}` : ''}</h3>
          ${all.filter((x) => x.step === n).map((x) => `
            <details class="asked-q"><summary>${esc(x.q)}</summary>
              <div class="qa-a"><span class="ai-label">AI answer</span>${fmt(x.a)}</div>
              <p class="small"><button type="button" class="link" data-goto="${n}">Go to step ${n + 1}</button> · <button type="button" class="link" data-qdel="${x.id}">Delete</button></p>
            </details>`).join('')}
        </div>`;
      }).join('')}`;
    root.querySelectorAll('[data-goto]').forEach((b) => b.onclick = () => goTo(+b.dataset.goto));
    root.querySelectorAll('[data-qdel]').forEach((b) => b.onclick = async () => {
      if (await qa.delete({ id: user.id, user }, b.dataset.qdel)) { askedList(root, { lesson, user, qa, goTo }); goTo.refresh?.(); }
    });
    $('#asked-copy').onclick = async () => {
      const text = steps.map((n) => `Step ${n + 1}: ${lesson.steps[n]?.caption || ''}\n`
        + all.filter((x) => x.step === n).map((x) => `- Q: ${x.q}\n  A: ${x.a.replace(/\n+/g, ' ')}`).join('\n')).join('\n\n');
      try {
        await navigator.clipboard.writeText(text);
        $('#asked-note').textContent = 'Copied';
      } catch {
        $('#asked-note').textContent = 'Couldn\'t copy here. Select the questions above and copy them instead.';
      }
    };
  }

  /* ---------- Course (British Academy of Fashion Design lesson notebook) ----------
   * Each lesson is a folder; everything inside it is a separate entry:
   *   note  { title, text }        photo { blob, caption }      file { name, blob, caption }
   *   link  { url, caption }       todo  { text, done }
   */

  const courseFilter = { q: '' };
  const fmtDate = (d) => (d ? new Date(d + 'T00:00').toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }) : '');
  const today = () => new Date().toISOString().slice(0, 10);

  // Lessons saved before folders had notes/photos/files/todos fields: turn those into entries.
  function entriesOf(l) {
    if (l.entries) return l.entries;
    const t = l.created || Date.now();
    return [
      ...(l.notes ? [{ id: uid(), kind: 'note', title: '', text: l.notes, created: t }] : []),
      ...(l.photos || []).map((blob) => ({ id: uid(), kind: 'photo', blob, caption: '', created: t })),
      ...(l.files || []).map((f) => ({ id: uid(), kind: 'file', name: f.name, blob: f.blob, caption: '', created: t })),
      ...(l.todos || []).map((td) => ({ id: uid(), kind: 'todo', text: td.text, done: td.done, created: t })),
    ];
  }
  function normLesson(l) {
    const { notes, photos, files, todos, ...rest } = l;
    return { ...rest, techniques: l.techniques || [], entries: entriesOf(l) };
  }
  const allLessons = async () => (await db.all('lessons')).map(normLesson);
  const entryText = (e) => [e.title, e.text, e.caption, e.name, e.url, ...(e.links || [])].filter(Boolean).join(' ');

  async function viewCourse() {
    const lessons = (await allLessons()).sort((a, b) => (b.date || '').localeCompare(a.date || '') || (b.created || 0) - (a.created || 0));
    app.innerHTML = `
      <div class="row spread"><h1>Course</h1><a class="btn primary" href="#/lesson/new">New lesson</a></div>
      <p class="muted">Your British Academy of Fashion Design notebook. Each lesson is a folder: drop in photos, links and rough notes from class, and ${aiName()} turns them into a textbook page for that lesson.</p>
      ${lessons.length ? `
      <div class="filters">
        <input id="c-q" type="search" placeholder="Search lessons and notes…" value="${esc(courseFilter.q)}" aria-label="Search lessons">
      </div>` : ''}
      <div id="lessons"></div>`;

    const paint = () => {
      const q = courseFilter.q.toLowerCase();
      const shown = lessons.filter((l) => !q || [l.title, l.textbook?.text, ...l.entries.map(entryText)].join(' ').toLowerCase().includes(q));
      const box = $('#lessons');
      if (!lessons.length) {
        box.innerHTML = `<div class="empty"><p>No lessons yet.</p><p>Make a folder for your next class, then add photos and notes to it as you go.</p></div>`;
        return;
      }
      if (!shown.length) { box.innerHTML = '<div class="empty">Nothing matches. Try another search.</div>'; return; }
      box.innerHTML = `<ul class="lesson-list">${shown.map((l) => {
          const pics = lessonPhotos(l).length;
          const meta = [fmtDate(l.date),
            `${l.entries.length} upload${l.entries.length === 1 ? '' : 's'}`,
            pics && `${pics} photo${pics > 1 ? 's' : ''}`,
            l.textbook ? '📖 textbook page' : ''].filter(Boolean).join(' · ');
          return `<li><a href="#/lesson/${l.id}"><span class="lesson-title">📁 ${esc(l.title || 'Untitled lesson')}</span>
            <span class="small muted">${esc(meta)}</span>
            ${l.techniques.length ? `<span class="small">${l.techniques.filter((t) => TECH[t]).map((t) => `<span class="chip">${esc(TECH[t].name)}</span>`).join(' ')}</span>` : ''}</a></li>`;
        }).join('')}</ul>`;
    };
    paint();
    if ($('#c-q')) $('#c-q').oninput = (e) => { courseFilter.q = e.target.value; paint(); };
  }

  /* A lesson folder works like this:
   *   1. You add uploads: each one is any mix of photos, links and a note ({ kind: 'upload', photos, links, text }).
   *   2. Claude turns all of them into the lesson's textbook page (l.textbook), laid out like a Skills card,
   *      filling in the explanations your notes skip. Your photos appear in it as figures.
   * Entries from the older one-kind-at-a-time folders still show under "What I uploaded". */

  const TEXTBOOK_SYSTEM = `You are an expert garment-construction and patternmaking tutor writing a personal textbook page for a student at the British Academy of Fashion Design.
You'll get everything the student saved from one lesson: photos (numbered), links, and their own rough notes. Turn it into one clear, well-organised textbook page they can study from later.

Rules:
- Base the page on what they uploaded, and fill in what their notes skip: explain terms, give the reasons behind each step, add standard measurements, tolerances or tips a tutor would mention. Keep additions accurate and standard; if their notes and standard practice differ, follow their notes and briefly mention the common alternative.
- Don't invent things that happened in class. If something in a photo or note is unclear, say so in "Questions to ask my tutor".
- You can't open the links; use the URL and any note beside it to say what each is likely for.
- Put a photo in the page by writing [[photo N]] on its own line, right where it helps (N is the photo number). Use each photo at most once, and only where it's relevant.
- Write in plain British English, second person ("you"), warm but concise.

Use exactly this Markdown structure (skip a section only if there's truly nothing for it):
## What this lesson covered
## Key terms
(bulleted: **term**: meaning)
## Step by step
(numbered steps; one action per step, with the why in a short clause)
## Tutor's tips and key points
## Common mistakes
## Fabrics and tools
## Practise next
(bulleted, small concrete exercises)
## Questions to ask my tutor
## References
(the links, each as a bullet: [title](url) – what it's for)`;

  // A tiny Markdown renderer for textbook pages: headings, lists, bold, links, photo figures.
  function renderTextbook(md, photoUrls) {
    const inline = (s) => esc(s)
      .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
      .replace(/\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/g, '<a href="$2" target="_blank" rel="noopener noreferrer">$1 ↗</a>');
    const out = [];
    let list = null;
    let para = [];
    const flushPara = () => { if (para.length) out.push(`<p>${para.map(inline).join(' ')}</p>`); para = []; };
    const flushList = () => { if (list) out.push(`<${list.tag}>${list.items.map((i) => `<li>${inline(i)}</li>`).join('')}</${list.tag}>`); list = null; };
    for (const raw of md.split('\n')) {
      const line = raw.trim();
      let m;
      if (!line) { flushPara(); flushList(); continue; }
      if ((m = line.match(/^\[\[photo (\d+)\]\]$/i))) {
        flushPara(); flushList();
        const src = photoUrls[Number(m[1]) - 1];
        if (src) out.push(`<figure><button type="button" class="lesson-pic" data-fig="${Number(m[1]) - 1}"><img src="${src}" alt="Photo ${m[1]}"></button><figcaption>Photo ${m[1]}</figcaption></figure>`);
        continue;
      }
      if ((m = line.match(/^(#{2,4})\s+(.+)$/))) { flushPara(); flushList(); out.push(`<h3>${inline(m[2])}</h3>`); continue; }
      if ((m = line.match(/^(?:[-*•]|(\d+)[.)])\s+(.+)$/))) {
        flushPara();
        const tag = m[1] ? 'ol' : 'ul';
        if (list && list.tag !== tag) flushList();
        list ||= { tag, items: [] };
        list.items.push(m[2]);
        continue;
      }
      flushList();
      para.push(line);
    }
    flushPara(); flushList();
    return out.join('\n');
  }

  // Every photo in the lesson, oldest first, so "photo 3" keeps meaning the same picture.
  const lessonPhotos = (l) => [...l.entries].sort((a, b) => a.created - b.created)
    .flatMap((e) => (e.kind === 'upload' ? e.photos || [] : e.kind === 'photo' ? [e.blob] : []));
  // Changes whenever the uploads do, so we can tell if the textbook is out of date.
  const uploadsStamp = (l) => l.entries.map((e) => `${e.id}:${e.edited || e.created}`).sort().join('|');

  async function writeTextbook(l, onText) {
    const photos = lessonPhotos(l).slice(0, 20);
    const content = [];
    for (const [i, b] of photos.entries()) {
      content.push({ type: 'text', text: `Photo ${i + 1}:` });
      content.push({ type: 'image', source: { type: 'base64', media_type: b.type || 'image/jpeg', data: await blobToBase64(b) } });
    }
    const notes = [...l.entries].sort((a, b) => a.created - b.created).map((e) => {
      if (e.kind === 'upload') return [e.text, ...(e.links || []).map((u) => `Link: ${u}`)].filter(Boolean).join('\n');
      if (e.kind === 'link') return `Link: ${e.url}${e.caption ? ` (${e.caption})` : ''}`;
      if (e.kind === 'note') return [e.title, e.text].filter(Boolean).join('\n');
      if (e.kind === 'todo') return `To practise: ${e.text}`;
      if (e.kind === 'file') return `Handout file: ${e.name}${e.caption ? ` (${e.caption})` : ''}`;
      return e.caption || '';
    }).filter(Boolean).join('\n\n---\n\n');
    const techs = l.techniques.filter((t) => TECH[t]).map((t) => TECH[t].name);
    content.push({ type: 'text', text: `Lesson: ${l.title || 'Untitled'}${l.date ? ` (${l.date})` : ''}
${techs.length ? `Techniques covered: ${techs.join(', ')}\n` : ''}
My notes and links:
${notes || '(no written notes, only photos)'}

Write my textbook page for this lesson.` });

    return aiStream({ system: TEXTBOOK_SYSTEM, messages: [{ role: 'user', content }], maxTokens: 32000, onText });
  }

  async function viewLesson(id) {
    const raw = await db.get('lessons', id);
    if (!raw) return notFound('Lesson');
    const l = normLesson(raw);
    if (!raw.entries) await db.put('lessons', l); // finish converting an older lesson
    let editing = null;  // entry id being edited, or 'new'
    let writing = null;  // streamed textbook text while Claude is writing
    let tab = l.textbook ? 'book' : 'uploads';
    const save = async () => { l.updated = Date.now(); await db.put('lessons', l); };

    const linkLine = (u) => `<a href="${esc(u)}" target="_blank" rel="noopener noreferrer">${esc(siteOf(u))} ↗</a>`;
    const entryView = async (e) => {
      const actions = `<div class="entry-actions small">
        ${e.kind === 'upload' ? `<button type="button" class="link" data-edit="${e.id}">Edit</button>` : ''}
        <button type="button" class="link" data-del="${e.id}">Delete</button></div>`;
      const when = `<span class="small muted">${new Date(e.created).toLocaleDateString()}</span>`;
      if (e.kind === 'upload') {
        const pics = await Promise.all((e.photos || []).map(async (b, i) =>
          `<button type="button" class="lesson-pic" data-zoom="${e.id}" data-i="${i}"><img src="${await thumbOf(b)}" alt=""></button>`));
        return `${when}${pics.length ? `<div class="upload-pics">${pics.join('')}</div>` : ''}
          ${e.text ? `<p class="notes">${esc(e.text)}</p>` : ''}
          ${(e.links || []).length ? `<ul class="upload-links">${e.links.map((u) => `<li>${linkLine(u)}</li>`).join('')}</ul>` : ''}${actions}`;
      }
      if (e.kind === 'note') return `${when}${e.title ? `<h3>${esc(e.title)}</h3>` : ''}<p class="notes">${esc(e.text)}</p>${actions}`;
      if (e.kind === 'photo') return `${when}<div class="upload-pics"><button type="button" class="lesson-pic" data-zoom="${e.id}"><img src="${await thumbOf(e.blob)}" alt=""></button></div>
        ${e.caption ? `<p>${esc(e.caption)}</p>` : ''}${actions}`;
      if (e.kind === 'file') return `${when}<p><a href="${urlFor(e.blob)}" target="_blank" rel="noopener" download="${esc(e.name)}">📄 ${esc(e.name)}</a></p>${actions}`;
      if (e.kind === 'link') return `${when}<p>${linkLine(e.url)}</p>${actions}`;
      return `${when}<p>To practise: ${esc(e.text)}</p>${actions}`;
    };

    // One form for everything: photos, links and a note together.
    const uploadForm = (e = {}) => `<div class="entry entry-form">
        <label>Photos${e.id ? ' (adds to the ones already here)' : ''}</label>
        <input type="file" accept="image/*" multiple id="u-photos">
        <label for="u-text">Notes</label>
        <textarea id="u-text" placeholder="Anything: what the tutor said, measurements, what each photo shows, rough bullet points…">${esc(e.text)}</textarea>
        <label for="u-links">Links (one per line)</label>
        <textarea id="u-links" rows="3" placeholder="https://…">${esc((e.links || []).join('\n'))}</textarea>
        ${e.id && (e.photos || []).length ? `<label class="todo small"><input type="checkbox" id="u-clear"> Remove this upload's ${e.photos.length} existing photo(s)</label>` : ''}
        <div class="row" style="margin-top:10px"><button type="button" class="primary" id="u-save">${e.id ? 'Save' : 'Add to lesson'}</button>
        <button type="button" id="u-cancel">Cancel</button></div></div>`;

    const textbookHtml = async () => {
      if (writing !== null) return `<div class="card-body textbook writing">${renderTextbook(writing, []) || `<p class="muted">${aiName()} is reading your uploads…</p>`}</div>`;
      if (!l.textbook) return `<div class="empty"><p>No textbook page yet.</p>
        <p>${l.entries.length ? `Your uploads are ready. Write the page and ${aiName()} will organise them into a study page, adding the explanations your notes skip.` : 'Add photos, links and notes from the lesson first.'}</p></div>`;
      const urls = await Promise.all(lessonPhotos(l).map(thumbOf));
      return `<p class="muted small">Written by AI from your uploads, ${new Date(l.textbook.written).toLocaleDateString()}. Check anything important with your tutor.</p>
        <div class="card-body textbook">${renderTextbook(l.textbook.text, urls)}</div>`;
    };

    const paint = async () => {
      const sorted = [...l.entries].sort((a, b) => b.created - a.created);
      const cards = await Promise.all(sorted.map(async (e) => (editing === e.id
        ? uploadForm(e) : `<div class="entry">${await entryView(e)}</div>`)));
      const stale = l.textbook && l.textbook.stamp !== uploadsStamp(l);
      const canWrite = l.entries.length && writing === null;
      app.innerHTML = `
        <p class="small"><a href="#/course">← Course</a></p>
        <div class="row spread">
          <h1>📁 ${esc(l.title || 'Untitled lesson')}</h1>
          <a class="btn" href="#/lesson/${l.id}/edit">Edit lesson</a>
        </div>
        <p class="muted">${esc(fmtDate(l.date))}</p>
        ${l.techniques.length ? `<p>${l.techniques.filter((t) => TECH[t]).map((t) => `<a class="chip" href="#/technique/${t}">${esc(TECH[t].name)}</a>`).join(' ')}</p>` : ''}
        <div class="seg" role="tablist">
          <button type="button" data-view="book"${tab === 'book' ? ' class="primary"' : ''}>Textbook page</button>
          <button type="button" data-view="uploads"${tab === 'uploads' ? ' class="primary"' : ''}>What I uploaded (${l.entries.length})</button>
        </div>
        ${tab === 'book' ? `
          <div class="row" style="margin:14px 0">
            ${canWrite ? `<button type="button" class="primary" id="write">${l.textbook ? 'Update from my uploads' : 'Write my textbook page'}</button>` : ''}
            ${writing !== null ? '<span class="muted small">Writing… this takes a minute or two.</span>' : ''}
            ${stale && writing === null ? '<span class="small">You\'ve changed your uploads since this was written.</span>' : ''}
          </div>
          ${keyHint()}
          <div id="book">${await textbookHtml()}</div>` : `
          <div style="margin:14px 0">${editing === 'new' ? uploadForm() : '<button type="button" class="primary" id="add">+ Add photos, links or notes</button>'}</div>
          <div class="entries">${cards.join('') || '<div class="empty">Nothing here yet. Add photos of the board, your samples, handouts, links and quick notes from class.</div>'}</div>`}`;
      wire();
    };

    const wire = () => {
      $$('[data-view]').forEach((b) => { b.onclick = () => { tab = b.dataset.view; paint(); }; });
      if ($('#add')) $('#add').onclick = () => { editing = 'new'; paint().then(() => $('#u-text').focus()); };
      $$('[data-edit]').forEach((b) => { b.onclick = () => { editing = b.dataset.edit; paint(); }; });
      $$('[data-del]').forEach((b) => { b.onclick = async () => {
        if (!confirm('Delete this upload from the lesson?')) return;
        l.entries = l.entries.filter((e) => e.id !== b.dataset.del);
        await save(); paint();
      }; });
      $$('[data-zoom]').forEach((b) => { b.onclick = () => {
        const e = l.entries.find((x) => x.id === b.dataset.zoom);
        openLightbox(urlFor(e.kind === 'upload' ? e.photos[b.dataset.i] : e.blob), l.title || 'Lesson photo');
      }; });
      $$('[data-fig]').forEach((b) => { b.onclick = () => openLightbox(urlFor(lessonPhotos(l)[b.dataset.fig]), b.querySelector('img').alt); });

      if ($('#write')) $('#write').onclick = async () => {
        writing = '';
        await paint();
        const box = $('#book .textbook');
        try {
          const text = await writeTextbook(l, (t) => { writing = t; if (box.isConnected) box.innerHTML = renderTextbook(t, []); });
          l.textbook = { text, written: Date.now(), stamp: uploadsStamp(l) };
          await save();
        } catch (err) {
          alert(`Couldn't write the page: ${err.message || err}`);
        }
        writing = null;
        paint();
      };

      if (!$('#u-save')) return;
      $('#u-cancel').onclick = () => { editing = null; paint(); };
      $('#u-save').onclick = async () => {
        const text = $('#u-text').value.trim();
        const links = $('#u-links').value.split(/\s+/).map((s) => s.trim()).filter(Boolean)
          .map((u) => (/^https?:\/\//i.test(u) ? u : `https://${u}`));
        const files = [...$('#u-photos').files];
        if (editing === 'new' && !text && !links.length && !files.length) return $('#u-text').focus();
        try {
          const photos = await Promise.all(files.map(shrink));
          if (photos.length) navigator.storage?.persist?.().catch(() => {});
          if (editing === 'new') {
            l.entries.push({ id: uid(), kind: 'upload', photos, links, text, created: Date.now() });
          } else {
            const e = l.entries.find((x) => x.id === editing);
            const kept = $('#u-clear')?.checked ? [] : e.photos || [];
            Object.assign(e, { text, links, photos: [...kept, ...photos], edited: Date.now() });
          }
          await save();
          editing = null;
          paint();
        } catch (err) {
          alert(`Couldn't save that: ${err.message || err}. Check there's space on this device.`);
        }
      };
    };
    paint();
  }

  // Create or edit a lesson folder's details (the contents are added inside the folder).
  async function viewLessonForm(id) {
    const raw = id ? await db.get('lessons', id) : null;
    if (id && !raw) return notFound('Lesson');
    const l = raw ? normLesson(raw) : { id: uid(), title: '', date: today(), techniques: [], entries: [] };
    const back = raw ? `#/lesson/${l.id}` : '#/course';

    app.innerHTML = `
      <p class="small"><a href="${back}">← Cancel</a></p>
      <h1>${raw ? 'Edit lesson' : 'New lesson'}</h1>
      <label for="l-title">Lesson title</label>
      <input id="l-title" value="${esc(l.title)}" placeholder="e.g. Bodice block drafting">
      <label for="l-date">Date</label><input id="l-date" type="date" value="${esc(l.date)}" style="max-width:220px">
      <label>Techniques covered</label>
      <div class="tech-picks">${TECHNIQUES.map((t) => `
        <label class="chip pick"><input type="checkbox" value="${t.id}"${l.techniques.includes(t.id) ? ' checked' : ''}> ${esc(t.name)}</label>`).join('')}</div>
      <div class="row" style="margin-top:20px">
        <button class="primary" id="l-save">${raw ? 'Save' : 'Create folder'}</button>
        <a class="btn" href="${back}">Cancel</a>
        ${raw ? '<button type="button" class="danger" id="l-del">Delete lesson</button>' : ''}
      </div>`;

    $('#l-save').onclick = async () => {
      const record = { ...l,
        title: $('#l-title').value.trim(),
        date: $('#l-date').value,
        techniques: $$('.tech-picks input:checked').map((c) => c.value),
        created: l.created || Date.now(), updated: Date.now() };
      try {
        await db.put('lessons', record);
        location.hash = `#/lesson/${record.id}`;
      } catch (err) {
        alert(`Couldn't save this lesson: ${err.message || err}. Check there's space on this device.`);
      }
    };
    if ($('#l-del')) $('#l-del').onclick = async () => {
      if (!confirm(`Delete this lesson and all ${l.entries.length} item(s) in it?`)) return;
      await tx('lessons', 'readwrite', (s) => s.delete(l.id));
      location.hash = '#/course';
    };
  }

  /* ---------- Ideas (casual: reference photos in, Claude's thoughts out) ---------- */

  const SDK_URL = 'https://cdn.jsdelivr.net/npm/@anthropic-ai/sdk@1.7.0/+esm';
  const IDEA_SYSTEM = `You are a friendly, experienced sewist and patternmaker chatting with someone who is learning garment construction.
They share reference photos of something they'd like to make. Reply casually and helpfully: what the garment is, the key construction details you can see (seams, closures, darts, finishes), suitable fabrics, roughly how hard it is, and a sensible way to start (pattern ideas, what to practise first).
Keep it conversational and reasonably short; use a few short headings or bullets only when they help. If something can't be seen in the photo, say so rather than guessing.`;

  /* ---------- AI provider (Settings: Claude or OpenAI) ----------
   * Every AI feature (step questions, Ideas, Course textbook pages) goes through
   * aiStream(). Messages use Anthropic's shape ({ role, content: string | blocks },
   * with text and base64 image blocks) and are converted for OpenAI.
   * Keys stay in this browser and are sent only to the chosen company.
   */
  const store = {
    get: (k, d = '') => { try { return localStorage.getItem(k) ?? d; } catch { return d; } },
    set: (k, v) => { try { v ? localStorage.setItem(k, v) : localStorage.removeItem(k); } catch { /* private mode */ } },
  };
  const OPENAI_DEFAULT_MODEL = 'gpt-6-sol';
  const PROVIDERS = {
    claude: { name: 'Claude', company: 'Anthropic', keyName: 'anthropicKey', keyHint: 'sk-ant-…', console: 'console.anthropic.com' },
    openai: { name: 'OpenAI', company: 'OpenAI', keyName: 'openaiKey', keyHint: 'sk-…', console: 'platform.openai.com/api-keys' },
  };
  const providerId = () => (store.get('aiProvider') === 'openai' ? 'openai' : 'claude');
  const provider = () => PROVIDERS[providerId()];
  const aiName = () => provider().name;
  const getKey = (id = providerId()) => store.get(PROVIDERS[id].keyName);
  const OPENAI_BACKUP_MODEL = 'gpt-6.1-sol'; // same price; tried if the key can't use the others
  // "GPT-6 Sol" -> "gpt-6-sol", so a display name typed in Settings still works.
  const modelId = (name) => name.trim().toLowerCase().replace(/\s+/g, '-');
  const openaiModel = () => modelId(store.get('openaiModel')) || OPENAI_DEFAULT_MODEL;

  let sdkPromise;
  async function claudeClient() {
    const key = getKey('claude');
    if (!key) throw new Error('Add your Anthropic API key in Settings first.');
    sdkPromise ||= import(SDK_URL);
    const { default: Anthropic } = await sdkPromise;
    return new Anthropic({ apiKey: key, dangerouslyAllowBrowser: true });
  }

  // Stream a reply from the chosen provider; onText gets the text so far. Returns the full text.
  async function aiStream({ system, messages, maxTokens = 16000, effort = 'medium', onText = () => {} }) {
    return providerId() === 'openai'
      ? openaiStream({ system, messages, maxTokens, onText })
      : claudeStream({ system, messages, maxTokens, effort, onText });
  }

  async function claudeStream({ system, messages, maxTokens, effort, onText }) {
    const client = await claudeClient();
    const stream = client.beta.messages.stream({
      model: 'claude-opus-5-5',
      max_tokens: maxTokens,
      thinking: { type: 'adaptive' },
      output_config: { effort },
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
      system,
      messages,
    });
    let text = '';
    stream.on('text', (t) => { text += t; onText(text); });
    const final = await stream.finalMessage();
    if (final.stop_reason === 'refusal') throw new Error('Claude declined to answer this one. Try asking it a different way.');
    return replyText(final.content);
  }

  // Anthropic-shaped message -> OpenAI Chat Completions message.
  function toOpenAI({ role, content }) {
    if (typeof content === 'string') return { role, content };
    if (role === 'assistant') return { role, content: replyText(content) };
    return { role, content: content.flatMap((b) => {
      if (b.type === 'text') return [{ type: 'text', text: b.text }];
      if (b.type === 'image') return [{ type: 'image_url', image_url: { url: `data:${b.source.media_type};base64,${b.source.data}` } }];
      return [];
    }) };
  }

  async function openaiStream({ system, messages, maxTokens, onText }) {
    const key = getKey('openai');
    if (!key) throw new Error('Add your OpenAI API key in Settings first.');
    const request = (model) => fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${key}` },
      body: JSON.stringify({
        model,
        stream: true,
        max_completion_tokens: maxTokens,
        messages: [{ role: 'system', content: system }, ...messages.map(toOpenAI)],
      }),
    });
    // If the key can't use a model, try the next one, and remember the one that works.
    let res, failure;
    for (const model of new Set([openaiModel(), OPENAI_DEFAULT_MODEL, OPENAI_BACKUP_MODEL])) {
      res = await request(model);
      if (res.ok) {
        if (model !== openaiModel()) store.set('openaiModel', model === OPENAI_DEFAULT_MODEL ? '' : model);
        break;
      }
      let e = {};
      try { e = (await res.json()).error || {}; } catch { /* not JSON */ }
      const badModel = e.code === 'model_not_found' || (res.status === 400 && /invalid model/i.test(e.message || ''));
      failure ||= Object.assign(new Error(e.message || `${res.status} ${res.statusText}`), { status: res.status, badModel });
      if (!badModel) {
        // A later model failing for another reason (credit, rate limit) is the error worth showing.
        failure = Object.assign(new Error(e.message || `${res.status} ${res.statusText}`), { status: res.status });
        break;
      }
    }
    if (!res.ok) throw failure;
    const reader = res.body.getReader();
    const dec = new TextDecoder();
    let buf = '', text = '', refusal = '';
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      buf += dec.decode(value, { stream: true });
      const lines = buf.split('\n');
      buf = lines.pop();
      for (const line of lines) {
        const data = line.startsWith('data:') ? line.slice(5).trim() : '';
        if (!data || data === '[DONE]') continue;
        let ev;
        try { ev = JSON.parse(data); } catch { continue; }
        if (ev.error) throw new Error(ev.error.message || 'OpenAI returned an error.');
        const d = ev.choices?.[0]?.delta || {};
        if (d.refusal) refusal += d.refusal;
        if (d.content) { text += d.content; onText(text); }
      }
    }
    if (!text && refusal) throw new Error('OpenAI declined to answer this one. Try asking it a different way.');
    return text;
  }

  const blobToBase64 = (blob) => new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result).split(',')[1]);
    r.onerror = () => reject(r.error);
    r.readAsDataURL(blob);
  });

  // Turn a stored idea into API messages: photos + note first, then the chat so far.
  async function ideaMessages(idea) {
    const images = await Promise.all(idea.photos.map(async (b) => ({
      type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: await blobToBase64(b) } })));
    const first = { role: 'user', content: [...images, { type: 'text', text: idea.note || 'This is what I want to make. What do you think?' }] };
    return [first, ...idea.messages.map((m) => ({ role: m.role, content: m.role === 'assistant' ? replyText(m.content) : m.content }))];
  }

  // Stream a reply, updating `onText` as it arrives; returns content blocks to store.
  async function askClaude(idea, onText) {
    const text = await aiStream({ system: IDEA_SYSTEM, messages: await ideaMessages(idea), onText });
    return [{ type: 'text', text }];
  }

  const replyText = (content) => (Array.isArray(content) ? content : [{ type: 'text', text: content }])
    .filter((b) => b.type === 'text').map((b) => b.text).join('');
  // Light formatting for replies: paragraphs, bullets, **bold**, # headings.
  const fmt = (t) => esc(t)
    .replace(/^#{1,4} (.+)$/gm, '<strong>$1</strong>')
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/^[-*] (.+)$/gm, '• $1')
    .split(/\n{2,}/).map((p) => `<p>${p.replace(/\n/g, '<br>')}</p>`).join('');

  // Shown on Ideas pages only when no key is saved; the key itself lives in Settings.
  const keyHint = () => (getKey() ? '' :
    `<p class="small muted">To get replies, add your ${provider().company} API key in <a href="#/settings">Settings</a>.</p>`);

  function viewSettings() {
    app.innerHTML = `
      <h1>Settings</h1>
      <h2>AI assistant</h2>
      <p class="small muted">Answers step questions, chats about Ideas and writes Course textbook pages. Keys are stored only in this browser and sent only to the company you pick. Each answer costs a little.</p>
      <fieldset class="settings-provider">
        <legend>Use</legend>
        ${Object.entries(PROVIDERS).map(([pid, p]) => `
        <label class="radio"><input type="radio" name="provider" value="${pid}"${providerId() === pid ? ' checked' : ''}> ${p.name}${pid === 'claude' ? ' (Anthropic)' : ''}</label>`).join('')}
      </fieldset>
      ${Object.entries(PROVIDERS).map(([pid, p]) => `
      <h3>${p.company} API key</h3>
      <p class="small muted">Get one at ${p.console}.</p>
      <div class="row settings-key">
        <input id="key-${pid}" type="password" placeholder="${getKey(pid) ? `Saved (ends in …${esc(getKey(pid).slice(-4))})` : p.keyHint}" autocomplete="off" aria-label="${p.company} API key">
        ${getKey(pid) ? `<button type="button" class="danger" data-clear="${pid}">Remove</button>` : ''}
      </div>
      <p class="small muted">${getKey(pid) ? 'To replace it, paste a new key and save.' : 'No key saved yet.'}</p>
      ${pid === 'openai' ? `
      <label for="openai-model">OpenAI model</label>
      <input id="openai-model" type="text" value="${esc(openaiModel())}" placeholder="${OPENAI_DEFAULT_MODEL}" style="max-width:260px" autocomplete="off">
      <p class="small muted">Leave as it is unless OpenAI renames its models. It needs to be one that can read photos, for Ideas and Course.</p>` : ''}`).join('')}
      <div class="row" style="margin-top:12px">
        <button type="button" class="primary" id="ai-save">Save</button>
        <span class="saved-note" id="ai-note" role="status"></span>
      </div>
      <h2>Backup</h2>
      <p class="muted small">Everything lives only in this browser, on this device. Export a backup now and then. It covers your garments, course lessons and card notes (not Ideas, Inspo or the textbook). It's also how you move them to another device.</p>
      <div class="row">
        <button id="export">Export backup</button>
        <button id="import">Import backup</button>
        <input id="import-file" type="file" accept="application/json,.json" hidden>
      </div>`;
    $('#export').onclick = exportBackup;
    $('#import').onclick = () => $('#import-file').click();
    $('#import-file').onchange = (e) => importBackup(e.target.files[0]);
    $('#ai-save').onclick = () => {
      store.set('aiProvider', $('input[name="provider"]:checked').value);
      // An empty box means "keep the saved key"; Remove clears it.
      for (const [pid, p] of Object.entries(PROVIDERS)) {
        const key = $(`#key-${pid}`).value.trim();
        if (key) store.set(p.keyName, key);
      }
      const m = modelId($('#openai-model').value);
      store.set('openaiModel', m && m !== OPENAI_DEFAULT_MODEL ? m : '');
      render().then(() => { const n = $('#ai-note'); if (n) n.textContent = 'Saved'; });
    };
    app.querySelectorAll('[data-clear]').forEach((b) => b.onclick = () => {
      store.set(PROVIDERS[b.dataset.clear].keyName, '');
      render();
    });
  }

  async function viewIdeas() {
    const ideas = (await db.all('ideas')).sort((a, b) => b.created - a.created);
    const cards = await Promise.all(ideas.map(async (i) => `
      <a class="idea-card" href="#/idea/${i.id}">
        ${i.photos[0] ? `<img src="${await thumbOf(i.photos[0])}" alt="">` : ''}
        <span>${esc(i.note || 'Untitled idea')}</span>
        <span class="small muted">${new Date(i.created).toLocaleDateString()}</span>
      </a>`));
    app.innerHTML = `
      <div class="row spread"><h1>Ideas</h1><a class="btn primary" href="#/idea/new">New idea</a></div>
      <p class="muted">Just for fun: drop in reference pictures of something you'd like to make and chat about it.</p>
      ${keyHint()}
      ${ideas.length ? `<div class="idea-grid">${cards.join('')}</div>` : '<p class="muted">No ideas yet.</p>'}`;
  }

  async function viewIdeaNew() {
    let photos = [];
    app.innerHTML = `
      <h1>New idea</h1>
      <label class="btn">Add reference pictures…<input type="file" accept="image/*" multiple id="idea-photos" hidden></label>
      <div class="photos" id="idea-previews"></div>
      <label for="idea-note">What do you want to make? (optional)</label>
      <textarea id="idea-note" placeholder="e.g. I love the collar on this. Could I make it in linen?"></textarea>
      ${keyHint()}
      <p><button class="primary" id="idea-go" disabled>Get thoughts</button></p>`;
    const previews = async () => {
      $('#idea-previews').innerHTML = (await Promise.all(photos.map(async (b) =>
        `<div class="photo"><img src="${await thumbOf(b)}" alt=""></div>`))).join('');
      $('#idea-go').disabled = !photos.length;
    };
    $('#idea-photos').onchange = async (e) => {
      photos = photos.concat(await Promise.all([...e.target.files].map(shrink))).slice(0, 10);
      previews();
    };
    $('#idea-go').onclick = async () => {
      const idea = { id: uid(), created: Date.now(), note: $('#idea-note').value.trim(), photos, messages: [] };
      await db.put('ideas', idea);
      location.hash = `#/idea/${idea.id}?ask`;
    };
  }

  async function viewIdea(rawId) {
    const [id, flag] = rawId.split('?');
    const idea = await db.get('ideas', id);
    if (!idea) return notFound('Idea');
    const bubbles = () => idea.messages.map((m) => m.role === 'user'
      ? `<div class="bubble me">${esc(replyText(m.content))}</div>`
      : `<div class="bubble">${fmt(replyText(m.content))}</div>`).join('');
    const pics = await Promise.all(idea.photos.map(async (b) => `<div class="photo"><img src="${await thumbOf(b)}" alt=""></div>`));
    app.innerHTML = `
      <div class="row spread"><h1>${esc(idea.note || 'Idea')}</h1>
        <button class="danger" id="idea-del">Delete</button></div>
      <div class="photos">${pics.join('')}</div>
      <div id="chat">${bubbles()}</div>
      <div id="pending"></div>
      <textarea id="followup" placeholder="Ask a follow-up…"></textarea>
      <p><button class="primary" id="send">${idea.messages.length ? 'Send' : 'Get thoughts'}</button></p>
      ${keyHint()}`;

    const ask = async () => {
      const btn = $('#send');
      btn.disabled = true;
      $('#pending').innerHTML = '<div class="bubble muted">Looking…</div>';
      try {
        const content = await askClaude(idea, (t) => { $('#pending').innerHTML = `<div class="bubble">${fmt(t)}</div>`; });
        idea.messages.push({ role: 'assistant', content });
        await db.put('ideas', idea);
        $('#chat').innerHTML = bubbles();
        $('#pending').innerHTML = '';
      } catch (err) {
        // Drop an unanswered question so the chat stays user/assistant alternating.
        if (idea.messages.at(-1)?.role === 'user') { idea.messages.pop(); await db.put('ideas', idea); $('#chat').innerHTML = bubbles(); }
        $('#pending').innerHTML = `<p class="danger">${esc(err.message || err)}</p>`;
      } finally {
        btn.disabled = false;
        btn.textContent = 'Send';
      }
    };
    $('#send').onclick = async () => {
      const q = $('#followup').value.trim();
      if (idea.messages.length) {
        if (!q) return;
        idea.messages.push({ role: 'user', content: q });
        await db.put('ideas', idea);
        $('#followup').value = '';
        $('#chat').innerHTML = bubbles();
      }
      ask();
    };
    $('#idea-del').onclick = async () => {
      if (!confirm('Delete this idea and its pictures?')) return;
      await tx('ideas', 'readwrite', (s) => s.delete(id));
      location.hash = '#/ideas';
    };
    if (flag === 'ask' && !idea.messages.length) {
      history.replaceState(null, '', `#/idea/${id}`);
      ask();
    }
  }

  /* ---------- Inspo (saved links, pictures and videos to try later) ---------- */

  const inspoFilter = { show: 'todo' };
  const siteOf = (url) => { try { return new URL(url).hostname.replace(/^www\./, ''); } catch { return url; } };

  async function viewInspo() {
    const all = (await db.all('inspo')).sort((a, b) => b.created - a.created);
    const items = all.filter((i) => inspoFilter.show === 'all' || (inspoFilter.show === 'tried') === !!i.tried);
    const media = async (i) => {
      if (i.kind === 'image') return `<img src="${await thumbOf(i.blob)}" alt="">`;
      if (i.kind === 'video') return `<video src="${urlFor(i.blob)}" controls preload="metadata" playsinline></video>`;
      return `<a class="inspo-link" href="${esc(i.url)}" target="_blank" rel="noopener">${esc(siteOf(i.url))} ↗</a>`;
    };
    const cards = await Promise.all(items.map(async (i) => `
      <div class="inspo-card${i.tried ? ' tried' : ''}" data-id="${i.id}">
        ${await media(i)}
        ${i.note ? `<p>${esc(i.note)}</p>` : ''}
        <div class="row small">
          <label style="display:inline"><input type="checkbox" class="inspo-tried"${i.tried ? ' checked' : ''}> Tried</label>
          <button type="button" class="link inspo-del">Delete</button>
        </div>
      </div>`));
    const tab = (v, label) => `<button type="button" class="inspo-show${inspoFilter.show === v ? ' primary' : ''}" data-v="${v}">${label}</button>`;
    app.innerHTML = `
      <h1>Inspo</h1>
      <p class="muted">Things you spotted on Instagram, Pinterest and elsewhere, saved to try later.</p>
      <div class="inspo-add">
        <input id="inspo-url" type="url" placeholder="Paste a link (Instagram, Pinterest, YouTube…)">
        <label class="btn">Add pictures or videos…<input type="file" accept="image/*,video/*" multiple id="inspo-files" hidden></label>
        <textarea id="inspo-note" placeholder="Note (optional): what caught your eye?"></textarea>
        <p><button class="primary" id="inspo-save">Save link</button></p>
      </div>
      <div class="row">${tab('todo', 'To try')}${tab('tried', 'Tried')}${tab('all', 'All')}</div>
      ${items.length ? `<div class="inspo-grid">${cards.join('')}</div>` : '<p class="muted">Nothing here yet.</p>'}`;

    const note = () => $('#inspo-note').value.trim();
    $('#inspo-save').onclick = async () => {
      let url = $('#inspo-url').value.trim();
      if (!url) return $('#inspo-url').focus();
      if (!/^https?:\/\//i.test(url)) url = `https://${url}`;
      await db.put('inspo', { id: uid(), created: Date.now(), kind: 'link', url, note: note(), tried: false });
      render();
    };
    $('#inspo-files').onchange = async (e) => {
      try {
        for (const f of e.target.files) {
          const isVideo = f.type.startsWith('video/');
          // Pictures are shrunk like garment photos; videos are copied as-is so they survive reloads.
          const blob = isVideo ? new Blob([await f.arrayBuffer()], { type: f.type }) : await shrink(f);
          await db.put('inspo', { id: uid(), created: Date.now(), kind: isVideo ? 'video' : 'image', blob, note: note(), tried: false });
        }
        navigator.storage?.persist?.().catch(() => {});
      } catch (err) {
        alert(`Couldn't save that file: ${err.message || err}. Check there's space on this device.`);
      }
      render();
    };
    $$('.inspo-show').forEach((b) => { b.onclick = () => { inspoFilter.show = b.dataset.v; render(); }; });
    $$('.inspo-card').forEach((card) => {
      const id = card.dataset.id;
      $('.inspo-tried', card).onchange = async (e) => {
        const item = await db.get('inspo', id);
        item.tried = e.target.checked;
        await db.put('inspo', item);
        render();
      };
      $('.inspo-del', card).onclick = async () => {
        if (!confirm('Delete this saved item?')) return;
        await tx('inspo', 'readwrite', (s) => s.delete(id));
        render();
      };
    });
  }

  /* ---------- Backup ---------- */

  const blobToDataUrl = (blob) => new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(r.result);
    r.onerror = () => reject(r.error);
    r.readAsDataURL(blob);
  });
  function dataUrlToBlob(dataUrl) {
    const [head, body] = dataUrl.split(',');
    const bytes = Uint8Array.from(atob(body), (c) => c.charCodeAt(0));
    return new Blob([bytes], { type: head.match(/data:(.*?)(;|$)/)[1] || 'image/jpeg' });
  }

  async function exportBackup() {
    const photos = await Promise.all((await db.all('photos')).map(async (p) => (
      { id: p.id, garmentId: p.garmentId, data: await blobToDataUrl(p.blob) })));
    const backup = { app: 'fashion-study', version: 1, exported: new Date().toISOString(),
      garments: await db.all('garments'), photos, cardUser: await db.all('cardUser'),
      lessons: await Promise.all((await allLessons()).map(async (l) => ({ ...l,
        entries: await Promise.all(l.entries.map(async ({ blob, photos, ...e }) => ({ ...e,
          ...(blob ? { data: await blobToDataUrl(blob) } : {}),
          ...(photos ? { photos: await Promise.all(photos.map(blobToDataUrl)) } : {}) }))) }))) };
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([JSON.stringify(backup)], { type: 'application/json' }));
    a.download = `fashion-study-backup-${backup.exported.slice(0, 10)}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 10000);
  }

  async function importBackup(file) {
    if (!file) return;
    try {
      const backup = JSON.parse(await file.text());
      if (backup.app !== 'fashion-study' || !Array.isArray(backup.garments)) throw new Error('Not a Fashion Study backup file');
      if (!confirm(`Import ${backup.garments.length} garment(s) and ${(backup.lessons || []).length} lesson(s)? Items already here with the same id will be replaced; nothing else is removed.`)) return;
      const photos = (backup.photos || []).map((p) => ({ id: p.id, garmentId: p.garmentId, blob: dataUrlToBlob(p.data) }));
      const lessons = (backup.lessons || []).map((l) => ({ ...l,
        entries: (l.entries || []).map(({ data, photos, ...e }) => ({ ...e,
          ...(data ? { blob: dataUrlToBlob(data) } : {}),
          ...(photos ? { photos: photos.map(dataUrlToBlob) } : {}) })) }));
      await tx(['garments', 'photos', 'cardUser', 'lessons'], 'readwrite', (gs, ps, cs, ls) => {
        backup.garments.forEach((g) => gs.put(g));
        photos.forEach((p) => ps.put(p));
        (backup.cardUser || []).forEach((c) => cs.put(c));
        lessons.forEach((l) => ls.put(l));
      });
      render();
    } catch (err) {
      alert(`That file didn't import: ${err.message}. Check it's a Fashion Study backup and try again.`);
    }
  }

  DG.install();
  checkProgress().catch(console.error); // sets the baseline on first run, catches up otherwise
  render();
})();
