# publicar-redes (X y LinkedIn por API)

Escribís los posts del día en un archivo de texto y salen solos en X y en LinkedIn a la hora que pusiste, por las API oficiales. Sin apps de terceros, sin PC prendida y sin darle tu contraseña a nadie.

- **Hilos automáticos en X.** Si un post pasa los 280 caracteres, lo parte en hilo: por párrafo, después por oración y, solo si hace falta, por palabra. Los links quedan enteros y cuentan 23 caracteres, como los cuenta X.
- **Frenos.** Nunca publica un post con @menciones ni con una palabra de tu lista `bloqueadas.txt` (por ejemplo, el nombre de un cliente que no querés nombrar). Lo frena y lo anota.
- **Sin repetir.** Cada turno publicado queda en `registro.json`; si una corrida falla, el turno se reintenta en la siguiente.
- **Modo prueba por defecto.** Hasta que pongas `PUBLICAR_MODO = auto`, solo muestra en el log lo que publicaría.
- **Solo publica.** No responde a terceros, no menciona, no sigue, no da like, no borra.

## La grilla
Un archivo por día en `grilla/AAAA-MM-DD.md` (mirá [`grilla/EJEMPLO.md`](grilla/EJEMPLO.md)):

```markdown
## 09:30 · X
Texto del post.

## 13:30 · LinkedIn
Texto del post de LinkedIn.
```

La hora es la de `ZONA_HORARIA` (por defecto, Buenos Aires). Podés escribir las grillas a mano o pedírselas a un bot.

## Instalar
1. Copiá la carpeta `publicar-redes/` a la raíz de tu repo y `publicar-redes.yml` a `.github/workflows/`.
2. **X:** en [console.x.com](https://console.x.com) creá una app con permisos **Read and write**, generá API Key/Secret y Access Token/Secret de tu cuenta, y **poné un tope de gasto**: la API de X es paga por uso (un post con link cuesta bastante más que uno sin link).
3. **LinkedIn:** creá una app en [linkedin.com/developers](https://www.linkedin.com/developers/) con los productos «Share on LinkedIn» y «Sign In with LinkedIn using OpenID Connect», y generá un token con `w_member_social`, `openid` y `profile`. Dura 60 días: anotá cuándo vence.
4. En tu repo → Settings → Secrets and variables → Actions:
   - **Secrets:** `X_API_KEY`, `X_API_SECRET`, `X_ACCESS_TOKEN`, `X_ACCESS_SECRET`, `LINKEDIN_TOKEN`.
   - **Variables:** `PUBLICAR_MODO` (vacío para probar, `auto` para publicar).
5. Probalo: Actions → «Publicar en redes» → **Run workflow**, y mirá el log.

Si usás una sola red, no cargues los secretos de la otra: sus turnos van a dar error y se reintentan, así que mejor no los pongas en la grilla.
