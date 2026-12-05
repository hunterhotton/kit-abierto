// avisos-whatsapp — Worker de Cloudflare que manda avisos por WhatsApp (Cloud API oficial de Meta)
// a partir de filas de una planilla de Google. Es el corazón de Mopabot, el robot de avisos de Hunter Hotton.
// Hunter Hotton (hunterhotton.com) · Licencia MIT
//
// Reglas de seguridad:
// - Solo manda plantillas de la lista PLANTILLAS (aprobadas por Meta y por vos).
// - El número nunca viene de la fila: sale de la pestaña Contactos (activo y con fecha de aceptación).
// - Las variables se validan (sin saltos de línea, largo máximo, valores cerrados donde corresponde).
// - El interruptor PAUSADO = "si" frena todos los envíos.
// - El webhook solo acepta pedidos firmados por Meta. Nunca registra ni muestra tokens.

const GRAPH = "https://graph.facebook.com/v23.0";
const HOJA_COLA = "Avisos";
const HOJA_CONTACTOS = "Contactos";
const HOJA_ENTRANTES = "Entrantes";
const MAX_POR_CORRIDA = 20;

// {{1}} siempre es el nombre del contacto (lo pone el Worker).
// "vars" son las variables que llegan en la fila, en orden ({{2}}, {{3}}, ...).
// Cambiá esta lista por tus plantillas aprobadas en Meta.
export const PLANTILLAS = {
  pedido_listo: {
    idioma: "es_AR",
    vars: [
      { max: 80 },                           // {{2}} qué está listo
      { max: 300, empiezaCon: "https://" },  // {{3}} link
    ],
  },
  estado_pedido: {
    idioma: "es_AR",
    vars: [
      { max: 80 },                                                 // {{2}} sobre qué
      { valores: ["en curso", "listo", "necesita datos tuyos"] },  // {{3}} estado
      { max: 160 },                                                // {{4}} detalle
    ],
  },
  recordatorio: {
    idioma: "es_AR",
    vars: [
      { max: 100 },  // {{2}} qué
      { max: 40 },   // {{3}} cuándo
    ],
  },
};

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    if (url.pathname !== "/webhook") return new Response("ok");

    // Verificación del webhook (Meta manda un GET una sola vez al configurarlo).
    if (req.method === "GET") {
      if (url.searchParams.get("hub.mode") === "subscribe" &&
          url.searchParams.get("hub.verify_token") === env.WA_VERIFY_TOKEN) {
        return new Response(url.searchParams.get("hub.challenge") || "");
      }
      return new Response("forbidden", { status: 403 });
    }
    if (req.method !== "POST") return new Response("method", { status: 405 });

    const cuerpo = await req.text();
    if (!(await firmaValida(cuerpo, req.headers.get("x-hub-signature-256"), env.WA_APP_SECRET))) {
      return new Response("firma", { status: 401 });
    }
    try {
      await procesarWebhook(JSON.parse(cuerpo), env);
    } catch (e) {
      console.log("webhook error", e.message);
    }
    return new Response("ok"); // siempre 200, para que Meta no reintente en bucle
  },

  async scheduled(evento, env, ctx) {
    ctx.waitUntil(procesarCola(env));
  },
};

// ---------- Cola de envíos ----------
// Pestaña "Avisos", columnas: A fecha · B quién lo pidió · C nota · D contacto · E plantilla ·
// F variables separadas por " | " · G estado (pendiente/enviado/entregado/leído/rechazado/error) · H id · I detalle · J actualizado

async function procesarCola(env) {
  if ((env.PAUSADO || "").toLowerCase() === "si") return;
  const token = await tokenGoogle(env);
  const contactos = await leerContactos(env, token);
  const filas = await leerRango(env, token, `${HOJA_COLA}!A2:J`);
  let enviados = 0;
  for (let i = 0; i < filas.length && enviados < MAX_POR_CORRIDA; i++) {
    const f = filas[i];
    if ((f[6] || "").trim().toLowerCase() !== "pendiente") continue;
    const nroFila = i + 2;
    const res = validarFila(f, contactos);
    if (!res.ok) {
      await escribirEstado(env, token, nroFila, "rechazado", "", res.motivo);
      continue;
    }
    try {
      const wamid = await enviarPlantilla(env, res.contacto.numero, res.plantilla, res.parametros);
      await escribirEstado(env, token, nroFila, "enviado", wamid, "");
      enviados++;
    } catch (e) {
      await escribirEstado(env, token, nroFila, "error", "", recortar(e.message, 200));
    }
  }
}

