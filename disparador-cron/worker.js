// disparador-cron — Worker de Cloudflare que lanza workflows de GitHub Actions a horario.
// Hunter Hotton (hunterhotton.com) · Licencia MIT
//
// Por qué: el `schedule` de GitHub Actions no garantiza horario. En horas pico atrasa
// las corridas o directamente las saltea. Los Cron Triggers de Cloudflare son puntuales,
// así que el Worker dispara cada workflow por la API (`workflow_dispatch`).
//
// Configuración (wrangler.toml):
//   REPO       "dueño/repo"
//   WORKFLOWS  lista separada por comas, ej. "publicar.yml,backup.yml"
//   RAMA       rama a usar (por defecto "main")
// Secreto: GITHUB_TOKEN — token fine-grained, solo ese repo, permiso «Actions: Read and write».

async function lanzar(env, workflow, inputs) {
  const r = await fetch(
    `https://api.github.com/repos/${env.REPO}/actions/workflows/${workflow}/dispatches`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${env.GITHUB_TOKEN}`,
        Accept: "application/vnd.github+json",
        "X-GitHub-Api-Version": "2022-11-28",
        "User-Agent": "disparador-cron",
      },
      body: JSON.stringify({ ref: env.RAMA || "main", inputs }),
    }
  );
  // 204 = disparado. Si falla, se ve el motivo en los logs del Worker.
  return `${workflow}: ${r.status}${r.ok ? "" : " " + (await r.text()).slice(0, 200)}`;
}

async function disparar(env, cron) {
  const workflows = (env.WORKFLOWS || "").split(",").map((w) => w.trim()).filter(Boolean);
  const salida = [];
  for (const wf of workflows) {
    // `origen` le avisa al workflow que vino del disparador (es opcional: si el workflow
    // no declara ese input, borrá la línea y mandá `{}`).
    salida.push(await lanzar(env, wf, { origen: "cron" }));
  }
  console.log(`[${cron}] ${salida.join(" | ")}`);
  return salida;
}

export default {
  async scheduled(evento, env, ctx) {
    ctx.waitUntil(disparar(env, evento.cron));
  },
  // Sin acciones por web: el Worker solo responde a sus crons.
  async fetch() {
    return new Response("disparador-cron: sin acciones por web\n", { status: 404 });
  },
};
