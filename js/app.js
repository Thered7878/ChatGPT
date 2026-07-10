import * as store from './store.js';
import { SIZE_GROUPS, ALL_SIZES, sizeById, DEFAULT_SIZE_IDS } from './sizes.js';
import { generateVariations, styleFromSpec, TEMPLATES } from './variations.js';
import { renderCreative, loadImage } from './render.js';
import { exportPNG, exportAllPNG, exportDynamicHTML } from './export.js';

// ---------- shared UI state ----------
const ui = {
  tab: 'brand',
  studio: {
    variations: [],
    selected: null, // resolved style object
    sizeIds: new Set(DEFAULT_SIZE_IDS),
    name: '',
    month: currentMonth(),
    dynamic: false,
  },
  logoImg: null,
};

function currentMonth() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

function toast(msg) {
  const t = document.getElementById('toast');
  t.textContent = msg;
  t.hidden = false;
  clearTimeout(toast._t);
  toast._t = setTimeout(() => (t.hidden = true), 2200);
}

// ---------- logo image cache for the active client ----------
async function refreshLogo() {
  const brand = store.getActiveClient().brand;
  ui.logoImg = await loadImage(brand.logoDataUrl);
}

function drawInto(canvas, size, style) {
  const maxW = size.previewW || 300;
  const scale = Math.min(1, maxW / size.w);
  canvas.width = size.w;
  canvas.height = size.h;
  canvas.style.width = size.w * scale + 'px';
  canvas.style.height = size.h * scale + 'px';
  renderCreative(canvas.getContext('2d'), size, style, ui.logoImg);
}

// ---------- sidebar ----------
function renderSidebar() {
  const list = document.getElementById('clientList');
  const active = store.getActiveClient();
  list.innerHTML = '';
  for (const c of store.getClients()) {
    const li = document.createElement('li');
    li.className = c.id === active.id ? 'active' : '';
    li.innerHTML = `<span class="name">${esc(c.name)}</span><span class="del" title="מחק">🗑</span>`;
    li.querySelector('.name').onclick = () => { store.setActiveClient(c.id); applyTab(); };
    li.querySelector('.del').onclick = (e) => {
      e.stopPropagation();
      if (store.getClients().length <= 1) return toast('חייב להישאר לפחות לקוח אחד');
      if (confirm(`למחוק את "${c.name}" וכל הגרסאות שלו?`)) { store.deleteClient(c.id); applyTab(); }
    };
    li.querySelector('.name').ondblclick = () => {
      const name = prompt('שם הלקוח:', c.name);
      if (name) store.renameClient(c.id, name);
    };
    list.appendChild(li);
  }
  document.getElementById('activeClientBadge').textContent = 'לקוח: ' + active.name;
}

