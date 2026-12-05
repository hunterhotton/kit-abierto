# avisos-whatsapp (Cloudflare Worker + WhatsApp Cloud API)

Un robot que manda avisos por WhatsApp desde tu propio número, con la API oficial de Meta. Vos (o tus bots) cargan una fila en una planilla de Google y el Worker la manda: «tu pedido está listo», «hay una novedad», «te recuerdo tu cita».

Es el corazón de **Mopabot**, el robot de avisos que uso con mis clientes. Esta versión trae solo lo esencial: sin menús ni conexión con equipos de bots.

## Por qué es seguro
- **Solo plantillas aprobadas.** Manda únicamente las plantillas de la lista `PLANTILLAS`, que además tienen que estar aprobadas por Meta.
- **El número nunca viene de la fila.** Sale de la pestaña Contactos, y solo si el contacto está activo y tiene fecha de aceptación (consentimiento).
- **Variables validadas.** Largo máximo, sin saltos de línea, links que empiecen con `https://`, valores cerrados donde corresponde. Si algo no cumple, la fila queda `rechazado` con el motivo.
- **Interruptor general.** `PAUSADO = "si"` frena todo. Arranca pausado.
- **Webhook firmado.** Solo acepta los pedidos que firma Meta (`x-hub-signature-256`).

## La planilla
Una planilla de Google con tres pestañas:

| Pestaña | Columnas |
|---|---|
| **Avisos** | A fecha · B quién lo pidió · C nota · D contacto · E plantilla · F variables (separadas por ` \| `) · G estado · H id · I detalle · J actualizado |
| **Contactos** | A contacto (clave corta, ej. `ana`) · B nombre · C número con código de país · D fecha en que aceptó recibir avisos · E activo (`sí`/`no`) |
| **Entrantes** | A fecha · B número · C mensaje · D respondido |

Para mandar un aviso: agregá una fila en **Avisos** con estado `pendiente`. Cada 15 minutos el Worker toma hasta 20 y actualiza el estado: `enviado` → `entregado` → `leído` (o `rechazado` / `error`).

Si alguien le escribe al número, el mensaje queda en **Entrantes** y recibe una vez por día la `RESPUESTA_FIJA`.

## Instalar
1. **Meta:** en [developers.facebook.com](https://developers.facebook.com) creá una app de tipo Business con el producto WhatsApp, agregá tu número y creá un **usuario del sistema** con permiso `whatsapp_business_messaging` para tener un token que no venza. Cargá tus plantillas (categoría *Utilidad*) y esperá la aprobación.
2. **Google:** creá una cuenta de servicio en Google Cloud, bajá su llave JSON y compartí la planilla con su mail como **Editor** (solo esa planilla).
3. **Código:** cambiá `PLANTILLAS` en `src/index.js` por las tuyas (nombre, idioma y reglas de cada variable) y completá `vars` en `wrangler.jsonc`.
4. **Publicar:**
   ```bash
   npx wrangler deploy
   npx wrangler secret put WA_TOKEN
   npx wrangler secret put WA_APP_SECRET     # secreto de la app de Meta
   npx wrangler secret put WA_VERIFY_TOKEN   # un texto cualquiera, el mismo que cargás en Meta
   npx wrangler secret put GOOGLE_SA_JSON    # el contenido de la llave JSON
   ```
5. **Webhook:** en Meta → WhatsApp → Configuración, poné `https://<tu-worker>.workers.dev/webhook` y el mismo `WA_VERIFY_TOKEN`, y suscribí los campos `messages`.
6. Probá con una fila tuya y, cuando funcione, pasá `PAUSADO` a `"no"`.

Pruebas sin red: `node --test test/validar.test.mjs`.

## Ojo
- Fuera de las 24 horas desde el último mensaje de una persona, WhatsApp solo deja mandar plantillas aprobadas: por eso los avisos van siempre como plantilla.
- Meta cobra por conversación según el país y la categoría. Revisá la tarifa vigente antes de mandar volumen.
