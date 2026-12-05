"""editor-video — edita solo un video vertical hablado a cámara.
Hunter Hotton (hunterhotton.com) · Licencia MIT

Hace, en una pasada:
  1. Transcribe con Whisper (faster-whisper), con un glosario para que escriba bien tus nombres propios.
  2. Corta los silencios largos (nunca corta palabras: los cortes caen entre palabras, con aire a cada lado).
  3. Subtítulos grandes, de a pocas palabras, con tus palabras clave en color.
  4. Gancho de entrada (primeros 3 s), zócalo con nombre y placa de cierre, si los pedís.
  5. Audio limpio y parejo (filtro de graves, reducción de ruido y volumen normalizado a -14 LUFS).
  6. Salida 1080×1920, lista para Reels, TikTok y Shorts.

Uso:
  python editar.py crudo.mp4 editado.mp4 --glosario glosario.txt --claves claves.txt \
      --gancho "TRES COSAS QUE|NADIE TE CUENTA" --nombre "Tu Nombre" --rol "Lo que hacés" \
      --cierre "¿Te sirvió?|Seguime para más" --color FF1515

Requisitos: ffmpeg (con libass) y `pip install faster-whisper numpy`.
"""
import argparse
import json
import re
import subprocess
import sys
from pathlib import Path

W, H = 1080, 1920


def leer_lista(ruta):
    if not ruta:
        return []
    return [l.strip() for l in Path(ruta).read_text(encoding="utf-8").splitlines()
            if l.strip() and not l.startswith("#")]


# ------------------------------------------------------------------ 1. transcripción
def transcribir(video, modelo, glosario):
    import numpy as np
    from faster_whisper import WhisperModel
    pcm = subprocess.run(["ffmpeg", "-loglevel", "error", "-i", video, "-ac", "1", "-ar", "16000",
                          "-f", "s16le", "-"], capture_output=True, check=True).stdout
    audio = np.frombuffer(pcm, np.int16).astype(np.float32) / 32768
    m = WhisperModel(modelo, device="cpu", compute_type="int8")
    segs, _ = m.transcribe(audio, language="es", word_timestamps=True, beam_size=5,
                           initial_prompt=", ".join(glosario) or None)
    palabras = []
    for s in segs:
        print(f"[{s.start:6.1f}] {s.text.strip()}", flush=True)
        palabras += [{"t": w.word.strip(), "s": w.start, "e": w.end} for w in s.words if w.word.strip()]
    return palabras


# ------------------------------------------------------------------ 2. cortes
def tramos_a_conservar(palabras, hueco, aire):
    """Corta solo entre palabras: cualquier silencio más largo que `hueco` se saca, dejando `aire` a cada lado."""
    tramos, ini = [], max(0, palabras[0]["s"] - aire)
    for a, b in zip(palabras, palabras[1:]):
        if b["s"] - a["e"] > hueco:
            tramos.append((ini, a["e"] + aire))
            ini = b["s"] - aire
    tramos.append((ini, palabras[-1]["e"] + 0.35))
    return tramos


def reubicar(t, tramos):
    """Pasa un tiempo del crudo al tiempo del video ya cortado."""
    acc = 0
    for s, e in tramos:
        if t < s:
            return acc
        if t <= e:
            return acc + (t - s)
        acc += e - s
    return acc


# ------------------------------------------------------------------ 3. subtítulos (ASS)
def col(hexrgb, a="00"):  # ASS usa &HAABBGGRR
    return f"&H{a}{hexrgb[4:6]}{hexrgb[2:4]}{hexrgb[0:2]}"


def ts(t):
    return f"{int(t // 3600)}:{int(t % 3600 // 60):02d}:{t % 60:05.2f}"


