// detect.js — Detección de personas y números, y seudonimización/reidentificación de texto.
// Módulo puro (sin acceso a red ni al DOM). Se usa en el navegador y en las pruebas.

import { GIVEN, SURN, NEVER } from './nombres.js';
import { replaceVariants, sweepText, restoreCommon } from './barrido.js'; // v0.17.1 (ajuste 0 y 11a): reemplazo por palabras y barrido final

const ACC = { a: 'aáàäâ', e: 'eéèëê', i: 'iíìïî', o: 'oóòöô', u: 'uúùüû', n: 'nñ', c: 'cç' };

// v0.17.3: norm() se llama cientos de miles de veces por lote con las mismas palabras; se guarda lo ya calculado (solo palabras y
// frases cortas, con tope de tamaño: no cambia ningún resultado, solo el tiempo).
const NORM_C = new Map();
export function norm(s) {
  if (s.length <= 64) { const c = NORM_C.get(s); if (c !== undefined) return c; }
  const r = s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\s+/g, ' ').trim();
  if (s.length <= 64) { if (NORM_C.size > 200000) NORM_C.clear(); NORM_C.set(s, r); }
  return r;
}

function escapeRe(s) { return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }

// Expresión regular que ignora tildes y mayúsculas para una variante de nombre.
export function variantRegex(v) {
  const n = norm(v);
  let src = '';
  for (const ch of n) {
    if (ACC[ch]) src += '[' + ACC[ch] + ACC[ch].toUpperCase() + ']';
    else if (ch === ' ') src += '\\s+';
    else src += escapeRe(ch);
  }
  return new RegExp('(?<![\\p{L}\\p{N}])' + src + '(?![\\p{L}\\p{N}])', 'giu');
}

// Palabras que empiezan con mayúscula pero NO son nombres de personas (instituciones, cargos, documentos,
// lugares genéricos, meses, términos del PARD, encabezados del SIM). Se comparan sin tildes y en minúscula.
const NOT_NAME = new Set((`
a al ante bajo con contra de del desde durante e el ella ellas ellos en entre era es esta este esto estos fue ha hacia hasta la las le les lo los mas me mi muy no nos o para pero por que quien se segun ser si sin sobre su sus tambien te tras un una uno unos usted y ya yo
lunes martes miercoles jueves viernes sabado domingo enero febrero marzo abril mayo junio julio agosto septiembre setiembre octubre noviembre diciembre
republica colombia colombiano colombiana instituto bienestar familiar familia familias icbf direccion servicios atencion sede nacional regional zonal centro cz
defensoria defensor defensora comisaria comisario comisaria fiscalia fiscal juzgado juez jueza policia infancia adolescencia procuraduria personeria registraduria medicina legal
hospital clinica eps ips sisben salud nueva sanitas compensar famisanar capital salud subred sur norte occidente oriente centro
colegio escuela institucion educativa ied jardin hogar hogares sustituto sustituta comunitario fami internado casa acogida operador operadora fundacion asociacion corporacion cmn imagina revivir
trabajo trabajadora trabajador social psicologia psicologo psicologa psicosocial nutricion nutricionista medico medica enfermera pediatra equipo tecnico interdisciplinario profesional profesionales
pard sim auto autos resolucion resoluciones ley leyes articulo articulos decreto codigo constitucion politica sentencia corte suprema constitucional consejo estado
verificacion derechos derecho restablecimiento proceso administrativo actuacion actuaciones seguimiento seguimientos informe informes valoracion valoraciones visita visitas
apertura medida medidas ubicacion medio institucional fallo vulneracion adoptabilidad reintegro cierre prorroga aval audiencia audiencias pruebas prueba
peticion peticiones observacion observaciones situaciones situacion generales general datos dato nombre nombres apellido apellidos documento identificacion fecha fechas
nna nino nina ninos ninas adolescente adolescentes menor menores madre padre progenitora progenitor abuela abuelo tia tio hermana hermano hermanos prima primo
senor senora sr sra dr dra doctor doctora licenciada licenciado ps ts nutr
bogota dc d.c cundinamarca soacha municipio departamento localidad barrio vereda ciudad kennedy bosa suba engativa usme ciudad bolivar fontibon tunjuelito rafael uribe chapinero teusaquillo
calle carrera avenida diagonal transversal kr cra cl cll av dg tv manzana mz casa apto apartamento torre bloque interior
total pagina paginas impresion generacion modificacion
entrevista entrevistas visita domiciliaria remision remisiones oficio oficios correo electronico telefono celular
asunto anexo anexos acta actas notificacion citacion constancia
hechos motivo ingreso antecedentes conclusiones recomendaciones concepto plan accion acciones
resumen hoja tabla columna anexo memoria lectura expediente expedientes formato formatos control indice
bienestar programa programas modalidad modalidades servicio unidad
si no ninguno ninguna otro otra otros otras cual cuales
reportado reportada reporta indica refiere manifiesta informa señala senala
primera infancia salud mental riesgo violencia sexual intrafamiliar maltrato abandono negligencia consumo spa
ministerio secretaria alcaldia gobernacion integracion
autoridad autoridades administrativa administrativas administrativos grupo grupos etnico etnica etnicos etnicas indigena afrodescendiente raizal palenquero rrom poblacion poblaciones
agente agentes ciudadano ciudadana ubicacion canal radicado peticionario peticionaria remitente
cordial cordiales saludo saludos atentamente cordialmente respetuosamente gracias agradezco estimado estimada estimados apreciado apreciada buenos buenas dias tardes noches
alergia alergias alimentaria alimentarias alimentario alimentarios alimentacion alimento alimentos dieta nutricional nutricionales dulces dulce postres postre papilla papillas compota coladas colada leche lacteos cereales cereal frutas fruta verduras verdura hortalizas carnes carne huevos huevo granos leguminosas tuberculos harinas grasas azucares azucar gaseosas comida comidas desayuno almuerzo cena onces refrigerio meriendas merienda lactancia materna formula biberon tetero suplemento suplementos micronutrientes vitamina vitaminas hierro
casi nunca siempre aveces veces frecuente frecuentes frecuencia ocasional ocasionales diario diaria diarios semanal semanales mensual quincenal anual nunca raramente
variable variables valor valores desviacion estandar promedio media mediana rango indicador indicadores puntaje puntuacion escala escalas percentil percentiles minimo maximo resultado resultados categoria categorias criterio criterios item items nivel niveles
perimetro cefalico braquial peso talla longitud estatura imc masa corporal circunferencia abdominal crecimiento desarrollo desnutricion obesidad sobrepeso delgadez riesgo aguda cronica retraso
vacuna vacunas vacunacion esquema control controles cita citas consulta consultas diagnostico diagnosticos tratamiento tratamientos medicamento medicamentos formula formulas dosis sintomas sintoma enfermedad enfermedades discapacidad condicion
motor fino grueso lenguaje cognitivo socioafectivo comunicacion conducta comportamiento emocional emocionales habilidades autonomia higiene sueno juego juegos rutina rutinas
grado curso asignatura asignaturas matematicas espanol ciencias naturales sociales ingles artes educacion fisica rendimiento academico academica escolar escolares asistencia
estrato vivienda servicios publicos acueducto alcantarillado energia gas ingresos egresos gastos arriendo propia arrendada familiar extensa nuclear monoparental recompuesta
nivel educativo ocupacion empleo independiente informal desempleado desempleada hogar estado civil soltero soltera casado casada union libre separado separada viudo viuda
observado observada evaluado evaluada aplica cumple pendiente pendientes completo completa incompleto incompleta adecuado adecuada inadecuado inadecuada normal alterado alterada
internacional nit paternos maternos paterno materno parentesco vif supervisora supervisor ejecutoriada ejecutoriado coordinadora coordinador fuente lleras naciones unidas universidad
`).split(/\s+/).filter(Boolean));
for (const w of NEVER) NOT_NAME.add(w);
// v0.17: verbos y palabras que suelen abrir la frase antes de un nombre («Comparece Rubén…», «Asisten Laura…»).
// v0.17.2 (ajuste 9, P-28, P-38): rótulos de teléfono y documento
for (const w of 'tel cel cc ced cedula telefono celular movil whatsapp'.split(' ')) NOT_NAME.add(w);
for (const w of 'senores senoras senorita senoritas doctores doctoras'.split(' ')) NOT_NAME.add(w); // v0.17.3 (agente A)
for (const w of 'comparece comparecen asiste asisten acude acuden refieren manifiestan informan firma firman cita citan entrevista entrevistan atiende atienden notifica notifican solicita solicitan presenta presentan llega llegan realiza realizan ingresa ingresan acompana acompanan ademas luego posteriormente hoy ayer actualmente asimismo igualmente finalmente inicialmente'.split(' ')) NOT_NAME.add(w); // v0.17 (P-09): palabras del ICBF, entidades y lugares que nunca son persona

// Conectores permitidos dentro de un nombre propio.
const CONNECT = new Set(['de', 'del', 'la', 'las', 'los', 'y']);

// Pistas de rol: se buscan en las palabras anteriores a la mención (texto normalizado).
const ROLE_CUES = [
  ['NNA', /(nino|nina|adolescente|nna|menor de edad|la menor|el menor|beneficiari[oa]|hij[oa] de|neonato|bebe|lactante)\s*(de nombre|llamad[oa])?\s*[,:]?\s*$/],
  ['Madre', /(madre|mama|progenitora|senora madre)\s*(biologica)?\s*(de nombre|senora|sra\.?)?\s*[,:]?\s*$/],
  ['Padre', /(padre|papa|progenitor|senor padre)\s*(biologico)?\s*(de nombre|senor|sr\.?)?\s*[,:]?\s*$/],
  ['Abuela', /(abuela|abuelita)\s*(materna|paterna)?\s*(de nombre|senora|sra\.?)?\s*[,:]?\s*$/],
  ['Abuelo', /(abuelo)\s*(materno|paterno)?\s*(de nombre|senor|sr\.?)?\s*[,:]?\s*$/],
  ['Tia', /(tia)\s*(materna|paterna)?\s*(de nombre|senora|sra\.?)?\s*[,:]?\s*$/],
  ['Tio', /(tio)\s*(materno|paterno)?\s*(de nombre|senor|sr\.?)?\s*[,:]?\s*$/],
  ['Hermano', /(herman[oa]s?|medio herman[oa])\s*(de nombre)?\s*[,:]?\s*$/],
  ['Cuidador', /(cuidador[a]?|acudiente|madre sustituta|padre sustituto|red de apoyo|compan[ae]ro sentimental|padrastro|madrastra|pareja)\s*(de nombre|senora|senor)?\s*[,:]?\s*$/],
  ['Agresor', /(presunt[oa] agresor[a]?|agresor[a]?|victimari[oa]|denunciad[oa])\s*(de nombre|senor|senora)?\s*[,:]?\s*$/],
  ['Func', /(defensor[a]? de familia|defensor[a]?|comisari[oa]|fiscal|juez[a]?|psicolog[oa]|trabajador[a]? social|nutricionista|profesional|funcionari[oa]|dra\.?|dr\.?|doctor[a]?|licenciad[oa]|ps\.?|ts\.?|elaborado por|registrado por|responsable|usuario)\s*[,:]?\s*$/],
];

