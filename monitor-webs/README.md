# Monitor de webs (GitHub Actions)

Revisa cada hora que tus webs respondan. Si alguna se cae, abre un *issue* «Web caída» en tu repo y te lo asigna; si ya hay uno abierto, le agrega un comentario. GitHub te avisa por mail o en la app del celular.

- **Gratis:** corre en GitHub Actions. En un repo público no tiene costo; en uno privado, una corrida por hora usa unos 720 de los 2.000 minutos gratis por mes de la cuenta Free (si te queda justo, bajá la frecuencia).
- **Sin servidores, sin claves:** usa el token que GitHub le da a cada corrida.
- **Sin falsas alarmas por un parpadeo:** si una web falla, espera 30 segundos y prueba de nuevo antes de avisar.

## Instalar
1. Copiá la carpeta `monitor-webs/` a la raíz de tu repo (puede ser uno nuevo y privado, solo para esto).
2. Copiá `monitor-webs.yml` a `.github/workflows/monitor-webs.yml`.
3. Editá `webs.txt`: una URL por línea. Si una web responde distinto a propósito (por ejemplo, 401 porque tiene contraseña), escribí el código al lado.
4. Subí los cambios y probalo a mano: pestaña **Actions** → «Monitor de webs» → **Run workflow**. El resumen de cada corrida muestra una tabla con lo que respondió cada web.

## Ajustes
- **Frecuencia:** cambiá el `cron` del workflow (está en hora UTC). GitHub puede atrasar o saltear corridas en horas pico; para un horario exacto, mirá [`disparador-cron`](../disparador-cron/).
- **Cuando dés de baja una web, sacala de `webs.txt`.** Si no, el monitor la va a dar por caída.
- **Redirecciones:** sigue hasta 3. Una web que redirige a otra cuenta como caída solo si la final no responde.

## Cómo está hecho
`revisar.sh` usa solo `curl` y escribe dos archivos: `resumen.md` (la tabla para el resumen de la corrida) y `caidas.txt` (solo si algo falló). El workflow lee `caidas.txt` y abre o comenta el issue con `gh`.
