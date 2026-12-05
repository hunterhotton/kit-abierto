"""publicar-redes — publica en X y LinkedIn por las API oficiales, a horario, desde una grilla en Markdown.
Hunter Hotton (hunterhotton.com) · Licencia MIT

La grilla de cada día es `grilla/AAAA-MM-DD.md`, con un bloque por turno:

    ## 09:30 · X
    Texto del post. Si pasa de 280 caracteres, sale como hilo.

    ## 13:30 · LinkedIn
    Texto del post de LinkedIn (hasta 3000 caracteres).

En cada corrida publica los turnos de hoy cuya hora ya pasó y que todavía no salieron
(los anota en `registro.json`). Sin PUBLICAR_MODO=auto, solo muestra lo que publicaría.

Secretos: X_API_KEY, X_API_SECRET, X_ACCESS_TOKEN, X_ACCESS_SECRET (OAuth 1.0a) y LINKEDIN_TOKEN.
Hace solo esto: crear posts propios. No responde a terceros, no menciona, no sigue, no borra.
"""
import datetime as dt
import json
import os
import re
import sys
from pathlib import Path
from zoneinfo import ZoneInfo

RAIZ = Path(__file__).resolve().parent
ZONA = ZoneInfo(os.environ.get("ZONA_HORARIA", "America/Argentina/Buenos_Aires"))
MODO = os.environ.get("PUBLICAR_MODO", "").strip().lower()  # "auto" publica; cualquier otra cosa: prueba
REGISTRO = RAIZ / "registro.json"
LIMITE = {"x": 280, "linkedin": 3000}


# ------------------------------------------------------------------ grilla
def leer_grilla(texto):
    """Devuelve [(hora, red, texto)] a partir de bloques '## HH:MM · Red'."""
    bloques = []
    for m in re.finditer(r"^##\s*(\d{1,2}:\d{2})\s*[·\-–]\s*(X|LinkedIn)\s*$(.*?)(?=^##\s|\Z)",
                         texto, flags=re.M | re.S | re.I):
        hora, red, cuerpo = m.group(1).zfill(5), m.group(2).lower(), m.group(3).strip()
        if cuerpo:
            bloques.append((hora, red, cuerpo))
    return bloques


def palabras_bloqueadas():
    """Lista opcional de nombres o palabras que nunca tienen que salir (por ejemplo, clientes)."""
    f = RAIZ / "bloqueadas.txt"
    if not f.exists():
        return []
    return [l.strip().lower() for l in f.read_text(encoding="utf-8").splitlines()
            if l.strip() and not l.startswith("#")]


def frenos(texto):
    t = texto.lower()
    motivos = [f"contiene «{p}»" for p in palabras_bloqueadas() if p in t]
    if re.search(r"(^|\s)@\w", texto):
        motivos.append("tiene @menciones")
    return motivos


# ------------------------------------------------------------------ X
def largo_x(texto):
    """Como cuenta X: cada link vale 23; fuera del rango latino básico vale 2."""
    largo = 0
    for p in re.split(r"(https?://\S+)", texto):
        largo += 23 if p.startswith("http") else sum(1 if ord(c) <= 0x10FF else 2 for c in p)
    return largo


def partir_x(texto, limite=280):
    """Parte un texto largo en un hilo: por párrafo, después por oración y, solo si una oración
    sola no entra, por palabra. Los links quedan enteros."""
    unidades = []
    for par in re.split(r"\n\s*\n", texto.strip()):
        primera = True
        for frase in re.split(r"(?<=[.!?…»”)])\s+", par.strip()):
            if not frase:
                continue
            if largo_x(frase) <= limite:
                unidades.append((frase, primera))
            else:
                trozo = ""
                for w in frase.split():
                    if trozo and largo_x(trozo + " " + w) > limite:
                        unidades.append((trozo, primera))
                        primera, trozo = False, w
                    else:
                        trozo = (trozo + " " + w).strip()
                if trozo:
                    unidades.append((trozo, primera))
            primera = False
    posts, cur = [], ""
    for u, nuevo_par in unidades:
        junto = (cur + ("\n\n" if nuevo_par else " ") + u) if cur else u
        if largo_x(junto) <= limite:
            cur = junto
        else:
            posts.append(cur)
            cur = u
    if cur:
        posts.append(cur)
    return posts


