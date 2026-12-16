// Klien AI generik: memakai format OpenAI-compatible (Gemini, Groq, OpenRouter semuanya mendukung).
const crypto = require('crypto');
const { validateTree, safeCssValue } = require('../utils/treeValidation');

const BASE = (process.env.AI_BASE_URL || '').replace(/\/+$/, '');
const KEY = process.env.AI_API_KEY || '';
const MODEL = process.env.AI_MODEL || '';
const FALLBACK_MODEL = process.env.AI_FALLBACK_MODEL || ''; // opsional: dipakai saat model utama kena 429
const JSON_MODE = process.env.AI_JSON_MODE !== 'false';

const aiEnabled = () => !!(BASE && KEY && MODEL);

const RULES_A = `Kamu adalah asisten desain UI untuk editor visual Layzen.
Balas HANYA dengan satu objek JSON (tanpa teks lain, tanpa markdown).

Node:
{ "type": "container|navbar|heading|text|button|image",
  "tag": "opsional, mis. section, header, footer, h1, h2, p, a, ul, li",
  "name": "nama layer singkat",
  "props": { "text": "...", "src": "https://...", "alt": "...", "href": "..." },
  "styles": { "camelCaseCss": "nilai" },
  "children": [ Node ] }

Aturan:
- Nama gaya CSS memakai camelCase (backgroundColor, fontSize, flexDirection). Semua nilai berupa string.
- Susun tata letak dengan flex/grid (display, flexDirection, gap, padding, justifyContent, alignItems). Jangan pakai posisi absolut.
- Node paling luar harus bertipe container.
`;
const RULES_B = `- Hanya container dan navbar yang boleh punya children. Teks ada di props.text.
- Gambar: pakai https://placehold.co/800x600 sebagai src dan isi alt.
- Jangan membuat script, style, iframe, atau atribut event.
- Tulis semua teks dalam bahasa yang sama dengan permintaan pengguna.`;
const MOBILE_RULE = `- Desain harus tetap nyaman di layar ponsel (lebar 390px): hindari lebar tetap yang besar dalam piksel (pakai persentase atau maxWidth), dan beri baris menu atau tombol flexWrap "wrap".
`;
const RULES = RULES_A + MOBILE_RULE + RULES_B; // dipakai halaman utuh (dashboard)
const RULES_SECTION = RULES_A + RULES_B; // editor: tanpa paksaan "ponsel dulu"

// Untuk tab AI di editor: satu bagian desain
const SYSTEM_SECTION = `${RULES_SECTION}
Bentuk balasan: {"node": <Node>}
- Maksimal sekitar 60 elemen. Kedalaman maksimal 8 tingkat.
- Beri baris menu, tombol, atau kartu yang berjajar flexWrap "wrap" agar bisa turun baris di layar kecil. Versi Tablet dan Mobile dibuat otomatis oleh editor, jadi tidak perlu mendesain khusus ponsel.`;

const VIEWPORTS = { desktop: 1440, tablet: 768, mobile: 390 };

// Konteks dari editor: mode tampilan kanvas dan lebar tempat hasil akan dimasukkan
function viewportNote({ viewport, parentWidth } = {}, editing = false) {
  const vw = VIEWPORTS[viewport] ? viewport : 'desktop';
  const lines = [];
  if (vw === 'desktop') {
    lines.push(
      `Kanvas editor sedang dalam tampilan Desktop (lebar ${VIEWPORTS.desktop}px). Rancang untuk Desktop terlebih dahulu: tata letak lebar penuh dan multi-kolom bila cocok (grid atau flex row), width "100%", isi dibatasi maxWidth sekitar 1200px dan di tengah (margin "0 auto"). Jangan membuat desain sempit satu kolom bergaya ponsel.`
    );
  } else if (vw === 'tablet') {
    lines.push(`Kanvas editor sedang dalam tampilan Tablet (lebar ${VIEWPORTS.tablet}px). Rancang untuk lebar itu, maksimal 2 kolom.`);
  } else {
    lines.push(`Kanvas editor sedang dalam tampilan Mobile (lebar ${VIEWPORTS.mobile}px). Rancang satu kolom yang nyaman di layar ponsel.`);
  }
  if (Number.isFinite(parentWidth) && parentWidth >= 100) {
    lines.push(`Hasil akan ${editing ? 'menggantikan elemen' : 'dimasukkan ke container'} selebar sekitar ${Math.round(parentWidth)}px. Isi lebar itu (width "100%"); jangan lebih lebar darinya.`);
  }
  if (editing) lines.push('Pertahankan tata letak, lebar, dan gaya desain asli kecuali permintaan meminta perubahan.');
  return lines.join('\n');
}

