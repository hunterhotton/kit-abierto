<p align="center"><img src=".github/banner.png" alt="Hunter Hotton · Kit abierto: herramientas para redes, webs y equipos de bots" width="100%"></p>

# Kit abierto

Herramientas que armé durante 2026 trabajando redes, webs y equipos de bots para clientes en Argentina, listas para que las uses. Todas corren en servicios gratis o casi gratis (Google Apps Script, GitHub Actions, Cloudflare Workers) y ninguna necesita una computadora prendida.

Cada carpeta es independiente y tiene su propio README con los pasos para instalarla.

| Herramienta | Qué hace | Corre en |
|---|---|---|
| [**filtro-phishing**](filtro-phishing/) | Detecta y archiva los mails falsos de «infracción de copyright», «tu cuenta será suspendida» y similares. No borra nada. | Google Apps Script (tu Gmail) |
| [**disparador-cron**](disparador-cron/) | Dispara tus workflows de GitHub Actions a la hora exacta, porque el cron de GitHub atrasa o saltea corridas. | Cloudflare Workers |
| [**monitor-webs**](monitor-webs/) | Revisa cada hora que tus webs respondan y te avisa con un issue si alguna se cae. | GitHub Actions |

Vienen más: campañas de mails desde una planilla, avisos por WhatsApp con la API oficial, publicación en X y LinkedIn por API, edición automática de video con Whisper y los diagramas de cómo se arma un equipo de bots.

## Principios
- **Nada se borra solo.** Lo que filtra, archiva o etiqueta; lo que se elimina lo decide una persona.
- **Sin claves en el código.** Las claves van como secretos del servicio (Apps Script, GitHub o Cloudflare), nunca en el repo.
- **La línea más barata que funcione.** Antes que un servidor, Apps Script; antes que una PC prendida, GitHub Actions o un Worker.

## Autor
**Hunter Hotton**: manejo redes, armo webs y equipos de bots. [hunterhotton.com](https://hunterhotton.com)

Si te sirve algo, contame. Si encontrás un error, abrí un issue.

## Licencia
[MIT](LICENSE): usalo, cambialo y compartilo libremente, también en proyectos comerciales.
