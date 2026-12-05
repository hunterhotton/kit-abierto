/**
 * Monitor de entregabilidad · script EMISOR
 * Hunter Hotton (hunterhotton.com) · Licencia MIT
 * Va en la casilla que manda la campaña.
 * - medirDia(): cada noche cuenta enviados de la campaña (etiqueta), rebotes y respuestas del día, y los anota.
 * - pruebaTestigos(): los lunes reenvía el último mail de la campaña, tal cual, a las casillas testigo.
 * Requisito: cada envío de la campaña lleva la etiqueta de Gmail de CONFIG.ETIQUETA.
 * Solo lee, anota y manda la prueba semanal a las testigo: nunca escribe a contactos de la campaña.
 */
const CONFIG = {
  HOJA_ID: 'ID_DE_TU_PLANILLA',
  PESTANA: 'Diario',
  ETIQUETA: 'Campaña',          // etiqueta de Gmail que llevan los envíos de la campaña
  TESTIGOS: ['testigo1@gmail.com', 'testigo2@outlook.com'],
  AVISAR_A: 'vos@tudominio.com',
  UMBRAL_REBOTES: 0.03,
};

function medirDia() {
  const yo = Session.getEffectiveUser().getEmail();
  const tz = Session.getScriptTimeZone();
  const hoy = Utilities.formatDate(new Date(), tz, 'yyyy/MM/dd');
  const ayer = Utilities.formatDate(new Date(Date.now() - 864e5), tz, 'yyyy/MM/dd');
  const rango = ' after:' + ayer + ' before:' + hoy;   // el día anterior completo (corre de madrugada)
  let enviados = 0, respuestas = 0;
  GmailApp.search('label:' + CONFIG.ETIQUETA + ' in:sent' + rango, 0, 500).forEach(function (h) {
    h.getMessages().forEach(function (m) {
      const f = m.getFrom().toLowerCase();
      if (f.indexOf(yo) >= 0 && esDelRango_(m.getDate(), ayer, tz)) enviados++;
    });
  });
  GmailApp.search('label:' + CONFIG.ETIQUETA + ' -from:me' + rango, 0, 500).forEach(function (h) {
    if (h.getMessages().some(function (m) { return m.getFrom().toLowerCase().indexOf(yo) < 0 && !esRebote_(m); })) respuestas++;
  });
  const rebotes = GmailApp.search('from:(mailer-daemon OR postmaster)' + rango, 0, 500).length;
  const pctReb = enviados ? rebotes / enviados : 0;
  const alerta = pctReb > CONFIG.UMBRAL_REBOTES;
  pestana_().appendRow([ayer, yo, enviados, rebotes, Math.round(pctReb * 1000) / 10, respuestas,
                        enviados ? Math.round(respuestas / enviados * 1000) / 10 : 0, alerta ? 'ALERTA' : 'ok']);
  if (alerta) MailApp.sendEmail(CONFIG.AVISAR_A, 'Entregabilidad: rebotes altos en ' + yo,
    'Ayer (' + ayer + '): ' + enviados + ' enviados, ' + rebotes + ' rebotes (' + Math.round(pctReb * 100) +
    ' %). Bajar un escalón el volumen. Planilla: https://docs.google.com/spreadsheets/d/' + CONFIG.HOJA_ID);
}

function pruebaTestigos() {
  const hilos = GmailApp.search('label:' + CONFIG.ETIQUETA + ' in:sent', 0, 1);
  if (!hilos.length) return;
  const yo = Session.getEffectiveUser().getEmail();
  const msjs = hilos[0].getMessages().filter(function (m) { return m.getFrom().toLowerCase().indexOf(yo) >= 0; });
  if (!msjs.length) return;
  const m = msjs[msjs.length - 1];
  CONFIG.TESTIGOS.forEach(function (t) {
    GmailApp.sendEmail(t, m.getSubject(), m.getPlainBody(), {
      htmlBody: m.getBody(), attachments: m.getAttachments(), name: nombre_(m.getFrom()),
    });
  });
}

function esRebote_(m) { return /mailer-daemon|postmaster/i.test(m.getFrom()); }
function esDelRango_(d, dia, tz) { return Utilities.formatDate(d, tz, 'yyyy/MM/dd') === dia; }
function nombre_(from) { const x = from.match(/^"?([^"<]+)"?\s*</); return x ? x[1].trim() : ''; }

function pestana_() {
  const ss = SpreadsheetApp.openById(CONFIG.HOJA_ID);
  let h = ss.getSheetByName(CONFIG.PESTANA);
  if (!h) {
    h = ss.insertSheet(CONFIG.PESTANA);
    h.appendRow(['día', 'emisor', 'enviados', 'rebotes', 'rebotes %', 'respuestas', 'respuestas %', 'estado']);
    h.setFrozenRows(1);
  }
  return h;
}

function instalar() {
  ScriptApp.getProjectTriggers().forEach(function (t) { ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger('medirDia').timeBased().everyDays(1).atHour(6).create();
  ScriptApp.newTrigger('pruebaTestigos').timeBased().onWeekDay(ScriptApp.WeekDay.MONDAY).atHour(10).create();
}