// v0.17 (R38, P-25): pistas DESPUÉS del nombre («Ana Ruiz, madre del niño», «Luis Pérez (padre)», «…, en calidad de abuela»).
// La pista debe cerrar la frase o seguir con «de/del/biológica/materna…» para no tomar la etiqueta de la persona siguiente.
const AFTER_END = '(?=\\s*(?:[,.;:)|\\n]|$|-|\\s(?:de|del|biologic[oa]|matern[oa]|patern[oa]|mayor|menor|y|quien|identificad[oa]|con|c\\.?c|de la)\\b))'; // v0.17.2 (11i): «, hermano mayor», «… |»
const AFTER_PRE = '^\\s*[,(–|-]?\\s*(?:parentesco\\s*:?\\s*)?(?:quien es|que es|en (?:su )?calidad de|como|en condicion de|actua como)?\\s*(?:la |el |su |sus )?'; // v0.17.2 (11i): campo «Parentesco:» y columna de tabla
const ROLE_AFTER = [
  ['Madre', /(?:madre|mama|progenitora)/], ['Padre', /(?:padre|papa|progenitor)/],
  ['Abuela', /(?:abuela)/], ['Abuelo', /(?:abuelo)/], ['Tia', /(?:tia)/], ['Tio', /(?:tio)/],
  ['Hermano', /(?:herman[oa]|medio herman[oa])/],
  ['Cuidador', /(?:cuidador[a]?|acudiente|madre sustituta|padre sustituto|padrastro|madrastra|compan[ae]r[oa] sentimental|pareja de la (?:madre|progenitora)|red de apoyo)/],
  ['Agresor', /(?:presunt[oa] agresor[a]?|agresor[a]?|victimari[oa])/],
  ['Func', /(?:defensor[a]? de familia|comisari[oa] de familia|psicolog[oa]|trabajador[a]? social|nutricionista|docente|profesor[a]?|rector[a]?|orientador[a]?|medic[oa]|enfermer[oa]|abogad[oa]|funcionari[oa]|t\.?\s?s\.?|ps\.?)/],
  ['NNA', /(?:nna|nin[oa] beneficiari[oa]|beneficiari[oa]|menor de edad)/],
].map(([r, re]) => [r, new RegExp(AFTER_PRE + '(?:' + re.source + ')' + AFTER_END)]);
export function roleAfter(after) { for (const [r, re] of ROLE_AFTER) if (re.test(after)) return r; return null; }

const ROLE_ORDER = ['NNA', 'Madre', 'Padre', 'Abuela', 'Abuelo', 'Tia', 'Tio', 'Hermano', 'Cuidador', 'Agresor', 'Func', 'Persona'];

const UP = 'A-ZÁÉÍÓÚÑÜ';
const LO = 'a-záéíóúñü';
// Palabra con inicial mayúscula (Juan, Pérez) o toda en mayúsculas (JUAN, PÉREZ), mínimo 2 letras.
// v0.11 (PRI-06): un apellido compuesto con guion («Mejía-Rentería») es una sola palabra del nombre; «Madre-A» o «NNA-01» no lo son.
const WORD = `(?:[${UP}][${LO}]+|[${UP}]{2,})(?:-(?:[${UP}][${LO}]+|[${UP}]{2,}))?`;
const NAME_RUN = new RegExp(`${WORD}(?:[ \\t]+(?:(?:de|del|de la|de las|de los|y)[ \\t]+)?${WORD}){1,9}`, 'gu'); // no cruza saltos de línea (v0.17: hasta 10 palabras, para poder partir «X y Y» y listas pegadas)

// Nombres y apellidos frecuentes que también son palabras comunes (luz, rosa, flores…): nunca se descartan por el vocabulario.
const NAME_WORDS = new Set(`luz rosa paz cruz flor esperanza pilar rocio mercedes soledad dolores consuelo amparo alba gloria victoria angeles blanca nieves socorro milagros fe angel leon santos rey reyes rios rivera campos flores castillo prado vega montes torres guerra caballero mora rojas leal franco bueno salas parra pena estrella marina rosario concepcion asuncion trinidad caridad libertad azucena violeta margarita jazmin dulce celeste cielo mar sol estela aurora iris perla esmeralda clemente justo modesto prudencio salvador fortunato severo serena`.split(/\s+/));

// Vocabulario en minúscula del propio documento: si una palabra aparece escrita en minúscula,
// es una palabra común (historia, tarjeta, respuesta…) y no un nombre propio.
export function lowerVocab(text) {
  const v = new Map();
  // v0.17.3 (P-65): no cuenta las palabras dentro de correos, enlaces o usuarios («ana.prada@…», «…/ramirez»).
  const re = /(?<![\p{L}@._\/\\-])[a-záéíóúñü]{3,}(?![\p{L}@_\/]|[.-][\p{L}\d])/gu; let m;
  while ((m = re.exec(text))) { const n = norm(m[0]); v.set(n, (v.get(n) || 0) + 1); }
  return v;
}

let VOCAB = new Map();
let CAPV = new Map(); // v0.17.3 (P-65): veces que cada palabra va con mayúscula inicial (o toda en mayúscula)
function capVocab(text) { const v = new Map(); const re = /(?<![\p{L}])\p{Lu}[\p{L}]{2,}(?![\p{L}])/gu; let m; while ((m = re.exec(text))) { const n = norm(m[0]); v.set(n, (v.get(n) || 0) + 1); } return v; }
// v0.17.1 (11d, P-43): texto ilegible (fuente sin corregir) no es nombre: sin vocales, con pocas vocales o con 5 consonantes seguidas.
export function garbled(n) { const l = n.replace(/[^a-zñ]/g, ''); if (l.length < 4) return false; const v = (l.match(/[aeiouy]/g) || []).length; return !v || (l.length >= 6 && v / l.length < 0.25) || /[^aeiouy]{5}/.test(l); }
// v0.17.3 (auditoría hostil, P-60): apellidos que también son palabras de «nunca es persona» («Niño», «Bolívar», «Uribe») o nombres que
// también son meses («Julio»): dentro de un nombre, después de un nombre de pila o un apellido y antes de otra palabra de nombre (o
// después de dos), cuentan como parte del nombre («Gloria Niño Pardo»). Solos o al comienzo siguen sin ser persona.
const DUAL = new Set(['nino', 'nina', 'bolivar', 'narino', 'caldas', 'cordoba', 'santander', 'toledo', 'uribe', 'julio', 'abril', 'rafael', 'cruz', 'paz', 'leon', 'rey', 'reyes', 'rosa', 'luz', 'flor', 'prado', 'mora', 'lobo', 'pena', 'rios', 'flores', 'dias', 'mercedes', 'consuelo', 'amparo', 'victoria', 'pastor', 'rosario', 'dolores', 'pilar', 'socorro', 'soledad', 'esperanza', 'milagros', 'angeles', 'concepcion']);
// v0.17.3 (auditoría hostil, P-60 b): al COMIENZO de un nombre, un nombre de pila que también es mes o palabra («Julio César Patiño»,
// «Abril Patiño Rueda», «Luz Marina…») cuenta si lo siguen dos palabras de nombre, o una que sea nombre o apellido del diccionario;
// nunca después de una cifra y «de» («15 de Julio de 2024»).
function dualLead(w, seg, words, wi, text, i) {
  const n = norm(w); if (seg.length || !DUAL.has(n) || !(isGiven(w) || ['abril', 'julio'].includes(n)) || !/^\p{Lu}/u.test(w)) return false;
  if (/\d\s*(?:de|del)?\s*$/i.test(text.slice(Math.max(0, i - 12), i))) return false;
  const nx = words.slice(wi + 1).filter(x => !CONNECT.has(norm(x)));
  if (!nx.length || !isNameToken(nx[0]) || !/^\p{Lu}/u.test(nx[0])) return false;
  return (nx[1] && isNameToken(nx[1]) && /^\p{Lu}/u.test(nx[1])) || isGiven(nx[0]) || isSurname(nx[0]);
}
function dualInside(w, seg, next) {
  const n = norm(w); if (!DUAL.has(n) || !/^\p{Lu}/u.test(w) || !seg.length) return false;
  const prev = seg.filter(x => !CONNECT.has(norm(x.w))); if (!prev.length || !isGiven(prev[0].w)) return false; // el nombre empieza por un nombre de pila
  const last = prev[prev.length - 1]; if (!(isGiven(last.w) || isSurname(last.w) || last.dual)) return false;
  if (next && /^\p{Lu}/u.test(next) && !CONNECT.has(norm(next)) && (isNameToken(next) || DUAL.has(norm(next)))) return true;
  return prev.length >= 2 && prev.every(x => isGiven(x.w) || isSurname(x.w) || x.dual);
}
function isNameToken(t) {
  const n = norm(t);
  if (CONNECT.has(n)) return true;
  if (n.length < 3) return false;
  if (NOT_NAME.has(n)) return false;
  if (garbled(n)) return false;
  // v0.17.3 (auditoría hostil con la muestra real, P-65): un nombre o apellido del diccionario no se descarta porque aparezca algunas
  // veces en minúscula («a juan esteban se le dificulta»); solo si en el texto va en minúscula más del doble de veces que con mayúscula.
  if (!NAME_WORDS.has(n) && (VOCAB.get(n) || 0) >= 2 && !((isGiven(t) || isSurname(t)) && (VOCAB.get(n) || 0) <= 2 * (CAPV.get(n) || 0) + 1)) return false;
  return true;
}

// Recorta una secuencia de palabras a la parte que parece nombre (sin palabras de la lista NOT_NAME en los extremos).
function trimRun(words, keep = []) {
  let s = 0, e = words.length - 1;
  while (s <= e && ((!isNameToken(words[s]) && !keep[s]) || CONNECT.has(norm(words[s])))) s++;
  while (e >= s && ((!isNameToken(words[e]) && !keep[e]) || CONNECT.has(norm(words[e])))) e--;
  return [s, e];
}

