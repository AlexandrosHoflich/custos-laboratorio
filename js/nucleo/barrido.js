// barrido.js — v0.17.1 (ajuste 0, P-36; ajuste 11a y 11g, P-40): reemplazo de nombres por palabras y barrido final de variantes.
// Módulo puro (sin red ni DOM). Se usa dentro de detect.js (applyPersons, pseudonymizeText, applyTable) y en las pruebas.
//
// 1) replaceVariants: cambia las variantes registradas de cada persona por su código en UNA pasada sobre las palabras del texto
//    (antes era una expresión regular por variante sobre todo el texto: con miles de variantes y expedientes de 900 páginas,
//    la página dejaba de responder). Mismo criterio que antes: sin tildes ni mayúsculas, la variante más larga primero.
// 2) sweepText: barrido final. Después de cambiar lo registrado, busca las formas que NUNCA se registraron y que la ronda 1 encontró
//    sin código (17,9 % de las menciones): nombre de pila suelto, nombre + segundo nombre, los dos apellidos, nombre + un apellido,
//    apellido después de «señora», mayúsculas, errores de escritura (clave fonética y una letra) y el resto de un nombre pegado a su
//    código («Madre-A Gómez»). También las siglas de cualquier persona codificada (11g). Ante la duda, codificar:
//    si una forma corta sirve para dos personas del caso (los apellidos de los hermanos, dos «Ana»), se codifica como un
//    FRAGMENTO (Persona-… con `frag: true`): no es una persona nueva, vuelve tal cual al poner los nombres reales.
import { norm, phon, tokEq, isGiven, isSurname, siglas, lowerVocab, garbled, _internal } from './detect.js';
// v0.17.2 (12d, P-56): departamentos que también son nombre o apellido del diccionario (los demás ya están en «nunca es persona»).
const DEPTS = new Set('bolivar cordoba santander caldas sucre cesar magdalena narino norte valle'.split(' '));
// v0.17.2 (12d): ¿palabra común? (está en «nunca es persona» y no es nombre del diccionario, o es una sigla de entidad)
const common = w => { const n = norm(w); if (_internal.DUAL.has(n) && (isGiven(w) || isSurname(w) || DEPTS.has(n))) return false; /* v0.17.3: «Niño», «Nariño», «Julio»… se deciden por su pista */ return (_internal.NOT_NAME.has(n) && !_internal.NAME_WORDS.has(n) && !isGiven(w) && !isSurname(w)) || ACRO.has(n); };
// v0.17.2 (12a, 12c): un código de persona (sin la forma :siglas o :nombre)
const PCODE = '(?:NNA-\\d{2}|(?:Madre|Padre|Abuela|Abuelo|Tia|Tio|Hermano|Cuidador|Agresor|Func|Persona)-[A-Z]{1,2})';
const SIG1 = '(?:\\p{Lu}\\.\\s?){2,7}\\p{Lu}\\.?|\\p{Lu}{3,8}';

const WRE = /[\p{L}\p{N}]+/gu;
const CODE_G = /\[(?:SIM|DOC|TEL|DIR|CORREO|NUM|BARRIO)-\d{1,4}\]|(?<![\p{L}\p{N}])(?:NNA-\d{2}|(?:Madre|Padre|Abuela|Abuelo|Tia|Tio|Hermano|Cuidador|Agresor|Func|Persona)-[A-Z]{1,2})(?::(?:siglas\.?|nombre))?(?![\p{L}\p{N}])/gu;
const isCap = w => /^\p{Lu}/u.test(w);
// v0.17.3: pista de persona justo antes de una palabra suelta («la señora Niño», «el niño Julio», «Dra. Nariño»)
const CUE_ANY = /(?:se[ñn]or[ae]?s?|sra|sr|ni[ñn][oa]s?|joven|adolescente|doctor[a]?|dra|dr|herman[oa]s?|t[ií][oa]|abuel[oa]|madre|padre|progenitor[a]?|profesional|defensor[a]?|psic[oó]log[oa]|trabajador[a]? social)\.?\s*$/i;
const ACRO = new Set('icbf pard nna sim eps ips ied nit sgsss snbf idrd caivas platin cavif capivi cespa srpa hcb cdi pae sena dane rut rues vif spa ets its vih tdah tea ese cai cc ti rc nuip ppt pep dc cz pdf onu oms unicef usaid acnur fgn inmlcf sic cra cll kra apto ok rh tsh imc'.split(' '));
const PLACE_CUE = /(localidad|municipio|barrio|vereda|ciudad|departamento|calle|carrera|avenida|diagonal|transversal|colegio|escuela|institucion|instituto|hospital|clinica|fundacion|jardin|universidad|sector|conjunto|urbanizacion|parque|plaza|estacion|centro zonal|cz|sede|comisaria|juzgado|empresa|edificio|hogar)\s+(?:de\s+(?:la\s+|los\s+|las\s+)?|del\s+|la\s+|el\s+)?$/;

