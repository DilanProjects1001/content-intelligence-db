# Content Intelligence Database

Panel web **autocontenido** (sin dependencias externas ni CDNs) para analizar el
rendimiento de tus publicaciones y convertir métricas en decisiones concretas.

**🌐 Demo en vivo:** https://agc-content-intelligence.pages.dev

## ¿Qué hace?

- **Fase 1 · Análisis** (✅ funcional): mejores horas y días para publicar,
  duración óptima de los videos, eficiencia por cada 1.000 espectadores
  (ingresos, engagement, shares, comentarios), score compuesto, top/bottom 25,
  detección de outliers (método IQR) y correlaciones/regresiones — todo con
  gráficos propios en Canvas (barras y dispersión), sin librerías.
- **Fase 2 · Clasificación con IA** (✅ funcional): etiqueta cada post con 30
  variables (tema, hook, edición, narración, dron, fauna, música, CTA…). Haz
  clic en un post del ranking para abrir el panel de etiquetado; el botón
  **«Clasificar con IA»** usa un LLM configurable (Gemini u OpenAI) o, si no hay
  clave, genera etiquetas de ejemplo (mock). Incluye 7 **preguntas cruzadas**
  que relacionan las etiquetas con las métricas (con gráficos).

> Estado actual: Fases 1 y 2 completas. La app carga el dataset, muestra los
> análisis estadísticos con gráficos, permite etiquetar posts (manual o con IA)
> y responde preguntas cruzadas. Todo funciona abriendo el HTML, sin servidor.

## Cómo se abre

1. Abre `index.html` con doble clic (funciona sin servidor: los datos vienen
   embebidos en `data/posts_data.js`).
2. Verás el resumen del dataset y, debajo, todas las secciones de análisis:
   estadísticas de publicación (con gráficos), rendimiento por duración,
   eficiencia por 1.000 viewers, score compuesto (top/bottom 25), outliers y
   correlaciones (con gráfico de dispersión y recta de regresión).
3. Puedes cargar tu propio CSV con el botón **«Cargar otro CSV»**: los análisis
   se recalculan automáticamente.

## Datos

- `data/posts.csv` — dataset sintético realista (560 posts) con las columnas:
  `id, publish_date, publish_time, duration_seconds, views, reach, 3s_views,`
  `1min_views, watch_time, avg_watch_time, revenue, comments, shares,`
  `reactions, clicks, saves, follows`.
- Regenerar: `node data/generate_csv.js 560` (determinista, reproducible).

## Estructura

```
index.html          Interfaz principal
style.css           Estilos (panel oscuro, alto contraste)
script.js           Carga/validación del CSV, render de análisis y gráficos Canvas
analysis.js         Motor de análisis estadístico (funciones puras, Fase 1)
llm.js              Clasificación con IA (Gemini/OpenAI) o mock (Fase 2)
phase2.js           Panel de etiquetado + preguntas cruzadas (Fase 2)
data/
  posts.csv             Dataset sintético
  posts_data.js         Mismo CSV embebido (carga sin servidor)
  generate_csv.js       Generador del dataset
  classification_vars.js  30 variables de clasificación (Fase 2)
tests/
  check.js          Autotest sin navegador (node check.js -> exit 0)
  selftest.md       Qué se prueba
ui_shots/           Capturas de la interfaz (evidencia visual)
```

## Autotest

```
node tests/check.js
```

Valida la estructura de archivos y la integridad del CSV. Sale con código 0 si
todo está correcto.

## Configuración de la IA (Fase 2)

Sin configurar nada, la Fase 2 funciona en **modo mock** (etiquetas simuladas y
estables). Para usar IA real:

- **En navegador (file://)**: el HTML no puede leer variables de entorno del
  sistema, así que define antes de usar la app (p. ej. en la consola del
  navegador o en un pequeño `config.js` propio):
  ```js
  window.LLM_API_KEY = 'tu_clave';
  window.LLM_PROVIDER = 'gemini'; // u 'openai'
  ```
- Consulta `.env.example` para los nombres de las variables
  (`LLM_API_KEY`, `LLM_PROVIDER`, `LLM_MODEL`).