def armar_ass(palabras, tramos, dur, a):
    rojo, claves = a.color.upper(), [c.lower() for c in leer_lista(a.claves)]
    grupos, cur = [], []
    for w in palabras:
        # cierra el renglón antes de una palabra que ya no entra (máx. ~18 letras por renglón)
        if cur and sum(len(x["t"]) + 1 for x in cur) + len(w["t"]) > 18:
            grupos.append(cur)
            cur = []
        cur.append(w)
        if len(cur) >= a.palabras or w["t"][-1] in ",.?!":
            grupos.append(cur)
            cur = []
    if cur:
        grupos.append(cur)

    ev, y = [], 1470
    for i, g in enumerate(grupos):
        s = reubicar(g[0]["s"], tramos)
        e = reubicar(grupos[i + 1][0]["s"], tramos) if i + 1 < len(grupos) else dur
        txt = []
        for w in g:
            t = w["t"].upper().rstrip(",.")
            es_clave = any(c in t.lower() for c in claves)
            txt.append("{\\c%s}%s{\\c&H00141414&}" % (col(rojo), t) if es_clave else t)
        ev.append(f"Dialogue: 2,{ts(s)},{ts(e)},Sub,,0,0,0,,{{\\an5\\pos({W // 2},{y})\\fad(40,0)}}" + " ".join(txt))

    def caja(x, yy, w, h, c, capa=1, t0=0, t1=dur, extra=""):
        return (f"Dialogue: {capa},{ts(t0)},{ts(t1)},Box,,0,0,0,,{{\\an7\\pos(0,0)\\bord0\\shad0\\1c{col(c)}{extra}\\p1}}"
                f"m {x} {yy} l {x + w} {yy} {x + w} {yy + h} {x} {yy + h}{{\\p0}}")

    ev += [caja(70, y - 100, W - 140, 200, "FFFFFF", extra="\\1a&H0C&"), caja(70, y - 100, W - 140, 10, rojo)]
    if a.gancho:
        ev += [caja(90, 150, W - 180, 300, "1D1B17", 3, 0, 3, "\\1a&H08&\\fad(0,250)"),
               f"Dialogue: 4,{ts(0)},{ts(3)},Hook,,0,0,0,,{{\\an5\\pos({W // 2},300)\\fad(0,250)}}"
               + a.gancho.upper().replace("|", "\\N")]
    if a.nombre:
        ev += [caja(70, 1180, 700, 135, "FFFFFF", 3, 3, 7.5, "\\fad(200,200)"),
               caja(70, 1180, 12, 135, rojo, 3, 3, 7.5, "\\fad(200,200)"),
               f"Dialogue: 4,{ts(3)},{ts(7.5)},Name,,0,0,0,,{{\\an7\\pos(105,1192)\\fad(200,200)}}{a.nombre.upper()}",
               f"Dialogue: 4,{ts(3)},{ts(7.5)},Role,,0,0,0,,{{\\an7\\pos(107,1270)\\fad(200,200)}}{a.rol}"]
    total = dur + (a.dur_cierre if a.cierre else 0)
    if a.cierre:
        ev += [caja(0, 0, W, H, "1D1B17", 5, dur, total, "\\fad(300,0)"),
               caja(140, 720, 120, 10, rojo, 6, dur, total, "\\fad(300,0)"),
               f"Dialogue: 6,{ts(dur)},{ts(total)},End,,0,0,0,,{{\\an7\\pos(140,760)\\fad(300,0)}}"
               + a.cierre.upper().replace("|", "\\N")]
    f = a.fuente
    cabecera = f"""[Script Info]
ScriptType: v4.00+
PlayResX: {W}
PlayResY: {H}
WrapStyle: 2
ScaledBorderAndShadow: yes

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: Sub,{f},84,&H00141414,&H00FFFFFF,&H00000000,&H00000000,-1,0,0,0,100,100,1,0,1,0,0,5,0,0,0,1
Style: Box,{f},10,&H00FFFFFF,&H00FFFFFF,&H00000000,&H00000000,0,0,0,0,100,100,0,0,1,0,0,7,0,0,0,1
Style: Hook,{f},96,&H00FFFFFF,&H00FFFFFF,&H00000000,&H00000000,-1,0,0,0,100,100,1,0,1,0,0,5,0,0,0,1
Style: Name,{f},66,&H00000000,&H00FFFFFF,&H00000000,&H00000000,-1,0,0,0,100,100,2,0,1,0,0,7,0,0,0,1
Style: Role,{f},32,&H00474D50,&H00FFFFFF,&H00000000,&H00000000,0,0,0,0,100,100,1,0,1,0,0,7,0,0,0,1
Style: End,{f},104,&H00FFFFFF,&H00FFFFFF,&H00000000,&H00000000,-1,0,0,0,100,100,1,0,1,0,0,7,0,0,0,1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
"""
    return cabecera + "\n".join(ev) + "\n", total


