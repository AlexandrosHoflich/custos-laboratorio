// Laboratorio IA de Custos Nominum · versión web (v0.2-web, 07/12/2026). Solo datos FICTICIOS.
// Diferencia con la versión del Lenovo: los modelos se bajan de Hugging Face y se comprueba su huella SHA-256
// (huellas.json = las de 01 Laboratorio IA/huellas.txt) ANTES de usarlos. Si una huella no coincide, no se usa.
// Mide 9 combinaciones: A reglas, B NER, C LLM, D reglas+NER, E reglas+LLM, F reglas+NER+LLM (LLM de 0,5B y 1,5B).
// Reglas de seguridad de la IA (diseño v0.1, 4.2): el NER solo AGREGA códigos; el LLM solo PROPONE un rol de una lista cerrada.
// Librería: Transformers.js 3.8.1 estable (lib/v3). La 4.3.2 (lib/) queda solo como referencia.
import { env, pipeline } from '../lib/v3/transformers.min.js';

const D = await import('./nucleo/detect.js'); // copia de app/js/nucleo de v0.17.3 (detect, nombres, barrido)

// La librería solo lee de la caché del navegador. Ahí entra un archivo únicamente si pasó la huella (asegurar()).
// Si falta alguno, la librería da error en vez de bajarlo sin comprobar.
// La librería exige tener activa la vía local o la remota: se activa la local apuntando a una carpeta que NO existe,
// así un archivo que no esté en la caché da 404 y error, nunca una descarga sin huella.
env.allowRemoteModels = false;
env.allowLocalModels = true;
env.localModelPath = new URL('../sin-modelos/', import.meta.url).pathname;
env.useBrowserCache = true;
env.backends.onnx.wasm.wasmPaths = new URL('../lib/v3/', import.meta.url).href;
// Varios núcleos si la página está aislada (servidor con COOP/COEP); en el iPad y el S25 se usa lo que haya.
if (self.crossOriginIsolated) env.backends.onnx.wasm.numThreads = Math.min(8, navigator.hardwareConcurrency || 4);

const NER_ID = 'Xenova/distilbert-base-multilingual-cased-ner-hrl';
const LLM_ID = { '05': 'onnx-community/Qwen2.5-0.5B-Instruct', '15': 'onnx-community/Qwen2.5-1.5B-Instruct' };
const ROLES = ['NNA', 'Madre', 'Padre', 'Hermano', 'Tia', 'Tio', 'Abuela', 'Abuelo', 'Cuidador', 'Agresor', 'Func'];
const NO_NOMBRE = new Set(['nna', 'per', 'persona', 'madre', 'padre', 'hermano', 'hermana', 'tia', 'tio', 'abuela', 'abuelo', 'cuidador', 'agresor', 'func', 'senora', 'senor', 'sim', 'icbf']);
const CODE_RE =/\b[A-Za-z]+-(?:[A-Z]{1,3}|\d{1,3})\b/;
const $ = s => document.querySelector(s);
const norm = s => String(s).normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const log = m => { const e = $('#estado'); e.textContent += '\n' + m; e.scrollTop = e.scrollHeight; console.log(m); };
const ahora = () => performance.now();