// ---------- BRAND KIT view ----------
function renderBrand() {
  const brand = store.getActiveClient().brand;
  const el = document.getElementById('view-brand');
  el.innerHTML = `
    <div class="brand-grid">
      <div class="card">
        <div class="section-title">לוגו</div>
        <div id="logoDrop" class="logo-drop">
          ${brand.logoDataUrl ? `<img src="${brand.logoDataUrl}">` : '<div class="ph">לחצו להעלאת לוגו<br>(PNG שקוף מומלץ)</div>'}
        </div>
        <input id="logoFile" type="file" accept="image/*" hidden>
        ${brand.logoDataUrl ? '<button id="removeLogo" class="ghost" style="margin-top:10px">הסר לוגו</button>' : ''}
      </div>

      <div class="card">
        <div class="section-title">זהות המותג</div>
        <div class="grid2">
          <label class="field">שם המותג
            <input id="f_brandName" type="text" value="${escAttr(brand.brandName)}">
          </label>
          <label class="field">תחום / קטגוריה
            <input id="f_industry" type="text" value="${escAttr(brand.industry)}" placeholder="לדוגמה: אופנה, נדל״ן">
          </label>
          <label class="field" style="grid-column:1/-1">סלוגן
            <input id="f_slogan" type="text" value="${escAttr(brand.slogan)}">
          </label>
          <label class="field">טקסט כפתור (CTA)
            <input id="f_cta" type="text" value="${escAttr(brand.cta)}">
          </label>
          <label class="field">פונט
            <select id="f_font">
              ${['Heebo', 'Assistant', 'Rubik'].map((f) => `<option ${brand.font === f ? 'selected' : ''}>${f}</option>`).join('')}
            </select>
          </label>
        </div>

        <div class="section-title" style="margin-top:18px">צבעי מותג</div>
        <div class="swatches">
          ${colorField('primary', 'ראשי', brand.colors.primary)}
          ${colorField('secondary', 'משני', brand.colors.secondary)}
          ${colorField('accent', 'הדגשה', brand.colors.accent)}
          ${colorField('dark', 'כהה', brand.colors.dark)}
          ${colorField('light', 'בהיר', brand.colors.light)}
        </div>
      </div>
    </div>
    <p class="hint" style="margin-top:16px">כל שינוי נשמר אוטומטית ומעדכן את כל הקריאייטיבים והווריאציות בסטודיו.</p>
  `;

  // logo upload
  const drop = el.querySelector('#logoDrop');
  const file = el.querySelector('#logoFile');
  drop.onclick = () => file.click();
  drop.ondragover = (e) => { e.preventDefault(); drop.style.borderColor = 'var(--accent)'; };
  drop.ondragleave = () => { drop.style.borderColor = ''; };
  drop.ondrop = (e) => { e.preventDefault(); drop.style.borderColor = ''; if (e.dataTransfer.files[0]) handleLogo(e.dataTransfer.files[0]); };
  file.onchange = () => file.files[0] && handleLogo(file.files[0]);
  const rm = el.querySelector('#removeLogo');
  if (rm) rm.onclick = async () => { store.updateBrand({ logoDataUrl: null }); await refreshLogo(); renderBrand(); };

  // text fields
  bind(el, '#f_brandName', 'brandName');
  bind(el, '#f_slogan', 'slogan');
  bind(el, '#f_cta', 'cta');
  bind(el, '#f_industry', 'industry');
  el.querySelector('#f_font').onchange = (e) => store.updateBrand({ font: e.target.value });

  ['primary', 'secondary', 'accent', 'dark', 'light'].forEach((k) => {
    const cInput = el.querySelector(`#c_${k}`);
    const tInput = el.querySelector(`#t_${k}`);
    cInput.oninput = (e) => { tInput.value = e.target.value; store.updateBrand({ colors: { [k]: e.target.value } }); };
    tInput.onchange = (e) => {
      const v = e.target.value.trim();
      if (/^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(v)) { cInput.value = v; store.updateBrand({ colors: { [k]: v } }); }
    };
  });
}

function bind(el, sel, field) {
  el.querySelector(sel).oninput = (e) => store.updateBrand({ [field]: e.target.value });
}
function colorField(key, label, val) {
  return `<div><div class="hint" style="margin-bottom:6px">${label}</div>
    <div class="color-row">
      <input id="c_${key}" type="color" value="${val}">
      <input id="t_${key}" type="text" value="${val}" style="font-family:monospace">
    </div></div>`;
}

function handleLogo(f) {
  const reader = new FileReader();
  reader.onload = async () => { store.updateBrand({ logoDataUrl: reader.result }); await refreshLogo(); renderBrand(); };
  reader.readAsDataURL(f);
}

// ---------- STUDIO view ----------
function renderStudio() {
  const brand = store.getActiveClient().brand;
  ui.studio.variations = generateVariations(brand, 6);
  // keep selection valid across brand changes by matching id; preserve loaded/custom selections
  if (ui.studio.selected) {
    const match = ui.studio.variations.find((v) => v.id === ui.studio.selected.id);
    if (match) ui.studio.selected = { ...match, copy: ui.studio.selected.copy };
    else ui.studio.selected = { ...ui.studio.selected, brand };
  }

  const el = document.getElementById('view-studio');
  el.innerHTML = `
    <div class="card" style="margin-bottom:18px">
      <div class="section-title">1 · בחרו כיוון קריאייטיבי</div>
      <p class="hint" style="margin-top:-6px">המערכת מציעה כיוונים שונים על בסיס רכיבי המותג. לחצו לבחירה.</p>
      <div id="variations" class="variations"></div>
    </div>

    <div id="studioRest"></div>
  `;

  const varWrap = el.querySelector('#variations');
  ui.studio.variations.forEach((v) => {
    const card = document.createElement('div');
    card.className = 'var-card' + (ui.studio.selected && ui.studio.selected.id === v.id ? ' selected' : '');
    card.innerHTML = `<canvas></canvas><div class="cap"><span>${v.name}</span><span>${templateName(v.template)}</span></div>`;
    const size = { w: 300, h: 250, previewW: 300 };
    drawInto(card.querySelector('canvas'), size, v);
    card.onclick = () => {
      ui.studio.selected = { ...v, copy: { ...v.copy } };
      renderStudio();
    };
    varWrap.appendChild(card);
  });

  renderStudioRest();
}