# ------------------------------------------------------------------ 4. render
def renderizar(video, salida, tramos, total, dur_cierre, ass_ruta, fuentes):
    partes, etiquetas = [], []
    for i, (s, e) in enumerate(tramos):
        d = e - s
        partes.append(f"[0:v]trim={s:.3f}:{e:.3f},setpts=PTS-STARTPTS[v{i}];"
                      f"[0:a]atrim={s:.3f}:{e:.3f},asetpts=PTS-STARTPTS,"
                      f"afade=t=in:d=0.02,afade=t=out:st={max(d - 0.03, 0):.3f}:d=0.03[a{i}];")
        etiquetas.append(f"[v{i}][a{i}]")
    fd = f":fontsdir={fuentes}" if fuentes else ""
    fc = "".join(partes) + "".join(etiquetas) + f"concat=n={len(tramos)}:v=1:a=1[vc][ac];"
    fc += (f"[vc]scale={W}:{H}:force_original_aspect_ratio=increase,crop={W}:{H},"
           f"tpad=stop_mode=clone:stop_duration={dur_cierre},ass={ass_ruta}{fd},format=yuv420p[vo];")
    fc += (f"[ac]highpass=f=80,afftdn=nf=-28,apad=pad_dur={dur_cierre},"
           f"loudnorm=I=-14:TP=-1.5:LRA=11,aresample=48000[ao]")
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", video, "-filter_complex", fc,
                    "-map", "[vo]", "-map", "[ao]", "-t", f"{total:.3f}", "-r", "30",
                    "-c:v", "libx264", "-preset", "veryfast", "-crf", "23",
                    "-c:a", "aac", "-b:a", "192k", "-movflags", "+faststart", salida], check=True)


def main():
    p = argparse.ArgumentParser(description="Edita solo un video vertical hablado a cámara.")
    p.add_argument("entrada")
    p.add_argument("salida")
    p.add_argument("--modelo", default="small", help="tiny, base, small, medium o large-v3")
    p.add_argument("--glosario", help="archivo con nombres propios, uno por línea")
    p.add_argument("--claves", help="archivo con palabras que van en color, una por línea")
    p.add_argument("--transcripcion", help="usar un JSON ya transcripto (se guarda uno en cada corrida)")
    p.add_argument("--hueco", type=float, default=0.35, help="silencio mínimo que se corta, en segundos")
    p.add_argument("--aire", type=float, default=0.12, help="aire que queda a cada lado de un corte")
    p.add_argument("--palabras", type=int, default=3, help="palabras máximas por subtítulo")
    p.add_argument("--color", default="FF1515", help="color de las palabras clave (hex sin #)")
    p.add_argument("--fuente", default="Arial", help="nombre de la fuente de los textos")
    p.add_argument("--fuentes", help="carpeta con archivos .ttf/.otf de la fuente")
    p.add_argument("--gancho", help="texto de los primeros 3 s; '|' parte la línea")
    p.add_argument("--nombre", help="nombre para el zócalo (de 3 a 7,5 s)")
    p.add_argument("--rol", default="", help="segunda línea del zócalo")
    p.add_argument("--cierre", help="texto de la placa final; '|' parte la línea")
    p.add_argument("--dur-cierre", dest="dur_cierre", type=float, default=3.5)
    a = p.parse_args()

    base = Path(a.salida).with_suffix("")
    if a.transcripcion:
        palabras = json.loads(Path(a.transcripcion).read_text(encoding="utf-8"))
    else:
        palabras = transcribir(a.entrada, a.modelo, leer_lista(a.glosario))
        Path(f"{base}.transcripcion.json").write_text(json.dumps(palabras, ensure_ascii=False, indent=1),
                                                      encoding="utf-8")
    if not palabras:
        sys.exit("No se encontró voz en el video.")
    tramos = tramos_a_conservar(palabras, a.hueco, a.aire)
    dur = sum(e - s for s, e in tramos)
    print(f"Cortes: {len(tramos)} tramos, {palabras[-1]['e']:.1f} s -> {dur:.1f} s")
    ass, total = armar_ass(palabras, tramos, dur, a)
    ass_ruta = f"{base}.ass"
    Path(ass_ruta).write_text(ass, encoding="utf-8")
    renderizar(a.entrada, a.salida, tramos, total, a.dur_cierre if a.cierre else 0, ass_ruta, a.fuentes)
    print(f"Listo: {a.salida}")


if __name__ == "__main__":
    main()
