/**
 * Filtro anti-phishing para Gmail (Apps Script) — herramienta reutilizable
 * Hunter Hotton (hunterhotton.com) · v1 · 26/11/2026 · Licencia MIT
 *
 * Cada N minutos puntúa los mails nuevos de la bandeja de entrada. Los que
 * llegan al umbral van a la etiqueta CONFIG.ETIQUETA, se marcan leídos y se
 * archivan. NO borra nada.
 *
 * Instalar: pegar en script.google.com con la cuenta a proteger, ajustar CONFIG,
 * correr `probar` (solo loguea) y después `instalar` (pide permisos).
 * Desinstalar: correr `desinstalar` (saca el disparador; las etiquetas quedan).
 */

// ===================== CONFIG (lo único que se toca por cuenta) =====================
const CONFIG = {
  ETIQUETA: 'Phishing (auto)',
  ETIQUETA_OK: 'Filtro/Revisado',
  UMBRAL: 4,              // puntos para mandar a phishing (subir a 5 si marca de más)
  CADA_MINUTOS: 10,       // 1, 5, 10, 15 o 30
  DIAS_A_MIRAR: 2,

  // Dominios que nunca se marcan (proveedores, bancos, tu propio dominio).
  // Incluye subdominios: 'google.com' cubre accounts.google.com.
  DOMINIOS_CONFIANZA: [
    // 'tudominio.com', 'mercadolibre.com.ar'
  ],

  // Palabras gancho propias de tu rubro (se suman a las comunes)
  PALABRAS_EXTRA: [
    // 'reclamo de garantía'
  ]
};
// =====================================================================================

const PROVEEDORES_GRATIS = [
  'gmail.com', 'googlemail.com', 'outlook.com', 'hotmail.com', 'live.com',
  'yahoo.com', 'yahoo.com.ar', 'aol.com', 'proton.me', 'protonmail.com',
  'gmx.com', 'mail.com', 'yandex.com', 'icloud.com'
];

const PALABRAS_GANCHO = [
  'infracción', 'infraccion', 'copyright', 'derechos de autor', 'violación',
  'violacion', 'suspensión', 'suspension', 'suspendida', 'será eliminada',
  'sera eliminada', 'verificá tu cuenta', 'verifica tu cuenta', 'verificar su cuenta',
  'acción requerida', 'accion requerida', 'urgente', 'última advertencia',
  'ultima advertencia', 'reclamo legal', 'notificación legal', 'notificacion legal',
  'meta business', 'página será', 'pagina sera', 'cuenta bloqueada',
  'factura pendiente', 'pago rechazado', 'premio', 'ganador',
  'infringement', 'trademark', 'dmca', 'account suspended', 'verify your account'
].concat(CONFIG.PALABRAS_EXTRA);

function instalar() {
  desinstalar();
  ScriptApp.newTrigger('revisar').timeBased().everyMinutes(CONFIG.CADA_MINUTOS).create();
  obtenerEtiqueta_(CONFIG.ETIQUETA);
  obtenerEtiqueta_(CONFIG.ETIQUETA_OK);
  revisar();
}

function desinstalar() {
  ScriptApp.getProjectTriggers()
    .filter(t => t.getHandlerFunction() === 'revisar')
    .forEach(t => ScriptApp.deleteTrigger(t));
}

function revisar() {
  const etq = obtenerEtiqueta_(CONFIG.ETIQUETA);
  const etqOk = obtenerEtiqueta_(CONFIG.ETIQUETA_OK);
  const hilos = GmailApp.search(
    'in:inbox newer_than:' + CONFIG.DIAS_A_MIRAR + 'd -label:"' + CONFIG.ETIQUETA_OK +
    '" -label:"' + CONFIG.ETIQUETA + '"', 0, 50
  );

  hilos.forEach(hilo => {
    const msj = hilo.getMessages()[0];
    const { nombre, email } = parsearRemitente_(msj.getFrom());
    const r = puntuar_(nombre, email, msj);

    if (r.puntos >= CONFIG.UMBRAL) {
      hilo.addLabel(etq);
      hilo.markRead();
      hilo.moveToArchive();
      console.log('PHISHING (' + r.puntos + '): ' + email + ' | ' + msj.getSubject() +
        ' | ' + r.motivos.join(', '));
    } else {
      hilo.addLabel(etqOk);
    }
  });
}