function scan(text) {
  const S = [], E = []; WRE.lastIndex = 0; let m;
  while ((m = WRE.exec(text))) { S.push(m.index); E.push(m.index + m[0].length); }
  return { S, E };
}
// Por cada palabra, el índice del código que la contiene (o -1).
function codeMap(text, S) {
  const spans = []; CODE_G.lastIndex = 0; let m;
  while ((m = CODE_G.exec(text))) spans.push([m.index, m.index + m[0].length, m[0]]);
  const inC = new Int32Array(S.length).fill(-1); let k = 0;
  for (let i = 0; i < S.length; i++) { while (k < spans.length && spans[k][1] <= S[i]) k++; if (k < spans.length && spans[k][0] <= S[i] && S[i] < spans[k][1]) inC[i] = k; }
  return { spans, inC };
}

// ---------------- 1) Variantes registradas, en una pasada ----------------
// list: [[variante, código, soloConMayúscula]]. Devuelve { text, count }.
export function replaceVariants(text, list) {
  const map = new Map(); let maxW = 1; const first = new Set();
  for (const [v, code, cap] of list) {
    const k = norm(String(v || '')); if (!k || map.has(k)) continue;
    const ws = k.match(WRE); if (!ws) continue;
    map.set(k, { code, cap }); first.add(ws[0]); maxW = Math.max(maxW, ws.length);
  }
  if (!map.size || !text) return { text, count: 0 };
  const { S, E } = scan(text); const { inC } = codeMap(text, S);
  let out = '', last = 0, count = 0;
  for (let i = 0; i < S.length; i++) {
    if (inC[i] >= 0) continue;
    if (!first.has(norm(text.slice(S[i], E[i])))) continue;
    for (let j = Math.min(S.length - 1, i + maxW - 1); j >= i; j--) {
      const hit = map.get(norm(text.slice(S[i], E[j]))); if (!hit) continue;
      if (hit.cap && !isCap(text[S[i]])) continue;
      out += text.slice(last, S[i]) + hit.code; last = E[j]; count++; i = j; break;
    }
  }
  return { text: count ? out + text.slice(last) : text, count };
}

// ---------------- 2) Barrido final ----------------
const toks = s => (String(s || '').match(WRE) || []).filter(w => !_internal.CONNECT.has(norm(w)));
const strong = p => p.role !== 'Persona' || ['padron', 'lista', 'memoria'].includes(p.source) || p.status === 'confirmed' || (p.score ?? 0) >= 4;
const okSingle = w => { const n = norm(w); return n.length >= 3 && !(_internal.NOT_NAME.has(n) && !_internal.NAME_WORDS.has(n) && !_internal.DUAL.has(n)) && !ACRO.has(n) && !garbled(n); };
const CACHE = new WeakMap();
function sigOf(persons) { let s = persons.length + '|'; for (const p of persons) s += (p.code || '') + (p.status === 'discarded' ? 'x' : '') + (p.variants?.length || 0) + (p.solos?.length || 0) + ','; return s; }

