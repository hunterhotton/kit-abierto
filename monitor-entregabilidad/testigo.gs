/**
 * Monitor de entregabilidad · script TESTIGO
 * Hunter Hotton (hunterhotton.com) · Licencia MIT
 * Va en cada casilla testigo (casillas tuyas que solo reciben la prueba).
 * Cada hora busca los mails de prueba de las casillas emisoras y anota en la planilla central
 * dónde cayeron (Principal, Promociones, Spam...) y si pasaron SPF, DKIM y DMARC.
 * Solo lee y anota: no responde, no borra, no mueve nada.
 * Instalar: pegar este archivo en script.google.com (con la cuenta testigo), correr instalar() una vez y autorizar.
 */
const CONFIG = {
  HOJA_ID: 'ID_DE_TU_PLANILLA',
  PESTANA: 'Testigos',
  EMISORES: ['tu-casilla@tudominio.com'],
  DIAS: 8,
};

const LUGARES = [
  ['in:inbox category:primary', 'Principal'],
  ['in:inbox category:promotions', 'Promociones'],
  ['in:inbox category:social', 'Social'],
  ['in:inbox category:updates', 'Notificaciones'],
  ['in:inbox category:forums', 'Foros'],
  ['in:spam', 'SPAM'],
  ['-in:inbox -in:spam -in:trash', 'Fuera de Recibidos'],
];

function revisarTestigo() {
  const yo = Session.getEffectiveUser().getEmail();
  const hoja = pestana_();
  const props = PropertiesService.getScriptProperties();
  const vistos = JSON.parse(props.getProperty('vistos') || '[]');
  const filas = [];
  CONFIG.EMISORES.forEach(function (emisor) {
    LUGARES.forEach(function (l) {
      GmailApp.search('from:' + emisor + ' newer_than:' + CONFIG.DIAS + 'd ' + l[0], 0, 30).forEach(function (hilo) {
        hilo.getMessages().forEach(function (m) {
          if (m.getFrom().toLowerCase().indexOf(emisor) < 0) return;
          const id = m.getId();
          if (vistos.indexOf(id) >= 0) return;
          const aut = autenticacion_(m.getRawContent());
          filas.push([new Date(), yo, emisor, m.getDate(), m.getSubject(), l[1], aut.spf, aut.dkim, aut.dmarc,
                      (l[1] === 'SPAM' || aut.falla) ? 'ALERTA' : 'ok']);
          vistos.push(id);
        });
      });
    });
  });
  if (filas.length) hoja.getRange(hoja.getLastRow() + 1, 1, filas.length, filas[0].length).setValues(filas);
  props.setProperty('vistos', JSON.stringify(vistos.slice(-800)));
}

function autenticacion_(raw) {
  const cab = (raw.split(/\r?\n\r?\n/)[0] || '').replace(/\r?\n[ \t]+/g, ' ');
  const linea = (cab.match(/^Authentication-Results:.*$/mi) || [''])[0];
  const r = function (k) { const x = linea.match(new RegExp(k + '=(\\w+)', 'i')); return x ? x[1].toLowerCase() : 'sin dato'; };
  const out = { spf: r('spf'), dkim: r('dkim'), dmarc: r('dmarc') };
  out.falla = [out.spf, out.dkim, out.dmarc].some(function (v) { return v === 'fail' || v === 'softfail'; });
  return out;
}

function pestana_() {
  const ss = SpreadsheetApp.openById(CONFIG.HOJA_ID);
  let h = ss.getSheetByName(CONFIG.PESTANA);
  if (!h) {
    h = ss.insertSheet(CONFIG.PESTANA);
    h.appendRow(['revisado', 'testigo', 'emisor', 'fecha del mail', 'asunto', 'dónde cayó', 'SPF', 'DKIM', 'DMARC', 'estado']);
    h.setFrozenRows(1);
  }
  return h;
}

function instalar() {
  ScriptApp.getProjectTriggers().forEach(function (t) { ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger('revisarTestigo').timeBased().everyHours(1).create();
  revisarTestigo();
}