// ---------- descarga con huella (decisión 4, opción A) ----------
const HF = 'https://huggingface.co/';
const CACHE = 'transformers-cache'; // la misma caché que usa Transformers.js 3.8.1
const BASE = ['config.json', 'special_tokens_map.json', 'tokenizer.json', 'tokenizer_config.json'];
const BASE_LLM = [...BASE, 'generation_config.json', 'added_tokens.json'];
let HUELLAS = null;
const hex = b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
async function asegurar(repo, archivos) {
  HUELLAS ||= await (await fetch(new URL('../huellas.json', import.meta.url))).json();
  const cache = await caches.open(CACHE);
  for (const a of archivos) {
    const url = `${HF}${repo}/resolve/main/${a}`, esperada = HUELLAS[`${repo}/${a}`];
    if (!esperada) throw new Error(`Sin huella registrada para ${repo}/${a}`);
    if (await cache.match(url)) continue; // ya se comprobó al guardarlo
    const r = await fetch(url);
    if (!r.ok) throw new Error(`Hugging Face respondió ${r.status} para ${a}`);
    const total = +r.headers.get('Content-Length') || 0, lector = r.body.getReader(), trozos = [];
    let hecho = 0, ult = -1;
    for (;;) {
      const { done, value } = await lector.read(); if (done) break;
      trozos.push(value); hecho += value.length;
      const pct = total ? Math.floor(hecho * 10 / total) : -1;
      if (pct !== ult && total > 5e6) { ult = pct; log(`  bajando ${a}: ${pct * 10} % de ${(total / 1e6).toFixed(0)} MB`); }
    }
    const blob = new Blob(trozos); trozos.length = 0;
    const sha = hex(await crypto.subtle.digest('SHA-256', await blob.arrayBuffer()));
    if (sha !== esperada) throw new Error(`HUELLA DISTINTA en ${repo}/${a}: esperada ${esperada.slice(0, 12)}…, obtenida ${sha.slice(0, 12)}…. No se usa.`);
    await cache.put(url, new Response(blob, { headers: { 'Content-Type': 'application/octet-stream', 'Content-Length': String(blob.size) } }));
    log(`  ${a}: huella correcta (${(blob.size / 1e6).toFixed(1)} MB)`);
  }
}
const ONNX = { q8: 'onnx/model_quantized.onnx', q4f16: 'onnx/model_q4f16.onnx' };

// ---------- medición ----------
function contar(text, tokens) {
  const t = norm(text); let n = 0;
  for (const tok of tokens) { const m = t.match(new RegExp(`(?<!\\p{L})${esc(norm(tok))}(?!\\p{L})`, 'gu')); n += m ? m.length : 0; }
  return n;
}
function emparejar(gold, sys) {
  const G = new Set(gold.tokens.map(norm)), pila = norm(gold.tokens[0]), full = norm(gold.nombre);
  let mejor = null, pm = 0;
  for (const p of sys) {
    for (const f of p.forms) {
      const nf = norm(f).replace(/\s+/g, ' ').trim(); const ws = nf.split(' ');
      const s = nf === full ? 3 : (ws.includes(pila) && ws.every(w => G.has(w)) ? 2 : 0);
      if (s > pm) { pm = s; mejor = p; }
    }
  }
  return mejor;
}
function medir(doc, res) {
  const toks = [...new Set(doc.personas.flatMap(p => p.tokens))].filter(t => t.length >= 3);
  const orig = contar(doc.texto, toks), quedan = contar(res.text, toks);
  const G = new Set(doc.personas.flatMap(p => p.tokens.map(norm)));
  const porPersona = doc.personas.map(g => {
    const p = emparejar(g, res.sys); const rol = p && ROLES.includes(p.role) ? p.role : null;
    return { rolReal: g.rol, rol, ok: rol === g.rol, dificultad: g.dificultad, origen: p?.origenRol || null };
  });
  const dudas = res.sys.filter(p => p.pending || !ROLES.includes(p.role)).length;
  const fp = res.sys.filter(p => !p.forms.some(f => norm(f).split(/\s+/).some(w => G.has(w)))).map(p => p.forms[0]);
  const fugas = toks.filter(t => contar(res.text, [t]) > 0);
  return { orig, quedan, porPersona, dudas, fp, fugas };
}

// ---------- A · reglas ----------
function reglas(doc) {
  const cd = { sims: [doc.sim], tokens: {}, persons: [] };
  const r = D.pseudonymizeText(doc.texto, cd);
  const sys = cd.persons.filter(p => p.status !== 'discarded' && !p.frag)
    .map(p => ({ code: p.code, forms: [p.name, ...(p.variants || [])], role: p.role, pending: p.status === 'pending', origenRol: p.role ? 'reglas' : null }));
  return { text: r.text, sys };
}

