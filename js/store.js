// Central state: clients (each with a brand kit) + saved creative versions.
// Persisted to localStorage. Versions are tagged by client + month for the
// month/client version management the product requires.

const KEY = 'adgen_state_v1';

const DEFAULT_BRAND = () => ({
  brandName: 'שם המותג',
  slogan: 'הסלוגן שיגרום להם לעצור ולהקליק',
  cta: 'לפרטים נוספים',
  colors: {
    primary: '#4f46e5',
    secondary: '#0ea5e9',
    accent: '#f59e0b',
    dark: '#0f172a',
    light: '#f8fafc',
  },
  font: 'Heebo',
  industry: '',
  logoDataUrl: null, // data: URL of uploaded logo
});

function uid(prefix) {
  // No Date.now()/Math.random() reliance for uniqueness correctness; counter + time-ish seed.
  uid._n = (uid._n || 0) + 1;
  return `${prefix}_${uid._n}_${(performance.now() | 0).toString(36)}`;
}

function seed() {
  const clientId = uid('cli');
  return {
    activeClientId: clientId,
    clients: [{ id: clientId, name: 'לקוח לדוגמה', brand: DEFAULT_BRAND() }],
    versions: [],
  };
}

let state = load();

function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return seed();
    const parsed = JSON.parse(raw);
    if (!parsed.clients || !parsed.clients.length) return seed();
    return parsed;
  } catch {
    return seed();
  }
}

function persist() {
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch (e) {
    console.warn('persist failed (storage full?)', e);
  }
  emit();
}

// --- subscription ---
const listeners = new Set();
export function subscribe(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}
function emit() {
  listeners.forEach((fn) => fn(state));
}

// --- clients ---
export function getState() {
  return state;
}
export function getClients() {
  return state.clients;
}
export function getActiveClient() {
  return state.clients.find((c) => c.id === state.activeClientId) || state.clients[0];
}
export function setActiveClient(id) {
  state.activeClientId = id;
  persist();
}
export function addClient(name) {
  const c = { id: uid('cli'), name: name || 'לקוח חדש', brand: DEFAULT_BRAND() };
  state.clients.push(c);
  state.activeClientId = c.id;
  persist();
  return c;
}
export function renameClient(id, name) {
  const c = state.clients.find((x) => x.id === id);
  if (c) c.name = name;
  persist();
}
export function deleteClient(id) {
  if (state.clients.length <= 1) return; // keep at least one
  state.clients = state.clients.filter((c) => c.id !== id);
  state.versions = state.versions.filter((v) => v.clientId !== id);
  if (state.activeClientId === id) state.activeClientId = state.clients[0].id;
  persist();
}
export function updateBrand(patch) {
  const c = getActiveClient();
  c.brand = { ...c.brand, ...patch, colors: { ...c.brand.colors, ...(patch.colors || {}) } };
  persist();
}

// --- versions ---
// A version stores the full creative spec so it can be re-rendered at any size.
export function getVersions(clientId, month) {
  return state.versions
    .filter((v) => (clientId ? v.clientId === clientId : true))
    .filter((v) => (month ? v.month === month : true))
    .sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
}
export function saveVersion({ name, month, spec }) {
  const c = getActiveClient();
  const v = {
    id: uid('ver'),
    clientId: c.id,
    clientName: c.name,
    name: name || 'קריאייטיב חדש',
    month, // 'YYYY-MM'
    createdAt: new Date().toISOString(),
    spec, // { template, scheme, copy, sizeIds }
    brandSnapshot: JSON.parse(JSON.stringify(c.brand)),
  };
  state.versions.push(v);
  persist();
  return v;
}
export function deleteVersion(id) {
  state.versions = state.versions.filter((v) => v.id !== id);
  persist();
}
export function duplicateVersion(id) {
  const src = state.versions.find((v) => v.id === id);
  if (!src) return null;
  const copy = { ...JSON.parse(JSON.stringify(src)), id: uid('ver'), createdAt: new Date().toISOString(), name: src.name + ' (עותק)' };
  state.versions.push(copy);
  persist();
  return copy;
}

export function exportState() {
  return JSON.stringify(state, null, 2);
}
export function importState(json) {
  const parsed = JSON.parse(json);
  if (!parsed.clients) throw new Error('פורמט לא תקין');
  state = parsed;
  persist();
}
export function resetAll() {
  state = seed();
  persist();
}
