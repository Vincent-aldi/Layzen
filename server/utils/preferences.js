const DEFAULTS = {
  autoSave: true,
  defaultDevice: 'desktop',
  defaultZoom: 70,
  snap: true,
  projectView: 'grid',
};
const DEVICES = ['desktop', 'tablet', 'mobile'];
const VIEWS = ['grid', 'list'];

function withDefaults(stored) {
  const out = { ...DEFAULTS };
  if (stored && typeof stored === 'object') {
    for (const k of Object.keys(DEFAULTS)) if (k in stored) out[k] = stored[k];
  }
  return out;
}

function validatePrefs(b) {
  const out = {};
  for (const k of ['autoSave', 'snap']) {
    if (b[k] !== undefined) {
      if (typeof b[k] !== 'boolean') return { error: `Nilai ${k} tidak valid.` };
      out[k] = b[k];
    }
  }
  if (b.defaultDevice !== undefined) {
    if (!DEVICES.includes(b.defaultDevice)) return { error: 'Perangkat awal tidak valid.' };
    out.defaultDevice = b.defaultDevice;
  }
  if (b.defaultZoom !== undefined) {
    // Sama dengan batas zoom di editor (uiStore.setZoom)
    if (!Number.isInteger(b.defaultZoom) || b.defaultZoom < 30 || b.defaultZoom > 200) {
      return { error: 'Zoom awal harus berupa bilangan bulat 30 sampai 200.' };
    }
    out.defaultZoom = b.defaultZoom;
  }
  if (b.projectView !== undefined) {
    if (!VIEWS.includes(b.projectView)) return { error: 'Tampilan proyek tidak valid.' };
    out.projectView = b.projectView;
  }
  if (Object.keys(out).length === 0) return { error: 'Tidak ada perubahan yang dikirim.' };
  return { values: out };
}

module.exports = { DEFAULTS, withDefaults, validatePrefs };