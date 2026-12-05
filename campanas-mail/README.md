# campanas-mail (Apps Script)

Campañas de mails para conseguir contactos, mandadas desde tu propio Gmail y manejadas desde una planilla. Es el método que uso para conseguir reuniones en rubros muy distintos.

**Cómo funciona:** vos (o un bot) cargás contactos en la pestaña **Cola**. El script los manda solo, de lunes a viernes a las 10:17 y a las 15:17, con el texto del segmento de cada uno. En cada corrida:

1. Revisa a los que ya contactó. Si **respondieron**, **pidieron la baja** o el mail **rebotó**, cambia el estado y no les vuelve a escribir nunca.
2. **Se frena solo** si los rebotes de los últimos 7 días pasan el 3 %: rebotar mucho te manda a Spam.
3. Manda **una sola insistencia**, a los 7 días, a quien no respondió. Probamos con dos y la segunda no sumó nada.
4. Manda los **mails nuevos**, hasta el tope diario.
5. Deja una línea en **Registro** con lo que hizo y avisa cuando quedan pocos contactos en la Cola.

Arranca en **modo ensayo**: anota lo que haría sin mandar nada.

## La planilla
| Pestaña | Columnas |
|---|---|
| **Cola** | A ID · B Empresa · C Segmento · D Nombre · E Email · F Gancho · G Estado · H Mail 1 · I Seguimiento · J Asunto · K Detalle |
| **Textos** | A Segmento · B Asunto · C Cuerpo · D Seguimiento · E Activo (sí/no) · F Seguimiento activo (sí/no) |
| **Registro** | se crea sola |

- Cada contacto nuevo entra con Estado `Nueva`.
- En Asunto, Cuerpo y Seguimiento podés usar `{Empresa}`, `{Nombre}` y `{Gancho}`. Si una fila no tiene nombre, «Hola {Nombre},» queda «Hola,».
- **Gancho** es una frase propia de cada contacto («vi que abrieron una sucursal en Pilar»). Si lo usás en el texto, cargalo en todas las filas de ese segmento.

## Instalar
1. Creá la planilla con las pestañas Cola y Textos y cargá al menos un texto con Activo = `sí`.
2. En [script.google.com](https://script.google.com), con la cuenta que va a mandar, creá un proyecto, pegá `campana.gs` y corré `instalar` (autorizá los permisos).
3. En Configuración del proyecto → **Propiedades del script**, completá `SHEET_ID` (el ID de la planilla), `NOMBRE_REMITENTE` y, si querés, `LINEA_BAJA` (por ejemplo: «Si no querés recibir más mails míos, respondé "baja"»).
4. Corré `probar` y mirá la pestaña Registro. Cuando esté bien, cambiá `MODO` a `real`.

## Lo que aprendimos
- **Primer mail corto**, sin adjuntos y sin programa ni catálogo: el objetivo es una respuesta, no vender en el primer mail.
- **Links directos**, nunca acortados ni de redirección.
- **Mails verificados** en la web oficial de cada empresa: así los rebotes quedan bajos.
- **Volumen bajo y constante** (5 a 10 por día por casilla) le gana a mandar cientos de golpe.
- Para ver si llegás a Principal o a Spam, sumale el [monitor de entregabilidad](../monitor-entregabilidad/): el script etiqueta cada envío con `Campaña` para que lo pueda medir.

## Límites
- Gmail personal: unos 100 destinatarios por día con Apps Script. Con Google Workspace, más.
- Las respuestas quedan en «Respondió - a clasificar»: las lee y contesta una persona.
