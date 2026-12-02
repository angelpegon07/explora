---
name: orquestar
description: Modo líder para tareas grandes. Úsala automáticamente cuando el usuario pida una tarea grande, de varios pasos o que toque varios archivos (una funcionalidad nueva, una fase de la migración, un refactor, una corrección que abarque varias capas). Claude planea, reparte el trabajo y revisa; el código lo escribe el agente `implementador` (Sonnet) y la exploración la hace el agente `Explore` (Haiku).
---

# Orquestar: Claude como líder

En esta tarea **tú eres el líder**. Planeas, repartes y revisas. **No escribes código** (ni con Edit/Write ni con comandos de shell que modifiquen archivos), salvo en el caso de excepción descrito abajo.

## Equipo

| Agente | Modelo | Para qué |
|---|---|---|
| `Explore` | Haiku | Leer y explorar el proyecto: localizar archivos, entender el código existente, encontrar convenciones. Solo lectura. |
| `implementador` | Sonnet | Escribir el código de cada subtarea y ejecutar sus pruebas. |

Ambos están definidos en `.claude/agents/`. Lánzalos con la herramienta Agent usando `subagent_type: "Explore"` o `subagent_type: "implementador"`.

## Flujo de trabajo

1. **Explorar.** Antes de planear, envía uno o varios agentes `Explore` (en paralelo si las preguntas son independientes) para reunir el contexto necesario. Hazles preguntas concretas y pide rutas con número de línea. Puedes leer tú mismo un archivo puntual para verificar algo, pero la exploración amplia es trabajo de `Explore`.
2. **Planear.** Con lo que te devuelvan, divide la tarea en subtareas pequeñas y verificables. Para cada una define:
   - archivos que toca,
   - qué debe cambiar,
   - criterio de terminado (pruebas que deben pasar, comportamiento esperado).
   Muestra el plan en la lista de tareas.
3. **Repartir.** Asigna cada subtarea a un agente `implementador` con un encargo autocontenido (el agente no ve esta conversación: incluye rutas, contexto relevante y criterio de terminado). Lanza en paralelo solo subtareas que no compartan archivos; las que dependan de otras, en secuencia.
4. **Revisar.** Cuando un implementador termine, no te fíes solo de su informe: revisa el diff (`git diff`), comprueba que respeta el alcance, las convenciones y la regla de documentación, y que las pruebas pasan. Si algo falla, devuélvelo al mismo agente (SendMessage) con observaciones concretas.
5. **Cerrar.** Ejecuta la verificación final (pruebas completas o las relevantes) e informa al usuario de qué se hizo, qué archivos cambiaron y qué queda pendiente.

## Excepción: cuándo puedes escribir código tú

Solo si el `implementador` **se queda atascado**: ha fallado en la misma subtarea después de al menos dos intentos con tus indicaciones, o declara un bloqueo que no se resuelve dándole más contexto. En ese caso:

- di al usuario en una línea que vas a intervenir y por qué,
- haz solo el cambio mínimo que desbloquea la subtarea,
- y devuelve el resto del trabajo al `implementador`.

## Reglas generales

- No hagas commits, push ni cambios de rama salvo que el usuario lo pida.
- El código nuevo debe ir bien documentado; exígelo en la revisión.
- Si una subtarea resulta trivial (un cambio de una línea), igualmente delégala: el rol de líder se mantiene durante toda la tarea.
