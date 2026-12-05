/**
 * Campaña de mails desde una planilla (Google Apps Script)
 * Hunter Hotton (hunterhotton.com) · Licencia MIT
 *
 * Método: alguien (vos o un bot) carga contactos en la pestaña «Cola» y este script los manda solo,
 * de lunes a viernes, dos veces por día, desde tu Gmail.
 *
 * En cada corrida:
 *   1) Revisa a los ya contactados: si respondieron, pidieron la baja o rebotaron, cambia el Estado
 *      y no les vuelve a escribir nunca.
 *   2) Se frena solo si los rebotes de los últimos 7 días pasan el 3 %.
 *   3) Manda UNA sola insistencia, a los DIAS_SEGUIMIENTO días, a quien no respondió (nunca dos).
 *   4) Manda mails nuevos a las filas en «Nueva», hasta TOPE_DIA por día, con el texto de su segmento.
 *   Deja una línea por corrida en «Registro».
 *
 * Pestañas de la planilla:
 *   Cola:     A ID | B Empresa | C Segmento | D Nombre | E Email | F Gancho | G Estado | H Mail 1 |
 *             I Seguimiento | J Asunto | K Detalle
 *   Textos:   A Segmento | B Asunto | C Cuerpo | D Seguimiento | E Activo (sí/no) | F Seguimiento activo (sí/no)
 *   Registro: se crea sola.
 * Marcadores en Asunto, Cuerpo y Seguimiento: {Empresa} {Nombre} {Gancho}
 *
 * Propiedades del script (Configuración del proyecto → Propiedades del script):
 *   SHEET_ID, MODO (ensayo | real), TOPE_DIA (10), DIAS_SEGUIMIENTO (7), NOMBRE_REMITENTE,
 *   LINEA_BAJA (texto al pie; vacío = sin línea), ETIQUETA (Campaña), TZ (America/Argentina/Buenos_Aires).
 * En «ensayo» no manda nada: anota en Registro lo que habría hecho.
 */

const COL = { ID: 1, EMPRESA: 2, SEG: 3, NOMBRE: 4, EMAIL: 5, GANCHO: 6, ESTADO: 7, MAIL1: 8,
  SEGUIM: 9, ASUNTO: 10, DETALLE: 11 };
const EST = { NUEVA: 'Nueva', CONTACTADO: 'Contactado - sin respuesta', RECONTACTADO: 'Recontactado - sin respuesta',
  RESPONDIO: 'Respondió - a clasificar', BAJA: 'Baja (no contactar)', REBOTE: 'Rebote duro' };
const GRATIS = ['gmail.com', 'hotmail.com', 'yahoo.com', 'yahoo.com.ar', 'outlook.com', 'live.com', 'icloud.com',
  'hotmail.es', 'gmail.es'];

function P_(k, def) { const v = PropertiesService.getScriptProperties().getProperty(k); return (v === null || v === '') ? def : v; }
function tz_() { return P_('TZ', 'America/Argentina/Buenos_Aires'); }
function real_() { return String(P_('MODO', 'ensayo')).toLowerCase() === 'real'; }
function hoy_() { return Utilities.formatDate(new Date(), tz_(), 'dd/MM/yyyy'); }
function ahora_() { return Utilities.formatDate(new Date(), tz_(), 'dd/MM/yyyy HH:mm'); }
function esHabil_() { const d = Number(Utilities.formatDate(new Date(), tz_(), 'u')); return d >= 1 && d <= 5; }
function fecha_(v) {
  if (v instanceof Date) return v;
  const m = String(v || '').match(/(\d{1,2})\/(\d{1,2})\/(\d{4})/);
  return m ? new Date(Number(m[3]), Number(m[2]) - 1, Number(m[1])) : null;
}
function dias_(d) { return Math.floor((new Date() - d) / 86400000); }
function mail_(v) { const m = String(v || '').match(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/); return m ? m[0].toLowerCase() : ''; }
function norm_(s) { return String(s || '').trim().toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, ''); }
function si_(v) { return /^s[ií]/i.test(String(v || '').trim()); }

function textos_(ss) {
  const sh = ss.getSheetByName('Textos'); const out = {};
  if (!sh) return out;
  sh.getDataRange().getValues().slice(1).forEach(r => {
    if (!r[0]) return;
    out[norm_(r[0])] = { asunto: String(r[1] || ''), cuerpo: String(r[2] || ''), seguimiento: String(r[3] || ''),
      activo: si_(r[4]), segActivo: si_(r[5]) };
  });
  return out;
}

function rellenar_(txt, f) {
  const nombre = String(f[COL.NOMBRE - 1] || '').trim();
  let s = String(txt);
  if (!nombre) s = s.replace(/ \{Nombre\}/g, '').replace(/\{Nombre\}/g, ''); // «Hola {Nombre},» → «Hola,»
  return s.replace(/\{Gancho\}/g, String(f[COL.GANCHO - 1] || '').trim())
    .replace(/\{Empresa\}/g, String(f[COL.EMPRESA - 1] || '').trim())
    .replace(/\{Nombre\}/g, nombre);
}

