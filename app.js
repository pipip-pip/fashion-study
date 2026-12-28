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
    const req = indexedDB.open('fashion-study', 6);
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
      // Your EPUB books, read into pages (shelf) and their pictures (shelfPics). Kept out of backups.
      if (e.oldVersion < 6) {
        d.createObjectStore('shelf', { keyPath: 'id' });
        d.createObjectStore('shelfPics', { keyPath: 'id' });
      }
    };
    req.onsuccess = () => {
      // Let a newer version of the app, opened in another tab, upgrade the storage.
      req.result.onversionchange = () => req.result.close();
      resolve(req.result);
    };
    req.onerror = () => reject(req.error);
    req.onblocked = () => alert('Fashion Study is open in another tab with an older version. Close that tab (or reload it) so this one can finish updating.');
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
  // A picture turned a quarter turn clockwise (or anticlockwise), saved at its own size.
  async function rotateBlob(blob, clockwise = true) {
    const src = await toCanvas(blob, 100000);
    const c = document.createElement('canvas');
    c.width = src.height;
    c.height = src.width;
    const g = c.getContext('2d');
    g.translate(c.width / 2, c.height / 2);
    g.rotate((clockwise ? 1 : -1) * Math.PI / 2);
    g.drawImage(src, -src.width / 2, -src.height / 2);
    const type = blob.type === 'image/png' ? 'image/png' : 'image/jpeg';
    return new Promise((resolve, reject) => c.toBlob(
      (b) => (b ? resolve(b) : reject(new Error('Could not turn the picture'))), type, 0.92));
  }
  // The small bar under an uploaded picture: turn left, turn right, delete. The page wires them.
  // rot / del are the attributes that say which picture (e.g. data-rot="<id>" data-i="0").
  // move (optional): { attrs, first, last } adds ← → to change the picture's place in the row.
  const picTools = (rot, del, move) => `<span class="pic-tools">
      ${move ? `<button type="button" ${move.attrs} data-dir="-1" aria-label="Move earlier" title="Move earlier"${move.first ? ' disabled' : ''}>←</button>` : ''}
      <button type="button" ${rot} data-dir="left" aria-label="Turn left" title="Turn left">↺</button>
      <button type="button" ${rot} data-dir="right" aria-label="Turn right" title="Turn right">↻</button>
      <button type="button" class="pic-del" ${del} aria-label="Delete this picture" title="Delete this picture">🗑</button>
      ${move ? `<button type="button" ${move.attrs} data-dir="1" aria-label="Move later" title="Move later"${move.last ? ' disabled' : ''}>→</button>` : ''}</span>`;
  const thumbOf = async (blob) => (await toCanvas(blob, 480)).toDataURL('image/jpeg', 0.8);
  // A thumbnail plus its shape (width ÷ height), so pictures can be laid out at their own proportions.
  const thumbShape = async (blob) => {
    const c = await toCanvas(blob, 480);
    return { src: c.toDataURL('image/jpeg', 0.8), ar: Math.min(3, Math.max(0.33, c.width / c.height || 1)) };
  };

  /* ---------- Router ---------- */

  let cleanups = [];
  const routes = [
    [/^\/library$/, viewLibrary, 'library'],
    [/^\/garment\/new$/, () => viewGarmentForm(null), 'library'],
    [/^\/garment\/([^/]+)\/edit$/, (id) => viewGarmentForm(id), 'library'],
    [/^\/garment\/([^/]+)$/, viewGarment, 'library'],
    [/^\/skills$/, viewSkills, 'skills'],
    [/^\/course$/, viewCourse, 'course'],
    [/^\/finds$/, viewFindsBoard, 'course'],
    [/^\/topic\/([^/]+)$/, viewTopic, 'course'],
    [/^\/lesson\/new$/, () => viewLessonForm(null), 'course'],
    [/^\/lesson\/([^/]+)\/edit$/, (id) => viewLessonForm(id), 'course'],
    [/^\/lesson\/([^/]+)$/, viewLesson, 'course'],
    [/^\/technique\/([^/]+)$/, viewTechnique, 'skills'],
    [/^\/ideas$/, viewIdeas, 'ideas'],
    [/^\/inspo$/, viewInspo, 'inspo'],
    [/^\/settings$/, viewSettings, 'settings'],
    [/^\/read\/([^/?]+)\/(\d+)(?:\?(.*))?$/, viewRead, 'course'],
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

  /* ---------- Drag and drop ----------
   * Drop pictures from Pinterest, Instagram, another tab or Finder anywhere on a page, and they go
   * into that page's own upload button, as if picked with it. Websites only hand over the picture's
   * address, so it's downloaded here. Most sites (Pinterest included) won't let another site download
   * their pictures, so then it's fetched through wsrv.nl, a free public image service that allows it.
   * A dropped link with no picture goes into the page's link box. */
  const IMG_PROXY = (u) => `https://wsrv.nl/?url=${encodeURIComponent(u)}`;
  // The largest picture in a srcset ("a.jpg 1x, b.jpg 2x" or "a.jpg 236w, b.jpg 736w"), else src.
  const bestSrc = (img) => {
    const set = (img.getAttribute('srcset') || '').split(/,\s+/).map((c) => c.trim().split(/\s+/))
      .filter(([u]) => u).map(([u, d = '1x']) => [u, parseFloat(d) || 1]).sort((a, b) => b[1] - a[1]);
    return set[0]?.[0] || img.getAttribute('src') || '';
  };
  const usable = (u) => /^(https?:\/\/|data:image\/)/i.test(u);
  function droppedImageUrls(dt) {
    const urls = [];
    const html = dt.getData('text/html');
    if (html) new DOMParser().parseFromString(html, 'text/html').querySelectorAll('img').forEach((img) => urls.push(bestSrc(img)));
    (dt.getData('text/uri-list') || '').split(/\r?\n/).forEach((u) => {
      if (/^data:image\//i.test(u) || /\.(jpe?g|png|gif|webp|avif|heic)(\?|#|$)/i.test(u)) urls.push(u.trim());
    });
    return [...new Set(urls.filter(usable))];
  }
  const droppedLink = (dt) => [...(dt.getData('text/uri-list') || '').split(/\r?\n/), dt.getData('text/plain')]
    .map((u) => u.trim()).find((u) => /^https?:\/\/\S+$/i.test(u)) || '';
  async function downloadImage(url, i) {
    const tries = url.startsWith('data:') ? [url] : [url, IMG_PROXY(url)];
    for (const u of tries) {
      try {
        const r = await fetch(u);
        if (!r.ok) continue;
        const blob = await r.blob();
        if (!blob.type.startsWith('image/')) continue;
        const ext = (blob.type.split('/')[1] || 'jpg').replace('jpeg', 'jpg').replace(/\W.*/, '');
        return new File([blob], `dropped-${Date.now()}-${i + 1}.${ext}`, { type: blob.type });
      } catch { /* blocked or offline: try the next way */ }
    }
    return null;
  }
  // Does this file input take this file? Same rules as its accept="…".
  const accepts = (input, file) => {
    const list = (input.accept || '').split(',').map((s) => s.trim().toLowerCase()).filter(Boolean);
    const name = (file.name || '').toLowerCase();
    const type = (file.type || '').toLowerCase();
    return !list.length || list.some((a) => (a.startsWith('.') ? name.endsWith(a) : a.endsWith('/*') ? type.startsWith(a.slice(0, -1)) : type === a));
  };
  // The upload button nearest to where it was dropped that takes this file.
  const inputFor = (file, target) => {
    const inputs = $$('input[type="file"]', app).filter((i) => i.id !== 'import-file' && accepts(i, file));
    for (let el = target; el && el !== document.body; el = el.parentElement) {
      const near = inputs.find((i) => el.contains(i));
      if (near) return near;
    }
    return inputs[0];
  };
  function putFiles(input, files) {
    const dt = new DataTransfer();
    // A button read only on Save (a lesson upload) keeps what was already picked; ones that act straight away don't.
    if (!input.onchange) [...input.files].forEach((f) => dt.items.add(f));
    files.forEach((f) => dt.items.add(f));
    input.files = dt.files;
    input.dispatchEvent(new Event('change', { bubbles: true }));
  }
  // Where a dropped link goes on each page; returns true if there was somewhere to put it.
  function putLink(url, target) {
    const box = ['#inspo-url', '#f-raw', '#u-links', '#source', '#video-url'].map((s) => $(s, app)).find(Boolean);
    if (!box) return false;
    if (box.id === 'u-links') box.value = [box.value.trim(), url].filter(Boolean).join('\n');
    else if (box.id === 'source' && box.value.trim() && box !== target) return true; // keep a source already typed
    else box.value = url;
    box.focus();
    return true;
  }
  const isTextBox = (el) => el?.matches?.('textarea, input:not([type="file"]):not([type="checkbox"]):not([type="radio"])');
  const hasDropTarget = () => !!$('input[type="file"]:not(#import-file), #inspo-url, #f-raw, #u-links, #source, #video-url', app);
  let dragDepth = 0;
  const dropLook = (on) => document.body.classList.toggle('drop-ready', on);
  document.addEventListener('dragenter', (e) => { if (hasDropTarget()) { dragDepth++; dropLook(true); } e.preventDefault(); });
  document.addEventListener('dragleave', () => { dragDepth = Math.max(0, dragDepth - 1); if (!dragDepth) dropLook(false); });
  // Always taken, so a picture dropped by mistake doesn't open in place of the app.
  document.addEventListener('dragover', (e) => e.preventDefault());
  document.addEventListener('drop', async (e) => {
    dragDepth = 0;
    dropLook(false);
    const dt = e.dataTransfer;
    if (!dt) return;
    // Read everything now: the browser empties dataTransfer once this handler awaits.
    let files = [...dt.files];
    const urls = files.length ? [] : droppedImageUrls(dt);
    const link = droppedLink(dt);
    // Plain text dropped into a text box: let the browser put it there as usual.
    if (!files.length && !urls.length && isTextBox(e.target)) return;
    e.preventDefault();
    if (!hasDropTarget()) return;
    if (urls.length) {
      document.body.classList.add('drop-busy');
      files = (await Promise.all(urls.slice(0, 10).map(downloadImage))).filter(Boolean);
      document.body.classList.remove('drop-busy');
    }
    if (files.length) {
      // Group by the upload button each file belongs in (a lesson takes photos and PDFs separately).
      const groups = new Map();
      const left = [];
      files.forEach((f) => {
        const input = inputFor(f, e.target);
        if (input) groups.set(input, [...(groups.get(input) || []), f]);
        else left.push(f);
      });
      groups.forEach((fs, input) => putFiles(input, fs));
      if (urls.length && link && !/\.(jpe?g|png|gif|webp|avif)(\?|$)/i.test(link) && $('#source', app) && !$('#source', app).value.trim()) $('#source', app).value = link;
      if (left.length && !groups.size) alert(`This page can't take ${left.length > 1 ? 'those files' : `"${left[0].name}"`}. Pictures, videos and PDFs go in where there's an upload button.`);
      return;
    }
    if (link && putLink(link, e.target)) {
      if (urls.length) alert("Couldn't download that picture, so its link is in the box instead. To keep the picture itself, save it to your computer and drag it in from there.");
      return;
    }
    if (urls.length) alert("Couldn't download that picture. Save it to your computer, then drag it in from there.");
  });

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
      <h2>Which fabrics it suits</h2>
      <div class="card-body"><p>${esc(card.fabrics)}</p></div>
      <h2>My questions</h2>
      <div id="asked"></div>` : `
        <h3>How it's sewn</h3>${list(card.steps, 'ol')}
        <h3>Common mistakes</h3>${list(card.mistakes, 'ul')}
        <h3>Which fabrics it suits</h3><p>${esc(card.fabrics)}</p>
      </div>`}` : `
      <div class="box"><p>No card for this one yet. You can still tag it on garments, tick it off as studied, and keep class notes below.</p></div>`}

      <h2>📚 From my books</h2>
      <div id="tech-books"><p class="muted small">Looking through your books…</p></div>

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

    // Book pages about this skill, filled in once the shelf is searched (it can take a moment).
    const here = location.hash;
    booksPanelHtml({ skill: true, title: t.name, techniques: [id] }).then((h) => {
      if (location.hash === here && $('#tech-books')) $('#tech-books').innerHTML = h;
    });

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
   * A question box under every picture step. OpenAI answers with the whole lesson
   * as context; questions and answers are kept on the card's cardUser record
   * (user.questions: { id, step, q, a, stepCaption, created }), so backups include them.
   */

  const STEP_TUTOR_SYSTEM = `You are a patient sewing tutor helping an absolute beginner work through one step of a picture lesson in their study app. They are a fashion design student who has never sewn or made patterns before.

- First check whether the step text and the picture description actually show what their question assumes. If the picture or text contradicts itself, the other one, or correct home-sewing practice, say so plainly ("The picture doesn't show this clearly. Here's what it should look like: …"). Never explain an error as if it were correct.
- Answer their real question first, in one or two sentences. Then give the reason in practical terms (for example "so the fabric hangs straight and doesn't twist after washing").
- Use the same words as the step text. The first time you use a sewing term, explain it once in plain words, e.g. "parallel (running side by side, always the same distance apart)".
- Be precise about what goes wrong: say "the grainline would be tilted (off-grain)", not just "the pattern piece would be tilted".
- Only use top/bottom/left/right if the picture description uses them too. Prefer "each end", "toward the selvedge".
- Use correct grammar, including the subjunctive ("If A were bigger than B…").
- Keep it short: usually 2 to 5 short sentences, or a few bullets. Say what their hands actually do.
- In the app's pictures, purple marks this step's action, striped fabric is the right side, plain pale fabric is the wrong side, plain tan fabric means either side can face up, and a dashed line is stitching.
- Stay consistent with the lesson's steps and measurements. If the answer depends on their own pattern, fabric or machine, or you're not sure the lesson is right, say so and suggest checking the textbook or asking their instructor rather than guessing.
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
      onText,
    });
  }

  // A plain-words explanation of why a question failed, and what to do next.
  function askError(err) {
    const st = err?.status;
    const msg = err?.message || '';
    if (err?.badModel) return `Your OpenAI key can't use any of the models this app tried. At platform.openai.com, open your project's Limits and allow ${OPENAI_DEFAULT_MODEL}, or enter a model you can use in <a href="#/settings">Settings</a>.`;
    if (st === 401 || st === 403) return `Your OpenAI API key wasn't accepted. Open <a href="#/settings">Settings</a>, paste the key again (it starts with sk-) and save. If it still fails, make a new key at platform.openai.com/api-keys.`;
    if (st === 402 || /credit|billing|quota/i.test(msg)) return `Your OpenAI account is out of credit. Add some at platform.openai.com, then try again.`;
    if (st === 404) return `OpenAI doesn't recognise the model name. Check it in <a href="#/settings">Settings</a>.`;
    if (st === 429) return 'Too many questions at once. Wait a minute, then try again.';
    if (st >= 500) return `OpenAI is busy right now. Wait a moment, then try again.`;
    if (!getKey()) return `Add your OpenAI API key in <a href="#/settings">Settings</a> first.`;
    if (err instanceof TypeError || /network|fetch|connection/i.test(msg)) return `Couldn't reach OpenAI. Check your internet connection, then try again.`;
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
  /* The four parts of a lesson page. Each has its own icon and colour, so you can tell at a glance
   * whether you're in what came from class or in your own research. */
  const LESSON_SECTIONS = [
    { id: 'book', icon: '📖', name: 'Textbook page', what: 'Your study page, written from class notes', head: 'A study page with pictures, written by AI from your class notes and slides.' },
    { id: 'uploads', icon: '🗂️', name: 'Class notes', what: 'Slides, photos & notes from class', count: (l) => l.entries.length, head: 'Everything from class: your college slides, board photos, briefs, handouts and notes.' },
    { id: 'research', icon: '🔍', name: 'Research', what: 'Things you found yourself', count: (l) => l.finds.length, head: 'Your own research for this lesson: words, names, links and pictures you collected.' },
    { id: 'books', icon: '📚', name: 'My books', what: 'Matching pages from your books', head: 'Pages from your own books that match this lesson.' },
  ];
  const sectionHead = (id) => {
    const x = LESSON_SECTIONS.find((y) => y.id === id) || LESSON_SECTIONS[0];
    const n = String(LESSON_SECTIONS.indexOf(x) + 1).padStart(2, '0');
    return `<header class="ln-head"><span class="ln-num">${n}</span><h2>${x.name}</h2><p>${x.head}</p></header>`;
  };
  function normLesson(l) {
    const { notes, photos, files, todos, ...rest } = l;
    return { ...rest, techniques: l.techniques || [], entries: entriesOf(l).map(withEntryTags), finds: (l.finds || []).map(withMainTag) };
  }
  // Class notes that found videos before tags existed: main tag = the video category, others = its subcategories.
  function withEntryTags(e) {
    if (e.mainTag !== undefined || !e.videoTopics?.main) return e;
    const mainTag = cleanTag(e.videoTopics.main);
    return { ...e, mainTag, tags: [...new Set((e.videoTopics.subs || []).map(cleanTag))].filter((t) => t && t !== mainTag) };
  }
  // Tags on a find: one main tag (f.mainTag, what its YouTube videos are about) and other tags (f.tags).
  function cleanTag(t) { return String(t || '').trim().replace(/^#+/, '').replace(/\s+/g, ' ').toLowerCase().slice(0, 40); }
  const tagsOf = (f) => [...new Set([f.mainTag, ...(f.tags || [])].filter(Boolean))];
  // Finds filed before main tags existed: the main is their video category, or else their first tag.
  function withMainTag(f) {
    if (f.status !== 'filed' || f.mainTag !== undefined) return f;
    const tags = f.tags || [];
    const main = cleanTag(f.videoTopics?.main) || tags[0] || '';
    return { ...f, mainTag: main, tags: tags.filter((t) => t !== main) };
  }
  const allLessons = async () => (await db.all('lessons')).map(normLesson);
  const entryText = (e) => [e.title, e.text, e.caption, e.name, e.url, ...(e.photoLabels || []).filter(Boolean), ...(e.links || []), ...(e.pdfs || []).map((p) => p.name)].filter(Boolean).join(' ');

  async function viewCourse() {
    const lessons = (await allLessons()).filter((l) => !l.topic).sort((a, b) => (b.date || '').localeCompare(a.date || '') || (b.created || 0) - (a.created || 0));
    app.innerHTML = `
      <div class="row spread"><h1>Course</h1><div class="row"><a class="btn" href="#/finds">Research board</a><a class="btn primary" href="#/lesson/new">New lesson</a></div></div>
      <p class="muted">Your British Academy of Fashion Design notebook. Each lesson is a folder: drop in photos, PDFs (assignment briefs, handouts), links and rough notes from class, and OpenAI turns them into a textbook page for that lesson.</p>
      ${lessons.length ? `
      <div class="filters">
        <input id="c-q" type="search" placeholder="Search lessons and notes…" value="${esc(courseFilter.q)}" aria-label="Search lessons">
      </div>` : ''}
      <div id="lessons"></div>`;

    const paint = () => {
      const q = courseFilter.q.toLowerCase();
      const shown = lessons.filter((l) => !q || [l.title, l.textbook?.text, ...l.entries.map(entryText), ...l.finds.map(findText)].join(' ').toLowerCase().includes(q));
      const box = $('#lessons');
      if (!lessons.length) {
        box.innerHTML = `<div class="empty"><p>No lessons yet.</p><p>Make a folder for your next class, then add photos and notes to it as you go.</p></div>`;
        return;
      }
      if (!shown.length) { box.innerHTML = '<div class="empty">Nothing matches. Try another search.</div>'; return; }
      box.innerHTML = `<ul class="lesson-list">${shown.map((l) => {
          const pics = lessonPhotos(l).length;
          const pdfs = lessonPdfs(l).length;
          const meta = [fmtDate(l.date),
            `${l.entries.length} upload${l.entries.length === 1 ? '' : 's'}`,
            pics && `${pics} photo${pics > 1 ? 's' : ''}`,
            pdfs && `${pdfs} PDF${pdfs > 1 ? 's' : ''}`,
            l.finds.length && `${l.finds.length} research find${l.finds.length > 1 ? 's' : ''}`,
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
   *   1. You add uploads from class (college slides, briefs, handouts, photos, notes): each one is any mix
   *      of photos, PDFs, links and a note ({ kind: 'upload', photos, pdfs: [{ name, blob }], links, text }).
   *      PDFs are sent to OpenAI whole. (Research finds stay on the lesson's Research tab.)
   *   2. OpenAI turns it into the lesson's textbook page (l.textbook), filling in the explanations your
   *      notes skip. The page is picture-led: your pictures, pictures from your books (l.textbook.refs),
   *      the app's step diagrams and simple drawn diagrams sit right in it, with short text around them.
   * For one day (24 Dec 2026) the app moved lesson uploads into research finds, keeping the originals in
   * l.movedEntries. Opening a lesson now puts them back (restoreUploads). */

  const TEXTBOOK_SYSTEM = `You are an expert garment-construction and patternmaking tutor writing a personal textbook page for a student at the British Academy of Fashion Design.
You'll get everything the student saved from one lesson: photos (numbered), PDFs (college slides, an assignment brief, handouts or readings, numbered), links and their own rough notes. Turn it into one clear, well-organised textbook page they can study from later.

Rules:
- Base the page on what they uploaded, and fill in what their slides and notes skip: explain terms, give the reasons behind each step, add standard measurements, tolerances or tips a tutor would mention. Keep additions accurate and standard; if their notes and standard practice differ, follow their notes and briefly mention the common alternative.
- Don't invent things that happened in class. If something in a photo or note is unclear, say so in "Questions to ask my tutor".
- Read every PDF in full. Teach its content properly: turn handouts and readings into study notes, explaining the ideas rather than just summarising them.
- If a PDF is an assignment or project brief, add the "The assignment" section: what you have to make or hand in, the deadline and format, how it will be marked, then a practical plan broken into stages, and the skills and techniques from the brief that the rest of the page teaches. Quote dates, word counts and requirements exactly as the brief gives them; never guess one.
- When you rely on a PDF, say which one (e.g. "the brief, p. 2") so the student can check it.
- You can't open the links; use the URL and any note beside it to say what each is likely for.
- The student learns from pictures and finds long text very hard. Make the page picture-led:
  - Start every section (except Key terms, Questions to ask my tutor and References) with a picture or diagram, and add more wherever one explains a step better than words.
  - Keep the words short: bullets rather than paragraphs, about 15 words each at most, and no paragraph longer than 2 sentences.
- Put a picture or diagram in by writing one of these on its own line:
  [[photo N]]  one of the student's photos (N is the photo number)
  [[book B3]]  a picture from the student's own books (listed with ids; you can see them). Use one only if it really shows the point.
  [[diagram french-seam 2]]  a step diagram from the app's library (listed in the message), only if it matches exactly
  [[flow: step > step > step]]  2 to 5 steps in order, each at most 4 words
  [[compare: the correct way | a common mistake]]  each side at most 8 words
  [[parts: the thing: part, part, part]]  a thing and its 2 to 6 parts, each at most 3 words
  [[kit: item, item, item]]  2 to 8 tools or materials, each at most 3 words
  Use each photo and book picture at most once. Prefer real pictures (photos, book pictures, library diagrams); use the drawn ones (flow, compare, parts, kit) when no picture shows the point. The app shows where a book picture comes from, so don't repeat that in the text.
- Write in plain British English, second person ("you"), warm but concise.

Use exactly this Markdown structure (skip a section only if there's truly nothing for it):
## What this lesson covered
## The assignment
(only if a PDF is an assignment or project brief)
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
(the PDFs by name, the links, and the book pages you used, each as a bullet: [title](url) – what it's for)`;

  // A tiny Markdown renderer for textbook pages: headings, lists, bold, links, and the pictures and
  // diagrams the page asks for ([[photo 2]], [[book B3]], [[diagram french-seam 2]], [[flow: a > b]]…).
  // ctx: { refs: { B1: { pic, book, page, where, cap } }, bookUrls: { B1: src } }
  function renderTextbook(md, photoUrls, ctx = {}) {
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
        if (src) out.push(`<figure class="tb-fig"><button type="button" class="lesson-pic" data-fig="${Number(m[1]) - 1}"><img src="${src}" alt="Photo ${m[1]}"></button><figcaption>Your photo ${m[1]}</figcaption></figure>`);
        continue;
      }
      if ((m = line.match(/^\[\[(book|diagram|flow|compare|parts|kit)[:\s]\s*(.+?)\]\]$/i))) {
        flushPara(); flushList();
        out.push(textbookVisual(m[1].toLowerCase(), m[2].trim(), ctx));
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

  // One [[…]] picture or diagram in a textbook page; '' if it points at nothing real.
  function textbookVisual(kind, arg, { refs = {}, bookUrls = {} } = {}) {
    const list = (t, sep) => t.split(sep).map((x) => x.trim()).filter(Boolean);
    let v = null;
    if (kind === 'book') {
      const r = refs[arg];
      const src = bookUrls[arg];
      if (!r || !src) return '';
      return `<figure class="tb-fig"><button type="button" class="vs-pic" data-big="${src}"><img src="${src}" alt="${esc(r.cap || `Picture from ${r.where}`)}"></button>
        <figcaption>${r.cap ? `${esc(r.cap)} · ` : ''}<a href="#/read/${r.book}/${r.page}">${esc(r.where)} →</a></figcaption></figure>`;
    }
    if (kind === 'diagram') {
      const [, id, step] = arg.match(/^([a-z0-9-]+)\s+(?:step\s*)?(\d+)$/i) || [];
      v = id && LESSONS[id]?.steps?.[step - 1] ? { type: 'technique', id, step: Number(step) } : null;
    }
    if (kind === 'flow') { const steps = list(arg, /\s*(?:>|→)\s*/); v = steps.length >= 2 ? { type: 'flow', steps } : null; }
    if (kind === 'compare') { const [good, bad] = list(arg, '|'); v = good && bad ? { type: 'compare', good, bad } : null; }
    if (kind === 'parts') {
      const at = arg.indexOf(':');
      const parts = at > 0 ? list(arg.slice(at + 1), ',') : [];
      v = parts.length >= 2 ? { type: 'parts', name: arg.slice(0, at).trim(), parts } : null;
    }
    if (kind === 'kit') { const items = list(arg, ','); v = items.length ? { type: 'kit', items } : null; }
    return v ? `<figure class="tb-fig tb-drawn">${drawnHtml(v)}</figure>` : '';
  }

  // Every photo in the lesson, oldest first, so "photo 3" keeps meaning the same picture.
  const byAge = (list) => [...list].sort((a, b) => (a.created || 0) - (b.created || 0));
  const lessonPhotos = (l) => byAge(l.entries)
    .flatMap((e) => (e.kind === 'upload' ? e.photos || [] : e.kind === 'photo' ? [e.blob] : []));
  // Every PDF in the lesson, oldest first: { name, blob }. Older "file" entries count when they're PDFs.
  const isPdf = (name, blob) => blob?.type === 'application/pdf' || /\.pdf$/i.test(name || '');
  const lessonPdfs = (l) => byAge(l.entries)
    .flatMap((e) => (e.kind === 'upload' ? e.pdfs || [] : e.kind === 'file' && isPdf(e.name, e.blob) ? [{ name: e.name, blob: e.blob }] : []));
  const PDF_MAX_MB = 30; // OpenAI caps the files in one request at about 50 MB in total
  // Changes whenever the uploads do, so we can tell if the textbook is out of date.
  const materialStamp = (l) => l.entries.map((e) => `${e.id}:${e.edited || e.created}`).sort().join('|');

  // What an upload became as a research find, during the day uploads were moved (see restoreUploads).
  function entryToFind(e) {
    const files = [];
    if (e.kind === 'upload') {
      (e.photos || []).forEach((b, i) => files.push({ name: `photo-${i + 1}.jpg`, type: 'image/jpeg', blob: b }));
      (e.pdfs || []).forEach((x) => files.push({ name: x.name, type: 'application/pdf', blob: x.blob }));
    }
    if (e.kind === 'photo' && e.blob) files.push({ name: 'photo.jpg', type: 'image/jpeg', blob: e.blob });
    if (e.kind === 'file' && e.blob) files.push({ name: e.name, type: isPdf(e.name, e.blob) ? 'application/pdf' : e.blob.type, blob: e.blob });
    const parts = e.kind === 'upload' ? [e.text, ...(e.links || [])] : e.kind === 'note' ? [e.title, e.text]
      : e.kind === 'link' ? [e.caption, e.url] : e.kind === 'todo' ? [e.text && `To practise: ${e.text}`] : [e.caption];
    const raw = parts.filter(Boolean).join('\n').trim();
    if (!raw && !files.length) return null;
    return { id: uid(), raw, created: e.created || Date.now(), status: getKey() ? 'filing' : 'raw', url: urlsIn(raw)[0] || '', ...(files.length ? { files } : {}) };
  }
  // Put back uploads that were moved into research, and take out the finds made from them.
  async function restoreUploads(l) {
    if (!l.movedEntries?.length) return l;
    const before = materialStamp(l);
    const saved = await updateLesson(l.id, (x) => {
      const moved = x.movedEntries || [];
      const madeFrom = (f) => moved.some((e) => {
        const g = entryToFind(e);
        return g && (e.created || Date.now()) === f.created && g.raw === (f.raw || '') && (g.files || []).length === (f.files || []).length;
      });
      x.finds = x.finds.filter((f) => !madeFrom(f));
      x.entries = [...x.entries, ...moved];
      delete x.movedEntries;
      if (x.textbook?.stamp === before) x.textbook.stamp = materialStamp(x); // same material, back where it was
    });
    return saved || l;
  }


  async function writeTextbook(l, onText) {
    const photos = lessonPhotos(l).slice(0, 20);
    const pdfs = lessonPdfs(l);
    const content = [];
    let pdfBytes = 0;
    for (const [i, p] of pdfs.entries()) {
      pdfBytes += p.blob.size;
      if (pdfBytes > 45 * 1024 * 1024) throw new Error(`the PDFs in this lesson add up to more than OpenAI accepts at once (about 45 MB). Remove one, or save a smaller copy, then try again`);
      content.push({ type: 'text', text: `PDF ${i + 1}: ${p.name}` });
      content.push({ type: 'file', name: p.name || `document-${i + 1}.pdf`, data: await blobToBase64(p.blob) });
    }
    for (const [i, b] of photos.entries()) {
      content.push({ type: 'text', text: `Photo ${i + 1}:` });
      content.push({ type: 'image', source: { type: 'base64', media_type: b.type || 'image/jpeg', data: await blobToBase64(b) } });
    }
    const notes = [...l.entries].sort((a, b) => a.created - b.created).map((e) => {
      if (e.kind === 'upload') return [e.text, ...(e.pdfs || []).map((p) => `PDF attached: ${p.name}`), ...(e.links || []).map((u) => `Link: ${u}`)].filter(Boolean).join('\n');
      if (e.kind === 'link') return `Link: ${e.url}${e.caption ? ` (${e.caption})` : ''}`;
      if (e.kind === 'note') return [e.title, e.text].filter(Boolean).join('\n');
      if (e.kind === 'todo') return `To practise: ${e.text}`;
      if (e.kind === 'file') return `Handout file: ${e.name}${e.caption ? ` (${e.caption})` : ''}`;
      return e.caption || '';
    }).filter(Boolean).join('\n\n---\n\n');
    // Pictures from the matching pages of your books, which the page can show as [[book B1]].
    const refs = {};
    let n = 0;
    for (const x of await lessonBookPics(l)) {
      const rec = await db.get('shelfPics', x.pic);
      if (!rec || n >= 12) continue;
      const id = `B${++n}`;
      refs[id] = x;
      content.push({ type: 'text', text: `${id}: a picture from ${x.where}${x.cap ? `. Caption in the book: "${x.cap}"` : ''}` });
      content.push({ type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: (await thumbOf(rec.blob)).split(',')[1] } });
    }
    content.push({ type: 'text', text: `The app's step diagrams you can use as [[diagram id N]]:\n${techniqueCatalogue()}` });
    const techs = l.techniques.filter((t) => TECH[t]).map((t) => TECH[t].name);
    content.push({ type: 'text', text: `Lesson: ${l.title || 'Untitled'}${l.date ? ` (${l.date})` : ''}
${techs.length ? `Techniques covered: ${techs.join(', ')}\n` : ''}
My notes and links:
${notes || `(no written notes, only ${pdfs.length ? 'PDFs' : 'photos'})`}

Write my textbook page for this lesson.` });

    const text = await aiStream({ system: TEXTBOOK_SYSTEM, messages: [{ role: 'user', content }], maxTokens: 32000, onText: (t) => onText(t, refs) });
    return { text, refs };
  }
  // The src of each book picture a page uses, ready for renderTextbook.
  const bookUrlsFor = async (refs = {}) => Object.fromEntries(await Promise.all(Object.entries(refs).map(async ([k, r]) => [k, await picUrl(r.pic)])));

  async function viewLesson(rawId) {
    const [id, query] = rawId.split('?');
    const focus = new URLSearchParams(query || '').get('find'); // open Research at this find
    const raw = await db.get('lessons', id);
    if (!raw) return notFound('Lesson');
    if (raw.topic) { location.replace(`#/topic/${rawId}`); return; }
    let l = normLesson(raw);
    if (!raw.entries) await db.put('lessons', l); // finish converting an older lesson
    l = await restoreUploads(l);
    let editing = null;  // entry id being edited, or 'new'
    let writing = null;  // streamed textbook text while OpenAI is writing
    // The section you last had open in this lesson comes back after a reload.
    const tabKey = `lessonTab:${l.id}`;
    const savedTab = localStorage.getItem(tabKey);
    let tab = focus ? 'research' : LESSON_SECTIONS.some((x) => x.id === savedTab) ? savedTab : l.textbook ? 'book' : 'uploads';
    let writingRefs = {}; // book pictures for the page being written
    let writingUrls = {};
    const save = async () => { l.updated = Date.now(); await db.put('lessons', l); };
    const findTag = { tag: '' };
    let pendingFocus = focus;
    // Repaint when a find being filed in the background comes back.
    findsChanged = (lessonId, finds) => {
      if (lessonId !== l.id) return;
      l.finds = finds;
      if (tab === 'research') paint();
    };
    cleanups.push(() => { findsChanged = null; });
    // Videos found in the background: take them into this page's copy, so a later save keeps them.
    itemsRepaint = async (lessonId) => {
      if (lessonId !== l.id) return;
      const fresh = await db.get('lessons', l.id);
      if (!fresh) return;
      const n = normLesson(fresh);
      l.finds = n.finds;
      for (const e of l.entries) {
        const x = n.entries.find((y) => y.id === e.id);
        if (x) Object.assign(e, { videos: x.videos, videoTopics: x.videoTopics, videoCheck: x.videoCheck, qa: x.qa, mainTag: x.mainTag, tags: x.tags, tagsEdited: x.tagsEdited });
      }
      if (editing === null && tab !== 'book') paint(); // never wipe a half-filled upload form
    };
    cleanups.push(() => { itemsRepaint = null; });
    resumeFiling(l);
    recheckOld(l);

    /* One class note card, laid out like a magazine page: a numbered header rule; what came from
     * class large in the main column; its tags in a narrow side column like a credits list; the
     * YouTube videos smaller underneath as a "Watch" strip; then the Ask box. */
    /* A note's pictures. Each can belong to a sample (a row) and be one kind of shot (a column):
     *   e.photoMeta[i] = { s: sample number from 0, r: 'whole' | 'close' | 'setting' | 'other' }
     *   e.sampleNames[s] = what that sample was, e.g. "stitch length 4"
     * Arranged notes show a table: one row per sample, one column per kind of shot, so the same kind
     * of shot lines up down a column. Notes not arranged yet show their pictures in a plain row. */
    const ROLES = [['whole', 'Whole outcome'], ['close', 'Close-up'], ['setting', 'Machine setting'], ['other', 'Other']];
    const roleName = (r) => (ROLES.find((x) => x[0] === r) || ROLES[3])[1];
    const metaOf = (e, i) => (e.photoMeta || [])[i] || null;
    const sampleName = (e, k) => (e.sampleNames || [])[k] || '';
    const sampleTitle = (e, k) => sampleName(e, k) || `Sample ${String(k + 1).padStart(2, '0')}`;
    const arranged = (e) => e.kind === 'upload' && (e.photoMeta || []).some(Boolean);
    const picsOf = (e) => (e.kind === 'upload' ? (e.photos || []).map((blob, i) => {
      const m = metaOf(e, i);
      return { blob, i, label: (e.photoLabels || [])[i] || (m ? `${sampleTitle(e, m.s)} · ${roleName(m.r)}` : '') };
    }) : e.kind === 'photo' ? [{ blob: e.blob, i: 0, label: e.caption || '' }] : []);
    // First guess when arranging: taken in threes, in order (whole, close-up, setting).
    const guessMeta = (n) => Array.from({ length: n }, (_, i) => ({ s: Math.floor(i / 3), r: ['whole', 'close', 'setting'][i % 3] }));
    const arranging = new Set(); // note ids with the Arrange panel open

    const thumbBtn = async (e, i, cls = '') => `<button type="button" class="lesson-pic${cls}" data-zoom="${e.id}" data-i="${i}"><img src="${await thumbOf(e.photos ? e.photos[i] : e.blob)}" alt=""></button>`;
    const smallTools = (e, i) => picTools(`data-rot="${e.id}" data-i="${i}"`, `data-pdel="${e.id}" data-i="${i}"`);

    // Plain row (not arranged yet): numbered, each with a label, ← → to reorder.
    const contactSheet = async (e) => {
      const pics = picsOf(e);
      const frames = await Promise.all(pics.map(async (x) => {
        const t = await thumbShape(x.blob);
        return `<figure class="frame" style="--ar:${t.ar.toFixed(3)}">
          <button type="button" class="lesson-pic" data-zoom="${e.id}" data-i="${x.i}"><img src="${t.src}" alt=""></button>
          <figcaption><span class="frame-no">${String(x.i + 1).padStart(2, '0')}</span>
            <input type="text" class="frame-label" data-plabel="${e.id}" data-i="${x.i}" value="${esc((e.photoLabels || [])[x.i] || (e.kind === 'photo' ? x.label : ''))}" placeholder="Add a label…" maxlength="80" aria-label="Label for picture ${x.i + 1}"></figcaption>
          ${picTools(`data-rot="${e.id}" data-i="${x.i}"`, `data-pdel="${e.id}" data-i="${x.i}"`,
            e.kind === 'upload' && pics.length > 1 ? { attrs: `data-pmove="${e.id}" data-i="${x.i}"`, first: x.i === 0, last: x.i === pics.length - 1 } : null)}
        </figure>`;
      }));
      return `<div class="contact rows${pics.length === 1 ? ' one' : ''}">${frames.join('')}</div>`;
    };

    // The sample table: rows = samples, columns = kinds of shot. Column and row headings open Compare.
    const sampleBoard = async (e) => {
      const metas = (e.photos || []).map((_, i) => metaOf(e, i));
      const roles = ROLES.filter(([r]) => metas.some((m) => m?.r === r));
      const samples = [...new Set(metas.filter(Boolean).map((m) => m.s))].sort((a, b) => a - b);
      const loose = metas.map((m, i) => (m ? -1 : i)).filter((i) => i >= 0);
      const cell = async (k, r) => {
        const idx = metas.map((m, i) => (m && m.s === k && m.r === r ? i : -1)).filter((i) => i >= 0);
        if (!idx.length) return '<div class="sb-cell sb-empty" aria-label="No picture">—</div>';
        return `<div class="sb-cell">${(await Promise.all(idx.map(async (i) => `<div class="sb-pic">${await thumbBtn(e, i)}${smallTools(e, i)}</div>`))).join('')}</div>`;
      };
      const rows = await Promise.all(samples.map(async (k) => `<div class="sb-row">
          <div class="sb-rowhead"><span class="sb-no">${String(k + 1).padStart(2, '0')}</span>
            <input type="text" class="frame-label sb-name" data-sname="${e.id}" data-s="${k}" value="${esc(sampleName(e, k))}" placeholder="What was different? e.g. stitch 4" maxlength="60" aria-label="Sample ${k + 1}">
            <button type="button" class="link small" data-cmpset="${e.id}" data-row="${k}">Compare row</button></div>
          ${(await Promise.all(roles.map(([r]) => cell(k, r)))).join('')}</div>`));
      return `<div class="sample-board" style="--cols:${roles.length}">
          <div class="sb-row sb-headrow"><div class="sb-rowhead"><span class="part-label">Sample</span></div>
            ${roles.map(([r, name]) => `<button type="button" class="sb-colhead" data-cmpset="${e.id}" data-col="${r}" title="Compare every ${name.toLowerCase()} side by side">${name} <span aria-hidden="true">◫</span></button>`).join('')}</div>
          ${rows.join('')}
        </div>
        ${loose.length ? `<p class="small muted sb-loose">${loose.length} picture${loose.length > 1 ? 's' : ''} not sorted yet. Use Arrange to place ${loose.length > 1 ? 'them' : 'it'}.</p>
          <div class="contact">${(await Promise.all(loose.map(async (i) => `<figure class="frame">${await thumbBtn(e, i)}${smallTools(e, i)}</figure>`))).join('')}</div>` : ''}`;
    };

    // Arrange: for each picture, which sample and what kind of shot.
    const arrangePanel = async (e) => {
      const metas = (e.photos || []).map((_, i) => metaOf(e, i));
      const guessed = !arranged(e);
      const meta = guessed ? guessMeta(e.photos.length) : metas.map((m) => m || { s: 0, r: 'other' });
      const nSamples = Math.max(...meta.map((m) => m.s)) + 2; // one more for a new sample
      const items = await Promise.all(e.photos.map(async (_, i) => `<figure class="ar-item">
          <img src="${await thumbOf(e.photos[i])}" alt="">
          <label class="small">Sample<select data-arr="${e.id}" data-i="${i}" data-field="s">
            ${Array.from({ length: nSamples }, (_, k) => `<option value="${k}"${meta[i].s === k ? ' selected' : ''}>${k === nSamples - 1 ? `New (${String(k + 1).padStart(2, '0')})` : `${String(k + 1).padStart(2, '0')}${sampleName(e, k) ? ` · ${esc(sampleName(e, k))}` : ''}`}</option>`).join('')}</select></label>
          <label class="small">Shot<select data-arr="${e.id}" data-i="${i}" data-field="r">
            ${ROLES.map(([r, name]) => `<option value="${r}"${meta[i].r === r ? ' selected' : ''}>${name}</option>`).join('')}</select></label>
        </figure>`));
      return `<div class="arrange">
        <p class="part-label">Arrange pictures</p>
        <p class="small">${guessed ? 'First guess: your pictures taken in threes, in order (whole outcome, close-up, machine setting). Fix any that are wrong.' : 'Choose the sample and kind of shot for each picture.'}</p>
        <div class="ar-grid">${items.join('')}</div>
        <div class="row"><button type="button" class="primary" data-arrsave="${e.id}">Save arrangement</button>
          <button type="button" data-arrcancel="${e.id}">Cancel</button>
          ${guessed ? '' : `<button type="button" class="link small" data-arrclear="${e.id}">Show as a plain row again</button>`}</div></div>`;
    };

    /* PDFs and links as small cards: a PDF shows a paper-like tile with its name; a YouTube link shows
     * its thumbnail; any other link shows the site large and the page path small. */
    const attachHtml = (pdfs = [], links = []) => {
      if (!pdfs.length && !links.length) return '';
      const pdf = (p) => `<a class="att att-pdf" href="${urlFor(p.blob)}" target="_blank" rel="noopener" download="${esc(p.name)}">
          <span class="att-icon" aria-hidden="true">PDF</span>
          <span class="att-text"><span class="att-name">${esc(p.name.replace(/\.pdf$/i, ''))}</span><span class="att-meta">PDF · open ↗</span></span></a>`;
      const link = (u) => {
        const id = ytId(u);
        let path = '';
        try { const x = new URL(u); path = decodeURIComponent(x.pathname + x.search).replace(/^\/$/, ''); } catch { /* not a URL */ }
        return `<a class="att att-link${id ? ' att-yt' : ''}" href="${esc(u)}" target="_blank" rel="noopener noreferrer">
          ${id ? `<span class="att-thumb"><img src="https://i.ytimg.com/vi/${id}/mqdefault.jpg" alt="" loading="lazy"><span class="yt-play" aria-hidden="true">▶</span></span>`
            : `<span class="att-icon" aria-hidden="true">↗</span>`}
          <span class="att-text"><span class="att-name">${esc(id ? 'YouTube video' : siteOf(u))}</span><span class="att-meta">${esc(id ? 'youtube.com' : path || 'open link')}</span></span></a>`;
      };
      return `<div class="attach"><p class="part-label">Files &amp; links</p>
        <div class="att-grid">${pdfs.map(pdf).join('')}${links.map(link).join('')}</div></div>`;
    };

    const picturesHtml = async (e) => {
      const pics = picsOf(e);
      if (!pics.length) return '';
      if (arranging.has(e.id)) return arrangePanel(e);
      const many = e.kind === 'upload' && pics.length > 1;
      return `${arranged(e) ? await sampleBoard(e) : await contactSheet(e)}
        ${many ? `<div class="row pics-actions">
          <button type="button" data-arrange="${e.id}">${arranged(e) ? '⊞ Arrange' : '⊞ Arrange as samples (whole · close-up · setting)'}</button>
          <button type="button" data-compare="${e.id}">◫ Compare side by side</button></div>` : ''}`;
    };

    /* One class note: a numbered header with its tags in one slim line, then three plain sections:
     * What I did (pictures, notes, files) · Explore further (YouTube) · Questions (always open). */
    const entryView = async (e, n) => {
      const pool = [...l.entries.flatMap(tagsOf), ...l.finds.flatMap(tagsOf)];
      const head = `<header class="note-head">
        <span class="note-no">N° ${String(n).padStart(2, '0')}</span>
        <span class="note-date">${new Date(e.created).toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' })}</span>
        <span class="entry-actions small">${e.kind === 'upload' ? `<button type="button" class="link" data-edit="${e.id}">Edit</button>` : ''}
        <button type="button" class="link" data-del="${e.id}">Delete</button></span></header>
        <div class="note-tagline">${tagsHtml(e, l, pool, 'entry')}</div>`;
      const text = (t) => (t ? `<p class="notes note-text${t.length > 70 ? ' lede' : ''}">${esc(t)}</p>` : '');
      let content = '';
      if (e.kind === 'upload') {
        content = `${text(e.text)}
          ${await picturesHtml(e)}
          ${attachHtml(e.pdfs, e.links)}`;
      } else if (e.kind === 'note') content = `${e.title ? `<h3 class="note-title">${esc(e.title)}</h3>` : ''}${text(e.text)}`;
      else if (e.kind === 'photo') content = await picturesHtml(e);
      else if (e.kind === 'file') content = attachHtml([{ name: e.name, blob: e.blob }]);
      else if (e.kind === 'link') content = attachHtml([], [e.url]);
      else content = text(`To practise: ${e.text}`);
      const videos = videosHtml('entry', e, l.id);
      const section = (cls, no, title, sub, html) => `<section class="note-sec ${cls}">
          <h3 class="sec-title"><span class="sec-no">${no}</span>${title}${sub ? ` <span class="sec-sub">${sub}</span>` : ''}</h3>${html}</section>`;
      return `${head}
        ${section('sec-did', 'i', 'What I did', '', content)}
        ${videos.trim() ? section('sec-explore', 'ii', 'Explore further', 'on YouTube', videos) : ''}
        ${section('sec-ask', videos.trim() ? 'iii' : 'ii', 'Questions', 'answered by AI from this note', askHtml('entry', e, l.id, { always: true }))}`;
    };

    // One form for everything: photos, links and a note together.
    const uploadForm = (e = {}) => `<div class="entry entry-form">
        <label>Photos${e.id ? ' (adds to the ones already here)' : ''}</label>
        <input type="file" accept="image/*" multiple id="u-photos">
        <label for="u-pdfs">PDFs${e.id ? ' (adds to the ones already here)' : ''}</label>
        <input type="file" accept="application/pdf,.pdf" multiple id="u-pdfs">
        <p class="small muted">Assignment briefs, handouts, readings. OpenAI reads the whole PDF, text and pictures, up to ${PDF_MAX_MB} MB each.</p>
        <label for="u-text">Notes</label>
        <textarea id="u-text" placeholder="Anything: what the tutor said, measurements, what each photo shows, rough bullet points…">${esc(e.text)}</textarea>
        <label for="u-links">Links (one per line)</label>
        <textarea id="u-links" rows="3" placeholder="https://…">${esc((e.links || []).join('\n'))}</textarea>
        ${e.id && (e.photos || []).length ? `<label class="todo small"><input type="checkbox" id="u-clear"> Remove this upload's ${e.photos.length} existing photo(s)</label>` : ''}
        ${e.id && (e.pdfs || []).length ? `<label class="todo small"><input type="checkbox" id="u-clear-pdfs"> Remove this upload's ${e.pdfs.length} existing PDF(s)</label>` : ''}
        <div class="row" style="margin-top:10px"><button type="button" class="primary" id="u-save">${e.id ? 'Save' : 'Add to lesson'}</button>
        <button type="button" id="u-cancel">Cancel</button></div></div>`;

    // Typing a label saves it when you leave the box or press Enter; no repaint, so typing isn't interrupted.
    async function setLabel(entryId, i, value) {
      const e = l.entries.find((x) => x.id === entryId);
      if (!e) return;
      const v = value.trim().slice(0, 80);
      if (e.kind === 'photo') e.caption = v;
      else {
        e.photoLabels = (e.photos || []).map((_, k) => (e.photoLabels || [])[k] || '');
        e.photoLabels[i] = v;
      }
      await save();
    }
    function wirePicLabels(root = document) {
      $$('[data-plabel]', root).forEach((box) => {
        box.onchange = () => setLabel(box.dataset.plabel, Number(box.dataset.i), box.value);
        box.onkeydown = (ev) => { if (ev.key === 'Enter') { ev.preventDefault(); box.blur(); } };
      });
    }

    /* Compare: chosen pictures side by side at the same height, with their numbers and labels,
     * and a tray of every picture in the lesson to add or take away. */
    const cmp = { keys: [] }; // "entryId:i"
    function openCompare(entryId, keys) {
      const all = byAge(l.entries).flatMap((e, n) => picsOf(e).map((x) => ({ ...x, e, n: n + 1, key: `${e.id}:${x.i}` })));
      if (keys) cmp.keys = keys.slice(0, 6);
      else if (entryId) cmp.keys = all.filter((x) => x.e.id === entryId).map((x) => x.key);
      else if (!cmp.keys.some((k) => all.some((x) => x.key === k))) {
        const latest = [...all].reverse().find((x) => picsOf(x.e).length > 1)?.e;
        cmp.keys = (latest ? all.filter((x) => x.e === latest) : all.slice(-3)).map((x) => x.key);
      }
      let dlg = $('#compare');
      if (!dlg) {
        dlg = document.createElement('dialog');
        dlg.id = 'compare';
        document.body.append(dlg);
      }
      const no = (x) => `N° ${String(x.n).padStart(2, '0')} · ${String(x.i + 1).padStart(2, '0')}`;
      const draw = () => {
        const shown = cmp.keys.map((k) => all.find((x) => x.key === k)).filter(Boolean);
        const groups = [...new Set(all.map((x) => x.e))].map((e) => all.filter((x) => x.e === e));
        dlg.innerHTML = `<div class="cmp">
          <header class="cmp-head">
            <div><p class="part-label">Compare</p><h2 class="cmp-title">${shown.length ? `${shown.length} picture${shown.length > 1 ? 's' : ''}, side by side` : 'Pick pictures to compare'}</h2></div>
            <button type="button" class="cmp-close" aria-label="Close">Close ✕</button></header>
          <div class="cmp-stage" style="--n:${Math.max(shown.length, 1)}">
            ${shown.map((x) => `<figure class="cmp-col">
              <div class="cmp-img"><img src="${urlFor(x.blob)}" alt="${esc(x.label || no(x))}"></div>
              <figcaption><span class="cmp-no">${no(x)}</span>
                <input type="text" class="frame-label cmp-label" data-plabel="${x.e.id}" data-i="${x.i}" value="${esc(x.label)}" placeholder="Add a label…" maxlength="80" aria-label="Label for ${no(x)}"></figcaption>
              <button type="button" class="cmp-remove" data-cmpkey="${x.key}" aria-label="Take out of the comparison" title="Take out">✕</button>
            </figure>`).join('') || '<p class="cmp-empty">Tap pictures below to put them side by side.</p>'}
          </div>
          <div class="cmp-tray">
            <p class="part-label">Every picture in this lesson. Tap to add or take out (up to 6)</p>
            <div class="cmp-groups">${groups.map((g) => `<div class="cmp-group"><span class="cmp-gno">N° ${String(g[0].n).padStart(2, '0')}</span>
              ${g.map((x) => `<button type="button" class="cmp-thumb" data-cmpkey="${x.key}" aria-pressed="${cmp.keys.includes(x.key)}" title="${esc(x.label || no(x))}">
                <img src="${urlFor(x.blob)}" alt=""><span>${String(x.i + 1).padStart(2, '0')}</span></button>`).join('')}</div>`).join('')}</div>
          </div></div>`;
        $('.cmp-close', dlg).onclick = () => dlg.close();
        $$('[data-cmpkey]', dlg).forEach((b) => { b.onclick = () => {
          const k = b.dataset.cmpkey;
          cmp.keys = cmp.keys.includes(k) ? cmp.keys.filter((x) => x !== k) : [...cmp.keys, k].slice(-6);
          draw();
        }; });
        wirePicLabels(dlg);
        $$('[data-plabel]', dlg).forEach((box) => { const set = box.onchange; box.onchange = async () => {
          await set();
          const x = all.find((y) => y.key === `${box.dataset.plabel}:${box.dataset.i}`);
          if (x) x.label = box.value.trim();
        }; });
      };
      draw();
      dlg.onclose = () => paint(); // labels typed in the comparison show on the cards
      if (!dlg.open) dlg.showModal();
    }

    const textbookHtml = async () => {
      const photoUrls = await Promise.all(lessonPhotos(l).map(thumbOf));
      if (writing !== null) return `<div class="card-body textbook writing">${renderTextbook(writing, photoUrls, { refs: writingRefs, bookUrls: writingUrls }) || `<p class="muted">OpenAI is reading your uploads and looking through your books' pictures…</p>`}</div>`;
      if (!l.textbook) return `<div class="empty"><p>No textbook page yet.</p>
        <p>${l.entries.length ? `Your uploads are ready. Write the page and OpenAI will turn them into a study page with pictures, adding the explanations your slides and notes skip.` : 'Add your slides, photos, PDFs and notes from class first, under Class notes.'}</p></div>`;
      const ctx = { refs: l.textbook.refs || {}, bookUrls: await bookUrlsFor(l.textbook.refs) };
      return `<p class="muted small">Written by AI from your uploads, ${new Date(l.textbook.written).toLocaleDateString()}. Check anything important with your tutor.</p>
        <div class="card-body textbook">${renderTextbook(l.textbook.text, photoUrls, ctx)}</div>`;
    };

    const paint = async () => {
      const draft = $('#f-raw')?.value; // keep a half-typed find across repaints
      const typing = document.activeElement?.id === 'f-raw';
      const restoreAsk = keepAskFocus();
      const sorted = [...l.entries].sort((a, b) => b.created - a.created);
      const cards = await Promise.all(sorted.map(async (e, i) => (editing === e.id
        ? uploadForm(e) : `<article class="note-card">${await entryView(e, sorted.length - i)}</article>`)));
      const stale = l.textbook && l.textbook.stamp !== materialStamp(l);
      const canWrite = l.entries.length && writing === null;
      app.innerHTML = `
        <p class="small"><a href="#/course">← Course</a></p>
        <div class="row spread">
          <h1>📁 ${esc(l.title || 'Untitled lesson')}</h1>
          <a class="btn" href="#/lesson/${l.id}/edit">Edit lesson</a>
        </div>
        <p class="muted">${esc(fmtDate(l.date))}</p>
        ${l.techniques.length ? `<p>${l.techniques.filter((t) => TECH[t]).map((t) => `<a class="chip" href="#/technique/${t}">${esc(TECH[t].name)}</a>`).join(' ')}</p>` : ''}
        <nav class="lesson-nav" role="tablist" aria-label="Lesson sections">
          ${LESSON_SECTIONS.map((x, i) => `<button type="button" role="tab" class="ln-tab ln-${x.id}" data-view="${x.id}" aria-selected="${tab === x.id}">
            <span class="ln-num">${String(i + 1).padStart(2, '0')}${x.count ? `<span class="ln-count"> · ${x.count(l)}</span>` : ''}</span>
            <span class="ln-name">${x.name}</span>
            <span class="ln-what">${x.what}</span></button>`).join('')}
        </nav>
        <section class="ln-panel ln-${tab}" role="tabpanel">
        ${sectionHead(tab)}
        ${tab === 'books' ? await booksPanelHtml(l) : tab === 'research' ? await researchHtml(l, findTag) : tab === 'book' ? `
          <div class="row" style="margin:0 0 14px">
            ${canWrite ? `<button type="button" class="primary" id="write">${l.textbook ? 'Update from my uploads' : 'Write my textbook page'}</button>` : ''}
            ${writing !== null ? '<span class="muted small">Writing… this takes a minute or two.</span>' : ''}
            ${stale && writing === null ? '<span class="small">You\'ve changed your uploads since this was written.</span>' : ''}
          </div>
          ${keyHint()}
          <div id="book">${await textbookHtml()}</div>` : `
          ${editing === 'new' ? `<div style="margin:0 0 14px">${uploadForm()}</div>` : `<div class="row" style="margin:0 0 14px"><button type="button" class="primary" id="add">+ Add slides, photos, PDFs, links or notes</button>${lessonPhotos(l).length > 1 ? `<button type="button" data-compare="">◫ Compare pictures</button>` : ''}${videosAllButton('entry', l)}</div>`}
          <div class="entries">${cards.join('') || '<div class="empty">Nothing here yet. Add your college slides (PDF), photos of the board and your samples, assignment briefs, handouts, links and quick notes from class.</div>'}</div>`}
        </section>`;
      if (draft && $('#f-raw')) $('#f-raw').value = draft;
      if (typing) $('#f-raw')?.focus();
      restoreAsk();
      wire();
    };

    const wire = () => {
      $$('[data-view]').forEach((b) => { b.onclick = () => { tab = b.dataset.view; localStorage.setItem(tabKey, tab); paint(); }; });
      if (tab === 'research') wireResearch(l, findTag, paint);
      if (tab === 'uploads') wireTags(paint);
      wireVideos();
      wirePictureCards(); // book pictures in the page open big
      if ($('#add')) $('#add').onclick = () => { editing = 'new'; paint().then(() => $('#u-text').focus()); };
      $$('[data-edit]').forEach((b) => { b.onclick = () => { editing = b.dataset.edit; paint(); }; });
      $$('[data-del]').forEach((b) => { b.onclick = async () => {
        if (!confirm('Delete this upload from the lesson?')) return;
        l.entries = l.entries.filter((e) => e.id !== b.dataset.del);
        await save(); paint();
      }; });
      $$('[data-rot]').forEach((b) => { b.onclick = async () => {
        const e = l.entries.find((x) => x.id === b.dataset.rot);
        if (!e) return;
        b.disabled = true;
        try {
          const right = b.dataset.dir === 'right';
          if (e.kind === 'upload') e.photos[b.dataset.i] = await rotateBlob(e.photos[b.dataset.i], right);
          else e.blob = await rotateBlob(e.blob, right);
          await save();
        } catch (err) { alert(`Couldn't turn that picture: ${err.message || err}`); }
        paint();
      }; });
      wirePicLabels();
      $$('[data-sname]').forEach((box) => {
        box.onchange = async () => {
          const e = l.entries.find((x) => x.id === box.dataset.sname);
          if (!e) return;
          e.sampleNames = [...(e.sampleNames || [])];
          e.sampleNames[Number(box.dataset.s)] = box.value.trim().slice(0, 60);
          await save();
        };
        box.onkeydown = (ev) => { if (ev.key === 'Enter') { ev.preventDefault(); box.blur(); } };
      });
      $$('[data-arrange]').forEach((b) => { b.onclick = () => { arranging.add(b.dataset.arrange); paint(); }; });
      $$('[data-arrcancel]').forEach((b) => { b.onclick = () => { arranging.delete(b.dataset.arrcancel); paint(); }; });
      $$('[data-arrclear]').forEach((b) => { b.onclick = async () => {
        const e = l.entries.find((x) => x.id === b.dataset.arrclear);
        if (e) { e.photoMeta = []; await save(); }
        arranging.delete(b.dataset.arrclear);
        paint();
      }; });
      $$('[data-arrsave]').forEach((b) => { b.onclick = async () => {
        const e = l.entries.find((x) => x.id === b.dataset.arrsave);
        if (!e) return;
        const meta = e.photos.map(() => ({ s: 0, r: 'other' }));
        $$(`[data-arr="${e.id}"]`).forEach((sel) => { meta[Number(sel.dataset.i)][sel.dataset.field] = sel.dataset.field === 's' ? Number(sel.value) : sel.value; });
        // Number the samples 01, 02… with no gaps, keeping their names.
        const used = [...new Set(meta.map((m) => m.s))].sort((a, c) => a - c);
        e.sampleNames = used.map((k) => (e.sampleNames || [])[k] || '');
        e.photoMeta = meta.map((m) => ({ s: used.indexOf(m.s), r: m.r }));
        await save();
        arranging.delete(e.id);
        paint();
      }; });
      $$('[data-cmpset]').forEach((b) => { b.onclick = () => {
        const e = l.entries.find((x) => x.id === b.dataset.cmpset);
        if (!e) return;
        const idx = e.photos.map((_, i) => i).filter((i) => {
          const m = metaOf(e, i);
          return m && (b.dataset.col ? m.r === b.dataset.col : m.s === Number(b.dataset.row));
        });
        openCompare(null, idx.map((i) => `${e.id}:${i}`));
      }; });
      $$('[data-pmove]').forEach((b) => { b.onclick = async () => {
        const e = l.entries.find((x) => x.id === b.dataset.pmove);
        const i = Number(b.dataset.i);
        const j = i + Number(b.dataset.dir);
        if (!e || j < 0 || j >= e.photos.length) return;
        const labels = e.photos.map((_, k) => (e.photoLabels || [])[k] || '');
        [e.photos[i], e.photos[j]] = [e.photos[j], e.photos[i]];
        [labels[i], labels[j]] = [labels[j], labels[i]];
        e.photoLabels = labels;
        e.edited = Date.now(); // the textbook page numbers pictures in this order
        await save();
        paint();
      }; });
      $$('[data-compare]').forEach((b) => { b.onclick = () => openCompare(b.dataset.compare); });
      $$('[data-pdel]').forEach((b) => { b.onclick = async () => {
        const e = l.entries.find((x) => x.id === b.dataset.pdel);
        if (!e || !confirm('Delete this picture?')) return;
        if (e.kind === 'upload') {
          const gone = Number(b.dataset.i);
          e.photos = e.photos.filter((_, i) => i !== gone);
          e.photoLabels = (e.photoLabels || []).filter((_, i) => i !== gone);
          e.photoMeta = (e.photoMeta || []).filter((_, i) => i !== gone);
          e.edited = Date.now(); // the textbook page used it, so it shows as out of date
          if (!e.photos.length && !(e.pdfs || []).length && !e.text && !(e.links || []).length) l.entries = l.entries.filter((x) => x !== e);
        } else {
          l.entries = l.entries.filter((x) => x !== e);
        }
        await save();
        paint();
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
        const photoUrls = await Promise.all(lessonPhotos(l).map(thumbOf));
        try {
          const { text, refs } = await writeTextbook(l, (t, r) => {
            if (r !== writingRefs) { writingRefs = r; bookUrlsFor(r).then((u) => { writingUrls = u; }); }
            writing = t;
            if (box.isConnected) box.innerHTML = renderTextbook(t, photoUrls, { refs: writingRefs, bookUrls: writingUrls });
          });
          l.textbook = { text, refs, written: Date.now(), stamp: materialStamp(l) };
          await updateLesson(l.id, (x) => { x.textbook = l.textbook; }); // leaves finds filed meanwhile alone
        } catch (err) {
          alert(`Couldn't write the page: ${err.message || err}`);
        }
        writing = null;
        writingRefs = {};
        writingUrls = {};
        if (location.hash.startsWith(`#/lesson/${l.id}`)) paint(); // unless you've gone to another page meanwhile
      };
      if (pendingFocus && tab === 'research') { const id = pendingFocus; pendingFocus = null; setTimeout(() => flashFind(id), 50); }

      if (!$('#u-save')) return;
      $('#u-cancel').onclick = () => { editing = null; paint(); };
      $('#u-save').onclick = async () => {
        const text = $('#u-text').value.trim();
        const links = $('#u-links').value.split(/\s+/).map((s) => s.trim()).filter(Boolean)
          .map((u) => (/^https?:\/\//i.test(u) ? u : `https://${u}`));
        const files = [...$('#u-photos').files].sort((a, b) => a.lastModified - b.lastModified); // in the order they were taken
        const pdfFiles = [...$('#u-pdfs').files];
        if (editing === 'new' && !text && !links.length && !files.length && !pdfFiles.length) return $('#u-text').focus();
        const notPdf = pdfFiles.find((f) => !isPdf(f.name, f));
        if (notPdf) return alert(`"${notPdf.name}" isn't a PDF. Add pictures under Photos instead.`);
        const tooBig = pdfFiles.find((f) => f.size > PDF_MAX_MB * 1024 * 1024);
        if (tooBig) return alert(`"${tooBig.name}" is over ${PDF_MAX_MB} MB, too big for OpenAI to read. Save a smaller copy (e.g. Preview › File › Export › Reduce File Size) and add that.`);
        let newEntry = null;
        try {
          const photos = await Promise.all(files.map(shrink));
          const pdfs = pdfFiles.map((f) => ({ name: f.name, blob: new Blob([f], { type: 'application/pdf' }) }));
          if (photos.length || pdfs.length) navigator.storage?.persist?.().catch(() => {});
          if (editing === 'new') {
            const e = { id: uid(), kind: 'upload', photos, pdfs, links, text, created: Date.now() };
            l.entries.push(e);
            newEntry = e.id;
          } else {
            const e = l.entries.find((x) => x.id === editing);
            const kept = $('#u-clear')?.checked ? [] : e.photos || [];
            if ($('#u-clear')?.checked) { e.photoLabels = []; e.photoMeta = []; e.sampleNames = []; }
            const keptPdfs = $('#u-clear-pdfs')?.checked ? [] : e.pdfs || [];
            Object.assign(e, { text, links, photos: [...kept, ...photos], pdfs: [...keptPdfs, ...pdfs], edited: Date.now() });
          }
          await save();
          editing = null;
          paint();
          if (newEntry) queueVideos('entry', l.id, newEntry); // find YouTube videos for the new upload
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
        finds: (raw && (await db.get('lessons', l.id))?.finds) || l.finds, // may have been filed meanwhile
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

  /* ---------- Research finds ----------
   * The little things you pick up while researching an assignment: a word, a name, a quote, a link.
   * Paste them raw into a lesson's Research tab. Each one is saved at once, then OpenAI files it
   * as a card (what it is, why it might matter, a few tags) and connects it to related finds
   * from any lesson. Stored on the lesson as l.finds:
   *   { id, raw, created, status: 'filing' | 'filed' | 'raw',
   *     title, kind, gist, why, tags, url, related: [find ids], techniques: [technique ids] }
   * Connections show both ways: if A lists B as related, B shows A too.
   *
   * A find can also carry files: { files: [{ name, type, blob }] } (pictures, videos, PDFs, EPUBs).
   *
   * Research topics (your own research, e.g. "Beading") are lessons with { topic: true }: they
   * hold only finds, stay off the Course list, and have their own page at #/topic/<id>.
   * Their finds also track whether you've tried them:
   *   stage: 'found' | 'try' | 'tried', verdict: '' | 'keep' | 'skip', triedNote
   */

  const FIND_KINDS = { term: 'Term', person: 'Person', brand: 'Brand', technique: 'Technique', fabric: 'Fabric',
    history: 'History', reference: 'Reference', idea: 'Idea', fact: 'Fact' };

  // Filters over a topic find's progress. A find with no stage yet counts as 'found'.
  const STAGES = [['found', 'Found'], ['try', 'Want to try'], ['tried', 'Tried'], ['keep', 'Keep'], ['skip', 'Skip']];
  const stageOf = (f) => f.stage || 'found';
  const inStage = (f, s) => !s || (s === 'keep' || s === 'skip' ? stageOf(f) === 'tried' && f.verdict === s : stageOf(f) === s);
  const findHref = (l, f) => (l.topic ? `#/topic/${l.id}` : `#/lesson/${l.id}`) + (f ? `?find=${f.id}` : '');

  /* Files on a find. Pictures are shrunk like other photos; everything else is kept whole. */
  const EPUB_TYPE = 'application/epub+zip';
  const fileKind = (x) => {
    const t = x.type || '';
    if (t.startsWith('image/')) return 'image';
    if (t.startsWith('video/')) return 'video';
    if (t === 'application/pdf' || /\.pdf$/i.test(x.name || '')) return 'pdf';
    if (t === EPUB_TYPE || /\.epub$/i.test(x.name || '')) return 'epub';
    return '';
  };
  const FIND_FILE_ACCEPT = 'image/*,video/*,application/pdf,.pdf,application/epub+zip,.epub';
  async function toFindFiles(list) {
    const out = [];
    for (const f of list) {
      const kind = fileKind(f);
      if (!kind) throw new Error(`"${f.name}" isn't a picture, video, PDF or EPUB`);
      if (kind === 'pdf' && f.size > PDF_MAX_MB * 1024 * 1024) throw new Error(`"${f.name}" is over ${PDF_MAX_MB} MB, too big for OpenAI to read. Save a smaller copy and add that`);
      const type = kind === 'pdf' ? 'application/pdf' : kind === 'epub' ? EPUB_TYPE : f.type;
      // Copy the bytes: a File only points at the original on disk, which stops working after a reload.
      out.push({ name: f.name, type: kind === 'image' ? 'image/jpeg' : type,
        blob: kind === 'image' ? await shrink(f) : new Blob([await f.arrayBuffer()], { type }) });
    }
    return out;
  }

  /* EPUB text, so OpenAI can read a book you saved. An EPUB is a zip of web pages: read the zip's
   * directory, unpack the pages in reading order (the OPF "spine") and keep their text. */
  async function unzip(blob) {
    const buf = new Uint8Array(await blob.arrayBuffer());
    const v = new DataView(buf.buffer);
    let end = buf.length - 22;
    while (end >= 0 && v.getUint32(end, true) !== 0x06054b50) end--;
    if (end < 0) throw new Error('not a zip file');
    const files = new Map();
    let p = v.getUint32(end + 16, true);
    for (let n = v.getUint16(end + 10, true); n > 0 && v.getUint32(p, true) === 0x02014b50; n--) {
      const method = v.getUint16(p + 10, true), size = v.getUint32(p + 20, true);
      const nameLen = v.getUint16(p + 28, true), skip = nameLen + v.getUint16(p + 30, true) + v.getUint16(p + 32, true);
      const local = v.getUint32(p + 42, true);
      const name = new TextDecoder().decode(buf.subarray(p + 46, p + 46 + nameLen));
      files.set(name, { method, at: local + 30 + v.getUint16(local + 26, true) + v.getUint16(local + 28, true), size });
      p += 46 + skip;
    }
    // read(name) gives the file's text; read(name, true) gives it as a Blob (for pictures).
    return async (name, asBlob = false) => {
      const e = files.get(name);
      if (!e) return null;
      const raw = buf.subarray(e.at, e.at + e.size);
      const res = e.method === 0 ? new Response(raw) : new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('deflate-raw')));
      return asBlob ? res.blob() : res.text();
    };
  }
  async function epubText(blob, max = 60000) {
    const read = await unzip(blob);
    const xml = (s) => new DOMParser().parseFromString(s, 'application/xml');
    const opfPath = xml(await read('META-INF/container.xml') || '').querySelector('rootfile')?.getAttribute('full-path');
    if (!opfPath) throw new Error('no book contents found');
    const opf = xml(await read(opfPath) || '');
    const dir = opfPath.includes('/') ? opfPath.replace(/[^/]*$/, '') : '';
    const meta = (tag) => opf.getElementsByTagNameNS('*', tag)[0]?.textContent.trim() || '';
    const hrefs = Object.fromEntries([...opf.getElementsByTagNameNS('*', 'item')].map((i) => [i.getAttribute('id'), i.getAttribute('href')]));
    let text = '';
    for (const ref of opf.getElementsByTagNameNS('*', 'itemref')) {
      const href = hrefs[ref.getAttribute('idref')];
      if (!href) continue;
      const path = new URL(decodeURIComponent(href.split('#')[0]), `https://x/${dir}`).pathname.slice(1);
      const page = await read(path);
      if (!page) continue;
      text += new DOMParser().parseFromString(page, 'text/html').body?.textContent.replace(/\s+/g, ' ').trim() + '\n\n';
      if (text.length > max) break;
    }
    return { title: meta('title'), author: meta('creator'), text: text.slice(0, max), cut: text.length > max };
  }

  // A find's files as message blocks for OpenAI. Videos can't be sent, so they're named only.
  async function findFileBlocks(files) {
    const blocks = [];
    let bytes = 0;
    for (const [i, x] of (files || []).entries()) {
      const kind = fileKind(x);
      const label = `Attached ${i + 1}: ${x.name || kind}`;
      if (kind === 'image' || kind === 'pdf') {
        bytes += x.blob.size;
        if (bytes > 45 * 1024 * 1024) { blocks.push({ type: 'text', text: `${label} (too large to send with the rest)` }); continue; }
        blocks.push({ type: 'text', text: label });
        blocks.push(kind === 'pdf' ? { type: 'file', name: x.name || 'document.pdf', data: await blobToBase64(x.blob) }
          : { type: 'image', source: { type: 'base64', media_type: x.blob.type || 'image/jpeg', data: await blobToBase64(x.blob) } });
      } else if (kind === 'epub') {
        try {
          const b = await epubText(x.blob);
          blocks.push({ type: 'text', text: `${label}, an EPUB book${b.title ? `: "${b.title}"` : ''}${b.author ? ` by ${b.author}` : ''}. ${b.cut ? 'The opening of its text' : 'Its text'}:\n"""\n${b.text}\n"""` });
        } catch {
          blocks.push({ type: 'text', text: `${label}, an EPUB book (its text couldn't be read)` });
        }
      } else {
        blocks.push({ type: 'text', text: `${label}, a video you can't watch: judge it from its name and the note` });
      }
    }
    return blocks;
  }

  const FINDS_SYSTEM = `You file research finds for a fashion design student at the British Academy of Fashion Design. While researching an assignment they copy little things that caught their eye: a word, a name, a phrase, a quote, a link, usually with no explanation. Turn what they pasted into tidy reference cards they'll enjoy browsing later, and connect each card to what they've already saved.

Reply with JSON only, in this shape:
{"finds":[{"quote":"","title":"","kind":"","gist":"","why":"","main":"","tags":[],"url":"","related":[],"techniques":[]}]}

Rules:
- Usually one card. Make several only when the paste clearly holds separate, unrelated things. A link and the words next to it belong together. "quote" is the exact part of the paste that card is about.
- "title": the thing's name, short (e.g. "Charles James", "Bias binding", "Deconstruction"). Use the paste's own wording where it works.
- "kind": one of term, person, brand, technique, fabric, history, reference, idea, fact.
- "gist": 1 or 2 short sentences on what it is, in plain British English, talking to "you". Only standard, well-known facts. If you don't recognise it or it's ambiguous, say so plainly instead of guessing.
- "why": one short line on why it might matter for this lesson or assignment, or "" if there's no clear link. Don't force one.
- "main": the main tag: the one specific thing this card is about, 1 to 4 lowercase words, in its fashion sense (e.g. "ruffles", "bias binding", "charles james", "smocking"), not a broad field like "sewing" or "fashion". YouTube videos are found for it. Reuse a tag already in use when it names the same thing.
- "tags": 1 to 3 other short lowercase tags: wider topics, materials, eras or related ideas, not the main tag again. Reuse tags already in use whenever they fit, so related cards group together.
- "url": a link from the quote, exactly as pasted, or "". Never make up a URL. You can't open links: judge them from the URL and the words around them.
- "related": ids of saved finds that genuinely connect (same person or label, same technique or material, influence, same era or movement). Only real connections; [] is fine.
- "techniques": ids from the app's technique list that the find is directly about; usually [].
- Sometimes they attach pictures, a PDF, a video or an EPUB book, with or without words. Then make exactly one card about what's attached, and base it on what you can actually see or read (e.g. name the stitch or bead technique a photo shows). Put "" in "quote".
- Sometimes it's their own research topic (e.g. "Beading") rather than a lesson. Then "why" is one short line on what it would take to try it (materials, how hard, what to practise first), or "".`;

  const findText = (f) => [f.title, f.gist, f.why, f.raw, f.url, ...tagsOf(f)].filter(Boolean).join(' ');
  const urlsIn = (s) => (String(s || '').match(/https?:\/\/[^\s<>"'\])]+|\bwww\.[^\s<>"'\])]+/gi) || [])
    .map((u) => (/^https?:/i.test(u) ? u : `https://${u}`));

  // Every find in every lesson: id -> { f, l }.
  async function findIndex() {
    const map = new Map();
    for (const l of await allLessons()) for (const f of l.finds) map.set(f.id, { f, l });
    return map;
  }
  // Read, change and write one lesson in a single transaction, so background filing never loses an edit.
  async function updateLesson(id, fn) {
    const d = await dbReady;
    return new Promise((resolve, reject) => {
      const t = d.transaction('lessons', 'readwrite');
      const s = t.objectStore('lessons');
      let out = null;
      const r = s.get(id);
      r.onsuccess = () => {
        if (!r.result) return;
        out = normLesson(r.result);
        fn(out);
        out.updated = Date.now();
        s.put(out);
      };
      t.oncomplete = () => resolve(out);
      t.onerror = t.onabort = () => reject(t.error);
    });
  }

  const filing = new Set();       // find ids OpenAI is working on now
  const findErrors = new Map();   // find id -> friendly error from the last try
  let findsChanged = null;        // set by an open lesson page so it can repaint

  async function changeFinds(lessonId, fn) {
    const l = await updateLesson(lessonId, (x) => { x.finds = fn(x.finds); });
    if (l) findsChanged?.(lessonId, l.finds);
    return l;
  }

  function parseFinds(text, raw, known) {
    const data = JSON.parse(text.trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, ''));
    const list = (Array.isArray(data) ? data : data.finds || []).filter((c) => c && c.title);
    if (!list.length) throw new Error('OpenAI sent back no cards');
    const str = (v, n) => String(v ?? '').trim().slice(0, n);
    const pasted = urlsIn(raw);
    return list.slice(0, 12).map((c) => {
      const quote = str(c.quote, 4000);
      const url = pasted.includes(str(c.url, 2000)) ? str(c.url, 2000) : urlsIn(quote)[0] || (list.length === 1 ? pasted[0] || '' : '');
      return {
        raw: list.length === 1 ? raw : quote || raw,
        title: str(c.title, 120), gist: str(c.gist, 700), why: str(c.why, 300),
        kind: FIND_KINDS[c.kind] ? c.kind : 'fact',
        ...(() => {
          const tags = [...new Set((Array.isArray(c.tags) ? c.tags : []).map(cleanTag).filter(Boolean))];
          const mainTag = cleanTag(c.main) || tags[0] || '';
          return { mainTag, tags: tags.filter((t) => t !== mainTag).slice(0, 4) };
        })(),
        url,
        related: [...new Set(Array.isArray(c.related) ? c.related : [])].filter((id) => known.has(id)).slice(0, 8),
        techniques: (Array.isArray(c.techniques) ? c.techniques : []).filter((id) => TECH[id]).slice(0, 3),
      };
    });
  }

  // Ask OpenAI to file one find. Saves the result itself; the page repaints through findsChanged.
  async function fileFind(lessonId, findId) {
    if (filing.has(findId)) return;
    filing.add(findId);
    findErrors.delete(findId);
    try {
      const index = await findIndex();
      const me = index.get(findId);
      if (!me) return;
      const { f, l } = me;
      const others = [...index.values()].filter((x) => x.f.id !== findId && x.f.status === 'filed')
        .sort((a, b) => b.f.created - a.f.created).slice(0, 250);
      const tags = [...new Set(others.flatMap((x) => tagsOf(x.f)))];
      const brief = l.textbook?.text.match(/## The assignment\n([\s\S]*?)(?=\n## |$)/)?.[1]?.trim().slice(0, 1500);
      const prompt = `${l.topic ? 'My own research topic' : 'Lesson'}: ${l.title || 'Untitled'}
${brief ? `The assignment (from this lesson's textbook page):\n${brief}\n` : ''}
Techniques in the app (id: name):
${TECHNIQUES.map((t) => `${t.id}: ${t.name}`).join('\n')}

Tags already in use: ${tags.join(', ') || '(none yet)'}

Finds already saved (id | title | main tag | other tags | lesson):
${others.map((x) => `${x.f.id} | ${x.f.title} | ${x.f.mainTag || ''} | ${(x.f.tags || []).join(', ')} | ${x.l.title || 'Untitled'}`).join('\n') || '(none yet)'}

${f.raw ? `What I just pasted:\n"""\n${f.raw}\n"""` : 'I didn\'t write anything, just attached the files below.'}`;
      const files = await findFileBlocks(f.files);
      const content = files.length ? [{ type: 'text', text: prompt }, ...files] : prompt;
      const text = await aiStream({ system: FINDS_SYSTEM, messages: [{ role: 'user', content }], maxTokens: 6000, json: true });
      const cards = parseFinds(text, f.raw, new Set(others.map((x) => x.f.id)));
      let newCards = [];
      await changeFinds(lessonId, (finds) => {
        const at = finds.findIndex((x) => x.id === findId);
        if (at < 0) return finds; // deleted while OpenAI was working
        const cur = finds[at]; // the saved find, with any progress made while OpenAI was working
        const keep = { files: cur.files, stage: cur.stage, verdict: cur.verdict, triedNote: cur.triedNote, videos: cur.videos, videoTopics: cur.videoTopics, qa: cur.qa,
          ...(cur.tagsEdited ? { mainTag: cur.mainTag || '', tags: cur.tags, tagsEdited: true } : {}) };
        const made = cards.map((c, i) => ({ ...c, ...(i ? {} : keep), id: i ? uid() : findId, created: f.created + i, status: 'filed' }));
        newCards = made.filter((c) => !(c.videos || []).length).map((c) => c.id);
        return [...finds.slice(0, at), ...made, ...finds.slice(at + 1)];
      });
      newCards.forEach((id) => queueVideos('find', lessonId, id)); // then find YouTube videos for each card
    } catch (err) {
      console.error(err);
      findErrors.set(findId, err instanceof SyntaxError ? 'OpenAI\'s reply came back garbled. Try again.' : askError(err));
      filing.delete(findId);
      await changeFinds(lessonId, (finds) => finds.map((x) => (x.id === findId ? { ...x, status: 'raw' } : x)));
    } finally {
      filing.delete(findId);
    }
  }
  // Finds left half-filed (page closed mid-way) get another go when you come back.
  function resumeFiling(l) {
    if (!getKey()) return;
    l.finds.filter((f) => f.status === 'filing' && !filing.has(f.id)).forEach((f) => fileFind(l.id, f.id));
  }

  /* ---------- YouTube videos ----------
   * Each upload and each research find can carry videos that show what it's about:
   *   videos: [{ id, title, author, why, topic }]   (id = the YouTube video id; topic = its category)
   *   videoTopics: { main, subs: [] }   the main category and subcategories OpenAI saw in it
   * OpenAI searches the web, YouTube only, from what was uploaded or pasted. Every link is then
   * checked with YouTube itself (oEmbed), so a made-up or deleted video is never kept.
   * Searches run one at a time; the open page repaints through itemsRepaint. */
  const VIDEOS_SYSTEM = `You find YouTube videos for a fashion design student at the British Academy of Fashion Design. They learn by watching, not reading. You get one thing they saved: college slides, photos, notes or links from a lesson, or something they found while researching, plus what else is in the same lesson or research topic.

1. Read all of it first and work out what it means here, in fashion and garment making. Words have other meanings: "ruffles" here is gathered or flounced fabric trim on a garment, not crisps, a hairstyle or a song; "yoke", "dart", "gusset", "notch", "bias", "toile", "block" all mean something else outside sewing. Write that meaning in one plain sentence ("meaning").
2. The main category: the one thing this is about, named specifically and in that sense (e.g. "Sewing ruffles", "Bias binding", "Charles James", "Smocking"), not a broad field like "Sewing" or "Fashion".
3. Subcategories: the distinct parts, steps, kinds or related ideas the material itself covers (e.g. for ruffles: "Gathered ruffles", "Circular flounces", "Attaching a ruffle to a hem"). Up to 4. Only ones the material really covers; none is fine for a single small thing. Never add subcategories from your own general knowledge.
4. Search YouTube for each category separately. Build each search in the fashion sense, never the bare word: add what the material is about and words like sewing, tutorial, how to sew, pattern, draping, garment, fashion design, couture, runway (e.g. "how to sew gathered ruffles on a skirt", "circular flounce pattern sewing tutorial", not "ruffles").
5. Keep only videos that are specifically about that category in that sense: the video itself shows or teaches that exact thing for clothes. Read each result's title, channel and description. Drop anything about the other meanings of the word, anything that only shares a word, and general "sewing basics" or "fashion history" videos for a specific thing.
- Prefer clear, close-up, step-by-step demonstrations for techniques; for designers, collections and history, footage, documentaries and museum talks. English preferred; a non-English demonstration is fine when the hands show it all.
- Only give videos you actually found in your search results, with their exact YouTube URL. Never make up or guess a link.
- Skip videos they already have (listed in the message). If the message gives the categories already in use, keep those exact names; add a subcategory only if the material covers one that's missing.
- Reply with JSON only, no other text:
{"meaning":"…","main":"…","subs":["…"],"videos":[{"url":"https://www.youtube.com/watch?v=…","category":"the main category or one of the subs, exactly as written above","why":"one short line: what they'll see in it"}]}
Give 2 to 3 videos for the main category and 1 to 2 for each subcategory, best first. Leave a category out of "videos" rather than fill it with a loose match; fewer good videos beat more weak ones.`;

  // Second look: with the real titles from YouTube, drop any video not about its category in this sense.
  const VIDEO_CHECK_SYSTEM = `You check YouTube videos picked for a fashion design student, against what they saved in their study app. Each video was picked for one category: the main topic of what they saved, or one of its subtopics.

First decide what the material means, in fashion and garment making (e.g. "ruffles" = gathered or flounced fabric trim on clothes). Then, for each video, judge from its title and channel whether it is specifically about its category in that sense: it shows or teaches that exact thing for clothes or textiles.
Drop it if it:
- is about another meaning of the word (food, hair, makeup, crafts, music, games, cars, animals…), or only shares a word with the category;
- is a general sewing, fashion or history video for a specific technique, designer or garment;
- is a different technique with a similar name, or only loosely connected;
- can't be told from its title and channel. When in doubt, drop it.
Reply with JSON only: {"meaning":"one plain sentence","keep":[numbers of the videos to keep]}.`;
  // Returns the videos to keep, or null if the check itself failed.
  async function checkRelevance(about, cats, list) {
    if (!list.length) return list;
    try {
      const text = await aiStream({ system: VIDEO_CHECK_SYSTEM, maxTokens: 3000, json: true, messages: [{ role: 'user', content: `What they saved:\n${about.slice(0, 5000)}
${cats.meaning ? `\nWhat it means here: ${cats.meaning}` : ''}
Main category: ${cats.main || '(not named yet: judge against what they saved)'}${cats.subs?.length ? `\nSubcategories: ${cats.subs.join('; ')}` : ''}

Videos:
${list.map((v, i) => `${i + 1}. Category: ${v.topic || cats.main || '?'} | Title: ${v.title} | Channel: ${v.author || '?'}`).join('\n')}` }] });
      const answer = JSON.parse(text).keep;
      if (!Array.isArray(answer)) return null;
      const keep = new Set(answer.map(Number));
      return list.filter((v, i) => keep.has(i + 1));
    } catch (err) {
      console.error(err);
      return null;
    }
  }
  const VIDEO_CHECK_V = 2; // items checked with an older, looser check get checked again

  // The 11-character id from any kind of YouTube link, or ''.
  function ytId(u) {
    try {
      const x = new URL(String(u).trim());
      const host = x.hostname.replace(/^(www|m|music)\./, '');
      let id = '';
      if (host === 'youtu.be') id = x.pathname.split('/')[1];
      else if (host === 'youtube.com' || host === 'youtube-nocookie.com') {
        id = x.searchParams.get('v') || (x.pathname.match(/^\/(?:shorts|embed|live|v)\/([^/?#]+)/) || [])[1] || '';
      }
      return /^[\w-]{11}$/.test(id) ? id : '';
    } catch { return ''; }
  }
  const ytUrl = (id) => `https://www.youtube.com/watch?v=${id}`;

  // Ask YouTube whether the video exists. null = it doesn't (or was removed).
  async function checkVideo(id, cited) {
    try {
      const r = await fetch(`https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(ytUrl(id))}`);
      if (r.status === 401 || r.status === 403) return {}; // real, but its owner turned off embedding
      if (!r.ok) return null;
      const d = await r.json();
      return { title: d.title || '', author: d.author_name || '' };
    } catch {
      return cited ? {} : null; // couldn't ask YouTube: keep it only if it came straight from the search
    }
  }

  // Chat-style blocks -> OpenAI Responses input.
  const toInput = (b) => (b.type === 'text' ? { type: 'input_text', text: b.text }
    : b.type === 'image' ? { type: 'input_image', image_url: `data:${b.source.media_type};base64,${b.source.data}` }
    : { type: 'input_file', filename: b.name, file_data: `data:application/pdf;base64,${b.data}` });

  // Returns { main, subs, videos: [{ id, title, author, why, topic }] }, videos checked twice.
  async function searchVideos(blocks, have, cats) {
    const used = cats?.fixed ? `The main category is fixed, chosen by the student: "${cats.main}". Use exactly that as "main" and search for it in its fashion sense.${cats.subs?.length ? ` Subcategories already in use: ${cats.subs.map((x) => `"${x}"`).join(', ')}.` : ''}${cats.meaning ? ` Meaning: ${cats.meaning}` : ''}\n`
      : cats?.main ? `Categories already in use: main "${cats.main}"${cats.subs?.length ? `; subcategories ${cats.subs.map((x) => `"${x}"`).join(', ')}` : ''}.${cats.meaning ? ` Meaning: ${cats.meaning}` : ''}\n` : '';
    const res = await openaiPost('responses', {
      instructions: VIDEOS_SYSTEM,
      tools: [{ type: 'web_search', filters: { allowed_domains: ['youtube.com'] } }],
      max_output_tokens: 12000,
      input: [{ role: 'user', content: [...blocks,
        { type: 'text', text: `${used}${have.length ? `Videos I already have (find different ones):\n${have.map(ytUrl).join('\n')}` : 'Find YouTube videos for this.'}` },
      ].map(toInput) }],
    });
    const data = await res.json();
    const parts = (data.output || []).filter((o) => o.type === 'message').flatMap((o) => o.content || []).filter((c) => c.type === 'output_text');
    const text = parts.map((c) => c.text).join('');
    const cited = new Set(parts.flatMap((c) => c.annotations || []).filter((a) => a.type === 'url_citation').map((a) => ytId(a.url)).filter(Boolean));
    let reply = {};
    try { reply = JSON.parse(text.match(/\{[\s\S]*\}/)?.[0] || '{}'); } catch { /* nothing usable */ }
    const clean = (x) => String(x || '').trim().slice(0, 80);
    const main = (cats?.fixed && cats.main) || clean(reply.main) || cats?.main || '';
    const meaning = String(reply.meaning || cats?.meaning || '').trim().slice(0, 300);
    const subs = [...new Set((Array.isArray(reply.subs) ? reply.subs : []).map(clean).filter((x) => x && x !== main))].slice(0, 4);
    const known = [main, ...subs];
    const list = Array.isArray(reply.videos) ? reply.videos : [];
    const seen = new Set(have);
    let out = [];
    for (const v of list) {
      const id = ytId(v?.url);
      if (!id || seen.has(id)) continue;
      seen.add(id);
      const meta = await checkVideo(id, cited.has(id));
      if (!meta) continue;
      const cat = clean(v.category);
      const topic = known.find((k) => k.toLowerCase() === cat.toLowerCase()) || main;
      out.push({ id, title: (meta.title || 'YouTube video').slice(0, 160), author: (meta.author || '').slice(0, 80), why: String(v.why || '').trim().slice(0, 200), topic });
      if (out.length >= 14) break;
    }
    const about = blocks.filter((x) => x.type === 'text').map((x) => x.text).join('\n');
    out = (await checkRelevance(about, { main, subs, meaning }, out)) ?? out; // a failed check doesn't lose the search
    return { main, subs, meaning, videos: out };
  }

  // What to search from: an upload's notes, links, photos and PDFs, or a find's card and files.
  async function videoSubject(kind, l, item) {
    const others = [...l.finds.filter((f) => f.id !== item.id && f.title).map((f) => f.title),
      ...l.entries.filter((e) => e.id !== item.id).map((e) => entryText(e).slice(0, 80)).filter(Boolean)].slice(0, 15);
    const brief = l.textbook?.text.match(/## The assignment\n([\s\S]*?)(?=\n## |$)/)?.[1]?.trim().slice(0, 800);
    const where = [`${l.topic ? 'My own research topic' : 'Lesson'}: ${l.title || 'Untitled'}`,
      brief && `The assignment: ${brief}`, others.length && `Also in this ${l.topic ? 'topic' : 'lesson'}: ${others.join('; ')}`].filter(Boolean).join('\n');
    const techs = (l.techniques || []).filter((t) => TECH[t]).map((t) => TECH[t].name);
    if (kind === 'find') {
      const f = item;
      const text = [where, f.title && `What I found: ${f.title}`, f.gist, f.why && `Why it matters: ${f.why}`,
        f.mainTag && `Main tag (what the videos must be about): ${f.mainTag}`, (f.tags || []).length && `Other tags: ${f.tags.join(', ')}`, f.url && `Link: ${f.url}`, f.raw && `What I pasted:\n"""\n${f.raw}\n"""`].filter(Boolean).join('\n');
      return [{ type: 'text', text }, ...await findFileBlocks((f.files || []).filter((x) => fileKind(x) !== 'epub'))];
    }
    const e = item;
    const blocks = [{ type: 'text', text: [where, techs.length && `Techniques covered: ${techs.join(', ')}`,
      e.mainTag && `Main tag (what the videos must be about): ${e.mainTag}`, (e.tags || []).length && `Other tags: ${e.tags.join(', ')}`,
      `What I uploaded from class:\n${entryText(e) || '(only photos or PDFs, below)'}`].filter(Boolean).join('\n') }];
    let bytes = 0;
    for (const p of e.pdfs || (e.kind === 'file' && isPdf(e.name, e.blob) ? [{ name: e.name, blob: e.blob }] : [])) {
      bytes += p.blob.size;
      if (bytes > 45 * 1024 * 1024) break;
      blocks.push({ type: 'text', text: `PDF: ${p.name}` }, { type: 'file', name: p.name || 'slides.pdf', data: await blobToBase64(p.blob) });
    }
    for (const b of (e.photos || (e.blob && e.kind === 'photo' ? [e.blob] : [])).slice(0, 8)) {
      blocks.push({ type: 'image', source: { type: 'base64', media_type: b.type || 'image/jpeg', data: await blobToBase64(b) } });
    }
    return blocks;
  }

  const videoBusy = new Set();     // upload / find ids being searched for now (or waiting their turn)
  const videoErrors = new Map();   // id -> friendly message from the last search
  const videoChecking = new Set(); // ids whose saved videos are being checked again
  let itemsRepaint = null;        // set by the open page
  let videoChain = Promise.resolve();
  const itemsOf = (l, kind) => (kind === 'find' ? l.finds : l.entries);

  function queueVideos(kind, lessonId, itemId, { keepNote = false } = {}) {
    if (!getKey() || videoBusy.has(itemId)) return;
    videoBusy.add(itemId);
    if (!keepNote) videoErrors.delete(itemId);
    itemsRepaint?.(lessonId);
    videoChain = videoChain.then(() => runVideos(kind, lessonId, itemId));
  }
  async function runVideos(kind, lessonId, itemId) {
    try {
      const raw = await db.get('lessons', lessonId);
      const l = raw && normLesson(raw);
      const item = l && itemsOf(l, kind).find((x) => x.id === itemId);
      if (!item) return;
      // Videos follow the main tag. If the main tag was changed, the old videos are replaced.
      const fixed = item.mainTag || '';
      const restart = fixed && mainMoved(item);
      const have = restart ? [] : (item.videos || []).map((v) => v.id);
      const cats = fixed ? { ...(restart ? { subs: [] } : item.videoTopics), main: fixed, fixed: true } : item.videoTopics;
      const found = await searchVideos(await videoSubject(kind, l, item), have, cats);
      if (!found.videos.length) videoErrors.set(itemId, have.length ? 'No more videos that really fit.' : 'No videos that really fit this one.');
      await updateLesson(lessonId, (x) => {
        const it = itemsOf(x, kind).find((y) => y.id === itemId);
        if (!it) return;
        const old = restart ? { main: '', subs: [] } : it.videoTopics || { main: '', subs: [] };
        const main = fixed || old.main || found.main;
        it.videoTopics = { main, meaning: old.meaning || found.meaning, subs: [...new Set([...(old.subs || []), ...found.subs])].filter((t) => t && t !== main).slice(0, 6) };
        it.videoCheck = VIDEO_CHECK_V;
        // No tags yet (a new class note): the categories found become its tags.
        if (!it.tagsEdited && !it.mainTag) it.mainTag = cleanTag(main);
        if (kind === 'entry' && !it.tagsEdited) {
          it.tags = [...new Set([...(it.tags || []), ...it.videoTopics.subs.map(cleanTag)])].filter((t) => t && t !== it.mainTag).slice(0, 8);
        }
        const kept = restart ? [] : it.videos || [];
        it.videos = [...kept, ...found.videos.filter((v) => !kept.some((w) => w.id === v.id))].slice(0, 30);
      });
    } catch (err) {
      console.error(err);
      videoErrors.set(itemId, askError(err));
    } finally {
      videoBusy.delete(itemId);
      itemsRepaint?.(lessonId);
    }
  }
  // Check the videos already saved on an item with the current, stricter check; drop the ones that
  // don't fit, and search again if fewer than two are left.
  function queueRecheck(kind, lessonId, itemId) {
    if (!getKey() || videoBusy.has(itemId)) return;
    videoBusy.add(itemId);
    videoChecking.add(itemId);
    videoErrors.delete(itemId);
    itemsRepaint?.(lessonId);
    videoChain = videoChain.then(() => recheckVideos(kind, lessonId, itemId));
  }
  async function recheckVideos(kind, lessonId, itemId) {
    let again = false;
    try {
      const raw = await db.get('lessons', lessonId);
      const l = raw && normLesson(raw);
      const item = l && itemsOf(l, kind).find((x) => x.id === itemId);
      if (!item || !(item.videos || []).length) return;
      const blocks = await videoSubject(kind, l, { ...item, files: [] }); // text is enough to judge titles
      const about = blocks.filter((x) => x.type === 'text').map((x) => x.text).join('\n');
      const kept = await checkRelevance(about, item.videoTopics || { main: '', subs: [] }, item.videos);
      if (!kept) return; // try again next time
      const dropped = item.videos.length - kept.length;
      const ids = new Set(kept.map((v) => v.id));
      await updateLesson(lessonId, (x) => {
        const it = itemsOf(x, kind).find((y) => y.id === itemId);
        if (!it) return;
        it.videos = (it.videos || []).filter((v) => ids.has(v.id));
        it.videoCheck = VIDEO_CHECK_V;
      });
      again = kept.length < 2;
      if (dropped) videoErrors.set(itemId, `Removed ${dropped} video${dropped > 1 ? 's' : ''} that didn't fit.`);
    } catch (err) {
      console.error(err);
    } finally {
      videoBusy.delete(itemId);
      videoChecking.delete(itemId);
      if (again) queueVideos(kind, lessonId, itemId, { keepNote: true }); // replace what was dropped
      else itemsRepaint?.(lessonId);
    }
  }
  // Saved videos not yet checked with the current check get checked once, quietly, when a page opens.
  function recheckOld(l) {
    for (const kind of ['entry', 'find']) {
      for (const it of itemsOf(l, kind)) {
        if (mainMoved(it)) queueVideos(kind, l.id, it.id);
        else if ((it.videos || []).length && (it.videoCheck || 0) < VIDEO_CHECK_V) queueRecheck(kind, l.id, it.id);
      }
    }
  }
  // A find whose main tag is no longer what its videos were found for.
  const mainMoved = (f) => Boolean((f.status === undefined || f.status === 'filed') && f.mainTag && (f.videos || []).length && cleanTag(f.videoTopics?.main) !== f.mainTag);

  // Removing a video keeps it here for a moment, so an accidental tap can be undone.
  const videoUndo = new Map(); // item id -> { v, at }: the last video removed from it
  async function removeVideo(kind, lessonId, itemId, videoId) {
    await updateLesson(lessonId, (x) => {
      const it = itemsOf(x, kind).find((y) => y.id === itemId);
      if (!it) return;
      const at = (it.videos || []).findIndex((v) => v.id === videoId);
      if (at < 0) return;
      videoUndo.set(itemId, { v: it.videos[at], at });
      it.videos = it.videos.filter((v) => v.id !== videoId);
    });
    itemsRepaint?.(lessonId);
  }
  async function undoRemoveVideo(kind, lessonId, itemId) {
    const u = videoUndo.get(itemId);
    videoUndo.delete(itemId);
    if (!u) return;
    await updateLesson(lessonId, (x) => {
      const it = itemsOf(x, kind).find((y) => y.id === itemId);
      if (!it || (it.videos || []).some((v) => v.id === u.v.id)) return;
      it.videos = [...(it.videos || [])];
      it.videos.splice(Math.min(u.at, it.videos.length), 0, u.v);
    });
    itemsRepaint?.(lessonId);
  }

  // The row of videos under an upload or a find, with a button to find (more).
  // The videos under an upload or a find, grouped: main category first, then each subcategory.
  function videosHtml(kind, item, lessonId) {
    const vids = item.videos || [];
    const at = `data-yt="${kind}" data-item="${item.id}" data-lesson="${lessonId}"`;
    const busy = videoBusy.has(item.id);
    const err = videoErrors.get(item.id);
    if (!vids.length && !busy && !err && !getKey()) return '';
    const main = item.videoTopics?.main || '';
    const order = [main, ...(item.videoTopics?.subs || [])];
    const groups = new Map(order.map((t) => [t, []]));
    for (const v of vids) {
      const t = v.topic && groups.has(v.topic) ? v.topic : main; // older videos had no category
      groups.get(t)?.push(v) || groups.set(t, [v]);
    }
    const card = (v) => `<div class="yt-item">
        <a class="yt-card" href="${ytUrl(v.id)}" target="_blank" rel="noopener noreferrer">
          <span class="yt-thumb"><img src="https://i.ytimg.com/vi/${v.id}/mqdefault.jpg" alt="" loading="lazy"><span class="yt-play" aria-hidden="true">▶</span></span>
          <span class="yt-title">${esc(v.title)}</span>
          ${v.author ? `<span class="yt-by">${esc(v.author)}</span>` : ''}
          ${v.why ? `<span class="yt-why">${esc(v.why)}</span>` : ''}</a>
        <button type="button" class="link yt-remove" ${at} data-ytdel="${v.id}" aria-label="Remove this video: ${esc(v.title)}">Remove</button></div>`;
    const shown = [...groups].filter(([, list]) => list.length);
    const undo = videoUndo.get(item.id);
    return `<div class="yt">
      ${undo ? `<p class="yt-undo small" role="status">Removed “${esc(undo.v.title)}”. <button type="button" class="link" ${at} data-ytundo>Undo</button></p>` : ''}
      ${shown.map(([t, list]) => `<div class="yt-group${t && t !== main ? ' yt-sub' : ''}">
        ${t ? `<p class="yt-topic">${t === main ? `<span class="yt-badge">Main</span> ${esc(t)}` : `<span aria-hidden="true">↳</span> ${esc(t)}`}</p>` : ''}
        <div class="yt-row">${list.map(card).join('')}</div></div>`).join('')}
      <p class="small">${busy ? `<span class="muted">${videoChecking.has(item.id) ? '▶ Checking these videos fit…' : '▶ Finding YouTube videos…'}</span>`
        : `<button type="button" class="link" ${at} data-ytfind>${vids.length ? '▶ Find more videos' : '▶ Find YouTube videos'}</button>`}
        ${err && !busy ? `<span class="muted"> ${err}</span>` : ''}</p></div>`;
  }
  // "Find videos for all": everything here that has none yet.
  function videosAllButton(kind, l) {
    const items = itemsOf(l, kind).filter((x) => kind !== 'find' || x.status === 'filed');
    const left = items.filter((x) => !(x.videos || []).length && !videoBusy.has(x.id));
    if (!getKey() || !left.length) return '';
    return `<button type="button" data-ytall="${kind}" data-lesson="${l.id}">▶ Find YouTube videos for ${left.length === items.length ? 'all' : `the other ${left.length}`}</button>`;
  }
  /* ---------- Ask about one upload or find ----------
   * Every upload and research find has its own questions: qa: [{ id, q, a, created }].
   * OpenAI answers from that item alone (its notes, slides, photos, card and videos), with the
   * earlier questions on it, so follow-ups make sense. The answer streams in without repainting. */
  const ITEM_ASK_SYSTEM = `You are a patient tutor for a fashion design student at the British Academy of Fashion Design. They are asking about one thing they saved in their study app: college slides, photos, notes or links from a lesson, or something they found while researching. It is attached first, with the YouTube videos the app found for it.

- Answer their real question first, in one or two sentences. Then the why, in practical terms.
- They learn by seeing, not reading: keep it short (a few short sentences or bullets), say what their hands actually do, step by step for anything practical, and describe what it looks like.
- Base the answer on what they saved. Say which part you mean ("on your second slide…", "in your photo…"). If the material doesn't cover it, say so, then answer from good, standard fashion and sewing practice and say that's what you're doing.
- If one of the attached videos shows the answer, name it by its title and say what to watch for.
- The first time you use a technical term, explain it once in plain words.
- If the answer depends on their tutor, brief, fabric or machine, or you're not sure, say so rather than guess.
- Warm and clear, no forced cheer, no emoji.`;

  const askLive = new Map();    // item id -> { q, text } while an answer streams in
  const askErrors = new Map();  // item id -> friendly message
  const askDrafts = new Map();  // item id -> half-typed question, kept across repaints
  const askOpen = new Set();    // item ids whose Ask box is open

  // Call at the start of a repaint; call what it returns after, to put the cursor back.
  function keepAskFocus() {
    const el = document.activeElement;
    const attr = el?.dataset?.askq ? 'data-askq' : el?.dataset?.tagin ? 'data-tagin' : '';
    if (!attr) return () => {};
    const id = el.getAttribute(attr);
    const [a, b] = [el.selectionStart, el.selectionEnd];
    return () => {
      const t = document.querySelector(`[${attr}="${id}"]`);
      if (t && !t.disabled) { t.focus(); t.setSelectionRange(a, b); }
    };
  }

  // always: shown open with no fold (class notes give it its own "Questions" heading).
  function askHtml(kind, item, lessonId, { always = false } = {}) {
    const qa = item.qa || [];
    const live = askLive.get(item.id);
    const err = askErrors.get(item.id);
    const at = `data-kind="${kind}" data-item="${item.id}" data-lesson="${lessonId}"`;
    const open = askOpen.has(item.id) || live;
    const tag = always ? 'div' : 'details';
    return `<${tag} class="ask-box${always ? ' ask-always' : ''}" ${at}${open && !always ? ' open' : ''}>
      ${always ? '' : `<summary>💬 Ask about this${qa.length ? ` (${qa.length})` : ''}</summary>`}
      ${qa.map((x) => `<div class="qa">
        <p class="qa-q"><span class="qa-tag">You asked</span> ${esc(x.q)}</p>
        <div class="qa-a"><span class="ai-label">AI answer</span>${fmt(x.a)}</div>
        <button type="button" class="link small" ${at} data-askdel="${x.id}">Delete</button></div>`).join('')}
      ${live ? `<div class="qa"><p class="qa-q"><span class="qa-tag">You asked</span> ${esc(live.q)}</p>
        <div class="qa-a" id="ask-live-${item.id}"><span class="ai-label">AI answer</span>${live.text ? fmt(live.text) : '<p class="muted">Thinking…</p>'}</div></div>` : ''}
      ${err && !live ? `<p class="small muted">${err}</p>` : ''}
      <textarea rows="2" ${at} data-askq="${item.id}" placeholder="${kind === 'find' ? 'e.g. How would I use this in my project?' : 'e.g. What does this slide mean? How do I do this step?'}"${live ? ' disabled' : ''}>${esc(askDrafts.get(item.id) || '')}</textarea>
      <div class="row"><button type="button" class="primary" ${at} data-askgo${live ? ' disabled' : ''}>Ask</button>
        <span class="small muted">${getKey() ? '⌘↵ to ask' : 'Add your OpenAI key in <a href="#/settings">Settings</a> to ask.'}</span></div>
    </${tag}>`;
  }

  async function askItem(kind, lessonId, itemId, q) {
    if (!getKey()) { location.hash = '#/settings'; return; }
    const raw = await db.get('lessons', lessonId);
    const l = raw && normLesson(raw);
    const item = l && itemsOf(l, kind).find((x) => x.id === itemId);
    if (!item || askLive.has(itemId)) return;
    askLive.set(itemId, { q, text: '' });
    askErrors.delete(itemId);
    askDrafts.delete(itemId);
    askOpen.add(itemId);
    itemsRepaint?.(lessonId);
    try {
      const vids = (item.videos || []).map((v) => `- "${v.title}"${v.author ? ` by ${v.author}` : ''}${v.topic ? ` (${v.topic})` : ''}${v.why ? `: ${v.why}` : ''}`);
      const first = [...await videoSubject(kind, l, item),
        { type: 'text', text: vids.length ? `YouTube videos the app found for this:\n${vids.join('\n')}` : 'No videos found for this yet.' }];
      const history = (item.qa || []).flatMap((x) => [{ role: 'user', content: x.q }, { role: 'assistant', content: x.a }]);
      const a = await aiStream({ system: ITEM_ASK_SYSTEM, maxTokens: 8000,
        messages: [{ role: 'user', content: [...first, { type: 'text', text: 'That is what I saved. My questions about it follow.' }] },
          { role: 'assistant', content: 'Got it. What would you like to know?' }, ...history, { role: 'user', content: q }],
        onText: (t) => {
          askLive.get(itemId).text = t;
          const el = document.getElementById(`ask-live-${itemId}`);
          if (el) el.innerHTML = `<span class="ai-label">AI answer</span>${fmt(t)}`;
        } });
      await updateLesson(lessonId, (x) => {
        const it = itemsOf(x, kind).find((y) => y.id === itemId);
        if (it) it.qa = [...(it.qa || []), { id: uid(), q, a, created: Date.now() }];
      });
    } catch (err) {
      console.error(err);
      askErrors.set(itemId, askError(err));
      askDrafts.set(itemId, q); // give the question back so it can be sent again
    } finally {
      askLive.delete(itemId);
      itemsRepaint?.(lessonId);
    }
  }

  function wireAsk() {
    $$('.ask-box').forEach((d) => { d.ontoggle = () => { (d.open ? askOpen.add(d.dataset.item) : askOpen.delete(d.dataset.item)); }; });
    $$('[data-askq]').forEach((t) => {
      t.oninput = () => askDrafts.set(t.dataset.askq, t.value);
      t.onkeydown = (e) => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) { e.preventDefault(); t.closest('.ask-box').querySelector('[data-askgo]').click(); } };
    });
    $$('[data-askgo]').forEach((b) => { b.onclick = () => {
      const t = b.closest('.ask-box').querySelector('[data-askq]');
      const q = t.value.trim();
      if (!q) return t.focus();
      askItem(b.dataset.kind, b.dataset.lesson, b.dataset.item, q);
    }; });
    $$('[data-askdel]').forEach((b) => { b.onclick = async () => {
      if (!confirm('Delete this question and its answer? This can\'t be undone.')) return;
      await updateLesson(b.dataset.lesson, (x) => {
        const it = itemsOf(x, b.dataset.kind).find((y) => y.id === b.dataset.item);
        if (it) it.qa = (it.qa || []).filter((q) => q.id !== b.dataset.askdel);
      });
      itemsRepaint?.(b.dataset.lesson);
    }; });
  }

  function wireVideos() {
    wireAsk();
    $$('[data-ytfind]').forEach((b) => { b.onclick = () => queueVideos(b.dataset.yt, b.dataset.lesson, b.dataset.item); });
    $$('[data-ytdel]').forEach((b) => { b.onclick = () => removeVideo(b.dataset.yt, b.dataset.lesson, b.dataset.item, b.dataset.ytdel); });
    $$('[data-ytundo]').forEach((b) => { b.onclick = () => undoRemoveVideo(b.dataset.yt, b.dataset.lesson, b.dataset.item); });
    $$('[data-ytall]').forEach((b) => { b.onclick = async () => {
      const raw = await db.get('lessons', b.dataset.lesson);
      if (!raw) return;
      const kind = b.dataset.ytall;
      itemsOf(normLesson(raw), kind).filter((x) => (kind !== 'find' || x.status === 'filed') && !(x.videos || []).length)
        .forEach((x) => queueVideos(kind, b.dataset.lesson, x.id));
    }; });
  }

  // Connections both ways, oldest first, skipping finds that were deleted.
  function connectionsOf(f, index) {
    const ids = new Set(f.related || []);
    for (const { f: g } of index.values()) if ((g.related || []).includes(f.id)) ids.add(g.id);
    ids.delete(f.id);
    return [...ids].map((id) => index.get(id)).filter(Boolean).sort((a, b) => a.f.created - b.f.created);
  }

  // Attached pictures, videos, PDFs and EPUBs. PDFs open in the browser; EPUBs download (they open in Books).
  function findFilesHtml(f) {
    const files = (f.files || []).map((x, i) => ({ ...x, i, kind: fileKind(x) }));
    if (!files.length) return '';
    const pics = files.filter((x) => x.kind === 'image');
    const vids = files.filter((x) => x.kind === 'video');
    const docs = files.filter((x) => x.kind === 'pdf' || x.kind === 'epub');
    return `${pics.length ? `<div class="find-pics">${pics.map((x) => `<span class="pic-wrap"><button type="button" class="lesson-pic" data-fzoom="${f.id}" data-i="${x.i}"><img src="${urlFor(x.blob)}" alt="${esc(x.name || 'Attached picture')}"></button>${picTools(`data-frot="${f.id}" data-i="${x.i}"`, `data-fpdel="${f.id}" data-i="${x.i}"`)}</span>`).join('')}</div>` : ''}
      ${vids.map((x) => `<video src="${urlFor(x.blob)}" controls preload="metadata" playsinline></video>`).join('')}
      ${docs.length ? `<ul class="upload-links small">${docs.map((x) => `<li><a href="${urlFor(x.blob)}" target="_blank" rel="noopener"${x.kind === 'epub' ? ` download="${esc(x.name || 'book.epub')}"` : ''}>${x.kind === 'epub' ? '📘' : '📄'} ${esc(x.name || x.kind.toUpperCase())}</a></li>`).join('')}</ul>` : ''}`;
  }

  // Found → Want to try → Tried, then Keep or Skip with a note on how it went. Topic finds only.
  function progressHtml(f, l) {
    if (!l.topic) return '';
    const s = stageOf(f);
    const btn = (attr, v, label, on) => `<button type="button" class="chip${on ? ' on' : ''}" ${attr}="${v}" data-find="${f.id}" data-lesson="${l.id}" aria-pressed="${on}">${label}</button>`;
    return `<div class="find-progress">
      <div class="chips">${STAGES.slice(0, 3).map(([v, label]) => btn('data-stage', v, label, s === v)).join('')}</div>
      ${s === 'tried' ? `<div class="chips">${btn('data-verdict', 'keep', 'Keep', f.verdict === 'keep')}${btn('data-verdict', 'skip', 'Skip', f.verdict === 'skip')}</div>
        <textarea class="find-tried-note" rows="2" data-find="${f.id}" data-lesson="${l.id}" placeholder="How did it go? (materials, what worked, what you'd change)">${esc(f.triedNote)}</textarea>` : ''}
    </div>`;
  }

  /* Tags on a find or a class note: one main tag (what its YouTube videos are about) and other tags.
   * Finds get them from OpenAI when filed; class notes from their first video search. You can change
   * them by hand; once you have (item.tagsEdited), they're kept. Changing the main tag finds new videos.
   * pool: tags in use elsewhere, offered as suggestions. */
  const tagEditing = new Set(); // ids with the tag editor open
  function tagsHtml(f, l, pool, kind = 'find') {
    const main = f.mainTag || '';
    const tags = f.tags || [];
    const at = `data-find="${f.id}" data-lesson="${l.id}" data-kind="${kind}"`;
    // Research tags filter the cards when tapped; class note tags are labels.
    const chip = (t, cls, title = '') => (kind === 'find'
      ? `<button type="button" class="chip find-tag${cls}" data-tag="${esc(t)}"${title}>`
      : `<span class="chip${cls}"${title}>`) + `${cls ? '▶ ' : ''}#${esc(t)}${kind === 'find' ? '</button>' : '</span>'}`;
    if (!tagEditing.has(f.id) && kind === 'entry') {
      return `<div class="credit-tags">
        ${main ? `<p class="credit-main" title="Main tag: the YouTube videos are about this">${esc(main)}</p>` : ''}
        ${tags.length ? `<ul class="credit-list">${tags.map((t) => `<li>#${esc(t)}</li>`).join('')}</ul>` : ''}
        <button type="button" class="link small tag-edit-btn" ${at} data-tagedit aria-label="Change tags">${main || tags.length ? '✎ Change' : '+ Add tags'}</button></div>`;
    }
    if (!tagEditing.has(f.id)) {
      return `<div class="chips find-tags">${main ? chip(main, ' find-main', ' title="Main tag: the YouTube videos are about this"') : ''}
        ${tags.map((t) => chip(t, '')).join('')}
        <button type="button" class="link small tag-edit-btn" ${at} data-tagedit aria-label="Change tags" title="Change tags">${main || tags.length ? '✎' : '+ Add tags'}</button></div>`;
    }
    const used = [...new Set(pool)].filter((t) => t !== main && !tags.includes(t)).sort();
    return `<div class="tag-editor">
      <div class="chips"><span class="small muted tag-label">Main</span>${main
        ? `<span class="chip tag-chip find-main">▶ #${esc(main)}<button type="button" ${at} data-tagdel="${esc(main)}" aria-label="Remove main tag #${esc(main)}" title="Remove">✕</button></span>`
        : '<span class="small muted">None yet. Tap ☆ on a tag below to make it the main one.</span>'}</div>
      <p class="small muted">The YouTube videos are found for the main tag.</p>
      <div class="chips"><span class="small muted tag-label">Other</span>${tags.map((t) => `<span class="chip tag-chip">#${esc(t)}<button type="button" ${at} data-tagmain="${esc(t)}" aria-label="Make #${esc(t)} the main tag" title="Make main tag">☆</button><button type="button" ${at} data-tagdel="${esc(t)}" aria-label="Remove #${esc(t)}" title="Remove">✕</button></span>`).join('') || '<span class="small muted">No other tags yet.</span>'}</div>
      <div class="row"><input type="text" ${at} data-tagin="${f.id}" list="tags-${f.id}" placeholder="${main ? 'Type a tag, press Enter' : 'Type the main tag, press Enter'}" maxlength="40" autocomplete="off">
        <datalist id="tags-${f.id}">${used.map((t) => `<option value="${esc(t)}">`).join('')}</datalist>
        <button type="button" class="primary" ${at} data-tagdone>Done</button></div>
      ${used.length ? `<div class="chips tag-suggest"><span class="small muted">Tap to add:</span>${used.slice(0, 12).map((t) => `<button type="button" class="chip" ${at} data-tagadd="${esc(t)}">#${esc(t)}</button>`).join('')}</div>` : ''}
    </div>`;
  }
  // fn({ main, tags }) -> { main, tags }. addTags: with no main tag yet, the first tag added becomes it.
  async function setTags(kind, lessonId, id, fn) {
    const change = (x) => {
      if (x.id !== id) return x;
      const next = fn({ main: x.mainTag || '', tags: x.tags || [] });
      const main = cleanTag(next.main);
      const tags = [...new Set(next.tags.map(cleanTag).filter(Boolean))].filter((t) => t !== main).slice(0, 12);
      return { ...x, mainTag: main, tags, tagsEdited: true };
    };
    if (kind === 'find') return changeFinds(lessonId, (finds) => finds.map(change));
    await updateLesson(lessonId, (x) => { x.entries = x.entries.map(change); });
    await itemsRepaint?.(lessonId); // the lesson page takes the new tags into its copy and repaints
  }
  const addTags = (kind, lessonId, id, text) => setTags(kind, lessonId, id, ({ main, tags }) => {
    const add = String(text).split(',').map(cleanTag).filter(Boolean);
    return main ? { main, tags: [...tags, ...add] } : { main: add[0] || '', tags: [...tags, ...add.slice(1)] };
  });
  // Closing the editor: if the main tag changed, find videos for the new one.
  async function closeTags(kind, lessonId, id, paint) {
    tagEditing.delete(id);
    await paint();
    const l = await db.get('lessons', lessonId);
    const f = l && itemsOf(normLesson(l), kind).find((x) => x.id === id);
    if (f && (f.status === undefined || f.status === 'filed') && f.mainTag
      && (mainMoved(f) || !(f.videos || []).length && cleanTag(f.videoTopics?.main) !== f.mainTag)) queueVideos(kind, lessonId, id);
  }
  function wireTags(paint) {
    const who = (b) => [b.dataset.kind || 'find', b.dataset.lesson, b.dataset.find];
    $$('[data-tagedit]').forEach((b) => { b.onclick = async () => {
      tagEditing.add(b.dataset.find);
      await paint();
      document.querySelector(`[data-tagin="${b.dataset.find}"]`)?.focus();
    }; });
    $$('[data-tagdone]').forEach((b) => { b.onclick = async () => {
      const box = document.querySelector(`[data-tagin="${b.dataset.find}"]`);
      if (box?.value.trim()) await addTags(...who(b), box.value);
      closeTags(...who(b), paint);
    }; });
    $$('[data-tagdel]').forEach((b) => { b.onclick = () => setTags(...who(b), ({ main, tags }) => (main === b.dataset.tagdel
      ? { main: '', tags } : { main, tags: tags.filter((x) => x !== b.dataset.tagdel) })); });
    // ☆ makes a tag the main one; the old main tag becomes an ordinary tag.
    $$('[data-tagmain]').forEach((b) => { b.onclick = () => setTags(...who(b), ({ main, tags }) => (
      { main: b.dataset.tagmain, tags: [main, ...tags.filter((x) => x !== b.dataset.tagmain)] })); });
    $$('[data-tagadd]').forEach((b) => { b.onclick = () => addTags(...who(b), b.dataset.tagadd); });
    $$('[data-tagin]').forEach((box) => {
      // Enter or a comma adds what's typed; Escape closes; Backspace in the empty box removes the last tag.
      box.onkeydown = (e) => {
        if (e.key === 'Enter' || e.key === ',') {
          e.preventDefault();
          const v = box.value;
          box.value = '';
          if (cleanTag(v)) addTags(...who(box), v);
        } else if (e.key === 'Escape') {
          closeTags(...who(box), paint);
        } else if (e.key === 'Backspace' && !box.value) {
          setTags(...who(box), ({ main, tags }) => (tags.length ? { main, tags: tags.slice(0, -1) } : { main: '', tags }));
        }
      };
      // Picking a suggestion from the list adds it straight away.
      box.oninput = (e) => {
        if (e.inputType === 'insertReplacementText' || !e.inputType) {
          const v = box.value;
          if ([...(box.list?.options || [])].some((o) => o.value === v)) { box.value = ''; addTags(...who(box), v); }
        }
      };
    });
  }

  function findCard(f, l, index, { showLesson = false } = {}) {
    const actions = `<div class="entry-actions small">
      ${f.status === 'raw' ? `<button type="button" class="link" data-refile="${f.id}" data-lesson="${l.id}">${findErrors.has(f.id) ? 'Try again' : 'File it'}</button>` : ''}
      <button type="button" class="link" data-fdel="${f.id}" data-lesson="${l.id}">Delete</button></div>`;
    const from = showLesson ? `<a class="small find-from" href="${findHref(l, f)}">${l.topic ? '🧵' : '📁'} ${esc(l.title || (l.topic ? 'Untitled topic' : 'Untitled lesson'))}</a>` : '';
    const link = f.url ? `<a class="find-url small" href="${esc(f.url)}" target="_blank" rel="noopener noreferrer">${esc(siteOf(f.url))} ↗</a>` : '';
    const verdict = l.topic && stageOf(f) === 'tried' && f.verdict ? ` find-${f.verdict}` : '';
    if (f.status !== 'filed') {
      const busy = f.status === 'filing' && getKey();
      return `<article class="find find-raw${verdict}" id="find-${f.id}">
        ${from}${f.raw ? `<p class="notes">${esc(f.raw)}</p>` : ''}${findFilesHtml(f)}${link}
        <p class="small muted">${busy ? 'Filing this…' : findErrors.get(f.id) || (getKey() ? 'Not filed yet.' : 'Saved as you added it. Add your OpenAI key in <a href="#/settings">Settings</a> to have it filed.')}</p>
        ${progressHtml(f, l)}${actions}</article>`;
    }
    const links = connectionsOf(f, index);
    return `<article class="find${verdict}" id="find-${f.id}">
      <div class="find-head"><span class="find-kind">${esc(FIND_KINDS[f.kind] || 'Find')}</span>${from}</div>
      <h3>${esc(f.title)}</h3>
      ${findFilesHtml(f)}
      ${f.gist ? `<p>${esc(f.gist)}</p>` : ''}
      ${f.why ? `<p class="find-why small">${esc(f.why)}</p>` : ''}
      ${link}
      ${tagsHtml(f, l, [...index.values()].flatMap((x) => tagsOf(x.f)))}
      ${links.length || (f.techniques || []).length ? `<div class="find-links small"><span class="muted">Connects to</span>
        ${(f.techniques || []).filter((t) => TECH[t]).map((t) => `<a class="chip" href="#/technique/${t}">${esc(TECH[t].name)}</a>`).join('')}
        ${links.map((x) => `<a href="${findHref(x.l, x.f)}" data-goto="${x.f.id}">${esc(x.f.title || x.f.raw.slice(0, 40) || 'Untitled find')}</a>${x.l.id !== l.id ? `<span class="muted"> (${esc(x.l.title || 'Untitled')})</span>` : ''}`).join('<span class="muted"> · </span>')}</div>` : ''}
      ${videosHtml('find', f, l.id)}
      ${askHtml('find', f, l.id)}
      ${progressHtml(f, l)}
      ${f.raw ? `<details class="small find-pasted"><summary>What I pasted</summary><p class="notes">${esc(f.raw)}</p></details>` : ''}
      ${actions}</article>`;
  }

  const tagFilter = (finds, state) => {
    const tags = [...new Set(finds.flatMap(tagsOf))].sort();
    if (!tags.length) return '';
    return `<div class="chips find-filter">
      <button type="button" class="chip${state.tag ? '' : ' on'}" data-filter="">All</button>
      ${tags.map((t) => `<button type="button" class="chip${state.tag === t ? ' on' : ''}" data-filter="${esc(t)}">#${esc(t)}</button>`).join('')}</div>`;
  };

  // Found / Want to try / Tried / Keep / Skip, with counts. state.stage '' means all.
  const stageFilter = (finds, state) => `<div class="chips find-filter find-stages">
      <button type="button" class="chip${state.stage ? '' : ' on'}" data-stagefilter="">All (${finds.length})</button>
      ${STAGES.map(([v, label]) => `<button type="button" class="chip${state.stage === v ? ' on' : ''}" data-stagefilter="${v}">${label} (${finds.filter((f) => inStage(f, v)).length})</button>`).join('')}</div>`;

  async function researchHtml(l, state) {
    const index = await findIndex();
    const finds = [...l.finds].sort((a, b) => b.created - a.created);
    const shown = finds.filter((f) => (!state.tag || tagsOf(f).includes(state.tag)) && (!l.topic || inStage(f, state.stage)));
    const pending = state.files || [];
    return `
      <div class="entry entry-form find-paste">
        <label for="f-raw">Paste something you found</label>
        <textarea id="f-raw" rows="3" placeholder="A word, a name, a quote, a link… no need to explain it."></textarea>
        <div class="row" style="margin-top:8px"><button type="button" class="primary" id="f-add">Add</button>
          <label class="btn">Attach files…<input type="file" accept="${FIND_FILE_ACCEPT}" multiple id="f-files" hidden></label>
          ${pending.length ? `<span class="small">${pending.length} file${pending.length > 1 ? 's' : ''} ready: ${esc(pending.map((x) => x.name).join(', '))} · <button type="button" class="link" id="f-files-clear">Remove</button></span>` : ''}</div>
        <p class="small muted" style="margin-top:6px">Paste or type, add your own words if you like, then press Add (or ⌘↵). Attach pictures, videos, PDFs or EPUBs (books) to go with it.</p>
      </div>
      ${l.topic ? stageFilter(finds, state) : ''}
      ${keyHint()}
      ${videosAllButton('find', l) ? `<div class="row" style="margin:10px 0">${videosAllButton('find', l)}</div>` : ''}
      ${finds.some((f) => f.status === 'filed') ? '<p class="small muted">Cards are written by AI from what you pasted. Check anything you\'ll rely on.</p>' : ''}
      ${tagFilter(finds, state)}
      ${finds.length ? `<div class="finds">${shown.map((f) => findCard(f, l, index)).join('')}</div>`
        : '<div class="empty"><p>No finds yet.</p><p>While you research, paste in anything that catches your eye. Each one becomes a card, linked to related finds from your other lessons.</p></div>'}`;
  }

  async function addFind(l, raw, files = []) {
    raw = raw.trim();
    if (!raw && !files.length) return null;
    const f = { id: uid(), raw, created: Date.now(), status: getKey() ? 'filing' : 'raw', url: urlsIn(raw)[0] || '',
      ...(files.length ? { files } : {}), ...(l.topic ? { stage: 'found' } : {}) };
    if (files.length) navigator.storage?.persist?.().catch(() => {});
    const saved = await changeFinds(l.id, (finds) => [...finds, f]);
    if (saved && getKey()) fileFind(l.id, f.id);
    return f;
  }

  function flashFind(id) {
    const el = document.getElementById(`find-${id}`);
    if (!el) return;
    el.scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    el.classList.remove('flash');
    void el.offsetWidth; // restart the animation
    el.classList.add('flash');
  }

  // Handlers shared by a lesson's Research tab and the Research board.
  function wireFindCards(state, paint) {
    wireVideos();
    $$('[data-filter]').forEach((b) => { b.onclick = () => { state.tag = b.dataset.filter; paint(); }; });
    $$('[data-stagefilter]').forEach((b) => { b.onclick = () => { state.stage = b.dataset.stagefilter; paint(); }; });
    const setFind = (b, patch) => changeFinds(b.dataset.lesson, (finds) => finds.map((x) => (x.id === b.dataset.find ? { ...x, ...patch } : x)));
    $$('[data-stage]').forEach((b) => { b.onclick = async () => { await setFind(b, { stage: b.dataset.stage }); paint(); }; });
    $$('[data-verdict]').forEach((b) => { b.onclick = async () => {
      const me = (await findIndex()).get(b.dataset.find)?.f;
      await setFind(b, { verdict: me?.verdict === b.dataset.verdict ? '' : b.dataset.verdict }); // tap again to clear
      paint();
    }; });
    // Saved as you go, without repainting, so typing isn't interrupted.
    $$('.find-tried-note').forEach((t) => { t.onchange = () => setFind(t, { triedNote: t.value.trim() }); });
    $$('[data-frot]').forEach((b) => { b.onclick = async () => {
      const me = (await findIndex()).get(b.dataset.frot);
      const x = me?.f.files?.[b.dataset.i];
      if (!x) return;
      b.disabled = true;
      try {
        const blob = await rotateBlob(x.blob, b.dataset.dir === 'right');
        await changeFinds(me.l.id, (finds) => finds.map((f) => (f.id === me.f.id
          ? { ...f, files: f.files.map((y, i) => (i === Number(b.dataset.i) ? { ...y, blob, type: blob.type } : y)) } : f)));
      } catch (err) { alert(`Couldn't turn that picture: ${err.message || err}`); }
      paint();
    }; });
    $$('[data-fpdel]').forEach((b) => { b.onclick = async () => {
      const me = (await findIndex()).get(b.dataset.fpdel);
      if (!me || !confirm('Delete this picture?')) return;
      await changeFinds(me.l.id, (finds) => finds.map((f) => (f.id === me.f.id
        ? { ...f, files: f.files.filter((_, i) => i !== Number(b.dataset.i)) } : f)));
      paint();
    }; });
    $$('[data-fzoom]').forEach((b) => { b.onclick = async () => {
      const x = (await findIndex()).get(b.dataset.fzoom)?.f.files?.[b.dataset.i];
      if (x) openLightbox(urlFor(x.blob), x.name || 'Attached picture');
    }; });
    $$('.find-tag').forEach((b) => { b.onclick = () => { state.tag = b.dataset.tag; paint(); }; });
    wireTags(paint);
    $$('[data-fdel]').forEach((b) => { b.onclick = async () => {
      if (!confirm('Delete this find? This can\'t be undone.')) return;
      await changeFinds(b.dataset.lesson, (finds) => finds.filter((x) => x.id !== b.dataset.fdel));
      paint();
    }; });
    $$('[data-refile]').forEach((b) => { b.onclick = async () => {
      if (!getKey()) { location.hash = '#/settings'; return; }
      await changeFinds(b.dataset.lesson, (finds) => finds.map((x) => (x.id === b.dataset.refile ? { ...x, status: 'filing' } : x)));
      fileFind(b.dataset.lesson, b.dataset.refile);
      paint();
    }; });
    // A connection on this page: scroll to it instead of reloading.
    $$('[data-goto]').forEach((a) => { a.onclick = (e) => {
      if (!document.getElementById(`find-${a.dataset.goto}`)) return;
      e.preventDefault();
      flashFind(a.dataset.goto);
    }; });
  }

  function wireResearch(l, state, paint) {
    wireFindCards(state, paint);
    const add = async () => {
      const box = $('#f-raw'); // read at press time, so pasted or typed text is always picked up
      if (!box) return;
      const text = box.value;
      const files = state.files || [];
      if (!text.trim() && !files.length) return box.focus();
      box.value = '';
      state.tag = '';
      state.stage = '';
      state.files = [];
      try {
        await addFind(l, text, files);
      } catch (err) {
        alert(`Couldn't save that: ${err.message || err}. Check there's space on this device.`);
      }
      $('#f-raw')?.focus();
    };
    $('#f-files').onchange = async (e) => {
      try {
        state.files = [...(state.files || []), ...await toFindFiles(e.target.files)];
      } catch (err) {
        alert(`${err.message || err}.`);
      }
      const draft = $('#f-raw')?.value || '';
      await paint();
      if ($('#f-raw')) { $('#f-raw').value = draft; $('#f-raw').focus(); }
    };
    if ($('#f-files-clear')) $('#f-files-clear').onclick = () => { state.files = []; paint(); };
    $('#f-add').onclick = add;
    // Pasting only fills the box; nothing is added or summarised until Add (or ⌘↵).
    $('#f-raw').onkeydown = (e) => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) { e.preventDefault(); add(); } };
  }

  const boardFilter = { tag: '', q: '', stage: '' };
  async function viewFindsBoard() {
    const paint = async () => {
      const restoreAsk = keepAskFocus();
      const index = await findIndex();
      const all = [...index.values()].sort((a, b) => b.f.created - a.f.created);
      all.forEach(({ f, l }) => { if (f.status === 'filing' && !filing.has(f.id) && getKey()) fileFind(l.id, f.id); });
      const topics = (await allLessons()).filter((l) => l.topic).sort((a, b) => (b.updated || 0) - (a.updated || 0));
      const topicFinds = all.filter(({ l }) => l.topic).map((x) => x.f);
      const q = boardFilter.q.toLowerCase();
      const shown = all.filter(({ f, l }) => (!boardFilter.tag || tagsOf(f).includes(boardFilter.tag))
        && (!boardFilter.stage || (l.topic && inStage(f, boardFilter.stage)))
        && (!q || findText(f).toLowerCase().includes(q)));
      const typing = document.activeElement?.id === 'fb-q';
      const count = (l, v) => l.finds.filter((f) => inStage(f, v)).length;
      app.innerHTML = `
        <p class="small"><a href="#/course">← Course</a></p>
        <h1>Research board</h1>
        <p class="muted">Everything you've pasted while researching, from every lesson and topic. Tap a tag to see what goes together, or follow a card's connections.</p>
        <h2>Your research topics</h2>
        <p class="small muted">Your own research, outside the course (e.g. beading, embroidery). Save every technique you come across, then pick which ones to try.</p>
        ${topics.length ? `<ul class="lesson-list">${topics.map((l) => `<li><a href="#/topic/${l.id}"><span class="lesson-title">🧵 ${esc(l.title || 'Untitled topic')}</span>
          <span class="small muted">${esc([`${l.finds.length} find${l.finds.length === 1 ? '' : 's'}`,
            count(l, 'try') && `${count(l, 'try')} to try`, count(l, 'keep') && `${count(l, 'keep')} kept`].filter(Boolean).join(' · '))}</span></a></li>`).join('')}</ul>` : ''}
        <div class="row" style="margin:10px 0 24px"><input id="t-name" placeholder="New topic, e.g. Beading" aria-label="New topic name" style="max-width:260px">
          <button type="button" class="primary" id="t-new">New topic</button></div>
        ${all.length ? `<div class="filters"><input id="fb-q" type="search" placeholder="Search finds…" value="${esc(boardFilter.q)}" aria-label="Search finds"></div>
          ${topicFinds.length ? stageFilter(topicFinds, boardFilter) : ''}
          ${tagFilter(all.map((x) => x.f), boardFilter)}
          ${shown.length ? `<div class="finds">${shown.map(({ f, l }) => findCard(f, l, index, { showLesson: true })).join('')}</div>`
            : '<div class="empty">Nothing matches. Try another search, tag or filter.</div>'}`
          : '<div class="empty"><p>No finds yet.</p><p>Start a topic above, or open a lesson, go to Research, and paste in anything useful you come across.</p></div>'}`;
      if ($('#fb-q')) {
        $('#fb-q').oninput = (e) => { boardFilter.q = e.target.value; paint(); };
        if (typing) { const i = $('#fb-q'); i.focus(); i.setSelectionRange(i.value.length, i.value.length); }
      }
      const make = async () => {
        const title = $('#t-name').value.trim();
        if (!title) return $('#t-name').focus();
        const t = { id: uid(), title, topic: true, techniques: [], entries: [], finds: [], created: Date.now(), updated: Date.now() };
        await db.put('lessons', t);
        location.hash = `#/topic/${t.id}`;
      };
      $('#t-new').onclick = make;
      $('#t-name').onkeydown = (e) => { if (e.key === 'Enter') make(); };
      wireFindCards(boardFilter, paint);
      restoreAsk();
    };
    findsChanged = () => paint();
    itemsRepaint = () => paint();
    (await allLessons()).forEach(recheckOld);
    cleanups.push(() => { findsChanged = null; itemsRepaint = null; });
    await paint();
  }

  // One research topic: paste and attach finds, then move them along Found → Want to try → Tried.
  async function viewTopic(rawId) {
    const [id, query] = rawId.split('?');
    let pendingFocus = new URLSearchParams(query || '').get('find');
    const raw = await db.get('lessons', id);
    if (!raw || !raw.topic) return notFound('Topic');
    const l = normLesson(raw);
    const state = { tag: '', stage: '', files: [] };
    let booksOpen = true;
    const paint = async () => {
      const draft = $('#f-raw')?.value; // keep a half-typed find across repaints
      const typing = document.activeElement?.id === 'f-raw';
      const restoreAsk = keepAskFocus();
      app.innerHTML = `
        <p class="small"><a href="#/finds">← Research board</a></p>
        <div class="row spread">
          <h1>🧵 ${esc(l.title || 'Untitled topic')}</h1>
          <div class="row"><button type="button" id="t-rename">Rename</button><button type="button" class="link" id="t-del">Delete topic</button></div>
        </div>
        <p class="muted">Save every technique you find, with links, pictures, videos, PDFs or books. Mark the ones you want to try, then keep or skip them once you have.</p>
        <details class="books-box"${booksOpen ? ' open' : ''}><summary>📚 From your books</summary>${await booksPanelHtml(l)}</details>
        ${await researchHtml(l, state)}`;
      $('.books-box').ontoggle = (e) => { booksOpen = e.target.open; };
      if (draft && $('#f-raw')) $('#f-raw').value = draft;
      if (typing) $('#f-raw')?.focus();
      restoreAsk();
      wireResearch(l, state, paint);
      $('#t-rename').onclick = async () => {
        const title = prompt('Topic name', l.title)?.trim();
        if (!title) return;
        const saved = await updateLesson(l.id, (x) => { x.title = title; });
        if (saved) l.title = saved.title;
        paint();
      };
      $('#t-del').onclick = async () => {
        if (!confirm(`Delete "${l.title}" and all ${l.finds.length} find(s) in it? This can't be undone.`)) return;
        await tx('lessons', 'readwrite', (s) => s.delete(l.id));
        location.hash = '#/finds';
      };
      if (pendingFocus) { const f = pendingFocus; pendingFocus = null; setTimeout(() => flashFind(f), 50); }
    };
    findsChanged = (lessonId, finds) => { if (lessonId === l.id) { l.finds = finds; paint(); } };
    itemsRepaint = async (lessonId) => {
      if (lessonId !== l.id) return;
      const fresh = await db.get('lessons', l.id);
      if (fresh) { l.finds = normLesson(fresh).finds; paint(); }
    };
    cleanups.push(() => { findsChanged = null; itemsRepaint = null; });
    resumeFiling(l);
    recheckOld(l);
    await paint();
  }

  /* ---------- Your books (EPUBs) ----------
   * Add your fashion EPUBs once in Settings. They're read here in the browser and kept only in
   * this browser (stores 'shelf' and 'shelfPics'), never uploaded. Each book is cut into pages: the
   * printed pages where the book marks them, otherwise short sections. Pictures are shrunk to save
   * space. Lessons and research topics then show the pages that match what you're studying.
   *   shelf:     { id, title, author, file, added, cover: picId, pages: [{ n, s, h, t }] }
   *              n = printed page ('' if none), s = section from the book's contents,
   *              h = simple HTML (pictures as <img data-pic="id">), t = plain text for matching
   *   shelfPics: { id, blob }
   */
  const PIC_MAX = 1100; // longest side of a stored book picture
  const BLOCKS = new Set(['p', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'li', 'blockquote', 'figcaption', 'dt', 'dd', 'pre', 'td', 'th', 'caption']);
  const SKIP_TAGS = new Set(['script', 'style', 'head', 'nav', 'title', 'svg:title']);
  const clean = (t) => t.replace(/\s+/g, ' ').trim();
  // A printed-page marker (<span epub:type="pagebreak" title="12">, id="page_12"): its page, else null.
  const pageMark = (el) => {
    const type = `${el.getAttribute('epub:type') || ''} ${el.getAttribute('role') || ''}`;
    const m = (el.id || '').match(/^(?:page|pg)[_-]?(\d+|[ivxlc]+)$/i);
    if (/pagebreak/.test(type)) {
      const t = el.textContent.trim();
      return el.getAttribute('title') || el.getAttribute('aria-label') || m?.[1] || (t.length < 8 ? t : '') || null;
    }
    return m ? m[1] : null;
  };
  const pathIn = (href, from) => {
    try { return decodeURIComponent(new URL(href.split('#')[0], `https://x/${from}`).pathname.slice(1)); } catch { return ''; }
  };

  async function addBook(blob, fileName, say = () => {}) {
    const read = await unzip(blob);
    const parse = (text, type) => {
      let d = new DOMParser().parseFromString(text, type);
      if (type !== 'text/html' && d.getElementsByTagName('parsererror').length) d = new DOMParser().parseFromString(text, 'text/html');
      return d;
    };
    const opfPath = parse(await read('META-INF/container.xml') || '', 'application/xml').querySelector('rootfile')?.getAttribute('full-path');
    if (!opfPath) throw new Error(`"${fileName}" doesn't look like an EPUB book`);
    const opf = parse(await read(opfPath) || '', 'application/xml');
    const tagged = (tag) => [...opf.getElementsByTagNameNS('*', tag)];
    const meta = (tag) => tagged(tag)[0]?.textContent.trim() || '';
    const title = meta('title') || fileName.replace(/\.epub$/i, '');
    const id = `book-${slug(title).replace(/[^a-z0-9-]/g, '').slice(0, 60)}`;
    const items = Object.fromEntries(tagged('item').map((i) => [i.getAttribute('id'), { href: pathIn(i.getAttribute('href'), opfPath), props: i.getAttribute('properties') || '', type: i.getAttribute('media-type') || '' }]));

    // The book's contents: which file (and spot in it) each section title starts at.
    const toc = new Map(); // "file#id" or "file" -> title
    const navItem = Object.values(items).find((i) => /\bnav\b/.test(i.props));
    const ncxItem = Object.values(items).find((i) => /ncx/.test(i.type));
    if (navItem) {
      const nav = parse(await read(navItem.href) || '', 'application/xhtml+xml');
      const tocNav = [...nav.getElementsByTagName('nav')].find((n) => /toc/.test(n.getAttribute('epub:type') || n.id || '')) || nav;
      for (const a of tocNav.getElementsByTagName('a')) {
        const href = a.getAttribute('href');
        if (href) toc.set(pathIn(href, navItem.href) + (href.includes('#') ? `#${href.split('#')[1]}` : ''), clean(a.textContent));
      }
    } else if (ncxItem) {
      const ncx = parse(await read(ncxItem.href) || '', 'application/xml');
      for (const np of ncx.getElementsByTagNameNS('*', 'navPoint')) {
        const src = np.getElementsByTagNameNS('*', 'content')[0]?.getAttribute('src');
        const label = np.getElementsByTagNameNS('*', 'text')[0]?.textContent;
        if (src && label) toc.set(pathIn(src, ncxItem.href) + (src.includes('#') ? `#${src.split('#')[1]}` : ''), clean(label));
      }
    }

    // Walk every file in reading order, turning it into a flat list of text blocks and pictures,
    // each tagged with the printed page and section it's in.
    const spine = tagged('itemref').map((r) => items[r.getAttribute('idref')]?.href).filter(Boolean);
    const out = [];
    const ctx = { page: '', section: '', file: '' };
    const push = (x) => out.push({ ...x, n: ctx.page, s: ctx.section });
    const picPath = (el) => {
      const src = el.getAttribute('src') || el.getAttribute('xlink:href') || el.getAttribute('href');
      return src && !src.startsWith('data:') ? pathIn(src, ctx.file) : '';
    };
    const inline = (node) => {
      let h = '';
      for (const n of node.childNodes) {
        if (n.nodeType === 3) h += esc(n.textContent);
        else if (n.nodeType === 1) {
          const tag = n.localName.toLowerCase();
          if (tag === 'br') h += '<br>';
          else if (tag === 'img' || tag === 'image' || SKIP_TAGS.has(tag)) continue;
          else if (['em', 'i', 'strong', 'b'].includes(tag)) { const t = tag === 'b' ? 'strong' : tag === 'i' ? 'em' : tag; h += `<${t}>${inline(n)}</${t}>`; }
          else h += inline(n);
        }
      }
      return h;
    };
    const marks = (el) => { // section and page markers inside an element, in order
      const tocHere = (x) => x.id && toc.get(`${ctx.file}#${x.id}`);
      const found = [];
      for (const x of [el, ...el.getElementsByTagName('*')]) {
        const s = tocHere(x);
        if (s) found.push(['s', s]);
        const pg = pageMark(x);
        if (pg) found.push(['n', pg]);
      }
      return found;
    };
    const walk = (node) => {
      for (const n of node.childNodes) {
        if (n.nodeType === 3) { if (clean(n.textContent).length > 1) push({ tag: 'p', h: esc(clean(n.textContent)), t: clean(n.textContent) }); continue; }
        if (n.nodeType !== 1) continue;
        const tag = n.localName.toLowerCase();
        if (SKIP_TAGS.has(tag)) continue;
        if (tag === 'img' || tag === 'image') { const p = picPath(n); if (p) push({ pic: p }); continue; }
        if (BLOCKS.has(tag) && !n.querySelector('p, li, div, table')) {
          // Markers at the start of a block move the block with them; later ones count from the next block.
          const t = clean(n.textContent);
          const m = marks(n);
          const before = t.length < 30 ? m : m.filter((x) => x[0] === 's');
          before.forEach(([k, v]) => { if (k === 's') ctx.section = v; else ctx.page = v; });
          if (t) push({ tag, h: inline(n), t });
          for (const img of n.querySelectorAll('img, image')) { const p = picPath(img); if (p) push({ pic: p }); }
          m.forEach(([k, v]) => { if (k === 'n') ctx.page = v; });
          continue;
        }
        const s = n.id && toc.get(`${ctx.file}#${n.id}`);
        if (s) ctx.section = s;
        const pg = pageMark(n);
        if (pg) ctx.page = pg;
        walk(n);
      }
    };
    for (const [i, file] of spine.entries()) {
      say(`Reading ${title}: part ${i + 1} of ${spine.length}…`);
      const text = await read(file);
      if (!text) continue;
      ctx.file = file;
      if (toc.has(file)) ctx.section = toc.get(file);
      const doc = parse(text, 'application/xhtml+xml');
      if (doc.body) walk(doc.body);
      else if (doc.documentElement) walk(doc.documentElement);
    }

    // Group the blocks into pages: by printed page where the book has them, else into short sections.
    const paged = out.some((x) => x.n);
    const pages = [];
    let cur = null;
    for (const x of out) {
      const heading = /^h[1-4]$/.test(x.tag || '');
      const start = !cur || (paged ? x.n !== cur.n : (heading || x.s !== cur.s) && cur.len > 300 || cur.len > 2500);
      if (start) { cur = { n: paged ? x.n : '', s: x.s, parts: [], len: 0 }; pages.push(cur); }
      cur.parts.push(x);
      cur.len += x.t?.length || 0;
      if (heading && !cur.s) cur.s = x.t;
    }

    // Shrink and store each picture once; tiny ones (icons, dividers) are left out.
    const picIds = new Map();
    const wanted = [...new Set(out.filter((x) => x.pic).map((x) => x.pic))];
    for (const [i, path] of wanted.entries()) {
      if (i % 10 === 0) say(`Saving the pictures in ${title}: ${i + 1} of ${wanted.length}…`);
      const stored = await storeBookPic(read, path, `${id}:${i}`, PIC_MAX, 150);
      if (stored) picIds.set(path, stored);
    }
    const coverItem = Object.values(items).find((x) => /cover-image/.test(x.props))
      || items[tagged('meta').find((m) => m.getAttribute('name') === 'cover')?.getAttribute('content')];
    const cover = coverItem ? await storeBookPic(read, coverItem.href, `${id}:cover`, 600, 0) : null;

    const book = {
      id, title, author: tagged('creator').flatMap((c) => c.textContent.split(';')).map(clean).filter(Boolean).join(', '), file: fileName, added: Date.now(), cover,
      pages: pages.map((p) => ({
        n: p.n, s: p.s,
        h: p.parts.map((x) => {
          if (x.pic) return picIds.has(x.pic) ? `<img data-pic="${picIds.get(x.pic)}" alt="">` : '';
          if (/^h[1-6]$/.test(x.tag)) return `<h3>${x.h}</h3>`;
          if (x.tag === 'figcaption' || x.tag === 'caption') return `<p class="cap">${x.h}</p>`;
          if (x.tag === 'li') return `<p class="li">${x.h}</p>`;
          return `<p>${x.h}</p>`;
        }).join(''),
        t: p.parts.map((x) => x.t || '').join(' ').trim(),
      })).filter((p) => p.t || p.h.includes('data-pic')),
    };
    await db.put('shelf', book);
    shelfCache = null;
    return book;
  }

  async function storeBookPic(read, path, id, max, minSide) {
    const blob = await read(path, true);
    if (!blob || !blob.size) return null;
    const type = /\.png$/i.test(path) ? 'image/png' : /\.gif$/i.test(path) ? 'image/gif' : /\.webp$/i.test(path) ? 'image/webp' : /\.svg$/i.test(path) ? 'image/svg+xml' : 'image/jpeg';
    let out;
    if (type === 'image/svg+xml') out = blob.size < 300000 ? new Blob([blob], { type }) : null;
    else {
      try {
        const bmp = await createImageBitmap(new Blob([blob], { type }));
        if (Math.max(bmp.width, bmp.height) < minSide) { bmp.close(); return null; }
        const scale = Math.min(1, max / Math.max(bmp.width, bmp.height));
        const c = document.createElement('canvas');
        c.width = Math.round(bmp.width * scale);
        c.height = Math.round(bmp.height * scale);
        const g = c.getContext('2d');
        g.fillStyle = '#fff'; // transparent PNGs onto white, like a printed page
        g.fillRect(0, 0, c.width, c.height);
        g.drawImage(bmp, 0, 0, c.width, c.height);
        bmp.close();
        out = await new Promise((r) => c.toBlob(r, 'image/jpeg', 0.82));
      } catch { return null; }
    }
    if (!out) return null;
    await db.put('shelfPics', { id, blob: out });
    return id;
  }

  async function removeBook(id) {
    const book = await db.get('shelf', id);
    await tx(['shelf', 'shelfPics'], 'readwrite', (s, pics) => {
      s.delete(id);
      pics.delete(IDBKeyRange.bound(`${id}:`, `${id}:￿`));
    });
    shelfCache = null;
    return book;
  }

  async function picUrl(id) {
    const rec = id && await db.get('shelfPics', id);
    return rec ? urlFor(rec.blob) : '';
  }

  /* Matching: a small search engine (BM25) over every page of every book, built once per visit.
   * The question comes from the lesson or topic: its title, your notes, find titles and tags, and the
   * bold key terms on its textbook page. Phrases ("tambour beading") count extra when found whole. */
  const BOOK_STOP = new Set(('the and for with are was were this that from your you their they its can not but have has these those other such each than when where how what used use using one two may will made make also into more most some many much very just like only over any all our out about which who his her she him them then there here been being would could should does did get got way new see look looks lesson lessons week class notes note assignment project brief tutor page pages chapter part '
    + 'thing things want try tried keep good make making question ask mistake common practise practice next tip key point term').split(' '));
  const stem = (w) => (w.length > 4 && w.endsWith('s') && !w.endsWith('ss') ? w.slice(0, -1) : w);
  const bookWords = (s) => (String(s || '').toLowerCase().match(/[a-z][a-z'-]{2,}/g) || []).map((w) => stem(w.replace(/'s$|'/g, ''))).filter((w) => w.length > 2 && !BOOK_STOP.has(w));
  const BACK_MATTER = /^(index|contents|table of contents|acknowledg|bibliograph|notes|endnotes|further reading|picture credits|image credits|credits|copyright|about the author|also by|resources|suppliers|glossary of)/i;
  let shelfCache = null;
  async function shelfIndex() {
    if (shelfCache) return shelfCache;
    const books = (await db.all('shelf')).sort((a, b) => a.title.localeCompare(b.title));
    const docs = [];
    const df = new Map();
    for (const b of books) {
      b.pages.forEach((p, i) => {
        const digits = (p.t.match(/\d/g) || []).length;
        if (p.t.length < 120 || digits / p.t.length > 0.06 || BACK_MATTER.test(p.s || '')) return;
        const tf = new Map();
        const words = bookWords(p.t);
        words.forEach((w) => tf.set(w, (tf.get(w) || 0) + 1));
        tf.forEach((_, w) => df.set(w, (df.get(w) || 0) + 1));
        docs.push({ b, i, tf, len: words.length, low: p.t.toLowerCase() });
      });
    }
    const avg = docs.reduce((n, d) => n + d.len, 0) / (docs.length || 1);
    shelfCache = { books, docs, df, avg };
    return shelfCache;
  }

  // What to look for, from a lesson or topic: weighted words and whole phrases.
  function bookQuery(l) {
    const weights = new Map();
    const phrases = new Set();
    const add = (text, w) => bookWords(text).forEach((x) => weights.set(x, Math.max(weights.get(x) || 0, w)));
    const phrase = (text) => String(text || '').toLowerCase().split(/[:/,;()\n–—]| - /).map(clean)
      .forEach((p) => { const n = p.split(' ').length; if (n >= 2 && n <= 5 && bookWords(p).length >= 2) phrases.add(p); });
    add(l.title, 3); phrase(l.title);
    for (const e of l.entries || []) {
      add([e.text, e.title, e.caption, ...tagsOf(e), ...(e.pdfs || []).map((p) => p.name.replace(/\.pdf$/i, ''))].join(' '), 3);
      (e.text || '').split('\n').forEach(phrase);
    }
    for (const f of l.finds || []) {
      add([f.title, ...tagsOf(f)].join(' '), 2.5);
      add(f.raw, 1.5);
      phrase(f.title);
      tagsOf(f).forEach(phrase);
    }
    for (const t of l.techniques || []) if (TECH[t]) { add(TECH[t].name, 2); phrase(TECH[t].name); }
    for (const m of (l.textbook?.text || '').matchAll(/\*\*([^*]{3,60})\*\*/g)) { add(m[1], 1.5); phrase(m[1]); }
    return { weights, phrases: [...phrases] };
  }

  async function bookMatches(l, limit = 9) {
    const { docs, df, avg } = await shelfIndex();
    const q = bookQuery(l);
    if (!docs.length || !q.weights.size) return { hits: [], q };
    const N = docs.length;
    const idf = (w) => Math.log(1 + (N - (df.get(w) || 0) + 0.5) / ((df.get(w) || 0) + 0.5));
    const scored = [];
    for (const d of docs) {
      let s = 0;
      const found = [];
      q.weights.forEach((w, word) => {
        const f = d.tf.get(word);
        if (!f) return;
        s += w * idf(word) * (f * 2.2) / (f + 1.2 * (0.25 + 0.75 * d.len / avg));
        found.push(word);
      });
      if (!found.length) continue;
      const phrasesHere = q.phrases.filter((p) => d.low.includes(p));
      s += phrasesHere.length * 8;
      if (found.length < 2 && !phrasesHere.length) s *= 0.5; // one stray word isn't much of a match
      // The rarer words are the telling ones: only those get marked on the page.
      scored.push({ d, s, found, phrasesHere, rare: found.filter((w) => idf(w) > 2.5) });
    }
    // A skill's name is short, so one shared word (the "French" in a French dart) isn't enough: a page
    // needs the whole name ("French seam") side by side, its one main word, or two of its rarer words.
    if (l.skill) {
      const head = bookWords(String(l.title).split(/[,(]/)[0]).filter((w) => !['basic', 'simple'].includes(w));
      for (let k = scored.length - 1; k >= 0; k--) {
        const x = scored[k];
        const ok = x.phrasesHere.length || (head.length === 1 && x.found.includes(head[0])) || x.rare.length >= 2;
        if (!ok) scored.splice(k, 1);
      }
    }
    scored.sort((a, b) => b.s - a.s);
    const top = scored[0]?.s || 0;
    const perBook = new Map();
    const hits = [];
    for (const x of scored) {
      if (x.s < Math.max(6, top * 0.35) || hits.length >= limit) break;
      const n = perBook.get(x.d.b.id) || 0;
      if (n >= 4) continue; // room for other books
      perBook.set(x.d.b.id, n + 1);
      hits.push(x);
    }
    return { hits, q };
  }

  const markWords = (text, words) => {
    let h = esc(text);
    const list = [...new Set(words)].filter(Boolean).sort((a, b) => b.length - a.length).map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
    if (list.length) h = h.replace(new RegExp(`\\b(${list.join('|')})(?:e?s)?\\b`, 'gi'), '<mark>$&</mark>');
    return h;
  };
  const pageLabel = (book, p) => (p.n ? `p. ${p.n}` : `section ${book.pages.indexOf(p) + 1}`);
  const shortTitle = (t) => t.replace(/^The /, '').replace(/:.*$/, '').replace(/ The How and Why.*$/, '');

  // The "From your books" panel for a lesson or topic.
  async function booksPanelHtml(l) {
    const what = l.skill ? 'skill' : l.topic ? 'topic' : 'lesson';
    const { books } = await shelfIndex();
    if (!books.length) return `<div class="empty"><p>No books added yet.</p><p>Add your fashion EPUBs in <a href="#/settings">Settings</a> and the pages that match this ${what} will show here, with their pictures.</p></div>`;
    const { hits, q } = await bookMatches(l);
    if (!hits.length) return `<div class="empty"><p>Nothing in your ${books.length} book${books.length > 1 ? 's' : ''} matches this ${what} yet.</p>${l.skill ? '' : '<p>Add notes or research finds (a technique, a fabric, a name) and matching pages will appear.</p>'}</div>`;
    const words = encodeURIComponent([...new Set(hits.flatMap((x) => [...x.phrasesHere, ...x.rare]))].slice(0, 30).join('|'));
    const cards = await Promise.all(hits.map(async (x) => {
      const p = x.d.b.pages[x.d.i];
      // The page's biggest picture, else one from the next pages in the same section, else the book's cover.
      const picsOn = (pg) => [...pg.h.matchAll(/data-pic="([^"]+)"/g)].map((m) => m[1]).slice(0, 6);
      let ids = picsOn(p);
      for (let j = x.d.i + 1; !ids.length && j < Math.min(x.d.b.pages.length, x.d.i + 3); j++) {
        if (x.d.b.pages[j].s === p.s) ids = picsOn(x.d.b.pages[j]);
      }
      const recs = (await Promise.all(ids.map((id) => db.get('shelfPics', id)))).filter(Boolean);
      const best = recs.sort((m, n) => n.blob.size - m.blob.size)[0];
      const src = best ? urlFor(best.blob) : await picUrl(x.d.b.cover);
      // Under the picture: its caption from the book, and the words that matched, instead of a block of text.
      const cap = best ? x.d.b.pages.slice(x.d.i, x.d.i + 3).flatMap(pagePics).find((pp) => pp.id === best.id)?.cap || '' : '';
      const chips = [...new Set([...x.phrasesHere, ...x.rare])].slice(0, 4);
      return `<a class="book-hit" href="#/read/${x.d.b.id}/${x.d.i}?q=${words}">
        <span class="book-hit-pic${best ? '' : ' is-cover'}">${src ? `<img src="${src}" alt="">` : ''}</span>
        <span class="book-hit-text">
          <span class="small muted">${esc(shortTitle(x.d.b.title))} · ${esc(pageLabel(x.d.b, p))}</span>
          ${p.s ? `<strong>${esc(p.s)}</strong>` : ''}
          ${cap ? `<span class="small book-hit-cap">${esc(cap)}</span>` : ''}
          ${chips.length ? `<span class="book-hit-chips">${chips.map((c) => `<span class="chip">${esc(c)}</span>`).join('')}</span>` : ''}
        </span></a>`;
    }));
    return `<p class="small muted">Pages in your books that match this ${what}, best first. Tap one to read it.</p>
      <div class="book-hits">${cards.join('')}</div>
      <p class="small muted">Matched on: ${esc([...q.weights.keys()].slice(0, 12).join(', '))}${q.weights.size > 12 ? '…' : ''}</p>`;
  }

  // One page of a book, pictures first: the page's pictures, then (if made) its picture cards,
  // then the text folded away. ← → (or the buttons) turn pages.
  async function viewRead(bookId, index, query) {
    const book = await db.get('shelf', bookId);
    if (!book) return notFound('Book');
    const i = Math.max(0, Math.min(book.pages.length - 1, Number(index)));
    const qs = new URLSearchParams(query || '');
    const words = (qs.get('q') || '').split('|').filter(Boolean);
    const p = book.pages[i];
    const keep = query ? `?${query}` : '';
    const where = `${shortTitle(book.title)}, ${pageLabel(book, p)}`;
    const pics = (await Promise.all(pagePics(p).map(async (x) => ({ ...x, src: await picUrl(x.id) })))).filter((x) => x.src);
    // The text without its pictures and captions (they're shown above), with matched words marked.
    let text = p.h.replace(/<img data-pic="[^"]+" alt="">/g, '').replace(/<p class="cap">[\s\S]*?<\/p>/g, '');
    if (words.length) text = text.split(/(<[^>]+>)/).map((part) => (part.startsWith('<') ? part : markWords(new DOMParser().parseFromString(part, 'text/html').body.textContent, words))).join('');
    const turn = `<div class="row spread book-turn">
        ${i > 0 ? `<a class="btn" href="#/read/${book.id}/${i - 1}${keep}">← Page before</a>` : '<span></span>'}
        ${i < book.pages.length - 1 ? `<a class="btn" href="#/read/${book.id}/${i + 1}${keep}">Next page →</a>` : ''}
      </div>`;
    let making = false;
    let err = '';
    const canExplain = p.t.length > 200 || pics.length;
    const explainHtml = async () => {
      if (making) return `<div class="vs-deck">${'<div class="vs-card vs-ghost"></div>'.repeat(3)}</div><p class="muted small">Turning this page into picture cards… this takes a minute.</p>`;
      const e = err ? `<p class="small error">${err}</p>` : '';
      if (p.vx) return `${e}<h2>This page in pictures</h2>${await pictureCardsHtml(p.vx)}
        <p class="small muted">Made by AI from this page: check anything important. ${getKey() ? '<button type="button" class="link small" id="explain">Make it again</button>' : ''}</p>`;
      if (!canExplain) return e;
      return `${e}<p>${getKey() ? '<button type="button" class="primary" id="explain">Explain this page in pictures</button>' : `<span class="small muted">Add your OpenAI key in <a href="#/settings">Settings</a> to have this page explained in pictures.</span>`}</p>`;
    };
    const paint = async () => {
      app.innerHTML = `
        <p class="small"><a href="#" id="read-back">← Back</a></p>
        <p class="small muted">${esc(book.title)}${book.author ? ` · ${esc(book.author)}` : ''}</p>
        <h1>${esc(p.s || book.title)}</h1>
        <p class="muted">${esc(pageLabel(book, p))}${p.n ? ' in the printed book' : ''}</p>
        ${turn}
        ${pics.length ? `<div class="book-gallery">${pics.map((x) => `<figure><button type="button" class="book-pic"><img src="${x.src}" alt="${esc(x.cap || `Picture from ${where}`)}"></button>${x.cap ? `<figcaption>${esc(x.cap)}</figcaption>` : ''}</figure>`).join('')}</div>` : ''}
        <div id="page-vs">${await explainHtml()}</div>
        <details class="book-text"${pics.length || p.vx ? '' : ' open'}><summary>Read the page's text</summary><article class="book-page">${text}</article></details>
        ${turn}
        <p class="small muted">From your own copy of the book, kept in this browser only.</p>`;
      // Turning pages replaces this page in the history, so Back still goes straight back to the lesson.
      $$('.book-turn a').forEach((a) => { a.onclick = (e) => { e.preventDefault(); location.replace(a.getAttribute('href')); }; });
      $('#read-back').onclick = (e) => { e.preventDefault(); history.length > 1 ? history.back() : (location.hash = '#/course'); };
      $$('.book-pic img').forEach((img) => { img.parentElement.onclick = () => openLightbox(img.src, img.alt); });
      wirePictureCards();
      if ($('#explain')) $('#explain').onclick = async () => {
        making = true;
        err = '';
        $('#page-vs').innerHTML = await explainHtml();
        try {
          p.vx = await makePictureCards({ title: `${p.s || book.title} (${where})`, material: p.t,
            bookPics: pagePics(p).map((x) => ({ pic: x.id, book: book.id, page: i, where, cap: x.cap })) });
          await db.put('shelf', book); // kept with the book, so it's there next time
        } catch (e) {
          err = askError(e).replace("That question didn't go through", 'The picture cards didn\'t get made');
        }
        making = false;
        if (location.hash.startsWith(`#/read/${book.id}/${i}`)) paint();
      };
    };
    await paint();
    const onKey = (e) => {
      if (e.target.closest?.('input, textarea')) return;
      if (e.key === 'ArrowLeft' && i > 0) location.replace(`#/read/${book.id}/${i - 1}${keep}`);
      if (e.key === 'ArrowRight' && i < book.pages.length - 1) location.replace(`#/read/${book.id}/${i + 1}${keep}`);
    };
    document.addEventListener('keydown', onKey);
    cleanups.push(() => document.removeEventListener('keydown', onKey));
  }

  // Settings: the books you've added, and adding more.
  async function shelfSettingsHtml() {
    const books = (await db.all('shelf')).sort((a, b) => a.title.localeCompare(b.title));
    const local = await localShelf();
    const missing = local.filter((f) => !books.some((b) => b.file === f));
    const rows = await Promise.all(books.map(async (b) => `<li class="shelf-book">
        <span class="shelf-cover">${b.cover ? `<img src="${await picUrl(b.cover)}" alt="">` : ''}</span>
        <span><strong>${esc(b.title)}</strong><br><span class="small muted">${esc(b.author)}${b.author ? ' · ' : ''}${b.pages.length} pages</span></span>
        <button type="button" class="link small" data-unshelve="${b.id}">Remove</button></li>`));
    return `
      <h2>Your books</h2>
      <p class="small muted">Add your fashion EPUBs and every lesson and research topic shows the pages that match it, with their pictures. The books are read and kept in this browser only, never uploaded. Each device needs them added once. Big books take a minute or two.</p>
      ${rows.length ? `<ul class="shelf">${rows.join('')}</ul>` : '<p class="muted small">No books yet.</p>'}
      <div class="row">
        <label class="btn">Add EPUB books…<input type="file" accept=".epub,application/epub+zip" multiple id="shelf-files" hidden></label>
        ${missing.length ? `<button type="button" class="primary" id="shelf-local">Add the ${missing.length} book${missing.length > 1 ? 's' : ''} from the books folder</button>` : ''}
      </div>
      <p class="small" id="shelf-note" role="status"></p>`;
  }
  // On your Mac, books/shelf.json lists the EPUBs in the books folder (not on the website).
  async function localShelf() {
    try { const r = await fetch('books/shelf.json', { cache: 'no-store' }); return r.ok ? await r.json() : []; } catch { return []; }
  }
  function wireShelfSettings() {
    const note = (t) => { const n = $('#shelf-note'); if (n) n.textContent = t; };
    const addAll = async (list) => {
      navigator.storage?.persist?.().catch(() => {});
      let done = 0;
      for (const { name, get } of list) {
        try {
          const blob = await get();
          await addBook(blob, name, note);
          done++;
        } catch (err) {
          alert(`Couldn't add "${name}": ${err.message || err}`);
        }
      }
      await render();
      note(done ? `Added ${done} book${done > 1 ? 's' : ''}.` : '');
    };
    $('#shelf-files').onchange = (e) => {
      const files = [...e.target.files];
      e.target.value = '';
      addAll(files.map((f) => ({ name: f.name, get: async () => f })));
    };
    if ($('#shelf-local')) $('#shelf-local').onclick = async () => {
      const books = await db.all('shelf');
      const files = (await localShelf()).filter((f) => !books.some((b) => b.file === f));
      addAll(files.map((f) => ({ name: f, get: async () => { const r = await fetch(`books/${encodeURIComponent(f)}`); if (!r.ok) throw new Error('not found in the books folder'); return r.blob(); } })));
    };
    $$('[data-unshelve]').forEach((b) => { b.onclick = async () => {
      if (!confirm('Remove this book from the app? (Your own EPUB file stays where it is.)')) return;
      await removeBook(b.dataset.unshelve);
      render();
    }; });
  }

  /* ---------- Picture summaries ----------
   * For learning from pictures, not paragraphs. OpenAI gets the material (a lesson, or one book page)
   * plus every picture it could use: your own lesson photos, pictures from the matching pages of
   * your books (it sees them), and the app's own step diagrams. It sends back 4–8 cards, each one
   * picture with a single short line. When no picture shows a point, it asks for a simple diagram
   * the app draws itself (steps, correct vs mistake, parts of a thing, a tool kit).
   *   { cards: [{ title, caption, visual }], refs: { B1: { pic, book, page, where, cap } }, written, stamp }
   */
  const VISUAL_SYSTEM = `You make picture summaries for a fashion design student who finds it very hard to learn from text and learns from pictures. Turn the material into a short deck of picture cards.

Reply with JSON only:
{"cards":[{"title":"","caption":"","visual":{}}]}

Rules:
- 4 to 8 cards, in learning order: what it is, what you need, how it's done, what goes wrong, where it's used. Skip any that the material doesn't cover.
- "title": at most 5 words. "caption": one sentence, at most 18 words, everyday words, with the proper term once.
- Each card has exactly one "visual", one of:
  {"type":"book","id":"B3"}  a book picture from the list. You can see them: use one only if it really shows the card's point.
  {"type":"photo","n":2}  one of the student's own photos
  {"type":"technique","id":"french-seam","step":2}  a step diagram from the app's library, only if listed and an exact match
  {"type":"flow","steps":["","",""]}  2 to 5 steps in order, each at most 4 words
  {"type":"compare","good":"","bad":""}  the correct way vs a common mistake, each at most 8 words
  {"type":"parts","name":"","parts":["",""]}  a thing and its 2 to 6 parts, each at most 3 words
  {"type":"kit","items":["",""]}  2 to 8 tools or materials, each at most 3 words
- Use real pictures first: book pictures and the student's photos wherever one fits. Use each picture once at most. Use the drawn types only when no picture shows the point.
- Stay accurate and stick to the material. Don't invent class details. British English.`;

  // The pictures on a book page, each with the caption printed under it (if the book has one).
  function pagePics(p) {
    const out = [];
    for (const part of p.h.split(/(?=<img data-pic=)/)) {
      const id = (part.match(/^<img data-pic="([^"]+)"/) || [])[1];
      if (!id) continue;
      const cap = (part.match(/<p class="cap">([\s\S]*?)<\/p>/) || [])[1] || '';
      out.push({ id, cap: clean(new DOMParser().parseFromString(cap, 'text/html').body.textContent) });
    }
    return out;
  }

  // The diagrams the app already has, as a list OpenAI can choose from.
  const techniqueCatalogue = () => Object.entries(LESSONS).flatMap(([id, les]) => (les.steps || [])
    .map((s, i) => `${id} step ${i + 1}: ${s.caption.replace(/\s+/g, ' ').slice(0, 140)}`)).join('\n');

  // Ask for the cards. bookPics: [{ pic, book, page, where, cap }]; photos: blobs.
  async function makePictureCards({ title, material, photos = [], bookPics = [] }) {
    const content = [];
    for (const [i, b] of photos.slice(0, 8).entries()) {
      content.push({ type: 'text', text: `Photo ${i + 1} (the student's own):` });
      content.push({ type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: (await thumbOf(b)).split(',')[1] } });
    }
    const refs = {};
    for (const [i, x] of bookPics.slice(0, 14).entries()) {
      const rec = await db.get('shelfPics', x.pic);
      if (!rec) continue;
      const id = `B${i + 1}`;
      refs[id] = x;
      content.push({ type: 'text', text: `${id}: from ${x.where}${x.cap ? `. Caption in the book: "${x.cap}"` : ''}` });
      content.push({ type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: (await thumbOf(rec.blob)).split(',')[1] } });
    }
    content.push({ type: 'text', text: `The app's step diagrams you can use:\n${techniqueCatalogue()}\n\nTopic: ${title}\n\nThe material:\n"""\n${material.slice(0, 30000)}\n"""\n\nMake the picture cards.` });
    const text = await aiStream({ system: VISUAL_SYSTEM, messages: [{ role: 'user', content }], maxTokens: 6000, json: true });
    let cards;
    try { cards = JSON.parse(text).cards; } catch { throw new Error("OpenAI's reply wasn't in the expected shape. Try again"); }
    if (!Array.isArray(cards) || !cards.length) throw new Error('OpenAI sent back no cards. Try again');
    // Keep only visuals that point at something real.
    const used = new Set();
    cards = cards.slice(0, 8).map((c) => {
      const v = c.visual || {};
      let ok = false;
      if (v.type === 'book') ok = !!refs[v.id] && !used.has(v.id);
      else if (v.type === 'photo') ok = Number.isInteger(v.n) && v.n >= 1 && v.n <= Math.min(8, photos.length) && !used.has(`p${v.n}`);
      else if (v.type === 'technique') ok = !!LESSONS[v.id]?.steps?.[v.step - 1];
      else if (v.type === 'flow') ok = Array.isArray(v.steps) && v.steps.length >= 2;
      else if (v.type === 'compare') ok = !!(v.good && v.bad);
      else if (v.type === 'parts') ok = Array.isArray(v.parts) && v.parts.length >= 2;
      else if (v.type === 'kit') ok = Array.isArray(v.items) && v.items.length >= 1;
      if (ok && v.type === 'book') used.add(v.id);
      if (ok && v.type === 'photo') used.add(`p${v.n}`);
      return { title: String(c.title || '').slice(0, 60), caption: String(c.caption || '').slice(0, 200), visual: ok ? v : null };
    }).filter((c) => c.visual); // a card without its picture isn't worth showing
    if (!cards.length) throw new Error('OpenAI picked no usable pictures. Try again');
    return { cards, refs, written: Date.now() };
  }

  // One card's picture or diagram, as HTML.
  async function visualHtml(v, refs, photos) {
    if (!v) return '';
    const t = (s) => esc(String(s || ''));
    if (v.type === 'book') {
      const r = refs[v.id];
      const src = await picUrl(r.pic);
      if (!src) return `<div class="vs-missing small muted">That book's picture isn't in this browser. Add the book in Settings.</div>`;
      return `<button type="button" class="vs-pic" data-big="${src}"><img src="${src}" alt="${t(r.cap || `Picture from ${r.where}`)}"></button>
        <a class="vs-source small" href="#/read/${r.book}/${r.page}">${t(r.where)} →</a>`;
    }
    if (v.type === 'photo') {
      const b = photos[v.n - 1];
      if (!b) return '';
      const src = urlFor(b);
      return `<button type="button" class="vs-pic" data-big="${src}"><img src="${src}" alt="Your photo ${v.n}"></button><span class="vs-source small muted">Your photo ${v.n}</span>`;
    }
    return drawnHtml(v);
  }
  // The diagrams the app draws itself: a library step diagram, steps, correct vs mistake, parts, kit.
  function drawnHtml(v) {
    const t = (s) => esc(String(s || ''));
    if (v.type === 'technique') {
      const s = LESSONS[v.id].steps[v.step - 1];
      return `<div class="vs-dg">${s.svg}</div><a class="vs-source small" href="#/technique/${v.id}">${t(TECH[v.id]?.name || v.id)}, step ${v.step} →</a>`;
    }
    if (v.type === 'flow') return `<ol class="vs-flow">${v.steps.slice(0, 5).map((s) => `<li>${t(s)}</li>`).join('')}</ol>`;
    if (v.type === 'compare') return `<div class="vs-compare"><div class="vs-good"><span>✓ Correct</span>${t(v.good)}</div><div class="vs-bad"><span>✕ Mistake</span>${t(v.bad)}</div></div>`;
    if (v.type === 'parts') return `<div class="vs-parts"><div class="vs-parts-name">${t(v.name)}</div><ul>${v.parts.slice(0, 6).map((p) => `<li>${t(p)}</li>`).join('')}</ul></div>`;
    if (v.type === 'kit') return `<ul class="vs-kit">${v.items.slice(0, 8).map((p) => `<li>${t(p)}</li>`).join('')}</ul>`;
    return '';
  }

  async function pictureCardsHtml(vs, photos = []) {
    const cards = await Promise.all(vs.cards.map(async (c, i) => `<figure class="vs-card">
        <div class="vs-visual">${await visualHtml(c.visual, vs.refs || {}, photos)}</div>
        <figcaption><span class="vs-n">${i + 1}</span><strong>${esc(c.title)}</strong><span>${esc(c.caption)}</span></figcaption>
      </figure>`));
    return `<div class="vs-deck">${cards.join('')}</div>`;
  }
  function wirePictureCards() {
    $$('.vs-pic').forEach((b) => { b.onclick = () => openLightbox(b.dataset.big, b.querySelector('img').alt); });
  }

  // Pictures from the pages of your books that match a lesson (up to 3 per page), for its textbook page.
  async function lessonBookPics(l) {
    const { hits } = await bookMatches(l);
    const out = [];
    for (const x of hits.slice(0, 7)) {
      const p = x.d.b.pages[x.d.i];
      const where = `${shortTitle(x.d.b.title)}, ${pageLabel(x.d.b, p)}${p.s ? ` (${p.s})` : ''}`;
      for (const pic of pagePics(p).slice(0, 3)) out.push({ pic: pic.id, book: x.d.b.id, page: x.d.i, where, cap: pic.cap });
    }
    return out;
  }

  /* ---------- Ideas (casual: reference photos in, OpenAI's thoughts out) ---------- */

  const IDEA_SYSTEM = `You are a friendly, experienced sewist and patternmaker chatting with someone who is learning garment construction.
They share reference photos of something they'd like to make. Reply casually and helpfully: what the garment is, the key construction details you can see (seams, closures, darts, finishes), suitable fabrics, roughly how hard it is, and a sensible way to start (pattern ideas, what to practise first).
Keep it conversational and reasonably short; use a few short headings or bullets only when they help. If something can't be seen in the photo, say so rather than guessing.`;

  /* ---------- AI (OpenAI) ----------
   * Every AI feature (step questions, Ideas, Course textbook pages, research finds) goes through
   * aiStream(). Messages are { role, content: string | blocks }, with text,
   * base64 image blocks (the shape saved ideas use) and base64 PDF blocks
   * ({ type: 'file', name, data }), converted by toOpenAI().
   * The key stays in this browser and is sent only to OpenAI.
   */
  const store = {
    get: (k, d = '') => { try { return localStorage.getItem(k) ?? d; } catch { return d; } },
    set: (k, v) => { try { v ? localStorage.setItem(k, v) : localStorage.removeItem(k); } catch { /* private mode */ } },
  };
  const OPENAI_DEFAULT_MODEL = 'gpt-6-sol';
  /* The key is shared with your other apps: on the website they all live at the same address,
   * so a key saved in any of them works here too. Language and Dream Journal save it in quote
   * marks ("sk-…"), this app without, so read both, and save in the format already there. */
  const getKey = () => {
    const raw = store.get('openaiKey').trim();
    if (raw.startsWith('"')) { try { return String(JSON.parse(raw)).trim(); } catch { /* use as it is */ } }
    return raw;
  };
  const setKey = (key) => {
    if (!key) return store.set('openaiKey', '');
    const quoted = store.get('openaiKey').trim().startsWith('"');
    store.set('openaiKey', quoted ? JSON.stringify(key) : key);
  };
  const OPENAI_BACKUP_MODEL = 'gpt-6.1-sol'; // same price; tried if the key can't use the others
  // "GPT-6 Sol" -> "gpt-6-sol", so a display name typed in Settings still works.
  const modelId = (name) => name.trim().toLowerCase().replace(/\s+/g, '-');
  const openaiModel = () => modelId(store.get('openaiModel')) || OPENAI_DEFAULT_MODEL;

  // Stored message -> OpenAI Chat Completions message.
  function toOpenAI({ role, content }) {
    if (typeof content === 'string') return { role, content };
    if (role === 'assistant') return { role, content: replyText(content) };
    return { role, content: content.flatMap((b) => {
      if (b.type === 'text') return [{ type: 'text', text: b.text }];
      if (b.type === 'image') return [{ type: 'image_url', image_url: { url: `data:${b.source.media_type};base64,${b.source.data}` } }];
      if (b.type === 'file') return [{ type: 'file', file: { filename: b.name, file_data: `data:application/pdf;base64,${b.data}` } }];
      return [];
    }) };
  }

  // One OpenAI request. If the key can't use a model, try the next one, and remember the one that works.
  async function openaiPost(path, body) {
    const key = getKey();
    if (!key) throw new Error('Add your OpenAI API key in Settings first.');
    const request = (model) => fetch(`https://api.openai.com/v1/${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${key}` },
      body: JSON.stringify({ model, ...body }),
    });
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
    return res;
  }

  // Stream a reply; onText gets the text so far. Returns the full text.
  async function aiStream({ system, messages, maxTokens = 16000, onText = () => {}, json = false }) {
    const res = await openaiPost('chat/completions', {
      stream: true,
      max_completion_tokens: maxTokens,
      ...(json ? { response_format: { type: 'json_object' } } : {}),
      messages: [{ role: 'system', content: system }, ...messages.map(toOpenAI)],
    });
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
  async function askIdea(idea, onText) {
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
    `<p class="small muted">To get replies, add your OpenAI API key in <a href="#/settings">Settings</a>.</p>`);

  async function viewSettings() {
    app.innerHTML = `
      <h1>Settings</h1>
      <h2>AI assistant</h2>
      <p class="small muted">Answers step questions, chats about Ideas, writes Course textbook pages and files your research finds. Your key is stored only in this browser and sent only to OpenAI. Each answer costs a little.</p>
      <h3>OpenAI API key</h3>
      <p class="small muted">Get one at platform.openai.com/api-keys.</p>
      <div class="row settings-key">
        <input id="key-openai" type="password" placeholder="${getKey() ? `Saved (ends in …${esc(getKey().slice(-4))})` : 'sk-…'}" autocomplete="off" aria-label="OpenAI API key">
        ${getKey() ? '<button type="button" class="danger" id="key-clear">Remove</button>' : ''}
      </div>
      <p class="small muted">${getKey() ? 'To replace it, paste a new key and save.' : 'No key saved yet.'}</p>
      <label for="openai-model">OpenAI model</label>
      <input id="openai-model" type="text" value="${esc(openaiModel())}" placeholder="${OPENAI_DEFAULT_MODEL}" style="max-width:260px" autocomplete="off">
      <p class="small muted">Leave as it is unless OpenAI renames its models. It needs to be one that can read photos and PDFs, for Ideas and Course.</p>
      <div class="row" style="margin-top:12px">
        <button type="button" class="primary" id="ai-save">Save</button>
        <span class="saved-note" id="ai-note" role="status"></span>
      </div>
      ${await shelfSettingsHtml()}
      <h2>Backup</h2>
      <p class="muted small">Everything lives only in this browser, on this device. Export a backup now and then. It covers your garments, course lessons and card notes (not Ideas, Inspo or the textbook). It's also how you move them to another device.</p>
      <div class="row">
        <button id="export">Export backup</button>
        <button id="import">Import backup</button>
        <input id="import-file" type="file" accept="application/json,.json" hidden>
      </div>`;
    wireShelfSettings();
    $('#export').onclick = exportBackup;
    $('#import').onclick = () => $('#import-file').click();
    $('#import-file').onchange = (e) => importBackup(e.target.files[0]);
    $('#ai-save').onclick = () => {
      // An empty box means "keep the saved key"; Remove clears it.
      const key = $('#key-openai').value.trim();
      if (key) setKey(key);
      const m = modelId($('#openai-model').value);
      store.set('openaiModel', m && m !== OPENAI_DEFAULT_MODEL ? m : '');
      render().then(() => { const n = $('#ai-note'); if (n) n.textContent = 'Saved'; });
    };
    const clear = $('#key-clear');
    if (clear) clear.onclick = () => { setKey(''); render(); };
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
        const content = await askIdea(idea, (t) => { $('#pending').innerHTML = `<div class="bubble">${fmt(t)}</div>`; });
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
        entries: await Promise.all(l.entries.map(async ({ blob, photos, pdfs, ...e }) => ({ ...e,
          ...(blob ? { data: await blobToDataUrl(blob) } : {}),
          ...(photos ? { photos: await Promise.all(photos.map(blobToDataUrl)) } : {}),
          ...(pdfs ? { pdfs: await Promise.all(pdfs.map(async (p) => ({ name: p.name, data: await blobToDataUrl(p.blob) }))) } : {}) }))),
        // Files attached to research finds (pictures, videos, PDFs, EPUBs).
        finds: await Promise.all(l.finds.map(async ({ files, ...f }) => (files ? { ...f,
          files: await Promise.all(files.map(async ({ blob, ...x }) => ({ ...x, data: await blobToDataUrl(blob) }))) } : f))) }))) };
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
      if (!confirm(`Import ${backup.garments.length} garment(s) and ${(backup.lessons || []).length} lesson(s) and research topic(s)? Items already here with the same id will be replaced; nothing else is removed.`)) return;
      const photos = (backup.photos || []).map((p) => ({ id: p.id, garmentId: p.garmentId, blob: dataUrlToBlob(p.data) }));
      const lessons = (backup.lessons || []).map((l) => ({ ...l,
        entries: (l.entries || []).map(({ data, photos, pdfs, ...e }) => ({ ...e,
          ...(data ? { blob: dataUrlToBlob(data) } : {}),
          ...(photos ? { photos: photos.map(dataUrlToBlob) } : {}),
          ...(pdfs ? { pdfs: pdfs.map((p) => ({ name: p.name, blob: dataUrlToBlob(p.data) })) } : {}) })),
        finds: (l.finds || []).map(({ files, ...f }) => (files ? { ...f,
          files: files.map(({ data, ...x }) => ({ ...x, blob: dataUrlToBlob(data) })) } : f)) }));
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