// ---------- NER ----------
let ner = null;
async function cargarNER(device) {
  if (ner) return ner;
  device = 'wasm'; // int8 en el procesador: en la tarjeta gráfica del Lenovo (Transformers.js 3.8.1) el NER no devuelve nada
  await asegurar(NER_ID, [...BASE, ONNX.q8]);
  const t = ahora(); ner = await pipeline('token-classification', NER_ID, { dtype: 'q8', device });
  log(`NER cargado en ${((ahora() - t) / 1000).toFixed(1)} s`); return ner;
}
async function nerSpans(text) {
  const spans = [];
  for (const linea of text.split('\n')) {
    if (!linea.trim()) continue;
    const out = await ner(linea); let cur = null, prev = -9;
    for (const t of out) {
      const per = /PER$/.test(t.entity), sub = t.word.startsWith('##');
      if (per && cur && (sub || (t.entity.startsWith('I-') && t.index === prev + 1) || (sub && t.index === prev + 1))) cur += sub ? t.word.slice(2) : ' ' + t.word;
      else if (per && !sub) { if (cur) spans.push(cur); cur = t.word; }
      else if (cur && sub && t.index === prev + 1) cur += t.word.slice(2);
      else if (cur) { spans.push(cur); cur = null; }
      prev = t.index;
    }
    if (cur) spans.push(cur);
  }
  return [...new Set(spans.map(s => s.replace(/\s+/g, ' ').trim()))]
    .filter(s => s.length >= 3 && !CODE_RE.test(s) && /\p{Lu}/u.test(s));
}
// Reemplaza (solo agrega códigos) cada nombre hallado por el NER y sus palabras con mayúscula de 4+ letras.
function aplicarNER(text, spans, sys) {
  let n = sys.filter(p => /^PER-/.test(p.code || '')).length; const nuevos = [];
  for (const s of spans) {
    if (s.split(' ').every(w => NO_NOMBRE.has(norm(w)))) continue; // «Padre», «Tia», «NNA»… (palabras de los códigos)
    const forms = [s, ...s.split(' ').filter(w => w.length >= 4 && /^\p{Lu}/u.test(w) && !NO_NOMBRE.has(norm(w)))];
    const code = 'PER-' + (++n);
    let toco = false;
    for (const f of forms.sort((a, b) => b.length - a.length)) {
      // nombre completo sin importar mayúsculas; palabra sola solo con mayúscula inicial o toda en mayúsculas (no toca «padre», «santa»…)
      const pat = f.includes(' ') ? esc(f).replace(/ /g, '\\s+') : `(?:${esc(f)}|${esc(f.toUpperCase())})`;
      const re = new RegExp(`(?<![\\p{L}-])${pat}(?![\\p{L}-])`, f.includes(' ') ? 'giu' : 'gu');
      if (re.test(text)) { text = text.replace(re, code); toco = true; }
    }
    if (toco) nuevos.push({ code, forms, role: null, pending: true, origenRol: null, deNER: true });
  }
  return { text, sys: [...sys, ...nuevos] };
}

// ---------- LLM ----------
const llms = {};
async function cargarLLM(k, device) {
  if (llms[k]) return llms[k];
  for (const o of Object.keys(llms)) { try { await llms[o].dispose(); } catch {} delete llms[o]; }
  const dtype = $('#formato').value; // q8 = int8 (funciona en el Lenovo); q4f16 = media precisión (por medir en iPad y S25)
  await asegurar(LLM_ID[k], [...BASE_LLM, ONNX[dtype]]);
  const t = ahora(); llms[k] = await pipeline('text-generation', LLM_ID[k], { dtype, device });
  log(`LLM ${k === '05' ? '0,5B' : '1,5B'} (${dtype}, ${device}) cargado en ${((ahora() - t) / 1000).toFixed(1)} s`); return llms[k];
}
async function preguntar(gen, sistema, usuario, max) {
  const out = await gen([{ role: 'system', content: sistema }, { role: 'user', content: usuario }], { max_new_tokens: max, do_sample: false });
  return String(out[0].generated_text.at(-1).content || '').trim();
}
function rolDe(txt) {
  const t = norm(txt);
  const tabla = [['desconocido', null], ['no se sabe', null], ['nna', 'NNA'], ['madre', 'Madre'], ['padre', 'Padre'], ['herman', 'Hermano'],
    ['tia', 'Tia'], ['tio', 'Tio'], ['abuela', 'Abuela'], ['abuelo', 'Abuelo'], ['cuidador', 'Cuidador'], ['pareja', 'Cuidador'], ['compan', 'Cuidador'],
    ['padrastro', 'Cuidador'], ['agresor', 'Agresor'], ['func', 'Func'], ['profesional', 'Func'], ['defensor', 'Func'], ['psicolog', 'Func']];
  // gana la palabra que aparece primero en la respuesta («Madre de NNA-01» → Madre, no NNA)
  let mejor = null, pos = Infinity;
  for (const [k, v] of tabla) { const m = new RegExp(`(^|[^a-z])${k}`).exec(t); if (m && m.index < pos) { pos = m.index; mejor = v; } }
  return mejor;
}
const LISTA = 'Madre, Padre, Hermano, Tia, Tio, Abuela, Abuelo, Cuidador (pareja de un progenitor u otro cuidador), Agresor, Func (funcionario o profesional), NNA, Desconocido';

