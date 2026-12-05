# disparador-cron (Cloudflare Worker)

Un Worker chiquito que dispara tus workflows de GitHub Actions **a horario de verdad**.

El `schedule` de GitHub Actions no garantiza la hora: en momentos de mucha carga atrasa las corridas o las saltea, y una publicación programada para las 9:30 puede salir 10:40 o no salir. Los Cron Triggers de Cloudflare son puntuales, así que el Worker llama a la API de GitHub (`workflow_dispatch`) en el momento justo.

- **Gratis** en el plan Free de Workers.
- **Sin URL pública:** `workers_dev = false`, solo corre con sus crons.
- Podés dejar también el `schedule` en el workflow como respaldo, siempre que el script no repita lo que ya hizo.

## Instalar
1. **Token de GitHub:** Settings → Developer settings → Fine-grained tokens → nuevo token con acceso **solo al repo** de los workflows y permiso **Actions: Read and write**. Poné una fecha de vencimiento y anotala para renovarlo.
2. **Workflows:** cada workflow que vas a disparar necesita `workflow_dispatch` en su `on:`. Si querés saber cuándo vino del disparador, declará el input `origen`:
   ```yaml
   on:
     workflow_dispatch:
       inputs:
         origen: { required: false, default: manual }
   ```
3. **Configurar:** en `wrangler.toml`, completá `REPO`, `WORKFLOWS` (separados por coma) y los `crons` (hora UTC; Buenos Aires es UTC−3).
4. **Publicar:**
   ```bash
   npx wrangler deploy
   npx wrangler secret put GITHUB_TOKEN
   ```
5. **Verificar:** Cloudflare → Workers → disparador-cron → Logs, y en GitHub → Actions las corridas con evento `workflow_dispatch`. Un `204` en el log es un disparo correcto; un `401` o `403` es el token (vencido o sin permiso), y un `422` es que el workflow no tiene `workflow_dispatch` o le falta el input.

## Seguridad
- El token solo puede disparar workflows de ese repo: no lee ni escribe código.
- Vive como secreto del Worker, nunca en el repo.
- Cuando venza, crealo de nuevo y corré otra vez `npx wrangler secret put GITHUB_TOKEN`.