function buildIndex(persons) {
  const sg = sigOf(persons); const c = CACHE.get(persons); if (c && c.sg === sg) return c;
  const live = persons.filter(p => p.status !== 'discarded' && p.code);
  const seq = new Map(), byFirst = new Map(), single = new Map(), tokSet = new Map(), exact = new Map(), byCode = new Map(), sig = new Map(), frags = new Map();
  const add = (m, k, p) => { let s = m.get(k); if (!s) m.set(k, s = new Set()); s.add(p); };
  for (const p of live) {
    byCode.set(p.code, p); for (const oc of p.oldCodes || []) if (!byCode.has(oc)) byCode.set(oc, p);
    // v0.17.2 (12d): un fragmento que es una palabra común («PREGUNTADO», «Para») se descarta: lo ya enviado vuelve tal cual
    if (p.frag) { if (toks(p.name).every(common)) { p.status = 'discarded'; p.reason = 'palabra común (v0.17.2)'; continue; } frags.set(norm(p.name), p); tokSet.set(p, new Set(toks(p.name).map(phon))); continue; }
    if (p.nickname) continue;
    const forms = [p.name, ...(p.variants || [])].map(toks).filter(t => t.length);
    const ts = new Set(), tn = new Set(); for (const f of forms) for (const w of f) { ts.add(phon(w)); tn.add(norm(w)); } for (const w of p.solos || []) { ts.add(phon(w)); tn.add(norm(w)); }
    tokSet.set(p, ts); exact.set(p, tn);
    for (const f of forms) {
      const t = f.slice(0, 6), n = t.length;
      // subsecuencias en orden (2 o más palabras) y el orden con los apellidos primero
      const seqs = [];
      for (let mask = 1; mask < (1 << n); mask++) { const sub = t.filter((_, i) => mask & (1 << i)); if (sub.length >= 2) seqs.push(sub); }
      if (n >= 3) { seqs.push([...t.slice(-2), ...t.slice(0, -2)]); seqs.push([t[n - 1], ...t.slice(0, -1)]); }
      for (const sq of seqs) { const ph = sq.map(phon); add(seq, ph.join(' '), p); const fk = ph[0] + '|' + ph.length; let a = byFirst.get(fk); if (!a) byFirst.set(fk, a = []); a.push([sq, p]); }
    }
    if (strong(p) || toks(p.name).every(w => isGiven(w) || isSurname(w))) for (const w of [...forms.flat(), ...(p.solos || [])]) if (okSingle(w)) add(single, phon(w), p);
    // siglas (11g): las del nombre y las de cada forma de 3 o más palabras; NNA desde 3 letras, los demás desde 4
    // v0.17.2 (12a, P-54): el hermano también desde 3 letras; la «Ch» y la «Ll» también como una letra («LCHLL»)
    const min = p.role === 'NNA' || p.role === 'Hermano' ? 3 : 4;
    for (const f of forms) if (f.length >= 3) for (const sgl of [f.map(w => w[0].toUpperCase()).join(''), f.map(w => /^(ch|ll)/i.test(w) ? w.slice(0, 2).toUpperCase() : w[0].toUpperCase()).join('')]) if (sgl.length >= min && !ACRO.has(sgl.toLowerCase())) add(sig, sgl, p);
  }
  // v0.17.2 (12c, P-59): el fragmento cuyas palabras son de UNA sola persona conocida pasa a su código
  const owner = new Map();
  for (const f of frags.values()) { const ft = [...tokSet.get(f)]; if (!ft.length) continue; const own = live.filter(q => !q.frag && !q.nickname && tokSet.has(q) && ft.every(t => tokSet.get(q).has(t))); if (own.length === 1) owner.set(f.code, own[0]); }
  const idx = { sg, seq, byFirst, single, tokSet, exact, owner, byCode, sig, frags, used: new Set(persons.flatMap(p => [p.code, ...(p.oldCodes || [])]).filter(Boolean)) };
  CACHE.set(persons, idx); return idx;
}
function cueRole(text, s) {
  const before = norm(text.slice(Math.max(0, s - 60), s));
  for (const [role, re] of _internal.ROLE_CUES) if (re.test(before)) return role;
  return null;
}
function nextPersona(used) { for (let i = 0; ; i++) { let s = ''; let n = i; do { s = String.fromCharCode(65 + (n % 26)) + s; n = Math.floor(n / 26) - 1; } while (n >= 0); const c = 'Persona-' + s; if (!used.has(c)) { used.add(c); return c; } } }