// Lista cerrada (diseño 4.2): letra → rol de la app → texto que lee el modelo
// Números y no letras: los códigos terminan en letras («Padre-A») y el modelo las confundía con las opciones.
// «Agresor» y «NNA» no van aquí: el NNA lo fijan las reglas y «agresor» es una condición, no un parentesco (se marca aparte).
const OPCIONES = [['1', 'Madre', 'Madre'], ['2', 'Padre', 'Padre'], ['3', 'Hermano', 'Hermano o hermana del NNA'], ['4', 'Tia', 'Tía (hermana de la madre o del padre)'],
  ['5', 'Tio', 'Tío (hermano de la madre o del padre)'], ['6', 'Abuela', 'Abuela'], ['7', 'Abuelo', 'Abuelo'], ['8', 'Cuidador', 'Pareja de la madre o del padre, u otro cuidador'],
  ['9', 'Func', 'Funcionario o profesional'], ['0', null, 'Desconocido: el texto no lo dice']];
const UMBRAL = 0.5; // por debajo de esta probabilidad, el rol queda como Desconocido ([VERIFICAR rol])
async function elegirOpcion(gen, sistema, usuario) {
  const tk = gen.tokenizer;
  const prompt = tk.apply_chat_template([{ role: 'system', content: sistema }, { role: 'user', content: usuario }], { tokenize: false, add_generation_prompt: true });
  const out = await gen.model(tk(prompt));
  const [, n, V] = out.logits.dims, d = out.logits.data, off = (n - 1) * V;
  const lg = OPCIONES.map(([l]) => Number(d[off + tk.encode(l, { add_special_tokens: false })[0]]));
  const mx = Math.max(...lg), ex = lg.map(x => Math.exp(x - mx)), s = ex.reduce((a, b) => a + b, 0);
  const i = ex.indexOf(Math.max(...ex)), prob = ex[i] / s;
  return { letra: OPCIONES[i][0], prob, rol: prob >= UMBRAL ? OPCIONES[i][1] : null };
}

// C · el LLM solo: encuentra las personas y su rol
async function soloLLM(doc, gen) {
  const resp = await preguntar(gen,
    'Extraes personas de expedientes del ICBF (Colombia). Respondes solo con líneas «Nombre completo | Rol», una por persona, sin nada más.',
    `Roles posibles (respecto al niño, niña o adolescente del caso): ${LISTA}.\nLista cada persona una sola vez, con su nombre más completo.\n\nTexto:\n${doc.texto}`, 320);
  const sys = []; let text = doc.texto; let n = 0;
  for (const l of resp.split('\n')) {
    const [nom, rol] = l.split('|').map(x => (x || '').replace(/^[-*\d.\s]+/, '').trim());
    if (!nom || nom.length < 3) continue;
    const forms = [nom, ...nom.split(/\s+/).filter(w => w.length >= 4 && /^\p{Lu}/u.test(w))];
    const role = rolDe(rol || ''); const code = (role || 'Persona') + '-L' + (++n);
    for (const f of [...forms].sort((a, b) => b.length - a.length)) text = text.replace(new RegExp(`(?<!\\p{L})${esc(f)}(?!\\p{L})`, 'giu'), code);
    sys.push({ code, forms, role, pending: !role, origenRol: role ? 'LLM' : null });
  }
  return { text, sys };
}