// Extrae candidatos de nombres de personas con su contexto previo.
export function findCandidates(text, vocab) {
  VOCAB = vocab || lowerVocab(text); CAPV = capVocab(text);
  const out = [];
  NAME_RUN.lastIndex = 0;
  let m;
  while ((m = NAME_RUN.exec(text))) {
    const raw = m[0];
    const words = raw.split(/\s+/);
    // Dividir la secuencia en tramos separados por palabras que no son nombre
    let seg = [];
    let offset = m.index;
    const pushSeg = () => {
      if (!seg.length) return;
      const ws = seg.map(x => x.w);
      let [s, e] = trimRun(ws, seg.map(x => x.dual));
      // v0.17: palabra común al comienzo de la frase antes de un nombre de pila («Asiste Carlos Pérez», «También Rosa Díaz»).
      while (e - s >= 2 && (VOCAB.get(norm(ws[s])) || 0) >= 1 && !isGiven(ws[s]) && !isSurname(ws[s]) && isGiven(ws[s + 1])) s++;
      if (e >= s) {
        const core = seg.slice(s, e + 1);
        // v0.17 (P-10a): «Juan Pérez y María Gómez» son dos personas (cada lado con 2 palabras o más).
        const parts = []; let cur = [];
        for (const x of core) { if (norm(x.w) === 'y') { parts.push(cur); cur = []; } else cur.push(x); }
        parts.push(cur);
        // v0.17.3 (agente A, P-67): dos personas seguidas sin coma («Juan Pérez María Gómez»): si el tramo empieza por un nombre de pila y
        // más adelante un nombre de pila sigue a un apellido, con al menos dos palabras después, son dos personas.
        for (let pi = 0; pi < parts.length; pi++) { const pp = parts[pi]; const ws = pp.filter(x => !CONNECT.has(norm(x.w)));
          const gOnly = w => isGiven(w) && !isSurname(w), sOnly = w => isSurname(w) && !isGiven(w);
          const f0 = ws.findIndex(x => gOnly(x.w)); if (f0 < 0 || ws.length - f0 < 4) continue;
          for (let k = f0 + 2; k <= ws.length - 2; k++) if (gOnly(ws[k].w) && sOnly(ws[k - 1].w)) { const at = pp.indexOf(ws[k]); parts.splice(pi, 1, pp.slice(0, at), pp.slice(at)); break; } }
        const big = parts.map(pp => pp.filter(x => !CONNECT.has(norm(x.w))).length);
        // v0.17.1 (11b, P-41): también «Nombre y Nombre» («los hermanos Juan y Pedro», «Ana María y José Pérez»): se parte si cada lado
        // tiene nombre y apellido o es un nombre de pila del diccionario. El lado de una sola palabra queda como candidato suelto.
        const sideOk = (pp, n) => { if (n >= 2) return true; if (n !== 1) return false; const w = pp.find(x => !CONNECT.has(norm(x.w))).w; return isGiven(w) || !isSurname(w); };
        const groups = parts.length > 1 && big.every((n, i) => sideOk(parts[i], n)) && big.some(n => n >= 1) ? parts : [core];
        let prevC = null;
        for (const g0 of groups) {
          let a = 0, b = g0.length - 1; while (a <= b && CONNECT.has(norm(g0[a].w))) a++; while (b >= a && CONNECT.has(norm(g0[b].w))) b--;
          const g = g0.slice(a, b + 1); if (!g.length) continue;
          const tokens = g.map(x => x.w).filter(w => !CONNECT.has(norm(w)));
          if ((tokens.length >= 2 || (tokens.length === 1 && groups.length > 1)) && tokens.length <= 6) {
            const start = g[0].i, end = g[g.length - 1].i + g[g.length - 1].w.length;
            const cc = { text: text.slice(start, end), start, end, tokens, single: tokens.length === 1, pos: g.filter(x => !CONNECT.has(norm(x.w))).map(x => [x.i, x.i + x.w.length]), yPrev: groups.length > 1 ? prevC : null };
            out.push(cc); prevC = cc;
          }
        }
      }
      seg = [];
    };
    let pos = m.index;
    for (let wi = 0; wi < words.length; wi++) {
      const w = words[wi];
      const i = text.indexOf(w, pos);
      pos = i + w.length;
      if (isNameToken(w)) seg.push({ w, i }); else if (dualInside(w, seg, words[wi + 1]) || dualLead(w, seg, words, wi, text, i)) seg.push({ w, i, dual: true });
      else pushSeg();
    }
    pushSeg();
  }
  // Apodos: alias X, apodado X, le dicen X, conocido como X, y nombres entre comillas ("el Mono").
  const NICK = /(?:\b(?:alias|apodad[oa]|apodo|le dicen|le apodan|conocid[oa] como)\s+["«“']?((?:el|la)\s+)?([A-ZÁÉÍÓÚÑ][a-záéíóúñü]{2,}(?:\s+[A-ZÁÉÍÓÚÑ][a-záéíóúñü]{2,})?)["»”']?)|["«“]((?:el|la)\s+)?([A-ZÁÉÍÓÚÑ][a-záéíóúñü]{2,})["»”]/gu;
  let k2;
  while ((k2 = NICK.exec(text))) {
    const word = k2[2] || k2[4];
    if (!word || NOT_NAME.has(norm(word))) continue;
    const art = k2[1] || k2[3] || '';
    const start = text.indexOf(word, k2.index) - art.length;
    out.push({ text: art + word, start, end: start + art.length + word.length, tokens: [art + word], nickname: true });
  }
  // v0.3.2: campos del SIM («Agente:», «Ciudadano:»…): el nombre que sigue se toma aunque esté en minúsculas.
  out.push(...labelCandidates(text));
  for (const c of out) {
    const before = norm(text.slice(Math.max(0, c.start - 60), c.start));
    c.role = null;
    for (const [role, re] of ROLE_CUES) if (re.test(before)) { c.role = role; c.cueSide = 'antes'; break; }
    if (!c.role) { const ra = roleAfter(norm(text.slice(c.end, c.end + 70))); if (ra) { c.role = ra; c.cueSide = 'despues'; } }
    // v0.17.2 (12e, P-58): familia antes que cargo. Si la pista de antes es de cargo y la de después es de familia («Trabajadora social:
    // Rosa …, tía materna»), gana la de familia y la de cargo queda anotada (la persona sale con [VERIFICAR rol]).
    else if (c.role === 'Func') { const ra = roleAfter(norm(text.slice(c.end, c.end + 70))); if (ra && ra !== 'Func' && ra !== 'NNA') { c.role2 = 'Func'; c.role = ra; c.cueSide = 'despues'; } }
    if (c.labelRole) { c.role = c.labelRole; c.cueSide = 'campo'; }
    // «los hermanos X y Y», «los niños X y Y», «las profesionales X y Y»: el segundo toma la pista del primero.
    if (!c.role && c.yPrev?.role && ['Hermano', 'NNA', 'Func', 'Cuidador'].includes(c.yPrev.role)) { c.role = c.yPrev.role; c.cueSide = c.yPrev.cueSide; }
    c.caps = c.tokens.every(t => t === t.toUpperCase());
  }
  return out;
}

// ---- Campos del SIM (bloque «Observación de la petición») ----
const LABEL_RE = /(?<![\p{L}])(Agente|Ciudadan[oa]|Profesional|Funcionari[oa]|Responsable|Peticionari[oa]|Usuari[oa]|Remitente|Elaborad[oa] por|Registrad[oa] por)\s*:\s*/giu;
const LABEL_ROLE = { agente: 'Func', profesional: 'Func', funcionario: 'Func', funcionaria: 'Func', responsable: 'Func', usuario: 'Func', usuaria: 'Func', 'elaborado por': 'Func', 'elaborada por': 'Func', 'registrado por': 'Func', 'registrada por': 'Func' };
const STOP_LABEL = /^(agente|ubicacion|direccion|canal|telefono|radicado|fecha|ciudadan[oa]|observaciones?|estado|tipo|correo|celular|documento|identificacion|peticion|no)$/;
export function labelCandidates(text) {
  const out = []; let m; LABEL_RE.lastIndex = 0;
  while ((m = LABEL_RE.exec(text))) {
    const start = m.index + m[0].length; const tail = text.slice(start, start + 90);
    const words = []; const wre = /\S+/g; let w;
    while ((w = wre.exec(tail))) {
      const raw = w[0].replace(/[,;.]+$/, ''); const n = norm(raw.replace(/:$/, ''));
      if (!/^[\p{L}][\p{L}'-]*$/u.test(raw) || STOP_LABEL.test(n) || w[0].endsWith(':')) break;
      words.push({ w: raw, i: start + w.index });
      if (/[,;]$/.test(w[0]) || words.length >= 7) break;
    }
    while (words.length && CONNECT.has(norm(words[words.length - 1].w))) words.pop();
    const tokens = words.map(x => x.w).filter(x => !CONNECT.has(norm(x)));
    if (tokens.length < 2 || tokens.length > 6) continue;
    if (tokens.some(t => NOT_NAME.has(norm(t)))) continue; // entidad (comisaría, juzgado…) o expresión: no es persona
    const s0 = words[0].i, e0 = words[words.length - 1].i + words[words.length - 1].w.length;
    out.push({ text: text.slice(s0, e0), start: s0, end: e0, tokens, labelRole: LABEL_ROLE[norm(m[1])] || 'Persona' });
  }
  return out;
}
// Lo que sigue a «Ubicación:» es un sitio (sede, barrio, centro zonal): nunca es persona.
export function labelPlaces(text) {
  const set = new Set(); const re = /(?<![\p{L}])Ubicaci[oó]n\s*:\s*([^\n:]{2,80}?)(?=\s+(?:Direcci[oó]n|Canal|Tel[eé]fono|Radicado|Agente|Ciudadan[oa])\b|\n|$)/giu; let m;
  while ((m = re.exec(text))) for (const part of m[1].split(/\s+-\s+|,/)) { const k = norm(part.trim()); if (k) { set.add(k); set.add(k.replace(/^(cz|centro zonal|sede)\s+/, '')); } }
  return set;
}

const keyOf = tokens => tokens.map(norm).join(' ');

// ---------------- v0.17 (P-24): unión de variantes del mismo nombre ----------------
// Clave fonética del español: sin tildes, letras dobles, h muda, y/i, ll/y, z/s, c/k/qu, v/b, ph/f, th/t, x inicial/j.
const PHC = new Map(); // v0.17.1 (ajuste 0, P-36): la clave fonética se calcula una sola vez por palabra
export function phon(w) {
  const w0 = String(w || ''); const hit = PHC.get(w0); if (hit !== undefined) return hit;
  const r = phon0(w0); if (PHC.size > 300000) PHC.clear(); PHC.set(w0, r); return r;
}
function phon0(w) {
  let s = norm(String(w || '')).replace(/[^a-z]/g, '');
  s = s.replace(/ph/g, 'f').replace(/th/g, 't').replace(/sh/g, 's').replace(/jh/g, 'j').replace(/^h/, '').replace(/([aeiou])h/g, '$1').replace(/h$/, '')
    .replace(/^x/, 'j').replace(/ll/g, 'y').replace(/^y(?=[aeiou])/, 'j').replace(/y/g, 'i').replace(/qu(?=[ei])/g, 'k').replace(/c(?=[ei])/g, 's').replace(/c/g, 'k')
    .replace(/z/g, 's').replace(/v/g, 'b').replace(/w/g, 'u').replace(/gu(?=[ei])/g, 'g').replace(/(.)\1+/g, '$1');
  return s;
}
function lev1(a, b) { // ¿distancia de edición ≤ 1?
  if (a === b) return true; const la = a.length, lb = b.length; if (Math.abs(la - lb) > 1) return false;
  let i = 0, j = 0, d = 0;
  while (i < la && j < lb) { if (a[i] === b[j]) { i++; j++; continue; } if (++d > 1) return false; if (la > lb) i++; else if (lb > la) j++; else { i++; j++; } }
  return d + (la - i) + (lb - j) <= 1;
}
// v0.17.1 (11c): una letra de diferencia solo une si no son dos nombres o dos apellidos distintos del diccionario (Mario/María, Daniel/Daniela).
const genderPair = (x, y) => (x.length === y.length && x.slice(0, -1) === y.slice(0, -1) && /[ao]/.test(x.at(-1)) && /[ao]/.test(y.at(-1))) || x + 'a' === y || y + 'a' === x;
export function tokEq(a, b) { const x = phon(a), y = phon(b); if (x === y) return true; if (x.length < 5 || y.length < 5 || !lev1(x, y) || genderPair(x, y)) return false; const na = norm(a), nb = norm(b); return !((GIVEN.has(na) && GIVEN.has(nb)) || (SURN.has(na) && SURN.has(nb))); }
const nameToks = n => String(n || '').split(/\s+/).filter(w => w && !CONNECT.has(norm(w)));
export const isGiven = w => GIVEN.has(norm(w)) || NAME_WORDS.has(norm(w));
export const isSurname = w => SURN.has(norm(w));
// ¿Los dos nombres son la misma persona? 'igual' (mismas palabras, en cualquier orden), 'parte' (el corto está dentro del largo
// y lleva el primer nombre, o son los dos apellidos del largo) o null.
export function nameRel(a, b) {
  const A = nameToks(a), B = nameToks(b); if (A.length < 2 || B.length < 2) return null;
  const [S, L] = A.length <= B.length ? [A, B] : [B, A];
  const used = new Set(); const idx = [];
  for (const w of S) { const k = L.findIndex((x, i) => !used.has(i) && tokEq(w, x)); if (k < 0) return null; used.add(k); idx.push(k); }
  if (S.length === L.length) return 'igual';
  if (idx.includes(0)) return 'parte';
  // v0.17.1 (11c): el segundo nombre con los apellidos («Johana Parra» de «Marisol Johana Parra Gil»), en orden
  if (idx[0] === 1 && idx.every((k, i) => !i || k > idx[i - 1]) && (L.length >= 4 || (L.length === 3 && isGiven(L[1]) && !isSurname(L[1]))) && !isSurname(S[0])) return 'parte';
  // solo apellidos: las dos últimas palabras del largo, y el corto no empieza con un nombre de pila
  if (S.length === 2 && L.length >= 3 && idx[0] === L.length - 2 && idx[1] === L.length - 1 && (!isGiven(S[0]) || isSurname(S[0]))) return 'apellidos';
  return null;
}
const ROLE_FAMILY = new Set(['Madre', 'Padre', 'Abuela', 'Abuelo', 'Tia', 'Tio', 'Cuidador', 'Agresor', 'Func', 'NNA', 'Hermano']);
// Une, dentro de un caso, las personas que son la misma (una persona = un código). Lo ambiguo (dos candidatos) no se une.
export function unifyVariants(persons) {
  const live = persons.filter(p => p.status !== 'discarded' && !p.frag && !p.nickname); // v0.17.1: los fragmentos del barrido no se unen
  // v0.17.1 (11b): el NNA del caso y «hermano(a)» son compatibles (en «los hermanos Sofía y Mateo» la NNA también es hermana).
  const roleOk = (p, q) => !(ROLE_FAMILY.has(p.role) && ROLE_FAMILY.has(q.role) && p.role !== q.role) || [p.role, q.role].sort().join() === 'Hermano,NNA';
  const strongSrc = p => p.source === 'padron' || p.source === 'lista' || p.source === 'memoria' || p.status === 'confirmed';
  let merged = 0;
  const gone = new Set();
  // v0.17.1 (ajuste 0, P-36): índice por palabra (clave fonética): cada persona se compara solo con quienes comparten una palabra.
  const idx = new Map(); const toksOf = new Map();
  for (const q of live) { const ts = new Set(nameToks(q.name).map(phon)); toksOf.set(q, ts); for (const t of ts) { let a = idx.get(t); if (!a) idx.set(t, a = []); a.push(q); } }
  // v0.17.2: la unión de dos personas (antes estaba dentro del recorrido); `pick` se queda con lo de `p`
  function fold(pick, p) {
    // el que se queda: el que ya tiene código (enviado antes), si no el más largo
    let [main, other] = pick.code && !p.code ? [pick, p] : p.code && !pick.code ? [p, pick] : [pick, p];
    if (!pick.code && p.code && nameToks(pick.name).length > nameToks(p.name).length) { main.name = pick.name; }
    for (const v of [other.name, ...(other.variants || [])]) if (!main.variants.some(x => norm(x) === norm(v))) main.variants.push(v);
    if (other.code) { main.oldCodes ||= []; for (const c of [other.code, ...(other.oldCodes || [])]) if (c !== main.code && !main.oldCodes.includes(c)) main.oldCodes.push(c); }
    if ((!main.role || main.role === 'Persona' || (main.role === 'Hermano' && other.role === 'NNA')) && other.role && other.role !== 'Persona') { if (main.code) { main.oldCodes ||= []; if (!main.oldCodes.includes(main.code)) main.oldCodes.push(main.code); main.code = null; } main.role = other.role; main.roleSrc = other.roleSrc; }
    for (const [k, v] of Object.entries(other.cues || {})) (main.cues ||= {})[k] = (main.cues[k] || 0) + v;
    main.mentions = (main.mentions || 0) + (other.mentions || 0);
    if (other.status === 'confirmed' || (other.status === 'auto' && main.status === 'pending')) main.status = other.status;
    if (other.source === 'padron' || other.source === 'lista') main.source ||= other.source;
    if (other.first !== undefined && (main.first === undefined || other.first < main.first)) main.first = other.first;
    main.unidas = (main.unidas || 0) + 1 + (other.unidas || 0);
    if (other.roleConflict) main.roleConflict = true;
    for (const v of other.solos || []) if (!(main.solos ||= []).includes(v)) main.solos.push(v);
    for (const t of nameToks(other.name).map(phon)) { let a = idx.get(t); if (!a) idx.set(t, a = []); if (!a.includes(main)) a.push(main); }
    gone.add(other); merged++; return main;
  }
  // de los más cortos a los más largos: cada corto busca su largo
  const byLen = [...live].sort((a, b) => nameToks(a.name).length - nameToks(b.name).length);
  for (const p of byLen) {
    if (gone.has(p)) continue;
    const pt = nameToks(p.name);
    // v0.17.1 (11b): una persona de una sola palabra («Juan», de «los hermanos Juan y Pedro») se une con la única persona del caso
    // que tiene ese nombre de pila (con roles compatibles); si hay dos, queda aparte (ante la duda, codificada aparte).
    if (pt.length === 1) {
      const c1 = (idx.get(phon(pt[0])) || []).filter(q => q !== p && !gone.has(q) && nameToks(q.name).length >= 2 && tokEq(nameToks(q.name)[0], pt[0]) && roleOk(p, q));
      if (c1.length !== 1) continue;
      const q = c1[0]; (q.solos ||= []).includes(pt[0]) || q.solos.push(pt[0]); for (const v of p.solos || []) if (!q.solos.includes(v)) q.solos.push(v);
      if (p.code) { q.oldCodes ||= []; for (const c of [p.code, ...(p.oldCodes || [])]) if (c !== q.code && !q.oldCodes.includes(c)) q.oldCodes.push(c); }
      if ((!q.role || q.role === 'Persona' || (q.role === 'Hermano' && p.role === 'NNA')) && p.role && p.role !== 'Persona') { if (q.code) { q.oldCodes ||= []; if (!q.oldCodes.includes(q.code)) q.oldCodes.push(q.code); q.code = null; } q.role = p.role; q.roleSrc = p.roleSrc; }
      q.mentions = (q.mentions || 0) + (p.mentions || 0); q.unidas = (q.unidas || 0) + 1; gone.add(p); merged++; continue;
    }
    const near = new Set(); for (const t of new Set(pt.map(phon))) for (const q of idx.get(t) || []) near.add(q);
    // también por variante de una letra (Yeferson/Yefferson ya coinciden por la clave; Estefanía/Stefanía no): se busca por el resto de palabras
    // v0.17.3 (auditoría hostil, P-80): se compara con las formas PROPIAS de la persona, no con las formas cortas que agregó
    // `expandVariants` («Marcela Rojas» de «Marcela Rojas Pinto»): si no, en el segundo archivo o al «Poner al día», la tía y la
    // trabajadora social que comparten nombre y primer apellido quedaban en un solo código.
    const own = [p.name, ...(p.variants || []).filter(v => nameToks(v).length >= Math.min(3, pt.length))];
    let cands = [...near].filter(q => q !== p && !gone.has(q) && nameToks(q.name).length >= pt.length && own.some(v => nameRel(v, q.name)));
    if (!cands.length) continue;
    const eq = cands.filter(q => nameRel(p.name, q.name) === 'igual');
    // v0.17.1 (11c): con varios posibles, primero los de rol compatible y, si quien busca no es funcionario, los familiares antes
    // que un funcionario (no pegar una forma corta al funcionario si hay un familiar compatible).
    if (!eq.length && cands.length > 1) { cands = cands.filter(q => roleOk(p, q)); if (p.role !== 'Func' && cands.some(q => q.role !== 'Func')) cands = cands.filter(q => q.role !== 'Func'); }
    let pick = eq.length === 1 ? eq[0] : !eq.length && cands.length === 1 ? cands[0] : null; // dos posibles: no se une
    // v0.17.2 (12c, P-52): si los posibles son todos la MISMA persona entre sí («Valery Dayana Rincón» y «Valery Dayana Rincón
    // Chaparro»), se unen todos en el más largo y la forma corta va con él. Si alguno es otra persona, nada se une (ante la duda, aparte).
    if (!pick && cands.length > 1) {
      const all = [...new Set([...eq, ...cands])];
      const same = all.every((a, i) => all.every((b, j) => j <= i || ((nameRel(a.name, b.name) === 'igual' || nameRel(a.name, b.name) === 'parte') && roleOk(a, b))));
      if (same) {
        let keep = [...all].sort((a, b) => nameToks(b.name).length - nameToks(a.name).length || (b.code ? 1 : 0) - (a.code ? 1 : 0))[0];
        const long = keep.name;
        for (const q of all) if (q !== keep && !gone.has(q)) keep = fold(keep, q);
        if (nameToks(long).length > nameToks(keep.name).length) keep.name = long; // queda el nombre más largo
        pick = keep;
      }
    }
    // v0.17.1 (11a): solo apellidos que comparten varias personas («los niños Parra Gil»): es un fragmento, no una persona.
    if (!pick && !eq.length && cands.length > 1 && (!p.role || p.role === 'Persona') && cands.every(q => [p.name, ...(p.variants || [])].some(v => nameRel(v, q.name) === 'apellidos'))) { p.frag = true; p.source ||= 'barrido'; p.reason = 'apellidos que comparten varias personas del caso'; continue; }
    if (!pick) continue;
    if (!roleOk(p, pick)) {
      // v0.17.1 (11c): el mismo nombre completo con un rol de familia y otro de funcionario es la misma persona: se une con el rol de
      // la fuente más fuerte (padrón, lista, memoria) o el de familia, y queda marcada [VERIFICAR rol]. Otros roles distintos: aparte.
      if (eq[0] !== pick || !(p.role === 'Func' || pick.role === 'Func')) continue;
      const fam = p.role === 'Func' ? pick : p, fu = fam === p ? pick : p;
      const keepFunc = strongSrc(fu) && !strongSrc(fam);
      for (const x of [p, pick]) x.roleConflict = true;
      if (keepFunc) { if (fam.code) { fam.oldCodes ||= []; if (!fam.oldCodes.includes(fam.code)) fam.oldCodes.push(fam.code); fam.code = null; } fam.role = 'Func'; }
      else { if (fu.code) { fu.oldCodes ||= []; if (!fu.oldCodes.includes(fu.code)) fu.oldCodes.push(fu.code); fu.code = null; } fu.role = fam.role; fu.roleSrc = fam.roleSrc; }
    }
    fold(pick, p);
  }
  if (gone.size) for (let i = persons.length - 1; i >= 0; i--) if (gone.has(persons[i])) persons.splice(i, 1);
  return merged;
}
// v0.17 (P-24): en una lista en mayúsculas el nombre siguiente se pega («ANA RUIZ GOMEZ PEDRO LUIS DIAZ»): se corta por la
// persona conocida. Si sobra una sola palabra, se deja pegada al conocido (queda codificada, no se escapa).
function splitGlued(cands, known) {
  const keys = new Set([...known.map(p => nameToks(p.name).map(phon).join(' ')), ...cands.filter(c => c.tokens.length <= 4).map(c => c.tokens.map(phon).join(' '))]);
  const out = [];
  for (const c of cands) {
    if (!c.pos || c.tokens.length < 4 || !c.caps) { out.push(c); continue; }
    let done = false;
    for (let k = c.tokens.length - 1; k >= 2 && !done; k--) {
      const pre = c.tokens.slice(0, k).map(phon).join(' '); if (!keys.has(pre) || pre === c.tokens.map(phon).join(' ')) continue;
      const rest = c.tokens.length - k; if (rest < 2) { c.glued = pre; out.push(c); done = true; break; }
      const mk = (a, b) => ({ ...c, start: c.pos[a][0], end: c.pos[b][1], tokens: c.tokens.slice(a, b + 1), pos: c.pos.slice(a, b + 1), text: c.textAll.slice(c.pos[a][0] - c.start, c.pos[b][1] - c.start) });
      c.textAll = c.text; out.push(mk(0, k - 1), mk(k, c.tokens.length - 1)); done = true;
    }
    if (!done) out.push(c);
  }
  return out;
}

// v0.17 (P-22): puntaje de «¿es una persona?». Alto: se codifica solo; medio: se codifica y queda como duda (opcional);
// bajo: se codifica igual (ante la duda, codificar) pero no va a la revisión.
export function nameScore(p) {
  const t = nameToks(p.name); let s = 0;
  if (t.length && isGiven(t[0])) s += 3; else if (t.some(isGiven)) s += 1;
  s += Math.min(2, t.slice(1).filter(isSurname).length + (t.length && !isGiven(t[0]) && isSurname(t[0]) ? 1 : 0));
  if (Object.keys(p.cues || {}).length) s += 3;
  if ((p.mentions || 0) >= 4) s += 2; else if ((p.mentions || 0) >= 2) s += 1;
  if (t.length >= 3 && t.length <= 4) s += 1;
  if (!t.some(w => isGiven(w) || isSurname(w))) s -= 2;
  if (t.some(w => (VOCAB.get(norm(w)) || 0) >= 1 && !isGiven(w) && !isSurname(w))) s -= 2;
  if (t.length >= 5 && t.every(w => w === w.toUpperCase())) s -= 1;
  if (p.nickname) s = 2; // un apodo siempre es duda (franja media)
  if (p.source === 'padron' || p.source === 'lista') s += 5;
  return s;
}
export const SCORE_HIGH = 4, SCORE_LOW = 0;

// Agrupa candidatos en personas. `known` son personas ya confirmadas del caso (se respetan sus códigos).
export function clusterPersons(cands, known = []) {
  cands = splitGlued(cands, known);
  const persons = known.map(p => ({ ...p, mentions: 0, cues: {}, isKnown: true }));
  const byKey = new Map();
  for (const p of persons) for (const v of p.variants) byKey.set(norm(v), p);
  // Orden: primero los candidatos más largos (nombres completos), luego los parciales.
  const sorted = [...cands].sort((a, b) => b.tokens.length - a.tokens.length);
  for (const c of sorted) {
    const k = keyOf(c.tokens);
    let p = byKey.get(k);
    if (!p) {
      // ¿Es parte de un nombre más largo ya conocido? (todas sus palabras están en ese nombre)
      const set = c.tokens.map(norm);
      const matches = persons.filter(q => {
        const qw = q.name.split(/\s+/).map(norm).filter(w => !CONNECT.has(w));
        const qs = new Set(qw);
        return set.length >= 2 && set.includes(qw[0]) && set.every(t => qs.has(t));
      });
      if (matches.length === 1) { p = matches[0]; p.variants.push(c.text.replace(/\s+/g, ' ')); byKey.set(k, p); }
    }
    if (!p && c.glued) { p = persons.find(q => nameToks(q.name).map(phon).join(' ') === c.glued) || null; if (p) { p.variants.push(c.text.replace(/\s+/g, ' ')); byKey.set(k, p); } }
    if (!p) {
      p = { name: c.text.replace(/\s+/g, ' '), variants: [c.text.replace(/\s+/g, ' ')], role: null, code: null, status: 'pending', mentions: 0, cues: {}, first: c.start, nickname: !!c.nickname };
      persons.push(p); byKey.set(k, p);
    }
    p.mentions++;
    if (c.role) { p.cues[c.role] = (p.cues[c.role] || 0) + 1; (p.sides ||= {})[c.cueSide || 'antes'] = 1; }
    if (c.role2) p.cues[c.role2] = (p.cues[c.role2] || 0) + 1; // v0.17.2 (12e)
    if (p.first === undefined || c.start < p.first) p.first = c.start;
  }
  for (const p of persons) {
    // variantes únicas
    const seen = new Set(); p.variants = p.variants.filter(v => { const n = norm(v); if (seen.has(n)) return false; seen.add(n); return true; });
    if (!p.role) {
      const best = Object.entries(p.cues).sort((a, b) => b[1] - a[1])[0];
      p.role = best ? best[0] : 'Persona';
      if (best) p.roleSrc = p.sides?.antes ? 'pista-antes' : p.sides?.despues ? 'pista-despues' : 'campo';
    } else if ((!p.isKnown || p.role === 'Persona') && p.role === 'Persona') {
      const best = Object.entries(p.cues).sort((a, b) => b[1] - a[1])[0];
      if (best && !p.code) { p.role = best[0]; p.roleSrc = p.sides?.antes ? 'pista-antes' : p.sides?.despues ? 'pista-despues' : 'campo'; }
    }
  }
  familyOverCargo(persons); // v0.17.2 (12e, P-58)
  unifyVariants(persons); // v0.17 (P-24): una persona = un código
  for (const p of persons) {
    if (!p.isKnown) {
      // v0.17 (P-22): puntaje con diccionario de nombres, contexto y repeticiones. Alto o bajo: sin revisión; medio: duda (opcional).
      p.score = nameScore(p);
      p.confidence = p.score >= SCORE_HIGH ? 'alta' : p.score <= SCORE_LOW ? 'baja' : 'media';
      p.status = p.confidence === 'media' ? 'pending' : 'auto';
      if (p.confidence === 'baja') p.lowScore = true;
    }
    p.siglas = siglas(p.name);
  }
  return persons;
}

// v0.17.2 (12e, P-58): una persona con pistas de cargo y de familia: si su rol quedó «Func» y no viene de la lista de funcionarios,
// pasa a su rol de familia; en los dos casos queda con conflicto de rol ([VERIFICAR rol] en el borrador). Un familiar con una pista
// de cargo aislada también queda marcado. Devuelve cuántas cambió de rol.
const FAM_ROLES = ['Madre', 'Padre', 'Abuela', 'Abuelo', 'Tia', 'Tio', 'Hermano', 'Cuidador'];
export function familyOverCargo(persons) {
  let n = 0;
  for (const p of persons) {
    if (p.status === 'discarded' || p.frag) continue;
    const cu = { ...(p.hints || {}) }; for (const [k, v] of Object.entries(p.cues || {})) cu[k] = (cu[k] || 0) + v;
    const fam = FAM_ROLES.filter(r => cu[r]).sort((a, b) => cu[b] - cu[a]);
    if (!fam.length || !cu.Func) continue;
    p.roleConflict = true;
    if (p.role !== 'Func' || p.source === 'lista' || p.status === 'confirmed') continue;
    if (p.code) { p.oldCodes ||= []; if (!p.oldCodes.includes(p.code)) p.oldCodes.push(p.code); p.code = null; }
    p.role = fam[0]; p.roleSrc = 'pista-familia'; n++;
  }
  return n;
}

export function siglas(name) {
  return name.split(/\s+/).filter(w => !CONNECT.has(norm(w))).map(w => w[0].toUpperCase()).join('');
}

// Asigna códigos a las personas que no tienen. NNA-01, NNA-02…; demás roles con letra: Madre-A, Madre-B…
export function assignCodes(persons) {
  // AUD R-02: un código que ya se usó (también los anteriores de una persona que cambió de rol) no se vuelve a asignar a otra persona.
  const used = new Set(persons.flatMap(p => [p.code, ...(p.oldCodes || [])]).filter(Boolean));
  const next = role => {
    if (role === 'NNA') { for (let i = 1; ; i++) { const c = 'NNA-' + String(i).padStart(2, '0'); if (!used.has(c)) return c; } }
    for (let i = 0; ; i++) {
      let s = ''; let n = i; do { s = String.fromCharCode(65 + (n % 26)) + s; n = Math.floor(n / 26) - 1; } while (n >= 0);
      const c = role + '-' + s; if (!used.has(c)) return c;
    }
  };
  const order = [...persons].sort((a, b) => (ROLE_ORDER.indexOf(a.role) - ROLE_ORDER.indexOf(b.role)) || ((a.first ?? 1e12) - (b.first ?? 1e12)));
  for (const p of order) if (!p.code && p.status !== 'discarded') { p.code = next(p.role); used.add(p.code); }
  return persons;
}

// Variantes adicionales seguras para reemplazar: nombre completo, primer nombre + primer apellido,
// y apellidos compuestos. El primer nombre solo se agrega si es único y largo (≥4 letras).
export function expandVariants(persons) {
  const firstCount = {};
  for (const p of persons) { const f = norm(p.name.split(/\s+/)[0]); firstCount[f] = (firstCount[f] || 0) + 1; }
  for (const p of persons) {
    if (p.status === 'discarded' || p.frag) continue;
    const ws = p.name.split(/\s+/).filter(w => !CONNECT.has(norm(w)));
    const add = v => { if (v && !p.variants.some(x => norm(x) === norm(v))) p.variants.push(v); };
    // Solo variantes que incluyen el primer nombre (los apellidos solos pueden ser de hermanos o de la familia).
    if (ws.length >= 3) { add(ws[0] + ' ' + ws[ws.length - 2]); add(ws[0] + ' ' + ws[1]); }
    if (ws.length === 4) { add(ws[0] + ' ' + ws[1] + ' ' + ws[2]); add(ws[0] + ' ' + ws[2] + ' ' + ws[3]); }
    const f = ws[0];
    if (p.allowFirstName !== false && f && norm(f).length >= 4 && firstCount[norm(f)] === 1 && !NOT_NAME.has(norm(f)) && !NAME_WORDS.has(norm(f)) && !(VOCAB.get(norm(f)) >= 1)) {
      p.firstNameVariant = f;
    }
  }
  // v0.17.3 (P-81): una forma corta derivada que sirve a dos personas («Marcela Rojas» de la tía y de la trabajadora social) no queda
  // con ninguna: el barrido la decide por su pista (rol) o la deja como fragmento (ante la duda, codificar).
  { const cnt = new Map(); const live = persons.filter(p => p.status !== 'discarded' && !p.frag);
    for (const p of live) for (const v of new Set(p.variants.map(norm))) cnt.set(v, (cnt.get(v) || 0) + 1);
    for (const p of live) { const own = norm(p.name); p.variants = p.variants.filter(v => norm(v) === own || (cnt.get(norm(v)) || 0) < 2 || nameToks(v).length >= 3); } }
  return persons;
}

// ---------------- Números e identificadores ----------------
const NUM_RULES = [
  ['CORREO', /[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g],
  ['SIM', /(?<=\b(?:SIM|sim|Sim|petici[oó]n|Petici[oó]n|PETICI[OÓ]N)\s*(?:No\.?|N[°º.]|n[uú]mero|#)?\s*:?\s*)\d{7,13}\b/g],
  ['DOC', /(?<=\b(?:C\.?\s?C\.?|T\.?\s?I\.?|R\.?\s?C\.?|NUIP|C\.?\s?E\.?|PEP|PPT|pasaporte|Pasaporte|c[eé]dula(?: de ciudadan[ií]a)?|C[eé]dula(?: de ciudadan[ií]a)?|tarjeta de identidad|Tarjeta de identidad|registro civil|Registro civil)\s*(?:No\.?|N[°º.]|n[uú]mero|#)?\s*:?\s*)\d[\d.\s-]{4,15}\d\b/g],
  // v0.17.3 (agente A): celular de 10 cifras en otros grupos (4-2-4, 3-4-3…); va antes de la regla 3-3-4 para no partirlo.
  ['TEL', /(?<![\d\[])3(?: \d){9}(?![\d])/g],
  ['TEL', /(?<![\d\[])3\d{2,3}[\s.-]\d{2,4}[\s.-]\d{2,4}(?![\d])/g, m => m.replace(/\D/g, '').length === 10],
  ['TEL', /(?<!\d)(?:\+?57\s?)?3\d{2}[\s.-]?\d{3}[\s.-]?\d{4}(?!\d)/g],
  ['DIR', /\b(?:[Cc]alle|CALLE|[Cc]arrera|CARRERA|[Aa]venida|AVENIDA|[Dd]iagonal|DIAGONAL|[Tt]ransversal|TRANSVERSAL|Cra|CRA|Kra|KRA|Kr|KR|Cl|CL|Cll|CLL|Av|AV|Dg|DG|Tv|TV|Mz|MZ|[Mm]anzana)\.?\s*\d{1,3}\s?[A-Za-z]?(?:\s?[Bb]is)?(?:\s?(?:[Ss]ur|SUR|[Ee]ste|ESTE))?\s*(?:#|N[°º.o]|No\.?|n[uú]mero)?\s*\d{1,3}\s?[A-Za-z]?\s*[-–]\s*\d{1,3}(?:\s?(?:[Ss]ur|SUR|[Ee]ste|ESTE))?/g],
  ['DIR', /\b(?:CL|CLL|CALLE|Calle|KR|KRA|CRA|CARRERA|Carrera|AK|AC|AV|AVENIDA|Avenida|DG|DIAGONAL|Diagonal|TV|TRANSVERSAL|Transversal)\.?\s*\d{1,3}\s?[A-Za-z]?(?:\s?(?:BIS|Bis|bis))?(?:\s?(?:SUR|Sur|ESTE|Este))?\s+(?:#\s*|N[°º.o]\s*|No\.?\s*)?\d{1,3}\s?[A-Za-z]?\s+\d{1,3}(?:\s?(?:SUR|Sur|ESTE|Este))?\b/g],
  // v0.17.1 (11e, P-44): teléfonos fijos con indicativo 60x, radicados y noticias criminales con guiones, NIT, tarjetas profesionales,
  // números de 7 cifras o más (también con espacios entre grupos). El SIM de OTRO caso queda como [NUM-n] (el del caso pasa tal cual).
  ['TEL', /(?<![\d\[-])(?:\(\s?60[1-8]\s?\)|\b60[1-8])[\s.-]?\d{3}[\s.-]?\d{4}(?!\d)/g],
  ['NUM', /(?<![\d\[.-])\d{2,6}(?:-\d{1,6}){2,}(?![\d-])/g, m => m.replace(/\D/g, '').length >= 10],
  // v0.17.2 (12b, P-55): «60-1-4377630» (fijo con indicativo partido) y la historia o radicado con año («No. 12345-2019»)
  ['TEL', /(?<![\d\[])60[\s.-]?[1-8][\s.-]\d{7}(?!\d)/g],
  ['NUM', /(?<![\d\[./-])\d{3,10}-(?:19|20)\d{2}(?![\d-])/g, m => { const [a] = m.split('-'); return m.replace(/\D/g, '').length >= 7 && !/^(?:19|20)\d{2}$/.test(a); }],
  ['NUM', /(?<=\b(?:NIT|Nit|nit)\.?\s*(?:No\.?|N[°º.]|#)?\s*:?\s*)\d[\d.]{5,14}\d(?:\s?-\s?\d)?/g],
  ['NUM', /(?<=\b(?:T\.\s?P\.?|TP|[Tt]arjeta [Pp]rofesional)\s*(?:No\.?|N[°º.]|#)?\s*:?\s*)\d[\d.-]{3,12}\d/g],
  // v0.17.3 (auditoría hostil con la muestra real, P-61 a P-64): celular en grupos 3-3-2-2 o con el prefijo entre paréntesis; fijo de
  // 7 cifras en grupos tras «Tel./Teléfono/Fijo/Contacto»; documento o historia pegados a «No.»/«Nro.» (también con puntos); SIM de otro
  // caso en listas con «/» o «,»; radicados «año-número» («2026-00617», «E-2024-152575», «…-2024-00123-00»).
  ['TEL', /(?<![\d\[])(?:\(\s?3\d{2}\s?\)|\b3\d{2})[\s.-]?\d{3}[\s.-]\d{2}[\s.-]\d{2}(?!\d)/g],
  ['TEL', /(?<![\d\[])\(\s?3\d{2}\s?\)\s?\d{3}[\s.-]?\d{4}(?!\d)/g],
  ['TEL', /(?<=\b(?:[Tt]el[ée]fonos?|TEL[ÉE]FONOS?|[Tt]elfs?|TELFS?|[Tt]el|TEL|[Ff]ijo|FIJO|[Cc]ontacto|CONTACTO|PBX|[Pp]bx)\.?\s*:?\s*)\d{3}[\s.-]\d{2}[\s.-]?\d{2}(?![\d])/g],
  ['NUM', /(?<=\b(?:No|NO|Nro|NRO|N[°º]|Num|NUM|N[uú]m)\.?\s*)\d[\d.]{4,24}\d(?![\d])/g, m => m.replace(/\D/g, '').length >= 6 && !looksLikeDate(m)],
  ['NUM', /(?<=[/,]\s?)\d{7,13}(?!\d)/g],
  ['NUM', /(?<![\d\[])\d{7,13}(?=\s?[/,]\s?(?:\d|\uE000))/g], // v0.17.3 (muestra real): el SIM de otro caso ANTES de «/» («SIM: n/m», «n/30»)
  // v0.17.3 (agente A): celular de 10 cifras en otros grupos (4-2-4, 3-4-3…), fijo «234-5678» o «234 5678» sin rótulo (no en citas,
  // folios ni normas), número pegado a una palabra con punto («SIM.n», «doc.n»), perfiles de redes y correos escritos con «[arroba]».
  ['TEL', /(?<![\d\[.,/-]|(?:p\.|pp\.|[Ff]olios?|FOLIOS?|[Pp][áa]gs?\.?|[Ll]ey|LEY|[Dd]ecreto|DECRETO|[Aa]rt[íi]culos?|[Aa]rt\.)\s{0,2})[2-8]\d{2}[\s-]\d{4}(?![\d-])/g],
  ['NUM', /(?<=\p{L}\.)\d{6,13}(?!\d)/gu],
  ['CORREO', /\b(?:https?:\/\/)?(?:www\.|m\.)?(?:facebook|fb|instagram|tiktok|twitter|x|linkedin|youtube|wa)\.(?:com|me)\/[\w.\-\/@%?=&]+/gi],
  ['CORREO', /(?<![\w.+-])[\w.+-]+\s*[\[(]\s*(?:arroba|at)\s*[\])]\s*[\w-]+(?:\.[\w-]+)+/gi],
  ['NUM', /(?<![\d\[])(?:19|20)\d{2}-\d{4,6}(?:-\d{1,3})?(?![\d-])/g, m => !looksLikeDate(m) && !/^(?:19|20)\d{2}-(?:19|20)\d{2}$/.test(m)],
  // v0.17.2 (12b, P-55): también pegado a un guion, a una letra o a dos puntos («SIM n-», «a-b-c», «n-Cerrada», «…-I», «n:»)
  ['NUM', /(?<![\d/.,\[])\d(?:[\d.]{5,24})\d(?![\d/]|\.\d)/g],
  ['NUM', /(?<![\d.,\[-])\d{1,3}(?: \d{3}){2,3}(?![\d])/g],
];

let KNOWN_PLACES = [];
// Lugares conocidos (valores de [BARRIO-n] de todos los casos): solo nombres de 2 o más palabras con mayúscula inicial.
export function setKnownPlaces(list) { KNOWN_PLACES = [...new Set((list || []).map(x => String(x).trim()).filter(x => /^\p{Lu}/u.test(x) && x.split(/\s+/).length >= 2 && x.length >= 6))].sort((a, b) => b.length - a.length); return KNOWN_PLACES.length; }
// v0.15 (auditoría): SIM conocidos de todos los casos y del padrón; solo estos se registran como «SIM citado» (aviso de hermanos).
let ALL_SIMS = new Set();
export function setAllSims(list) { ALL_SIMS = new Set((list || []).map(x => String(x).replace(/\D/g, '')).filter(x => /^\d{6,13}$/.test(x))); return ALL_SIMS.size; }
function looksLikeDate(s) { return /^\d{1,4}[./-]\d{1,2}[./-]\d{1,4}$/.test(s); }

// v0.17.3 (auditoría hostil, P-66): letras «invisibles» o raras del PDF que esconden un nombre a la detección (guion blando, espacio de
// ancho cero, ligaduras «ﬁ») y nombre y apellido pegados sin espacio («SofíaPeña», solo si las dos partes son del diccionario).
const LIG = { 'ﬀ': 'ff', 'ﬁ': 'fi', 'ﬂ': 'fl', 'ﬃ': 'ffi', 'ﬄ': 'ffl', 'ﬅ': 'st', 'ﬆ': 'st' };
export function cleanText(t) {
  t = t.replace(/[\u00AD\u200B-\u200D\u2060\uFEFF]/g, '').replace(/[ﬀ-ﬆ]/g, c => LIG[c] || c);
  t = t.replace(/(?<![\p{L}])\p{Lu}(?: \p{Lu}){3,}(?![\p{L}])/gu, m => { const j = m.replace(/ /g, ''); return isGiven(j) || isSurname(j) ? j : m; }); // «P E Ñ A»
  return t.replace(/(?<![\p{L}])(\p{Lu}\p{Ll}{2,})(\p{Lu}\p{Ll}{2,})(?![\p{L}])/gu, (m, a, b) => (isGiven(a) || isSurname(a)) && (isGiven(b) || isSurname(b)) ? a + ' ' + b : m);
}

// Reemplaza números/identificadores por fichas numeradas: [SIM-1], [DOC-1], [TEL-1], [DIR-1], [CORREO-1], [NUM-1].
// `tokens` es el mapa existente del caso { '[SIM-1]': '1234567' } y se actualiza.
export function replaceNumbers(text, tokens, knownSims = []) {
  const TEXTUAL = new Set(['CORREO', 'DIR', 'BARRIO']);
  const keyFor = (type, value) => type + '|' + (TEXTUAL.has(type) ? norm(value) : value.replace(/\D/g, ''));
  const rev = new Map();
  const count = {};
  for (const [k, v] of Object.entries(tokens)) {
    const t = k.slice(1, k.indexOf('-')); const n = +k.slice(k.indexOf('-') + 1, -1);
    count[t] = Math.max(count[t] || 0, n); rev.set(keyFor(t, v), k);
  }
  const tok = (type, value) => {
    const key = keyFor(type, value);
    if (rev.has(key)) return rev.get(key);
    count[type] = (count[type] || 0) + 1;
    const code = `[${type}-${count[type]}]`;
    tokens[code] = value; rev.set(key, code);
    return code;
  };
  // v0.15 (decisión del usuario, 05/11/2026): el número del SIM pasa tal cual por los tres módulos y los tres puentes
  // («es un número que cifra el acceso a un expediente de por sí»). Se aparta antes de las demás reglas para que no se cambie por [NUM-n].
  // Auditoría v0.15: solo pasa tal cual un SIM de ESTE caso. La palabra «SIM» o «petición» delante no basta (una cédula escrita así se codifica).
  // El SIM sin palabra se aparta después de las reglas de correo y teléfono, para no romperlas.
  text = cleanText(String(text)).replace(/[\uE000\uE001]/g, '');
  const own = new Set((knownSims || []).map(x => String(x).replace(/\D/g, '')).filter(x => /^\d{6,13}$/.test(x)));
  const keep = []; const hold = s => { keep.push(s); return `\uE000${keep.length - 1}\uE001`; };
  let stats = {};
  const cite = d => { if (own.has(d) || ALL_SIMS.has(d)) (stats.cited ||= new Set()).add(d); };
  for (const [type, re, keepIf] of NUM_RULES) {
    if (type === 'DIR' && !stats._own) { stats._own = 1; for (const s of own) text = text.replace(new RegExp('(?<![\\d\\w@])' + s + '(?![\\d@]|\\.\\w)', 'g'), m => hold(m)); }
    text = text.replace(re, (m) => {
      if (m.startsWith('[')) return m;
      if (keepIf && !keepIf(m)) return m;
      if (type === 'SIM') { const d = m.replace(/\D/g, ''); cite(d); if (!own.has(d)) return m; stats.SIM = (stats.SIM || 0) + 1; return hold(m); } // v0.15: el SIM de este caso no se cambia
      if (type === 'NUM' && (looksLikeDate(m) || /^\d{4}$/.test(m))) return m;
      stats[type] = (stats[type] || 0) + 1;
      return tok(type, m.trim());
    });
  }
  // AUD-03 (v0.8.0): barrios y veredas que la app ya conoce (de cualquier caso) se reemplazan en cualquier parte del texto,
  // aunque no vayan precedidos de «barrio» (p. ej. «Villa Gloria es el sector donde viven»).
  for (const place of KNOWN_PLACES) {
    const pat = x => x.split(/\s+/).map(w => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('\\s+');
    const re = new RegExp('(?<![\\p{L}\\d])(' + pat(place) + '|' + pat(place.toUpperCase()) + ')(?![\\p{L}\\d])', 'gu');
    text = text.replace(re, m => { stats.BARRIO = (stats.BARRIO || 0) + 1; return tok('BARRIO', place); });
  }
  // Barrio / vereda: "barrio Las Flores" → "barrio [BARRIO-1]"
  text = text.replace(new RegExp(`\\b([Bb]arrio|BARRIO|[Vv]ereda|VEREDA)\\s+((?:${WORD})(?:\\s+(?:${WORD}|de|del|la|las|los|\\d{1,3})){0,3})`, 'gu'), (m, kw, place) => {
    const t = place.match(/^(.*?)((?:\s+(?:de|del|la|las|los))*)$/s);
    stats.BARRIO = (stats.BARRIO || 0) + 1; return kw + ' ' + tok('BARRIO', t[1]) + t[2];
  });
  text = text.replace(/\uE000(\d+)\uE001/g, (x, n) => keep[+n] ?? '');
  delete stats._own;
  return { text, stats };
}

// Aplica la tabla de personas: reemplaza todas las variantes por su código.
export function applyPersons(text, persons) {
  const list = [];
  for (const p of persons) {
    if (p.status === 'discarded' || !p.code) continue;
    // v0.17.1: una variante de una sola palabra (fragmento, nombre suelto de «X y Y», apodo) solo se cambia si va con mayúscula inicial.
    for (const v of p.variants || []) list.push([v, p.code, !/\s/.test(String(v).trim())]);
    for (const v of p.solos || []) list.push([v, p.code, true]);
    if (p.firstNameVariant) list.push([p.firstNameVariant, p.code, false]);
  }
  list.sort((a, b) => b[0].length - a[0].length);
  let count = 0;
  // Siglas de los NNA (ABCD o A.B.C.D.): se cambian por NNA-01:siglas o NNA-01:siglas., para restituirlas igual al final.
  for (const p of persons) {
    if (p.status === 'discarded' || !p.code || p.role !== 'NNA' || !p.siglas || p.siglas.length < 3) continue;
    const dotted = p.siglas.split('').map(escapeRe).join('\\.\\s?') + '\\.?';
    const plain = p.siglas.split('').map(escapeRe).join('');
    text = text.replace(new RegExp('(?<![\\p{L}\\p{N}.:-])(?:' + dotted + '|' + plain + ')(?![\\p{L}\\p{N}])', 'gu'), m => { count++; return p.code + (m.includes('.') ? ':siglas.' : ':siglas'); });
  }
  // v0.17.1 (ajuste 0, P-36): una sola pasada por palabras (antes, una expresión regular por variante sobre todo el texto).
  const rv = replaceVariants(text, list); count += rv.count;
  return { text: rv.text, count };
}

// Busca posibles nombres que quedaron sin reemplazar (para la revisión): secuencias en mayúscula inicial
// que no son códigos ni palabras comunes.
export function residualNames(text, vocab) {
  return findCandidates(text, vocab).filter(c => !/^(NNA|Madre|Padre|Abuel|Tia|Tio|Hermano|Cuidador|Agresor|Func|Persona)-/.test(c.text)).map(c => c.text);
}

// ---------------- Reidentificación ----------------
// Formas admitidas en lo que devuelve Claude:
//   NNA-01            → nombre completo
//   NNA-01:siglas     → ABCD          NNA-01:siglas.  → A.B.C.D.
//   NNA-01:nombre     → primer nombre
//   [SIM-1], [DOC-1]… → valor real
export function reidentify(text, persons, tokens, opts = {}) {
  let count = 0;
  // Incluye descartadas que ya tenían código: así se pueden reidentificar archivos enviados antes de descartarlas.
  const byCode = new Map(persons.filter(p => p.code).map(p => [p.code, p]));
  // v0.3.3: códigos anteriores de personas cuyo rol cambió al reabrir el caso (archivos enviados antes a Claude).
  for (const p of persons) for (const oc of p.oldCodes || []) if (!byCode.has(oc)) byCode.set(oc, p);
  text = text.replace(/\[(SIM|DOC|TEL|DIR|CORREO|NUM|BARRIO)-(\d+)\]/g, (m) => { if (tokens[m] !== undefined) { count++; return tokens[m]; } const k = m.match(/^\[SIM-(\d+)\]$/); if (k && opts.sims?.[k[1] - 1]) { count++; return opts.sims[k[1] - 1]; } return m; }); // v0.15: [SIM-n] de paquetes anteriores → el SIM del caso
  // v0.17.3 (auditoría hostil, P-72): también «:Siglas», «: siglas», «:SIGLAS», «:Nombre» (donde se pidieron siglas no sale el nombre completo).
  text = text.replace(/(?<![A-Za-z0-9-])((?:NNA-\d{2})|(?:(?:Madre|Padre|Abuela|Abuelo|Tia|Tio|Hermano|Cuidador|Agresor|Func|Persona)-[A-Z]{1,2}))(?::\s?((?:[Ss]iglas|SIGLAS)\.?|[Nn]ombre|NOMBRE))?(?![A-Za-z0-9-])/g, (m, code, form) => {
    const p = byCode.get(code); if (!p) return m;
    count++; if (form) form = form.toLowerCase();
    if (form === 'siglas') return p.siglas;
    if (form === 'siglas.') return p.siglas.split('').join('.') + '.';
    if (form === 'nombre') return p.name.split(/\s+/)[0];
    if (opts.nnaSiglas && code.startsWith('NNA-')) return p.siglas;
    return p.name;
  });
  return { text, count };
}

// Proceso completo sobre un texto: números → personas. Devuelve texto seudonimizado y la tabla actualizada.
// v0.4.1: el SIM registra a recién nacidos sin nombre como «HIJO(A) DE [nombre de la madre]».
// El «hijo de…» queda como NNA y la persona nombrada como Madre (si no tenía otro rol), con su propio código.
const HIJO_RE = /^(?:hij[oa]|bebe|recien nacid[oa]|neonato|nn)\s+(?:de|del)\s+(?:la\s+)?(?:senora\s+|sra\.?\s+)?(.+)$/;
export function hijoDe(persons) {
  for (const p of [...persons]) {
    if (p.status === 'discarded') continue;
    const m = norm(p.name).match(HIJO_RE); if (!m) continue;
    const words = p.name.trim().split(/\s+/); const nW = m[1].split(/\s+/).length;
    const parent = words.slice(-nW).join(' ');
    if (parent.split(/\s+/).length < 2) continue;
    if (!p.role || p.role === 'Persona' || p.status === 'pending') { if (p.role !== 'NNA' && p.code) { p.oldCodes ||= []; if (!p.oldCodes.includes(p.code)) p.oldCodes.push(p.code); p.code = null; } p.role = 'NNA'; if (p.status === 'pending') p.status = 'auto'; p.reason = 'registrado como «hijo(a) de…» (recién nacido sin nombre)'; }
    const k = norm(parent);
    const ex = persons.find(q => q !== p && [q.name, ...(q.variants || [])].some(v => norm(v) === k));
    if (ex) { if (ex.status !== 'discarded' && (!ex.role || ex.role === 'Persona') && !ex.code) { ex.role = 'Madre'; if (ex.status === 'pending') ex.status = 'auto'; ex.reason = 'nombrada en «hijo(a) de…»'; } continue; }
    persons.push({ name: parent, variants: [parent], role: 'Madre', status: 'auto', code: null, siglas: siglas(parent), source: 'hijo-de', reason: 'nombrada en «hijo(a) de…»' });
  }
  return persons;
}

export function pseudonymizeText(text, caseData, opts = {}) {
  const tokens = caseData.tokens || (caseData.tokens = {});
  const known = caseData.persons || []; // incluye descartados: así no vuelven a la bandeja
  const r1 = replaceNumbers(text, tokens, caseData.sims || []);
  if (r1.stats.cited) { caseData.citedSims = [...new Set([...(caseData.citedSims || []), ...r1.stats.cited])]; delete r1.stats.cited; } // v0.15: SIM citados (para avisar de hermanos)
  const vocab = lowerVocab(r1.text);
  const places = labelPlaces(r1.text);
  const cands = findCandidates(r1.text, vocab).filter(c => !places.has(norm(c.text)));
  let persons = clusterPersons(cands, known);
  if (opts.autoConfirm) for (const p of persons) if (p.status === 'pending') p.status = 'auto';
  if (opts.afterCluster) opts.afterCluster(persons); // v0.3: aplica lo aprendido (funcionarios, «no es persona») antes de dar códigos
  hijoDe(persons);
  persons = assignCodes(expandVariants(persons));
  // Las personas "pending" (baja confianza) también se reemplazan por precaución; quedan marcadas para revisión.
  const r2 = applyPersons(r1.text, persons);
  { const sw = sweepText(r2.text, persons, { vocab }); r2.text = sw.text; r2.count += sw.count; } // v0.17.1 (11a, 11g): barrido final de variantes y siglas
  const residual = residualNames(r2.text, vocab).filter(x => !places.has(norm(x)));
  { const before = new Set(known.filter(p => p.code && p.status !== 'discarded').map(p => p.code)); const now = new Set(persons.filter(p => p.code && p.status !== 'discarded').map(p => p.code)); if ([...before].some(c => !now.has(c))) caseData.rebuild = true; } // v0.17: una unión cambió códigos ya usados en otro archivo del caso
  // v0.17.2 (12e, ajuste 6): las pistas de rol se guardan como cifras (rol → veces, sin texto) para volver a aplicar la detección después
  caseData.persons = persons.map(({ isKnown, cues, mentions, sides, ...p }) => { if (cues && Object.keys(cues).length) { const h = { ...(p.hints || {}) }; for (const [k, v] of Object.entries(cues)) h[k] = (h[k] || 0) + v; p.hints = h; } return p; });
  return { text: r2.text, persons, stats: { ...r1.stats, personas: persons.filter(p => p.status !== 'discarded').length, reemplazos: r2.count, residuales: residual.length }, residual };
}

// Aplica la tabla existente del caso a un texto (sin detectar personas nuevas). Se usa por párrafo en Word.
export function applyTable(text, caseData) {
  const r1 = replaceNumbers(text, caseData.tokens || (caseData.tokens = {}), caseData.sims || []);
  if (r1.stats.cited) caseData.citedSims = [...new Set([...(caseData.citedSims || []), ...r1.stats.cited])];
  const t = applyPersons(r1.text, caseData.persons || (caseData.persons = [])).text;
  return sweepText(t, caseData.persons).text; // v0.17.1 (11a, 11g): barrido final de variantes y siglas
}

// ---------------- Unir casos (hermanos con SIM distintos) ----------------
// Pasa todo lo de `src` a `target`. Las personas que coinciden (mismo nombre o una forma de escritura igual)
// quedan con el código del caso destino; las demás reciben códigos nuevos. Devuelve las equivalencias
// código viejo → código nuevo, para poder reidentificar archivos que se enviaron con el código del caso unido.
export function mergeCaseData(target, src) {
  const TEXTUAL = new Set(['CORREO', 'DIR', 'BARRIO']);
  const keyFor = (type, value) => type + '|' + (TEXTUAL.has(type) ? norm(value) : String(value).replace(/\D/g, ''));
  const tokenMap = {}; const have = new Map(); const count = {};
  for (const [k, v] of Object.entries(target.tokens || {})) {
    const t = k.slice(1, k.indexOf('-')); have.set(keyFor(t, v), k);
    count[t] = Math.max(count[t] || 0, +k.slice(k.indexOf('-') + 1, -1));
  }
  for (const [k, v] of Object.entries(src.tokens || {})) {
    const t = k.slice(1, k.indexOf('-')); const key = keyFor(t, v);
    if (have.has(key)) tokenMap[k] = have.get(key);
    else { count[t] = (count[t] || 0) + 1; const nk = `[${t}-${count[t]}]`; target.tokens[nk] = v; have.set(key, nk); tokenMap[k] = nk; }
  }
  const codeMap = {}; const pending = []; const matched = [];
  for (const p of src.persons || []) {
    const forms = new Set([p.name, ...(p.variants || [])].map(norm));
    const tp = target.persons.find(q => [q.name, ...(q.variants || [])].some(v => forms.has(norm(v))));
    if (tp) {
      for (const v of p.variants || []) if (!tp.variants.some(x => norm(x) === norm(v))) tp.variants.push(v);
      if (p.status === 'confirmed' && tp.status !== 'discarded') tp.status = 'confirmed';
      // v0.4: al unir hermanos, quien era «hermano» en un caso y NNA en el otro queda como NNA (se guarda su código anterior).
      if (p.role === 'NNA' && tp.role !== 'NNA' && tp.status !== 'discarded') { if (tp.code) { tp.oldCodes ||= []; if (!tp.oldCodes.includes(tp.code)) tp.oldCodes.push(tp.code); } tp.code = null; tp.role = 'NNA'; tp.status = 'confirmed'; }
      matched.push([p.code, tp]);
    } else {
      const np = { ...p, variants: [...(p.variants || [p.name])], code: null };
      target.persons.push(np); pending.push([p.code, np]);
    }
  }
  assignCodes(target.persons);
  for (const [old, np] of pending) if (old && np.code) codeMap[old] = np.code;
  for (const [old, tp] of matched) if (old && tp.code) codeMap[old] = tp.code;
  target.sims = [...new Set([...(target.sims || []), ...(src.sims || [])])];
  // v0.15: el SIM va tal cual; para los paquetes viejos con [SIM-n] del caso unido, la equivalencia apunta al SIM correcto del caso destino.
  (src.sims || []).forEach((v, i) => { const k = `[SIM-${i + 1}]`; if (!tokenMap[k] && !(src.tokens || {})[k]) tokenMap[k] = String(v); }); // auditoría: el valor literal (el SIM pasa tal cual), sin chocar con [SIM-n] antiguos del destino
  target.files = [...(target.files || []), ...(src.files || [])];
  target.citedSims = [...new Set([...(target.citedSims || []), ...(src.citedSims || [])])];
  target.mergedFrom = [...(target.mergedFrom || []), src.code];
  return { codeMap, tokenMap };
}

// Cambia los códigos de un texto según las equivalencias de un caso unido.
export function remapCodes(m, alias) {
  if (!alias) return m;
  if (m.startsWith('[')) return alias.tokens[m] || m;
  const [base, form] = m.split(':');
  const nb = alias.codes[base] || base;
  return form ? nb + ':' + form : nb;
}

export { restoreCommon };
export const _internal = { NOT_NAME, ROLE_CUES, CONNECT, NAME_WORDS, DUAL };
// v0.4.1: ¿el «nombre» tiene palabras de formulario, salud, escala o entidad? (sirve para limpiar casos ya procesados)
export const looksLikeNotName = name => { const ws = String(name || '').split(/\s+/); return ws.some((t, i) => NOT_NAME.has(norm(t)) && !CONNECT.has(norm(t)) && !(DUAL.has(norm(t)) && ws.length >= 2 && ((i > 0 && (isGiven(ws[i - 1]) || isSurname(ws[i - 1]))) || (i === 0 && ws[1] && (isGiven(ws[1]) || isSurname(ws[1]) || ws.length >= 3))))); };
