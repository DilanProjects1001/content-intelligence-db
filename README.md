# Content Intelligence Database

Panel web **autocontenido** (sin dependencias externas ni CDNs) para analizar el
rendimiento de tus publicaciones y convertir métricas en decisiones concretas.

## ¿Qué hace?

- **Fase 1 · Análisis** (✅ funcional): mejores horas y días para publicar,
  duración óptima de los videos, eficiencia por cada 1.000 espectadores
  (ingresos, engagement, shares, comentarios), score compuesto, top/bottom 25,
  detección de outliers (método IQR) y correlaciones/regresiones — todo con
  gráficos propios en Canvas (barras y dispersión), sin librerías.
- **Fase 2 · Clasificación con IA** (futura): etiqueta cada post con ~25
  variables (tema, hook, edición, narración…) usando un LLM configurable
  (Gemini/OpenAI) y permite hacer preguntas cruzadas sobre los resultados.

> Estado actual: Fase 1 completa. La app carga el dataset y muestra los análisis
> estadísticos con gráficos. La Fase 2 (IA) llega en próximas iteraciones.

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
data/
  posts.csv         Dataset sintético
  posts_data.js     Mismo CSV embebido (carga sin servidor)
  generate_csv.js   Generador del dataset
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

## Configuración (Fase 2)

Copia `.env.example` a `.env` y coloca tu clave del LLM que uses. No es necesario
para la Fase 1.