// E · el LLM solo resuelve las dudas: rol de cada código sin rol, con el texto YA codificado
async function rolesLLM(res, gen) {
  const nna = res.sys.find(p => p.role === 'NNA')?.code;
  const ref = nna ? `${nna} (el niño, niña o adolescente del caso)` : 'el niño, niña o adolescente del caso (el que ingresa al servicio)';
  // Texto corto (≤ 2.500 caracteres): va completo, porque los roles indirectos («hermana de la progenitora») necesitan el resto del expediente.
  const ctx = res.text.length <= 2500 ? res.text : null;
  for (const p of res.sys) {
    if (ROLES.includes(p.role) && !p.pending) continue;
    if (!p.code) continue;
    const lineas = res.text.split('\n').filter(l => l.includes(p.code)).slice(0, 6);
    if (!lineas.length) continue;
    // Opción cerrada: el modelo no escribe; se lee qué letra considera más probable. Si duda (< UMBRAL) → Desconocido.
    const { rol: r, prob, letra } = await elegirOpcion(gen,
      'Lees expedientes del ICBF (Colombia) con los nombres reemplazados por códigos. Un código como Madre-A ya dice su rol; Persona-A o PER-1 es alguien de rol desconocido. Respondes solo con el número de la opción correcta.',
      `Texto:\n${ctx || lineas.join('\n')}\n\n¿Qué rol tiene ${p.code} respecto a ${ref}?\n${OPCIONES.map(([l, , d]) => `${l}) ${d}`).join('\n')}\nResponde solo con el número.`);
    (window.TRAZA ||= []).push({ code: p.code, letra, prob: +prob.toFixed(2), rol: r });
    if (r) { p.role = r; p.pending = false; p.origenRol = 'LLM'; }
  }
  return res;
}

// ---------- orquestación ----------
async function correr() {
  $('#correr').disabled = true; $('#estado').textContent = 'Comenzando…';
  const sel = [...document.querySelectorAll('fieldset input:checked')].map(x => x.value);
  const device = $('#motor').value; const ncasos = +$('#ncasos').value;
  const corpus = await (await fetch(new URL('../corpus/corpus.json', import.meta.url))).json();
  const docs = corpus.docs.slice(0, ncasos);
  let gpu = null; try { const a = await navigator.gpu?.requestAdapter(); gpu = a ? { vendor: a.info?.vendor, arch: a.info?.architecture, f16: a.features.has('shader-f16') } : null; } catch {}
  const R = { version: 'v0.2-web', fecha: new Date().toISOString(), equipo: { ua: navigator.userAgent, memoriaGB: navigator.deviceMemory, nucleos: navigator.hardwareConcurrency, gpu }, motor: device, casos: docs.length, filas: [] };
  window.RESULTADOS = R;
  const base = docs.map(reglas); // A se reutiliza en D, E y F
  for (const k of sel) {
    try {
      log(`— ${k} —`); const t0 = ahora(); let salidas;
      if (k === 'A') salidas = docs.map(reglas);
      else if (k === 'B') { await cargarNER(device); salidas = []; for (const d of docs) salidas.push(aplicarNER(d.texto, await nerSpans(d.texto), [])); }
      else if (k.startsWith('C')) { const g = await cargarLLM(k.slice(1), device); salidas = []; for (const [i, d] of docs.entries()) { salidas.push(await soloLLM(d, g)); log(`  caso ${i + 1}/${docs.length}`); } }
      else if (k === 'D') { await cargarNER(device); salidas = []; for (const [i, d] of docs.entries()) { const b = clon(base[i]); salidas.push(aplicarNER(b.text, await nerSpans(b.text), b.sys)); } }
      else if (k.startsWith('E')) { const g = await cargarLLM(k.slice(1), device); salidas = []; for (const [i] of docs.entries()) { salidas.push(await rolesLLM(clon(base[i]), g)); log(`  caso ${i + 1}/${docs.length}`); } }
      else if (k.startsWith('F')) { await cargarNER(device); const g = await cargarLLM(k.slice(1), device); salidas = []; for (const [i] of docs.entries()) { const b = clon(base[i]); salidas.push(await rolesLLM(aplicarNER(b.text, await nerSpans(b.text), b.sys), g)); log(`  caso ${i + 1}/${docs.length}`); } }
      const seg = (ahora() - t0) / 1000;
      R.filas.push(resumir(k, docs, salidas, seg)); pintar(R); log(`${k} listo en ${seg.toFixed(1)} s`);
    } catch (e) { log(`ERROR en ${k}: ${e.message}`); R.filas.push({ clave: k, error: String(e.message || e) }); pintar(R); }
  }
  log('TERMINADO'); R.terminado = true; $('#correr').disabled = false; $('#bajar').disabled = false;
}
const clon = x => ({ text: x.text, sys: x.sys.map(p => ({ ...p, forms: [...p.forms] })) });