export function validarFila(f, contactos) {
  const cliente = (f[3] || "").trim().toLowerCase();
  const nombrePlantilla = (f[4] || "").trim();
  const plantilla = PLANTILLAS[nombrePlantilla];
  if (!plantilla) return { ok: false, motivo: "plantilla no aprobada" };
  const contacto = contactos.get(cliente);
  if (!contacto) return { ok: false, motivo: "contacto inactivo o sin aceptación" };

  const vars = (f[5] || "").split(" | ").map((v) => v.trim());
  if (vars.length !== plantilla.vars.length) {
    return { ok: false, motivo: `se esperaban ${plantilla.vars.length} variables` };
  }
  for (let k = 0; k < vars.length; k++) {
    const v = vars[k], r = plantilla.vars[k];
    if (!v) return { ok: false, motivo: `variable ${k + 2} vacía` };
    if (/[\n\r\t]/.test(v) || /\s{4,}/.test(v)) return { ok: false, motivo: `variable ${k + 2} con saltos o espacios` };
    if (r.max && v.length > r.max) return { ok: false, motivo: `variable ${k + 2} muy larga` };
    if (r.empiezaCon && !v.startsWith(r.empiezaCon)) return { ok: false, motivo: `variable ${k + 2} debe empezar con ${r.empiezaCon}` };
    if (r.valores && !r.valores.includes(v)) return { ok: false, motivo: `variable ${k + 2} fuera de la lista` };
  }
  return { ok: true, contacto, plantilla: { nombre: nombrePlantilla, idioma: plantilla.idioma },
           parametros: [contacto.nombre, ...vars] };
}

// Pestaña "Contactos", columnas: A contacto (clave) · B nombre · C número con código de país · D fecha en que aceptó · E activo (sí/no)
async function leerContactos(env, token) {
  const mapa = new Map();
  for (const f of await leerRango(env, token, `${HOJA_CONTACTOS}!A2:E`)) {
    const clave = (f[0] || "").trim().toLowerCase();
    const nombre = (f[1] || "").trim();
    const numero = (f[2] || "").replace(/\D/g, "");
    const acepto = (f[3] || "").trim();
    const activo = (f[4] || "").trim().toLowerCase();
    if (clave && nombre && numero.length >= 10 && acepto && (activo === "sí" || activo === "si")) {
      mapa.set(clave, { nombre, numero });
    }
  }
  return mapa;
}

async function escribirEstado(env, token, nroFila, estado, wamid, nota) {
  await escribirRango(env, token, `${HOJA_COLA}!G${nroFila}:J${nroFila}`, [[estado, wamid, nota, fecha(env)]]);
}

// ---------- Webhook: estados de entrega y mensajes entrantes ----------

async function procesarWebhook(datos, env) {
  const cambios = (datos.entry || []).flatMap((e) => e.changes || []);
  if (!cambios.length) return;
  const token = await tokenGoogle(env);
  for (const c of cambios) {
    const v = c.value || {};
    for (const s of v.statuses || []) {
      const nuevo = { sent: "enviado", delivered: "entregado", read: "leído", failed: "error" }[s.status];
      if (!nuevo) continue;
      const ids = await leerRango(env, token, `${HOJA_COLA}!H2:H`);
      const idx = ids.findIndex((r) => r[0] === s.id);
      if (idx === -1) continue;
      const fila = idx + 2;
      const nota = s.status === "failed" ? recortar(JSON.stringify(s.errors || []), 200) : "";
      await escribirRango(env, token, `${HOJA_COLA}!G${fila}:J${fila}`, [[nuevo, s.id, nota, fecha(env)]]);
    }
    // Los mensajes entrantes se anotan siempre. Una vez por día por número, se contesta con RESPUESTA_FIJA.
    for (const m of v.messages || []) {
      const texto = m.text?.body || m.button?.text || `[${m.type}]`;
      let respondido = "no";
      if ((env.PAUSADO || "").toLowerCase() !== "si" && env.RESPUESTA_FIJA) {
        const hoy = fecha(env).slice(0, 10);
        const ya = (await leerRango(env, token, `${HOJA_ENTRANTES}!A2:D`))
          .some((r) => (r[1] || "") === m.from && (r[0] || "").startsWith(hoy) && (r[3] || "") === "sí");
        if (!ya) {
          try {
            await enviarTexto(env, m.from, env.RESPUESTA_FIJA);
            respondido = "sí";
          } catch (e) {
            respondido = "error";
          }
        }
      }
      await agregarFila(env, token, `${HOJA_ENTRANTES}!A:D`, [fecha(env), m.from, recortar(texto, 500), respondido]);
    }
  }
}

