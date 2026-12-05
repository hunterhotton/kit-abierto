# Filtro anti-phishing para Gmail (Apps Script)

Cada 10 minutos puntúa los mails nuevos de tu bandeja de entrada. Los que suman 4 puntos o más van a la etiqueta **Phishing (auto)**, se marcan como leídos y se archivan. **No borra nada**: si se equivoca, el mail sigue ahí.

Nació para frenar los mails falsos de «infracción de copyright» o «tu página de Meta va a ser eliminada» que les llegan a creadores y comercios desde casillas con nombres al azar. Corre entero dentro de tu cuenta de Google: no usa planillas, claves ni servicios de afuera.

## Cómo puntúa
| Señal | Puntos |
|---|---|
| El usuario parece letras al azar (`cusotoqihef`) | +2 |
| Termina en 3 o más números | +1 |
| El nombre visible no coincide con la dirección («Soporte Meta» vs `cusotoqihef445`) | +1 |
| Palabra gancho (infracción, copyright, suspensión, verificá tu cuenta…) | +2 |
| Palabra gancho desde una casilla gratis (Gmail, Hotmail…) | +1 |
| Primer contacto (nunca te escribió ni le escribiste) | +1 |
| Remitente conocido | −3 |
| Dominio en `DOMINIOS_CONFIANZA` | nunca se marca |

## Instalar
1. Entrá a [script.google.com](https://script.google.com) con la cuenta que querés proteger → **Nuevo proyecto** → ponele de nombre «Filtro anti-phishing».
2. Pegá `filtro-phishing.gs` y tocá solo el bloque `CONFIG`:
   - `DOMINIOS_CONFIANZA`: tu dominio y los de tus proveedores y bancos.
   - `PALABRAS_EXTRA`: frases gancho de tu rubro.
3. Corré `probar`: puntúa los últimos 30 mails **sin tocar nada**. Mirá el registro de ejecución; si marca mails buenos, subí `UMBRAL` a 5.
4. Corré `instalar` y autorizá los permisos (Google avisa que la app no está verificada porque es tuya: «Configuración avanzada» → «Ir a Filtro anti-phishing» → Permitir).

Para sacarlo: corré `desinstalar`. Se va el disparador; las etiquetas y los mails quedan.

Para actualizar: pegá la versión nueva y guardá. No hace falta volver a instalar.

## Límites
- Solo mira la bandeja de entrada: lo que Gmail ya mandó a Spam no lo toca.
- Si recibís consultas de gente nueva desde Gmails con números (comercios, profesionales), por eso hacen falta varias señales juntas y por eso archiva en vez de borrar. Las primeras semanas, revisá la etiqueta una vez por semana.
- Poner `google.com` en confianza también deja pasar avisos reales de Google (Drive, Forms) que alguien use para engañar. Si te pasa, sacalo de la lista.
- Cuota de Apps Script en una cuenta personal: 90 minutos de ejecución por día. Este script usa segundos por corrida.