// v0.17.2 (12a, P-54): siglas por su lugar, aunque no sean de una persona del caso: la que va junto a otra sigla ya codificada
// («NNA-01:siglas y XXXX», «XXXX, NNA-01:siglas»), la que sigue a un código («Hermano-A - XXXX») y la de «Elaboró: XXX».
// Si las letras son las de una persona del caso, va con su código (:siglas); si no, como fragmento (ante la duda, codificar).
const sigWord = x => { const l = x.replace(/[.\s]/g, ''); return l.length >= 2 && !ACRO.has(l.toLowerCase()) && !_internal.NOT_NAME.has(norm(l)); };
function contextSiglas(out, ix, frag, inc) {
  const asSig = (raw, trailOk) => { const l = raw.replace(/[.\s]/g, ''); const dotted = /\./.test(raw); const set = ix.sig.get(l); inc();
    if (set && set.size === 1) { const p = [...set][0]; return p.code + (dotted ? ':siglas.' : ':siglas'); }
    return frag(raw.trim(), true).code; };
  const isSigCode = c => /:siglas/.test(c) || !!ix.byCode.get(c)?.isSigla;
  const CODE = '(' + PCODE + '(?::siglas\\.?)?)';
  const SEP = '(\\s*,\\s*|\\s+(?:y|e|o)\\s+|\\s*[-–/]\\s*)';
  const after = new RegExp(CODE + SEP + '(' + SIG1 + ')(?![\\p{L}\\p{N}])', 'gu');
  const before = new RegExp('(?<![\\p{L}\\p{N}.:\\[-])(' + SIG1 + ')' + SEP + CODE + '(?![\\p{L}\\p{N}])', 'gu');
  for (let k = 0; k < 6; k++) {
    const o0 = out;
    out = out.replace(after, (m, c, sep, sg) => { if (!sigWord(sg)) return m; const sgc = isSigCode(c); if (!sgc && !/^\s*[-–]\s*$/.test(sep)) return m; return c + sep + asSig(sg); });
    out = out.replace(before, (m, sg, sep, c) => { if (!sigWord(sg) || !isSigCode(c)) return m; return asSig(sg) + sep + c; });
    if (out === o0) break;
  }
  // v0.17.3 (agente A): en «Elaboró/Revisó/Proyectó» también la sigla de 2 letras («Elaboró: AM», «Revisó: J.R.»): ahí siempre es una persona.
  out = out.replace(new RegExp('((?:Elabor[oó]|Revis[oó]|Proyect[oó]|Aprob[oó]|Transcribi[oó]|Digit[oó]|ELABOR[OÓ]|REVIS[OÓ]|PROYECT[OÓ]|APROB[OÓ])\\s*(?:por)?\\s*[.:]?\\s*)(' + SIG1 + '|\\p{Lu}\\.\\s?\\p{Lu}\\.?|\\p{Lu}{2})(?![\\p{L}\\p{N}])', 'gu'), (m, pre, sg) => (sigWord(sg) || /^\p{Lu}\.?\s?\p{Lu}\.?$/u.test(sg)) ? pre + asSig(sg) : m);
  return out;
}
// v0.17.2 (12c, P-57, P-59): un nombre partido en códigos seguidos («Madre-B Persona-W», «NNA-01 Persona-C») vuelve a ser un solo
// código cuando lo que sigue es parte del nombre de esa persona, o un apellido suelto sin rol propio pegado a ella; el fragmento de una
// sola persona conocida pasa a su código. Dos personas con rol seguidas («Madre-A Padre-A») no se juntan.
function joinCodes(out, ix, persons, inc) {
  if (ix.owner.size) out = out.replace(new RegExp('(?<![\\p{L}\\p{N}-])(Persona-[A-Z]{1,2})(?![\\p{L}\\p{N}-]|:(?:siglas|nombre))', 'gu'), (m, c) => { const o = ix.owner.get(c); if (!o) return m; inc(); return o.code; });
  const re = new RegExp('(?<![\\p{L}\\p{N}-])(' + PCODE + ')((?:[ \\t]{1,3}' + PCODE + '){1,2})(?![\\p{L}\\p{N}-]|:(?:siglas|nombre))', 'gu');
  return out.replace(re, m => {
    const codes = m.split(/[ \t]+/); const ps = codes.map(c => ix.byCode.get(c)); if (ps.some(p => !p)) return m;
    const main = ps.find(p => !p.frag && p.role !== 'Persona') || ps.find(p => !p.frag); if (!main) return m;
    const mt = ix.tokSet.get(main) || new Set(); const add = [];
    for (let i = 0; i < ps.length; i++) {
      const q = ps[i]; if (q === main) continue;
      const qt = toks(q.name); const inMain = qt.length && qt.every(w => mt.has(phon(w)));
      if (inMain) continue;
      const weak = (q.frag || (q.role === 'Persona' && !strong(q))) && !q.isSigla && qt.length && qt.length <= 2 && qt.every(w => isSurname(w) || !isGiven(w)) && !qt.some(common);
      if (!weak || ps.indexOf(main) > i) return m; // lo que va antes del nombre, o una persona con rol: no se junta
      add.push(...qt);
    }
    if (add.length) { const nn = toks(main.name); const extra = add.filter(w => !nn.some(x => phon(x) === phon(w))); const full = extra.length ? String(main.name).trim() + ' ' + extra.join(' ') : String(main.name).trim(); // v0.17.3 (P-76): conserva «de», «del», «de la»
      if (!main.variants.some(v => norm(v) === norm(full))) main.variants.push(full);
      if (toks(full).length > nn.length) { main.name = full; main.siglas = siglas(full); }
      for (const w of add) mt.add(phon(w)); }
    inc(); return main.code;
  });
}

