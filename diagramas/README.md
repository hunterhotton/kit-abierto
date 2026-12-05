# Diagramas

Cómo están armados por dentro los sistemas del kit. GitHub dibuja estos diagramas solo (están en [Mermaid](https://mermaid.js.org/)): podés copiarlos y editarlos para tu caso.

## 1. Un equipo de bots

Un líder reparte el trabajo y le reporta a una persona; los bots ejecutan. Nada sale (publicar, mandar, borrar, pagar) sin el OK de la persona, salvo las tareas que ella autorizó a correr solas.

```mermaid
flowchart TD
    H["👤 Persona<br/>da el OK final"]
    L["🧭 Líder<br/>reparte, junta y reporta"]
    P["🔎 Prospección<br/>busca contactos"]
    R["✍️ Redacción<br/>borradores de posts y mails"]
    PU["📣 Publicación<br/>sale a horario"]
    M["📊 Métricas<br/>informe semanal"]
    A["📲 Avisos<br/>WhatsApp"]
    H <-->|pedidos y aprobaciones| L
    L --> P & R & M
    R -->|con OK| PU
    P -->|carga la Cola| C[("Planilla<br/>Cola")]
    L --> A
    A -->|novedades| H
```

## 2. La cadena de mails

Del contacto encontrado a la conversación, con una sola insistencia y frenos automáticos. Es [`campanas-mail`](../campanas-mail/).

```mermaid
flowchart LR
    B["🤖 Bot de prospección<br/>mails verificados en la web oficial"] --> C[("Cola<br/>estado: Nueva")]
    C -->|"lun a vie, 10:17 y 15:17<br/>hasta el tope diario"| M1["✉️ Mail 1<br/>corto, sin adjuntos"]
    M1 --> Q{¿Qué pasó?}
    Q -->|respondió| R["💬 A clasificar<br/>contesta una persona"]
    Q -->|"pidió la baja"| X["⛔ Baja<br/>no se escribe nunca más"]
    Q -->|rebotó| RB["⚠️ Rebote<br/>si pasan el 3 %, se frena todo"]
    Q -->|"nada en 7 días"| M2["✉️ Una sola insistencia"]
    M2 --> Q2{¿Y ahora?}
    Q2 -->|respondió| R
    Q2 -->|nada| F["Fin: no se insiste más"]
```

## 3. Qué va por cada línea

Para cada tarea, la primera opción que sirva, de la más barata a la más cara.

```mermaid
flowchart TD
    T(["Tarea nueva"]) --> A{"¿Vive en Gmail, Sheets,<br/>Drive o Calendar?"}
    A -->|sí| AS["1 · Google Apps Script<br/>gratis, sin PC"]
    A -->|no| B{"¿Es código con horario<br/>o una web?"}
    B -->|sí| GH["2 · GitHub Actions + Cloudflare<br/>casi gratis, sin PC"]
    B -->|no| C{"¿Es análisis, redacción<br/>o investigación?"}
    C -->|sí| IA["3 · IA en la nube<br/>tareas programadas"]
    C -->|no| D{"¿Necesita una sesión abierta<br/>y no hay API?"}
    D -->|sí| NAV["4 · IA con el navegador<br/>PC prendida"]
    D -->|no| E{"¿Archivos pesados<br/>(video, audio)?"}
    E -->|sí| PC["5 · Programas en la PC"]
    E -->|no| P["6 · Una persona<br/>claves, pagos, decisiones"]
```

## 4. Un aviso por WhatsApp

Es [`avisos-whatsapp`](../avisos-whatsapp/).

```mermaid
sequenceDiagram
    participant Bot as Bot o persona
    participant S as Planilla (Avisos)
    participant W as Worker (cada 15 min)
    participant Meta as WhatsApp Cloud API
    participant C as Contacto
    Bot->>S: fila "pendiente" (contacto, plantilla, variables)
    W->>S: lee pendientes y Contactos
    W->>W: valida plantilla, consentimiento y variables
    W->>Meta: manda la plantilla aprobada
    Meta->>C: 📲 aviso
    Meta-->>W: webhook firmado: entregado / leído
    W->>S: actualiza el estado
```