function renderStudioRest() {
  const rest = document.getElementById('studioRest');
  if (!ui.studio.selected) { rest.innerHTML = ''; return; }
  const st = ui.studio.selected;

  rest.innerHTML = `
    <div class="card" style="margin-bottom:18px">
      <div class="section-title">2 · טקסטים</div>
      <div class="grid2">
        <label class="field">כותרת ראשית
          <input id="e_head" type="text" value="${escAttr(st.copy.headline)}"></label>
        <label class="field">כפתור (CTA)
          <input id="e_cta" type="text" value="${escAttr(st.copy.cta)}"></label>
        <label class="field" style="grid-column:1/-1">כותרת משנה
          <input id="e_sub" type="text" value="${escAttr(st.copy.subhead)}"></label>
      </div>
    </div>

    <div class="card" style="margin-bottom:18px">
      <div class="section-title">3 · גדלים לייצוא</div>
      <div class="row" style="margin-bottom:10px">
        <button class="ghost" id="selDefault">ברירת מחדל</button>
        <button class="ghost" id="selAll">בחר הכל</button>
        <button class="ghost" id="selNone">נקה</button>
        <span class="hint" id="sizeCount"></span>
      </div>
      <div id="sizePicker" class="size-picker"></div>
    </div>

    <div class="card" style="margin-bottom:18px">
      <div class="section-title">4 · שמירה כגרסה</div>
      <div class="studio-controls">
        <label class="field" style="min-width:220px">שם הקריאייטיב
          <input id="s_name" type="text" value="${escAttr(ui.studio.name)}" placeholder="לדוגמה: מבצע קיץ"></label>
        <label class="field">חודש
          <input id="s_month" type="month" value="${ui.studio.month}"></label>
        <button class="btn" id="saveVersion">💾 שמור גרסה</button>
      </div>
    </div>

    <div class="card">
      <div class="row" style="justify-content:space-between;margin-bottom:12px">
        <div class="section-title" style="margin:0">5 · תצוגה מקדימה וייצוא</div>
        <div class="row">
          <label class="chip ${ui.studio.dynamic ? 'on' : ''}"><input type="checkbox" id="dynToggle" ${ui.studio.dynamic ? 'checked' : ''}> דינמי (HTML5 מונפש)</label>
          <button class="btn sec" id="dlAll">⬇ הורד את כל ה-PNG</button>
        </div>
      </div>
      <div id="previews" class="previews"></div>
    </div>
  `;

  // copy edit
  const upd = () => { renderPreviews(); refreshVariationThumb(); };
  rest.querySelector('#e_head').oninput = (e) => { st.copy.headline = e.target.value; upd(); };
  rest.querySelector('#e_sub').oninput = (e) => { st.copy.subhead = e.target.value; upd(); };
  rest.querySelector('#e_cta').oninput = (e) => { st.copy.cta = e.target.value; upd(); };

  // size picker
  renderSizePicker(rest.querySelector('#sizePicker'));
  rest.querySelector('#selDefault').onclick = () => { ui.studio.sizeIds = new Set(DEFAULT_SIZE_IDS); renderStudioRest(); };
  rest.querySelector('#selAll').onclick = () => { ui.studio.sizeIds = new Set(ALL_SIZES.map((s) => s.id)); renderStudioRest(); };
  rest.querySelector('#selNone').onclick = () => { ui.studio.sizeIds = new Set(); renderStudioRest(); };

  // save
  rest.querySelector('#s_name').oninput = (e) => (ui.studio.name = e.target.value);
  rest.querySelector('#s_month').onchange = (e) => (ui.studio.month = e.target.value);
  rest.querySelector('#saveVersion').onclick = saveCurrentVersion;

  // dynamic + download all
  rest.querySelector('#dynToggle').onchange = (e) => { ui.studio.dynamic = e.target.checked; renderStudioRest(); };
  rest.querySelector('#dlAll').onclick = async () => {
    const sizes = [...ui.studio.sizeIds].map(sizeById).filter(Boolean);
    if (!sizes.length) return toast('בחרו גדלים');
    toast('מוריד ' + sizes.length + ' קבצים…');
    await exportAllPNG(sizes, st, ui.logoImg, ui.studio.name || st.name);
  };

  renderPreviews();
}