// Barrido final de un texto ya codificado con las personas del caso. Agrega fragmentos a `persons` si hace falta.
// Devuelve { text, count, frags }. Es idempotente: pasar dos veces no cambia nada.
export function sweepText(text, persons, opts = {}) {
  if (!text || !persons?.length) return { text, count: 0, frags: 0 };
  let ix = buildIndex(persons); if (!ix.seq.size && !ix.single.size && !ix.sig.size && !ix.frags.size) return { text, count: 0, frags: 0 };
  const vocab = opts.vocab || lowerVocab(text);
  let nFr = 0;
  const frag = (surface, isSig) => {
    const k = norm(surface); let p = ix.frags.get(k); if (p) return p;
    if (!isSig && toks(surface).every(common)) return null; // v0.17.2 (12d): una palabra común no se vuelve fragmento
    p = { name: surface.replace(/\s+/g, ' ').trim(), variants: [surface.replace(/\s+/g, ' ').trim()], role: 'Persona', code: nextPersona(ix.used), status: 'auto', frag: true, source: 'barrido', reason: 'parte de un nombre que comparten varias personas del caso (barrido final)', siglas: siglas(surface), ...(isSig ? { isSigla: true } : {}) };
    persons.push(p); ix.frags.set(k, p); ix.byCode.set(p.code, p); ix.tokSet.set(p, new Set(toks(p.name).map(phon))); nFr++;
    return p;
  };
  const resolve = (set, s, surface) => {
    if (set.size === 1) return [...set][0];
    const r = cueRole(text, s);
    if (r) { const m = [...set].filter(p => p.role === r || (r === 'Hermano' && p.role === 'NNA') || (r === 'NNA' && p.role === 'Hermano')); if (m.length === 1) return m[0]; }
    return frag(surface);
  };
  const { S, E } = scan(text); const { spans, inC } = codeMap(text, S);
  const ed = []; // ediciones [inicio, fin, texto]
  const gapOk = (a, b) => /^[ \t]{1,3}$/.test(text.slice(a, b));
  let prev = null; // { p, end, ei } código anterior pegado (para absorber el resto del nombre)
  const lastEnd = () => (ed.length ? ed[ed.length - 1][1] : -1);
  for (let i = 0; i < S.length; i++) {
    if (inC[i] >= 0) {
      const sp = spans[inC[i]]; if (S[i] !== sp[0] && !(sp[2][0] === '[' && S[i] === sp[0] + 1)) continue;
      const code = sp[2].replace(/:.*$/, ''); const p = ix.byCode.get(code);
      prev = p && !/:/.test(sp[2]) ? { p, end: sp[1], ei: -1, start: sp[0], code: sp[2] } : null;
      // resto del nombre ANTES del código («Gómez Madre-A» no, pero «Ana Madre-A» sí, si «Ana» es de esa persona)
      if (prev) { let k = i - 1, st = sp[0]; while (k >= 0 && inC[k] < 0 && S[k] > lastEnd() && E[k] <= st && gapOk(E[k], st) && isCap(text[S[k]]) && ix.tokSet.get(p)?.has(phon(text.slice(S[k], E[k]))) && i - k <= 3) { st = S[k]; k--; } if (st < sp[0]) { ed.push([st, sp[1], sp[2]]); prev.ei = ed.length - 1; } }
      while (i + 1 < S.length && inC[i + 1] === inC[i]) i++;
      continue;
    }
    const w = text.slice(S[i], E[i]); if (!isCap(w)) { if (!_internal.CONNECT.has(norm(w))) prev = null; continue; }
    if (common(w)) { prev = null; continue; } // v0.17.2 (12d)
    const ph = phon(w);
    // a) resto del nombre DESPUÉS de su código («Madre-A Gómez», «NNA-01 PARRA»)
    if (prev && gapOk(prev.end, S[i]) && ix.tokSet.get(prev.p)?.has(ph)) {
      if (prev.ei >= 0) ed[prev.ei][1] = E[i]; else { ed.push([prev.start, E[i], prev.code]); prev.ei = ed.length - 1; }
      prev.end = E[i]; continue;
    }
    prev = null;
    // b) varias palabras seguidas (nombre + apellido, los dos apellidos, nombre + segundo nombre, en otro orden, con errores)
    const run = [i]; for (let j = i + 1; j < S.length && run.length < 6; j++) { if (inC[j] >= 0) break; const wj = text.slice(S[j], E[j]); const g = text.slice(E[j - 1], S[j]); if (!/^\s{1,3}$/.test(g) || /\n/.test(g)) break; if (_internal.CONNECT.has(norm(wj)) && !isCap(wj)) { continue; } if (!isCap(wj)) break; run.push(j); }
    let done = false;
    for (let L = run.length; L >= 2 && !done; L--) {
      const ids = run.slice(0, L); const ws = ids.map(k => text.slice(S[k], E[k])); const phs = ws.map(phon);
      let set = ix.seq.get(phs.join(' '));
      if (!set && L <= 4) { const cand = ix.byFirst.get(phs[0] + '|' + L) || []; for (const [sq, p] of cand) if (sq.every((x, k) => tokEq(x, ws[k]))) (set ||= new Set()).add(p); }
      if (!set) continue;
      if (common(ws[0]) || common(ws[L - 1])) continue; // v0.17.2 (12d): «Para Díaz», «Días Parra»: no empieza ni termina en palabra común
      const s0 = S[ids[0]], e0 = E[ids[L - 1]]; const p = resolve(set, s0, text.slice(s0, e0)); if (!p) continue;
      ed.push([s0, e0, p.code]); prev = { p, end: e0, ei: ed.length - 1 }; i = ids[L - 1]; done = true;
    }
    if (done) continue;
    // c) una palabra sola (nombre de pila, apellido): con mayúscula, que no sea el comienzo de frase de una palabra común,
    //    ni un lugar («localidad de …», «colegio …»)
    if (common(w)) continue; // v0.17.2 (12d, P-56): «Para», «Nota», «Días», «PREGUNTADO»… nunca, aunque suenen como un apellido
    let set = ix.single.get(ph);
    if (!set) { const fr = ix.frags.get(norm(w)); if (fr) set = new Set([fr]); }
    if (!set) continue;
    const nw = norm(w);
    // v0.17.2 (12d): si la palabra solo se parece (clave fonética) y también se escribe en minúscula, es una palabra común
    if ((vocab.get(nw) || 0) >= 1 && ![...set].some(p => ix.exact.get(p)?.has(nw) || (p.frag && norm(p.name) === nw))) continue;
    const before = text.slice(Math.max(0, S[i] - 40), S[i]);
    const sentStart = /(^|[.!?:;\n]\s*|--- |\d{1,4}[/.-]\d{1,2}[/.-]\d{2,4}[ \t,.-]*|\d{1,2}:\d{2}(?:\s?[ap]\.?\s?m\.?)?[ \t,.-]*)$/i.test(before) || !before;
    if (sentStart && (vocab.get(nw) || 0) >= 1 && !isGiven(w)) continue;
    if (PLACE_CUE.test(norm(before))) continue;
    if (DEPTS.has(nw) && !cueRole(text, S[i]) && !CUE_ANY.test(text.slice(Math.max(0, S[i] - 30), S[i]))) continue; // v0.17.2 (12d): «Cartagena, Bolívar»
    if (_internal.DUAL.has(nw) && _internal.NOT_NAME.has(nw) && !cueRole(text, S[i]) && !CUE_ANY.test(text.slice(Math.max(0, S[i] - 30), S[i]))) continue; // v0.17.3: «La señora Niño», «el niño Julio» sí; «el Niño», «en Nariño» no
    const p = resolve(set, S[i], w); if (!p) continue; ed.push([S[i], E[i], p.code]); prev = { p, end: E[i], ei: ed.length - 1 };
  }
  let out = text, count = ed.length;
  if (ed.length) { let o = '', last = 0; for (const [a, b, t] of ed) { if (a < last) continue; o += text.slice(last, a) + t; last = b; } out = o + text.slice(last); }
  // d) siglas (11g): «SLPG», «S.L.P.G.» de cualquier persona codificada
  if (ix.sig.size) {
    out = out.replace(/(?<![\p{L}\p{N}.:\[-])((?:\p{Lu}\.\s?){3,8})(?![\p{L}\p{N}])|(?<![\p{L}\p{N}:\[-])(\p{Lu}{3,8})(?![\p{L}\p{N}\]-])/gu, (m, dotted, plain, off) => {
      const letters = (dotted || plain).replace(/[.\s]/g, ''); const set = ix.sig.get(letters); if (!set) return m;
      if (plain && (ACRO.has(letters.toLowerCase()) || _internal.NOT_NAME.has(norm(letters)))) return m;
      const trail = dotted && /\s$/.test(dotted) ? dotted.match(/\s+$/)[0] : '';
      const p = set.size === 1 ? [...set][0] : null;
      count++;
      if (p && p.siglas === letters) return p.code + (dotted ? ':siglas.' : ':siglas') + trail;
      return frag((dotted || plain).trim(), true).code + trail;
    });
  }
  out = contextSiglas(out, ix, frag, () => count++);
  out = joinCodes(out, ix, persons, () => count++);
  if (nFr) ix.sg = sigOf(persons);
  return { text: out, count, frags: nFr };
}

// Códigos anteriores de una persona (cambió de rol o se unió con otra) → su código de hoy, para que en lo que va a Claude
// cada persona tenga un solo código (P-39). La vuelta a nombres reales sigue leyendo los dos (oldCodes).
export function remapOldCodes(text, persons) {
  const m = new Map(); for (const p of persons || []) if (p.code && p.status !== 'discarded') for (const oc of p.oldCodes || []) if (oc !== p.code && !m.has(oc)) m.set(oc, p.code);
  if (!m.size || !text) return text;
  for (const p of persons) if (p.code && m.has(p.code)) m.delete(p.code); // un código vigente nunca se cambia
  CODE_G.lastIndex = 0;
  return text.replace(CODE_G, x => { if (x[0] === '[') return x; const [b, f] = x.split(':'); const n = m.get(b); return n ? n + (f ? ':' + f : '') : x; });
}
// v0.17.2 (12d y ajuste 6): al rehacer una salida desde lo ya codificado (sin el original), el fragmento que era una palabra común
// («PREGUNTADO», «Para») vuelve a ser la palabra. Solo fragmentos y solo palabras de «nunca es persona» (nunca un nombre del diccionario).
export function restoreCommon(text, persons) {
  const m = new Map(); for (const p of persons || []) if (p.frag && p.code && toks(p.name).length && toks(p.name).every(common)) { if (p.status !== 'discarded') { p.status = 'discarded'; p.reason = 'palabra común (v0.17.2)'; } m.set(p.code, p.name); }
  if (!m.size || !text) return text;
  return String(text).replace(/(?<![\p{L}\p{N}-])(Persona-[A-Z]{1,2})(?![\p{L}\p{N}-]|:(?:siglas|nombre))/gu, (x, c) => m.get(c) ?? x);
}
// Huella de la tabla de personas del caso: si cambió desde que se hizo una salida, la salida se rehace (barrido final).
export function personsSig(persons) { let h = 0; const s = sigOf(persons || []); for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0; return (h >>> 0).toString(36) + '.' + (persons || []).length; }
