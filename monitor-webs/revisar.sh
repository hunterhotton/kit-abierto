#!/usr/bin/env bash
# Revisa que cada web responda con el código esperado. Reintenta una vez a los 30 s antes de marcarla caída.
# Escribe caidas.txt (si hay) y resumen.md.
set -u
LISTA="$(dirname "$0")/webs.txt"
: > caidas.txt; echo "| Web | Esperado | Respuesta |" > resumen.md; echo "|---|---|---|" >> resumen.md
probar() { curl -s -o /dev/null -L --max-redirs 3 -m 20 -A "monitor-webs (github.com/hunterhotton/kit-abierto)" -w "%{http_code}" "$1"; }
while read -r url esperado; do
  [ -z "$url" ] || [ "${url:0:1}" = "#" ] && continue
  esperado="${esperado:-200}"
  c=$(probar "$url"); [ "$c" != "$esperado" ] && { sleep 30; c=$(probar "$url"); }
  echo "| $url | $esperado | $c |" >> resumen.md
  [ "$c" != "$esperado" ] && echo "$url respondió $c (esperado $esperado)" >> caidas.txt
done < "$LISTA"
[ -s caidas.txt ] || rm -f caidas.txt
exit 0