function resumir(k, docs, salidas, seg) {
  const m = docs.map((d, i) => medir(d, salidas[i]));
  const per = m.flatMap(x => x.porPersona); const tot = per.length;
  const conRol = per.filter(p => p.rol).length, ok = per.filter(p => p.ok).length;
  const porDif = {};
  for (const p of per) { const o = porDif[p.dificultad] ||= { total: 0, ok: 0 }; o.total++; if (p.ok) o.ok++; }
  const orig = m.reduce((a, x) => a + x.orig, 0), quedan = m.reduce((a, x) => a + x.quedan, 0);
  return {
    clave: k, fugasPct: +(100 * quedan / orig).toFixed(2), menciones: orig, sinCodigo: quedan,
    conRolPct: +(100 * conRol / tot).toFixed(1), rolesOkPct: +(100 * ok / tot).toFixed(1), precisionRolPct: conRol ? +(100 * ok / conRol).toFixed(1) : null,
    ejemplosFugas: [...new Set(m.flatMap(x => x.fugas))].slice(0, 20),
    dudas: m.reduce((a, x) => a + x.dudas, 0), falsosPositivos: m.reduce((a, x) => a + x.fp.length, 0), ejemplosFP: [...new Set(m.flatMap(x => x.fp))].slice(0, 12),
    segundos: +seg.toFixed(1), segPorCaso: +(seg / docs.length).toFixed(2), porDificultad: porDif,
  };
}
function pintar(R) {
  const col = [['clave', 'Combinación'], ['fugasPct', 'Nombres sin código %'], ['conRolPct', 'Con rol %'], ['rolesOkPct', 'Rol correcto %'], ['precisionRolPct', 'Precisión rol %'], ['dudas', 'Dudas'], ['falsosPositivos', 'Falsos positivos'], ['segPorCaso', 's/caso']];
  $('#tabla').innerHTML = `<table><tr>${col.map(c => `<th>${c[1]}</th>`).join('')}</tr>${R.filas.map(f => `<tr>${col.map(c => `<td>${f.error && c[0] !== 'clave' ? '<span class="mal">error</span>' : (f[c[0]] ?? '—')}</td>`).join('')}</tr>`).join('')}</table>`;
}
$('#correr').onclick = correr;
$('#bajar').onclick = () => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(window.RESULTADOS, null, 1)], { type: 'application/json' })); a.download = `Mediciones laboratorio IA ${new Date().toISOString().slice(0, 16).replace(/[:T]/g, ' ')}.json`; a.click(); };
window.correrLab = (claves, device = 'webgpu', n = 20) => { document.querySelectorAll('fieldset input[type=checkbox]').forEach(x => x.checked = claves.includes(x.value)); $('#motor').value = device; $('#ncasos').value = n; return correr(); };
$('#borrar').onclick = async () => { await caches.delete(CACHE); log('Modelos borrados de este navegador.'); };
(async () => { try { const e = await navigator.storage?.estimate?.(); if (e) log(`Espacio: ${(e.usage / 1e9).toFixed(2)} GB usados de ${(e.quota / 1e9).toFixed(1)} GB disponibles para esta página.`); } catch {} })();
log(`Módulos cargados. Reglas v0.17.3 listas. Núcleos: ${navigator.hardwareConcurrency || '?'}; varios hilos: ${self.crossOriginIsolated ? 'sí' : 'no (GitHub Pages)'}.`);