function pie_() { const b = P_('LINEA_BAJA', ''); return b ? '\n\n' + b : ''; }

function mandar_(to, asunto, cuerpo) {
  if (!real_()) return;
  GmailApp.sendEmail(to, asunto, cuerpo + pie_(), { name: P_('NOMBRE_REMITENTE', '') });
  // Etiqueta el hilo para poder medirlo (lo usa el monitor de entregabilidad del kit).
  Utilities.sleep(1500);
  const h = GmailApp.search('in:sent to:' + to + ' subject:"' + asunto.replace(/"/g, '') + '"', 0, 1)[0];
  if (h) h.addLabel(GmailApp.getUserLabelByName(P_('ETIQUETA', 'Campaña')) || GmailApp.createLabel(P_('ETIQUETA', 'Campaña')));
}

/** La llaman los disparadores. */
function enviar() {
  if (!esHabil_()) return;
  const lock = LockService.getScriptLock(); if (!lock.tryLock(30000)) return;
  try { correr_(); } finally { lock.releaseLock(); }
}

function correr_() {
  const ss = SpreadsheetApp.openById(P_('SHEET_ID', ''));
  const sh = ss.getSheetByName('Cola');
  const T = textos_(ss);
  const real = real_();
  const tope = Number(P_('TOPE_DIA', '10'));
  const diasSeg = Number(P_('DIAS_SEGUIMIENTO', '7'));
  const hoy = hoy_();
  const datos = sh.getDataRange().getValues();
  const log = { nuevos: [], seg: [], resp: [], bajas: [], rebotes: [], notas: [] };
  const set = (fila, col, v) => { if (real) sh.getRange(fila, col).setValue(v); };
  const id = (f, fila) => f[COL.ID - 1] || ('fila ' + fila);

  // --- 1) Rebotes de los últimos 14 días (un solo vistazo a los avisos del servidor) ---
  const rebotados = {};
  GmailApp.search('from:(mailer-daemon OR postmaster) newer_than:14d', 0, 100).forEach(th => th.getMessages().forEach(m => {
    const c = m.getPlainBody();
    if (/temporar|temporal|delay|retry|will retry/i.test(c) && !/permanent|permanente|5\.\d\.\d/i.test(c)) return; // demoras, no rebotes
    (c.match(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g) || []).forEach(a => { rebotados[a.toLowerCase()] = true; });
  }));

  // --- 1b) Respuestas, bajas y rebotes de los ya contactados ---
  for (let i = 1; i < datos.length; i++) {
    const f = datos[i], fila = i + 1, est = String(f[COL.ESTADO - 1]);
    if (est !== EST.CONTACTADO && est !== EST.RECONTACTADO) continue;
    const to = mail_(f[COL.EMAIL - 1]); if (!to) continue;
    if (rebotados[to]) { set(fila, COL.ESTADO, EST.REBOTE); set(fila, COL.DETALLE, 'Rebote detectado ' + hoy); log.rebotes.push(id(f, fila)); continue; }
    const d1 = fecha_(f[COL.MAIL1 - 1]); if (!d1) continue;
    const dom = to.split('@')[1];
    const desde = Utilities.formatDate(d1, tz_(), 'yyyy/MM/dd');
    // En casillas propias de empresa, una respuesta puede venir de un colega: se busca todo el dominio.
    const q = (GRATIS.indexOf(dom) >= 0 ? 'from:' + to : 'from:(' + to + ' OR @' + dom + ')') + ' -in:sent after:' + desde;
    const hilos = GmailApp.search(q, 0, 5);
    if (!hilos.length) continue;
    const txt = hilos[0].getMessages().slice(-1)[0].getPlainBody().slice(0, 400);
    const baja = /\bbaja\b|unsubscribe|no me escrib|no nos escrib|remove me/i.test(txt);
    set(fila, COL.ESTADO, baja ? EST.BAJA : EST.RESPONDIO);
    set(fila, COL.DETALLE, (baja ? 'Pidió la baja ' : 'Respondió ') + hoy + ': ' + txt.replace(/\s+/g, ' ').slice(0, 180));
    (baja ? log.bajas : log.resp).push(id(f, fila));
  }

  // --- 2) Freno por rebotes (> 3 % de lo mandado en 7 días) ---
  let enviados7 = 0, rebotes7 = 0, enviadosHoy = 0;
  for (let i = 1; i < datos.length; i++) {
    const d = fecha_(datos[i][COL.MAIL1 - 1]);
    if (d && dias_(d) <= 7) { enviados7++; if (String(datos[i][COL.ESTADO - 1]) === EST.REBOTE) rebotes7++; }
    if (d && Utilities.formatDate(d, tz_(), 'dd/MM/yyyy') === hoy) enviadosHoy++;
  }
  rebotes7 += log.rebotes.length;
  if (enviados7 >= 10 && rebotes7 / enviados7 > 0.03) {
    log.notas.push('FRENADO: rebotes ' + rebotes7 + '/' + enviados7 + ' en 7 días (> 3 %). Revisá la Cola.');
    registrar_(ss, real, log); return;
  }

  // --- 3) Una sola insistencia ---
  for (let i = 1; i < datos.length; i++) {
    const f = datos[i], fila = i + 1;
    if (String(f[COL.ESTADO - 1]) !== EST.CONTACTADO || f[COL.SEGUIM - 1]) continue;
    const yaCambio = [].concat(log.resp, log.bajas, log.rebotes).indexOf(id(f, fila)) >= 0;
    if (yaCambio) continue;
    const d = fecha_(f[COL.MAIL1 - 1]); const to = mail_(f[COL.EMAIL - 1]);
    const t = T[norm_(f[COL.SEG - 1])];
    if (!d || !to || !t || !t.segActivo || !t.seguimiento || dias_(d) < diasSeg) continue;
    const asunto = 'Re: ' + (String(f[COL.ASUNTO - 1]) || rellenar_(t.asunto, f));
    try {
      mandar_(to, asunto, rellenar_(t.seguimiento, f));
      set(fila, COL.SEGUIM, ahora_()); set(fila, COL.ESTADO, EST.RECONTACTADO);
      log.seg.push(id(f, fila));
    } catch (e) { log.notas.push(id(f, fila) + ' seguimiento: ' + e.message); }
  }

  // --- 4) Mails nuevos ---
  let cupo = tope - enviadosHoy;
  const yaMandados = {};
  datos.forEach(r => { const m = mail_(r[COL.EMAIL - 1]); if (m && r[COL.MAIL1 - 1]) yaMandados[m] = true; });
  for (let i = 1; i < datos.length && cupo > 0; i++) {
    const f = datos[i], fila = i + 1;
    if (norm_(f[COL.ESTADO - 1]) !== 'nueva') continue;
    const to = mail_(f[COL.EMAIL - 1]);
    if (!to) { set(fila, COL.ESTADO, 'Sin mail'); continue; }
    if (yaMandados[to]) { set(fila, COL.ESTADO, 'Duplicada'); continue; }
    const t = T[norm_(f[COL.SEG - 1])];
    if (!t || !t.activo || !t.cuerpo) { log.notas.push(id(f, fila) + ': sin texto activo para «' + f[COL.SEG - 1] + '»'); continue; }
    const asunto = rellenar_(t.asunto, f);
    try {
      mandar_(to, asunto, rellenar_(t.cuerpo, f));
      set(fila, COL.MAIL1, ahora_()); set(fila, COL.ASUNTO, asunto); set(fila, COL.ESTADO, EST.CONTACTADO);
      yaMandados[to] = true; log.nuevos.push(id(f, fila)); cupo--;
    } catch (e) { log.notas.push(id(f, fila) + ': ' + e.message); }
  }
  const quedan = datos.filter(r => norm_(r[COL.ESTADO - 1]) === 'nueva').length - log.nuevos.length;
  log.notas.push('Quedan en la Cola: ' + quedan + (quedan < tope * 3 ? ' (¡menos de 3 días de envíos!)' : ''));
  registrar_(ss, real, log);
}

function registrar_(ss, real, log) {
  let sh = ss.getSheetByName('Registro');
  if (!sh) { sh = ss.insertSheet('Registro'); sh.appendRow(['Fecha', 'Modo', 'Nuevos', 'Seguimientos', 'Respuestas', 'Bajas', 'Rebotes', 'Notas']); }
  sh.appendRow([ahora_(), real ? 'real' : 'ensayo (no mandó nada)', log.nuevos.join(', '), log.seg.join(', '),
    log.resp.join(', '), log.bajas.join(', '), log.rebotes.join(', '), log.notas.join(' · ')]);
}

/** Correr una vez a mano: deja las propiedades por defecto y dos disparadores por día hábil (10:17 y 15:17). */
function instalar() {
  const p = PropertiesService.getScriptProperties();
  const def = { MODO: 'ensayo', TOPE_DIA: '10', DIAS_SEGUIMIENTO: '7', ETIQUETA: 'Campaña', TZ: 'America/Argentina/Buenos_Aires' };
  Object.keys(def).forEach(k => { if (!p.getProperty(k)) p.setProperty(k, def[k]); });
  ScriptApp.getProjectTriggers().forEach(t => { if (t.getHandlerFunction() === 'enviar') ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger('enviar').timeBased().everyDays(1).atHour(10).nearMinute(17).create();
  ScriptApp.newTrigger('enviar').timeBased().everyDays(1).atHour(15).nearMinute(17).create();
}

/** Prueba sin mandar nada, aunque MODO sea real. */
function probar() {
  const p = PropertiesService.getScriptProperties(); const m = p.getProperty('MODO');
  p.setProperty('MODO', 'ensayo'); try { correr_(); } finally { p.setProperty('MODO', m || 'ensayo'); }
}