// Untuk kartu "Mulai dari ide" di dashboard: satu halaman utuh
const SYSTEM_PAGE = `${RULES}
Bentuk balasan: {"title": "nama proyek singkat, maksimal 5 kata", "node": <Node>}
Buat satu halaman website lengkap (landing page) dari ide pengguna:
- Node paling luar: container bernama "Halaman", flexDirection column, backgroundColor dan fontFamily sans-serif.
- Urutan section: navbar, hero (judul besar, deskripsi, tombol), 2 sampai 3 section isi yang sesuai ide (mis. fitur, layanan, galeri, harga, testimoni), ajakan bertindak, footer.
- Setiap section diberi name yang jelas dan padding yang lega. Pilih palet warna yang serasi dan konsisten.
- Isi teks nyata yang masuk akal untuk ide itu, bukan lorem ipsum.
- Maksimal sekitar 100 elemen. Kedalaman maksimal 8 tingkat.`;

async function chat(messages, model = MODEL, maxTokens = 4000) {
  const res = await fetch(`${BASE}/chat/completions`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${KEY}` },
    body: JSON.stringify({
      model,
      messages,
      temperature: 0.4,
      max_tokens: maxTokens,
      ...(JSON_MODE ? { response_format: { type: 'json_object' } } : {}),
    }),
    signal: AbortSignal.timeout(90_000),
  });

  if (res.status === 429) throw Object.assign(new Error('Kuota AI habis'), { status: 429 });
  if (!res.ok) {
    console.error('AI provider error', res.status, (await res.text()).slice(0, 300));
    throw Object.assign(new Error('Layanan AI sedang bermasalah'), { status: 502 });
  }
  const data = await res.json();
  const u = data.usage;
  if (u) console.log(`[AI] ${model} masuk=${u.prompt_tokens} keluar=${u.completion_tokens} total=${u.total_tokens}`);
  return data.choices?.[0]?.message?.content ?? '';
}

// Model gratis kadang membungkus JSON dengan blok kode markdown
function extractJson(text) {
  const t = String(text).replace(/\u0060{3}(?:json)?/gi, '').trim();
  const a = t.indexOf('{');
  const b = t.lastIndexOf('}');
  if (a < 0 || b <= a) throw new Error('Jawaban AI bukan JSON');
  return JSON.parse(t.slice(a, b + 1));
}

const TYPES = new Set(['container', 'navbar', 'heading', 'text', 'button', 'image']);
const BOX = new Set(['container', 'navbar']);
const PROPS = ['text', 'src', 'alt', 'href'];
const SRC_OK = /^(https?:\/\/|\/(?!\/))/i;
const HREF_OK = /^(https?:\/\/|mailto:|tel:|#|\/(?!\/))/i;
const uid = () => 'ai' + crypto.randomBytes(6).toString('hex');

// Membersihkan keluaran AI: beri id sendiri, buang kunci asing dan gaya yang tidak aman.
function normalize(n, depth, budget) {
  if (!n || typeof n !== 'object' || budget.left-- <= 0 || depth > 12) return null;
  const type = TYPES.has(n.type) ? n.type : 'container';
  const out = { id: uid(), type };

  if (typeof n.tag === 'string' && /^[a-z][a-z0-9]{0,9}$/.test(n.tag)) out.tag = n.tag;
  if (typeof n.name === 'string') out.name = n.name.slice(0, 100);

  if (n.props && typeof n.props === 'object') {
    out.props = {};
    for (const k of PROPS) if (typeof n.props[k] === 'string') out.props[k] = n.props[k].slice(0, 5000);
    // Buang (bukan tolak) alamat yang tidak aman, supaya satu atribut buruk tidak menggagalkan seluruh desain
    if (out.props.src && !SRC_OK.test(out.props.src)) delete out.props.src;
    if (out.props.href && !HREF_OK.test(out.props.href)) delete out.props.href;
  }

  if (n.styles && typeof n.styles === 'object') {
    out.styles = {};
    for (const [k, v] of Object.entries(n.styles)) {
      const val = typeof v === 'number' ? String(v) : v;
      if (/^[a-zA-Z]{1,40}$/.test(k) && k !== 'position' && safeCssValue(val)) out.styles[k] = val;
    }
  }

  if (BOX.has(type) && Array.isArray(n.children)) {
    out.children = n.children.map((c) => normalize(c, depth + 1, budget)).filter(Boolean);
  }
  return out;
}

function prepare(raw, maxNodes = 150) {
  const node = normalize(raw?.node ?? raw, 1, { left: maxNodes });
  if (!node) throw new Error('Struktur kosong');
  const err = validateTree(node);
  if (err) throw new Error(err);
  return node;
}

// Memanggil AI, lalu `finish` mengubah JSON mentah menjadi hasil akhir. Gagal validasi: diminta memperbaiki 1x.
async function run(messages, finish, maxTokens) {
  let lastErr;
  for (let attempt = 0; attempt < 2; attempt++) {
    let text;
    try {
      text = await chat(messages, MODEL, maxTokens);
    } catch (e) {
      // Kuota model utama habis: coba model cadangan satu kali
      if (e.status === 429 && FALLBACK_MODEL) text = await chat(messages, FALLBACK_MODEL, maxTokens);
      else throw e;
    }
    try {
      return finish(extractJson(text));
    } catch (e) {
      lastErr = e;
      messages.push(
        { role: 'assistant', content: text.slice(0, 2000) },
        { role: 'user', content: `Hasilmu ditolak: ${e.message}. Perbaiki dan kirim ulang JSON saja.` }
      );
    }
  }
  throw Object.assign(new Error('AI belum menghasilkan desain yang valid. Coba ubah permintaanmu.'), { status: 422, cause: lastErr });
}

// Tab AI di editor. prompt = permintaan pengguna; context = (opsional) subtree terpilih yang akan diubah;
// opts = { viewport, parentWidth } dari editor
function generateNode(prompt, context, opts = {}) {
  const editing = !!context;
  const user = editing
    ? `Ubah desain berikut sesuai permintaan. Kembalikan seluruh node hasil ubahan.\nDesain saat ini:\n${JSON.stringify(context)}\n\nPermintaan: ${prompt}`
    : `Buat desain: ${prompt}`;
  const system = `${SYSTEM_SECTION}\n\n${viewportNote(opts, editing)}`;
  return run([{ role: 'system', content: system }, { role: 'user', content: user }], (raw) => prepare(raw), 4000);
}

// Dashboard "Mulai dari ide": satu halaman utuh + judul proyek
function generatePage(prompt) {
  const messages = [
    { role: 'system', content: SYSTEM_PAGE },
    { role: 'user', content: `Ide website: ${prompt}` },
  ];
  return run(
    messages,
    (raw) => {
      const node = prepare(raw, 220);
      node.id = 'root'; // sama seperti halaman kosong bawaan Layzen
      node.name = node.name || 'Halaman';
      const title = typeof raw.title === 'string' ? raw.title.replace(/\s+/g, ' ').trim().slice(0, 60) : '';
      return { title: title || prompt.slice(0, 60), node };
    },
    8000
  );
}

module.exports = { aiEnabled, generateNode, generatePage };