def publicar_x(texto):
    from requests_oauthlib import OAuth1Session
    claves = [os.environ.get(k, "").strip() for k in
              ("X_API_KEY", "X_API_SECRET", "X_ACCESS_TOKEN", "X_ACCESS_SECRET")]
    if not all(claves):
        raise RuntimeError("Faltan los secretos de X.")
    s = OAuth1Session(*claves)
    anterior, primero = None, None
    for parte in partir_x(texto, LIMITE["x"]):
        cuerpo = {"text": parte}
        if anterior:
            cuerpo["reply"] = {"in_reply_to_tweet_id": anterior}
        r = s.post("https://api.x.com/2/tweets", json=cuerpo, timeout=60)
        if r.status_code >= 400:
            raise RuntimeError(f"X respondió HTTP {r.status_code}: {r.text[:300]}")
        anterior = r.json()["data"]["id"]
        primero = primero or anterior
    return f"https://x.com/i/status/{primero}"


# ------------------------------------------------------------------ LinkedIn
def escapar_linkedin(texto):
    """Formato «little text» de la Posts API: escapa los caracteres reservados y deja los #hashtags vivos."""
    def esc(t):
        return re.sub(r"([\\|{}@\[\]()<>#*_~])", r"\\\1", t)
    partes = re.split(r"(#[A-Za-z0-9ÁÉÍÓÚáéíóúÑñ]+)", texto)
    return "".join("{hashtag|\\#|" + p[1:] + "}" if p.startswith("#") and len(p) > 1 else esc(p)
                   for p in partes)


def publicar_linkedin(texto):
    import requests
    tok = os.environ.get("LINKEDIN_TOKEN", "").strip()
    if not tok:
        raise RuntimeError("Falta el secreto LINKEDIN_TOKEN.")
    r = requests.get("https://api.linkedin.com/v2/userinfo",
                     headers={"Authorization": f"Bearer {tok}"}, timeout=30)
    r.raise_for_status()
    autor = f"urn:li:person:{r.json()['sub']}"
    version = (dt.date.today().replace(day=1) - dt.timedelta(days=45)).strftime("%Y%m")  # versión de hace ~2 meses
    cuerpo = {"author": autor, "commentary": escapar_linkedin(texto), "visibility": "PUBLIC",
              "distribution": {"feedDistribution": "MAIN_FEED", "targetEntities": [],
                               "thirdPartyDistributionChannels": []},
              "lifecycleState": "PUBLISHED", "isReshareDisabledByAuthor": False}
    r = requests.post("https://api.linkedin.com/rest/posts", json=cuerpo, timeout=60, headers={
        "Authorization": f"Bearer {tok}", "LinkedIn-Version": version,
        "X-Restli-Protocol-Version": "2.0.0", "Content-Type": "application/json"})
    if r.status_code >= 400:
        raise RuntimeError(f"LinkedIn respondió HTTP {r.status_code}: {r.text[:300]}")
    pid = r.headers.get("x-restli-id", "")
    return f"https://www.linkedin.com/feed/update/{pid}/" if pid else "(sin id)"


# ------------------------------------------------------------------ turnos
def main():
    ahora = dt.datetime.now(ZONA)
    fecha = ahora.strftime("%Y-%m-%d")
    archivo = RAIZ / "grilla" / f"{fecha}.md"
    if not archivo.exists():
        print(f"No hay grilla para hoy ({archivo.name}).")
        return 0
    registro = json.loads(REGISTRO.read_text(encoding="utf-8")) if REGISTRO.exists() else {}
    hechos = registro.setdefault(fecha, {})
    error = False
    for hora, red, texto in leer_grilla(archivo.read_text(encoding="utf-8")):
        clave = f"{hora} {red}"
        if clave in hechos or hora > ahora.strftime("%H:%M"):
            continue
        motivos = frenos(texto)
        if red == "linkedin" and len(texto) > LIMITE["linkedin"]:
            motivos.append(f"pasa los {LIMITE['linkedin']} caracteres")
        if motivos:
            print(f"[{clave}] FRENADO: {', '.join(motivos)}")
            hechos[clave] = "frenado: " + ", ".join(motivos)
            continue
        if MODO != "auto":
            partes = partir_x(texto) if red == "x" else [texto]
            print(f"[{clave}] PRUEBA: saldría en {len(partes)} post(s):")
            for i, p in enumerate(partes, 1):
                print(f"  --- {i} ({largo_x(p) if red == 'x' else len(p)} caracteres)\n{p}")
            continue
        try:
            enlace = publicar_x(texto) if red == "x" else publicar_linkedin(texto)
            hechos[clave] = enlace
            print(f"[{clave}] PUBLICADO: {enlace}")
        except Exception as e:  # el turno queda sin anotar: se reintenta en la próxima corrida
            print(f"[{clave}] ERROR: {e}")
            error = True
    if MODO == "auto":
        REGISTRO.write_text(json.dumps(registro, ensure_ascii=False, indent=1), encoding="utf-8")
    return 1 if error else 0


if __name__ == "__main__":
    sys.exit(main())