function renderSizePicker(host) {
  host.innerHTML = '';
  SIZE_GROUPS.forEach((g) => {
    const block = document.createElement('div');
    block.className = 'size-group';
    block.innerHTML = `<h4>${g.group}</h4>`;
    const chips = document.createElement('div');
    chips.className = 'size-chips';
    g.sizes.forEach((s) => {
      const on = ui.studio.sizeIds.has(s.id);
      const chip = document.createElement('label');
      chip.className = 'chip' + (on ? ' on' : '');
      chip.innerHTML = `<input type="checkbox" ${on ? 'checked' : ''}> ${s.label} · ${s.name}`;
      chip.querySelector('input').onchange = (e) => {
        if (e.target.checked) ui.studio.sizeIds.add(s.id);
        else ui.studio.sizeIds.delete(s.id);
        chip.classList.toggle('on', e.target.checked);
        document.getElementById('sizeCount').textContent = ui.studio.sizeIds.size + ' גדלים נבחרו';
        renderPreviews();
      };
      chips.appendChild(chip);
    });
    block.appendChild(chips);
    host.appendChild(block);
  });
  const c = document.getElementById('sizeCount');
  if (c) c.textContent = ui.studio.sizeIds.size + ' גדלים נבחרו';
}

function renderPreviews() {
  const host = document.getElementById('previews');
  if (!host) return;
  const st = ui.studio.selected;
  const sizes = [...ui.studio.sizeIds].map(sizeById).filter(Boolean);
  host.innerHTML = '';
  if (!sizes.length) { host.innerHTML = '<div class="empty">בחרו לפחות גודל אחד</div>'; return; }
  sizes.forEach((s) => {
    const card = document.createElement('div');
    card.className = 'preview-card';
    card.innerHTML = `
      <div class="canvas-wrap"><canvas></canvas></div>
      <div class="meta"><span>${s.name}</span><span>${s.label}</span></div>
      <div class="acts">
        <button class="ghost dl-png">PNG</button>
        <button class="ghost dl-html">HTML5</button>
      </div>`;
    const previewW = s.w > s.h ? 300 : 200;
    drawInto(card.querySelector('canvas'), { ...s, previewW }, st);
    card.querySelector('.dl-png').onclick = () => exportPNG(s, st, ui.logoImg, ui.studio.name || st.name);
    card.querySelector('.dl-html').onclick = () => exportDynamicHTML(s, st, ui.logoImg, ui.studio.name || st.name);
    host.appendChild(card);
  });
}

function refreshVariationThumb() {
  // re-render the selected variation card thumbnail to reflect copy edits
  const cards = document.querySelectorAll('#variations .var-card.selected canvas');
  cards.forEach((cv) => drawInto(cv, { w: 300, h: 250, previewW: 300 }, ui.studio.selected));
}

function saveCurrentVersion() {
  const st = ui.studio.selected;
  if (!st) return;
  const spec = {
    template: st.template,
    scheme: st.scheme,
    copy: st.copy,
    sizeIds: [...ui.studio.sizeIds],
  };
  store.saveVersion({ name: ui.studio.name || st.name, month: ui.studio.month, spec });
  toast('הגרסה נשמרה ✓');
  ui.tab = 'versions';
  applyTab();
}