/** Solo loguea el puntaje de los últimos 30 mails (7 días, incluye Spam). No toca nada. */
function probar() {
  GmailApp.search('in:anywhere newer_than:7d', 0, 30).forEach(h => {
    const m = h.getMessages()[0];
    const { nombre, email } = parsearRemitente_(m.getFrom());
    const r = puntuar_(nombre, email, m);
    console.log(r.puntos + ' | ' + email + ' | ' + m.getSubject() + ' | ' + r.motivos.join(', '));
  });
}

function puntuar_(nombre, email, msj) {
  const motivos = [];
  const [local, dominio] = email.toLowerCase().split('@');
  if (CONFIG.DOMINIOS_CONFIANZA.some(d => dominio === d || dominio.endsWith('.' + d))) return { puntos: -99, motivos: ['dominio de confianza'] };

  let puntos = 0;
  const gratis = PROVEEDORES_GRATIS.includes(dominio);

  if (pareceAzar_(local)) { puntos += 2; motivos.push('usuario al azar'); }
  if (/\d{3,}$/.test(local)) { puntos += 1; motivos.push('números al final'); }
  if (nombre && !nombreCoincide_(nombre, local)) { puntos += 1; motivos.push('nombre ≠ dirección'); }

  const texto = (msj.getSubject() + ' ' + msj.getPlainBody().slice(0, 1500)).toLowerCase();
  const gancho = PALABRAS_GANCHO.some(p => texto.includes(p));
  if (gancho) { puntos += 2; motivos.push('palabra gancho'); }
  if (gancho && gratis) { puntos += 1; motivos.push('aviso "oficial" desde casilla gratis'); }

  if (esPrimerContacto_(email)) { puntos += 1; motivos.push('primer contacto'); }
  else { puntos -= 3; motivos.push('remitente conocido'); }

  return { puntos, motivos };
}

// "Letras al azar": pocas vocales, consonantes amontonadas o sílabas que no forman palabras.
function pareceAzar_(local) {
  const letras = local.replace(/[^a-z]/g, '');
  if (letras.length < 6) return false;
  const vocales = (letras.match(/[aeiou]/g) || []).length / letras.length;
  const consonantesSeguidas = /[bcdfghjklmnpqrstvwxyz]{4,}/.test(letras);
  const sinSeparadores = !/[._-]/.test(local);
  const alternancia = /([bcdfghjklmnpqrstvwxyz][aeiou]){5,}/.test(letras);
  const letrasRaras = (letras.match(/[qxzwkj]/g) || []).length >= 2;
  return vocales < 0.25 || consonantesSeguidas ||
    (sinSeparadores && letras.length >= 10 && (alternancia || letrasRaras));
}

function nombreCoincide_(nombre, local) {
  const partes = nombre.toLowerCase()
    .normalize('NFD').replace(/[̀-ͯ]/g, '')
    .split(/[^a-z]+/).filter(p => p.length >= 3);
  if (!partes.length) return true;
  return partes.some(p => local.includes(p.slice(0, 4)));
}

function esPrimerContacto_(email) {
  const recibidos = GmailApp.search('from:' + email + ' older_than:1d', 0, 1).length;
  const enviados = GmailApp.search('to:' + email + ' in:sent', 0, 1).length;
  return recibidos === 0 && enviados === 0;
}

function parsearRemitente_(from) {
  const m = from.match(/^\s*"?([^"<]*)"?\s*<([^>]+)>/);
  return m ? { nombre: m[1].trim(), email: m[2].trim() } : { nombre: '', email: from.trim() };
}

function obtenerEtiqueta_(n) {
  return GmailApp.getUserLabelByName(n) || GmailApp.createLabel(n);
}
