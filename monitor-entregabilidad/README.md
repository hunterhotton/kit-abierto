# Monitor de entregabilidad (Apps Script)

¿Tus mails de campaña llegan a la bandeja principal, a Promociones o a Spam? Este monitor te lo dice todos los días, sin servicios pagos.

Son dos scripts de Google Apps Script que escriben en una misma planilla:

- **`emisor.gs`** va en la casilla que manda la campaña. Cada madrugada anota cuántos mails salieron el día anterior, cuántos rebotaron y cuántos respondieron (pestaña **Diario**). Si los rebotes pasan el 3 %, te manda un aviso. Los lunes reenvía el último mail de la campaña, tal cual, a tus casillas testigo.
- **`testigo.gs`** va en cada casilla testigo: casillas tuyas (por ejemplo un Gmail y un Outlook) que solo reciben esa prueba. Cada hora anota dónde cayó el mail (Principal, Promociones, Social, Spam…) y si pasó **SPF, DKIM y DMARC** (pestaña **Testigos**).

Ninguno de los dos escribe a tus contactos: solo leen, anotan y mandan la prueba semanal a tus propias casillas.

## Instalar
1. Creá una planilla de Google y copiá su ID (lo que va entre `/d/` y `/edit` en la URL). Compartila como editora con la casilla emisora y con cada testigo.
2. Etiquetá en Gmail los envíos de tu campaña con `Campaña` (o el nombre que pongas en `CONFIG.ETIQUETA`). Si mandás con Apps Script, el script puede poner la etiqueta solo.
3. **Emisor:** en [script.google.com](https://script.google.com), con la cuenta que manda la campaña, pegá `emisor.gs`, completá `CONFIG` y corré `instalar`.
4. **Testigos:** con cada casilla testigo, pegá `testigo.gs`, completá `CONFIG` con la casilla emisora y corré `instalar`.

Las pestañas se crean solas la primera vez.

## Cómo leerlo
- **Rebotes arriba del 3 %:** bajá el volumen diario y revisá la calidad de la lista. Los proveedores castigan a quien rebota mucho.
- **SPF, DKIM o DMARC en `fail`:** tu dominio no está bien configurado para mandar mail; arreglalo antes de seguir.
- **Cae en Spam o Promociones:** probá un primer mail más corto, sin adjuntos, sin links acortados y con menos imágenes.

## Límites
- Cuenta personal de Google: 90 minutos de ejecución y 100 destinatarios por día para Apps Script (la prueba semanal usa uno por testigo).
- No le pongas filtros a las casillas testigo que muevan los mails del emisor: cambiarían el resultado.