// ---------- VERSIONS view ----------
function renderVersions() {
  const el = document.getElementById('view-versions');
  const client = store.getActiveClient();
  const versions = store.getVersions(client.id);
  if (!versions.length) {
    el.innerHTML = `<div class="empty">אין עדיין גרסאות שמורות עבור "${esc(client.name)}".<br>עברו לסטודיו וצרו קריאייטיב.</div>`;
    return;
  }
  // group by month
  const byMonth = {};
  versions.forEach((v) => { (byMonth[v.month] = byMonth[v.month] || []).push(v); });
  const months = Object.keys(byMonth).sort().reverse();

  el.innerHTML = months.map((m) => `
    <div class="month-block">
      <h3>${monthLabel(m)} · ${byMonth[m].length} גרסאות</h3>
      <div class="version-list" data-month="${m}"></div>
    </div>`).join('');

  months.forEach((m) => {
    const host = el.querySelector(`.version-list[data-month="${m}"]`);
    byMonth[m].forEach((v) => {
      const style = styleFromSpec(v.spec, v.brandSnapshot);
      const card = document.createElement('div');
      card.className = 'version-card';
      card.innerHTML = `
        <canvas></canvas>
        <div class="vtitle">${esc(v.name)}</div>
        <div class="vmeta">${templateName(v.spec.template)} · ${v.spec.sizeIds.length} גדלים · ${new Date(v.createdAt).toLocaleDateString('he-IL')}</div>
        <div class="vacts">
          <button class="ghost load">טען לסטודיו</button>
          <button class="ghost dup">שכפל</button>
          <button class="ghost del">מחק</button>
        </div>`;
      // render preview with the brand snapshot logo
      loadImage(v.brandSnapshot.logoDataUrl).then((img) => {
        const cv = card.querySelector('canvas');
        const size = { w: 300, h: 250 };
        cv.width = size.w; cv.height = size.h;
        renderCreative(cv.getContext('2d'), size, style, img);
      });
      card.querySelector('.load').onclick = () => loadVersionToStudio(v);
      card.querySelector('.dup').onclick = () => { store.duplicateVersion(v.id); toast('שוכפל ✓'); renderVersions(); };
      card.querySelector('.del').onclick = () => { if (confirm('למחוק גרסה זו?')) { store.deleteVersion(v.id); renderVersions(); } };
      host.appendChild(card);
    });
  });
}

function loadVersionToStudio(v) {
  ui.studio.selected = { ...styleFromSpec(v.spec, store.getActiveClient().brand), id: 'loaded_' + v.id, name: v.name };
  ui.studio.sizeIds = new Set(v.spec.sizeIds);
  ui.studio.name = v.name;
  ui.studio.month = v.month;
  ui.tab = 'studio';
  applyTab();
  toast('נטען לסטודיו — ערוך ושמור כגרסה חדשה');
}

// ---------- helpers ----------
function templateName(id) { return (TEMPLATES.find((t) => t.id === id) || {}).name || id; }
function monthLabel(m) {
  const [y, mo] = m.split('-');
  const names = ['ינואר', 'פברואר', 'מרץ', 'אפריל', 'מאי', 'יוני', 'יולי', 'אוגוסט', 'ספטמבר', 'אוקטובר', 'נובמבר', 'דצמבר'];
  return `${names[+mo - 1]} ${y}`;
}
function esc(s) { return String(s == null ? '' : s).replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c])); }
function escAttr(s) { return esc(s).replace(/"/g, '&quot;'); }

// ---------- tab routing ----------
const TITLES = { brand: 'רכיבי מאסטר', studio: 'סטודיו קריאייטיב', versions: 'ניהול גרסאות' };
async function applyTab() {
  document.querySelectorAll('.tab').forEach((t) => t.classList.toggle('active', t.dataset.tab === ui.tab));
  ['brand', 'studio', 'versions'].forEach((t) => (document.getElementById('view-' + t).hidden = t !== ui.tab));
  document.getElementById('pageTitle').textContent = TITLES[ui.tab];
  await refreshLogo();
  if (ui.tab === 'brand') renderBrand();
  if (ui.tab === 'studio') renderStudio();
  if (ui.tab === 'versions') renderVersions();
}

// ---------- boot ----------
function boot() {
  document.querySelectorAll('.tab').forEach((t) => (t.onclick = () => { ui.tab = t.dataset.tab; applyTab(); }));
  document.getElementById('addClient').onclick = () => {
    const name = prompt('שם הלקוח החדש:');
    if (name) { store.addClient(name); applyTab(); }
  };
  document.getElementById('exportState').onclick = () => {
    const blob = new Blob([store.exportState()], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = 'adforge-backup.json'; a.click();
  };
  document.getElementById('importState').onclick = () => document.getElementById('importFile').click();
  document.getElementById('importFile').onchange = (e) => {
    const f = e.target.files[0]; if (!f) return;
    const r = new FileReader();
    r.onload = () => { try { store.importState(r.result); applyTab(); toast('שוחזר ✓'); } catch { toast('קובץ לא תקין'); } };
    r.readAsText(f);
  };

  // Subscription only refreshes the lightweight sidebar; views refresh
  // explicitly on structural changes to avoid stealing input focus mid-typing.
  store.subscribe(() => renderSidebar());

  renderSidebar();
  applyTab();
}

boot();
