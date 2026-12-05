# editor-video (Whisper + ffmpeg)

Le das el crudo de un video vertical hablado a cámara y te devuelve uno editado, listo para Reels, TikTok y Shorts:

1. **Transcribe** con Whisper, con un glosario para que escriba bien tus nombres propios, marcas y lugares.
2. **Corta los silencios largos.** Los cortes caen siempre entre palabras, con un poco de aire a cada lado: nunca corta una palabra al medio.
3. **Subtítulos grandes**, de a pocas palabras y en renglones que entran en pantalla, con tus palabras clave en color.
4. **Gancho, zócalo y cierre** (opcionales): un título en los primeros 3 segundos, tu nombre y rol en un zócalo, y una placa final.
5. **Audio limpio y parejo:** saca graves molestos y ruido de fondo, y normaliza el volumen a −14 LUFS (el que usan las redes).
6. Exporta en **1080×1920**.

Corre en tu compu. No sube nada a ningún lado.

## Instalar
- [ffmpeg](https://ffmpeg.org/download.html) (con libass; viene en las versiones completas).
- Python 3.10 o más nuevo y: `pip install faster-whisper numpy`

## Usar
```bash
python editar.py crudo.mp4 editado.mp4 \
  --glosario glosario.txt --claves claves.txt \
  --gancho "TRES ERRORES|QUE TE CUESTAN CLIENTES" \
  --nombre "Tu Nombre" --rol "Lo que hacés" \
  --cierre "¿Te sirvió?|Seguime para más"
```

- `glosario.txt`: un nombre propio por línea (tu nombre, tu marca, tu ciudad, términos de tu rubro). Mejora mucho la transcripción.
- `claves.txt`: palabras que querés destacar en color en los subtítulos, una por línea.
- `|` parte el texto en dos renglones.
- En cada corrida guarda la transcripción en `editado.transcripcion.json`. Si corregís una palabra mal transcripta en ese archivo, volvé a correr con `--transcripcion editado.transcripcion.json` y no transcribe de nuevo.

## Ajustes
| Opción | Por defecto | Qué hace |
|---|---|---|
| `--modelo` | `small` | Modelo de Whisper. `medium` transcribe mejor pero tarda más. |
| `--hueco` | `0.35` | Silencio mínimo, en segundos, que se corta. |
| `--aire` | `0.12` | Aire que queda a cada lado de un corte. |
| `--palabras` | `3` | Palabras máximas por subtítulo. |
| `--color` | `FF1515` | Color de las palabras clave (hex sin `#`). |
| `--fuente` / `--fuentes` | `Arial` | Nombre de la fuente y carpeta con sus archivos `.ttf`. |

## Consejos
- Grabá con el celular quieto y en vertical; el script recorta al centro si el video no es 9:16.
- Revisá siempre el resultado antes de publicar: Whisper se equivoca con nombres raros aunque estén en el glosario.
