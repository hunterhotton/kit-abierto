<p align="center"><img src=".github/banner.png" alt="Hunter Hotton · Kit abierto: herramientas para redes, webs y equipos de bots" width="100%"></p>

# Kit abierto

Herramientas que armé durante 2026 trabajando redes, webs y equipos de bots para clientes en Argentina, listas para que las uses. Todas corren en servicios gratis o casi gratis (Google Apps Script, GitHub Actions, Cloudflare Workers) y ninguna necesita una computadora prendida.

Cada carpeta es independiente y tiene su propio README con los pasos para instalarla.

| Herramienta | Qué hace | Corre en |
|---|---|---|
| [**filtro-phishing**](filtro-phishing/) | Detecta y archiva los mails falsos de «infracción de copyright», «tu cuenta será suspendida» y similares. No borra nada. | Google Apps Script (tu Gmail) |
| [**disparador-cron**](disparador-cron/) | Dispara tus workflows de GitHub Actions a la hora exacta, porque el cron de GitHub atrasa o saltea corridas. | Cloudflare Workers |
| [**monitor-webs**](monitor-webs/) | Revisa cada hora que tus webs respondan y te avisa con un issue si alguna se cae. | GitHub Actions |
| [**campanas-mail**](campanas-mail/) | Manda campañas de mails desde una planilla, con una sola insistencia, detección de respuestas y bajas, y freno automático por rebotes. | Google Apps Script (tu Gmail) |
| [**monitor-entregabilidad**](monitor-entregabilidad/) | Te dice si tus mails llegan a Principal, Promociones o Spam, usando casillas testigo. | Google Apps Script |
| [**publicar-redes**](publicar-redes/) | Publica en X y LinkedIn a horario desde una grilla en Markdown, con hilos automáticos para X. | GitHub Actions |
| [**avisos-whatsapp**](avisos-whatsapp/) | Manda avisos por WhatsApp con la API oficial de Meta, a partir de filas en una planilla. | Cloudflare Workers |
| [**editor-video**](editor-video/) | Edita un video vertical solo: corta silencios, subtitula con Whisper, agrega gancho y cierre, y normaliza el audio. | Tu PC (Python + ffmpeg) |
| [**filtro-anti-slop**](filtro-anti-slop/) | Instrucciones para que un bot elija a quién seguir y qué fuentes leer sin llenarte el feed de humo. | Cualquier IA |
| [**diagramas**](diagramas/) | Cómo se arma un equipo de bots, una cadena de mails y qué tarea va por cada servicio. | GitHub (Mermaid) |

## Principios
- **Nada se borra solo.** Lo que filtra, archiva o etiqueta; lo que se elimina lo decide una persona.
- **Sin claves en el código.** Las claves van como secretos del servicio (Apps Script, GitHub o Cloudflare), nunca en el repo.
- **La línea más barata que funcione.** Antes que un servidor, Apps Script; antes que una PC prendida, GitHub Actions o un Worker.

## Autor
**Hunter Hotton**: manejo redes, armo webs y equipos de bots. [hunterhotton.com](https://hunterhotton.com)

Si te sirve algo, contame. Si encontrás un error, abrí un issue.

## Licencia
[MIT](LICENSE): usalo, cambialo y compartilo libremente, también en proyectos comerciales.