// ---------- WhatsApp ----------

async function enviarPlantilla(env, numero, plantilla, parametros) {
  const r = await llamarGraph(env, {
    messaging_product: "whatsapp", to: numero, type: "template",
    template: { name: plantilla.nombre, language: { code: plantilla.idioma },
                components: [{ type: "body", parameters: parametros.map((t) => ({ type: "text", text: t })) }] },
  });
  return r.messages?.[0]?.id || "";
}

// Texto libre: Meta solo lo entrega dentro de las 24 h desde el último mensaje de esa persona.
async function enviarTexto(env, numero, texto) {
  await llamarGraph(env, { messaging_product: "whatsapp", to: numero, type: "text", text: { body: texto } });
}

async function llamarGraph(env, cuerpo) {
  const r = await fetch(`${GRAPH}/${env.WA_PHONE_ID}/messages`, {
    method: "POST",
    headers: { Authorization: `Bearer ${env.WA_TOKEN}`, "Content-Type": "application/json" },
    body: JSON.stringify(cuerpo),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error?.message || `HTTP ${r.status}`);
  return j;
}

export async function firmaValida(cuerpo, cabecera, secreto) {
  if (!cabecera || !secreto) return false;
  const clave = await crypto.subtle.importKey("raw", new TextEncoder().encode(secreto),
    { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const firma = await crypto.subtle.sign("HMAC", clave, new TextEncoder().encode(cuerpo));
  const esperado = "sha256=" + [...new Uint8Array(firma)].map((b) => b.toString(16).padStart(2, "0")).join("");
  if (esperado.length !== cabecera.length) return false;
  let dif = 0;
  for (let i = 0; i < esperado.length; i++) dif |= esperado.charCodeAt(i) ^ cabecera.charCodeAt(i);
  return dif === 0; // comparación en tiempo constante
}

// ---------- Google Sheets (cuenta de servicio) ----------

async function tokenGoogle(env) {
  const sa = JSON.parse(env.GOOGLE_SA_JSON);
  const ahora = Math.floor(Date.now() / 1000);
  const cab = b64url(JSON.stringify({ alg: "RS256", typ: "JWT" }));
  const carga = b64url(JSON.stringify({ iss: sa.client_email, scope: "https://www.googleapis.com/auth/spreadsheets",
    aud: "https://oauth2.googleapis.com/token", iat: ahora, exp: ahora + 3600 }));
  const der = Uint8Array.from(atob(sa.private_key.replace(/-----[^-]+-----/g, "").replace(/\s/g, "")), (c) => c.charCodeAt(0));
  const clave = await crypto.subtle.importKey("pkcs8", der, { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["sign"]);
  const firma = await crypto.subtle.sign("RSASSA-PKCS1-v1_5", clave, new TextEncoder().encode(`${cab}.${carga}`));
  const r = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: `grant_type=urn%3Aietf%3Aparams%3Aoauth%3Agrant-type%3Ajwt-bearer&assertion=${cab}.${carga}.${b64url(new Uint8Array(firma))}`,
  });
  const j = await r.json();
  if (!j.access_token) throw new Error("no se pudo autenticar con Google");
  return j.access_token;
}

const hoja = (env, rango, extra = "") =>
  `https://sheets.googleapis.com/v4/spreadsheets/${env.SHEET_ID}/values/${encodeURIComponent(rango)}${extra}`;

async function leerRango(env, token, rango) {
  const j = await (await fetch(hoja(env, rango), { headers: { Authorization: `Bearer ${token}` } })).json();
  return j.values || [];
}

async function escribirRango(env, token, rango, valores) {
  await fetch(hoja(env, rango, "?valueInputOption=RAW"), { method: "PUT",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" }, body: JSON.stringify({ values: valores }) });
}

async function agregarFila(env, token, rango, fila) {
  await fetch(hoja(env, rango, ":append?valueInputOption=RAW&insertDataOption=INSERT_ROWS"), { method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" }, body: JSON.stringify({ values: [fila] }) });
}

// ---------- utilidades ----------

function b64url(dato) {
  const bytes = typeof dato === "string" ? new TextEncoder().encode(dato) : dato;
  let s = "";
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function fecha(env) {
  // AAAA-MM-DD HH:MM en la hora local (UTC_OFFSET en horas, por defecto -3: Argentina)
  const off = Number(env.UTC_OFFSET ?? -3);
  return new Date(Date.now() + off * 3600 * 1000).toISOString().slice(0, 16).replace("T", " ");
}

function recortar(s, n) {
  return (s || "").length > n ? s.slice(0, n) + "…" : s || "";
}
