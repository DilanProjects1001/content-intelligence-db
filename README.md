# Content Intelligence Database

Panel web **autocontenido** (sin dependencias externas ni CDNs) para analizar el
rendimiento de tus publicaciones y convertir métricas en decisiones concretas.

## ¿Qué hace?

- **Fase 1 · Análisis** (en construcción): mejores horas y días para publicar,
  duración óptima de los videos, eficiencia por cada 1.000 espectadores
  (ingresos, engagement, shares, comentarios), score compuesto, top/bottom 25,
  detección de outliers y correlaciones/regresiones — todo con gráficos propios
  en SVG/Canvas.
- **Fase 2 · Clasificación con IA** (futura): etiqueta cada post con ~25
  variables (tema, hook, edición, narración…) usando un LLM configurable
  (Gemini/OpenAI) y permite hacer preguntas cruzadas sobre los resultados.

> Estado actual: se preparó el terreno. La app carga y valida el dataset y
> muestra un resumen. Los análisis llegan en las próximas iteraciones.

## Cómo se abre

1. Abre `index.html` con doble clic (funciona sin servidor: los datos vienen
   embebidos en `data/posts_data.js`).
2. Verás el título, un resumen del proyecto, los KPIs del dataset y una vista
   previa de las primeras filas.
3. Puedes cargar tu propio CSV con el botón **«Cargar otro CSV»**.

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
script.js           Carga y validación del CSV + resumen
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
