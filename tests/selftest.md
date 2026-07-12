# SELFTEST — Content Intelligence Database

Documenta qué valida el autotest (`node tests/check.js`) y qué se comprobó a mano.

## Autotest automático (`node tests/check.js`)

Sale con código **0** si todo está correcto, **1** si algo falla.

### Estructura de archivos

- Existen: `index.html`, `style.css`, `script.js`, `README.md`, `.env.example`,
  `.gitignore`, `data/posts.csv`, `data/posts_data.js`, `data/generate_csv.js`.

### Integridad del CSV (`data/posts.csv`)

- La cabecera coincide **exactamente** con las 17 columnas esperadas y en orden:
  `id, publish_date, publish_time, duration_seconds, views, reach, 3s_views,`
  `1min_views, watch_time, avg_watch_time, revenue, comments, shares, reactions,`
  `clicks, saves, follows`.
- Hay al menos **500** posts.
- Todas las filas tienen 17 campos.
- `publish_date` con formato `YYYY-MM-DD` y `publish_time` con formato `HH:MM`.
- `views > 0` y `revenue >= 0` en todas las filas.

### Datos embebidos (`data/posts_data.js`)

- Define `window.POSTS_CSV` y contiene la cabecera del CSV.

## Comprobación visual (manual)

- Se abre `index.html` con Edge headless (perfil aislado en `_edge_profile/`) y
  se guarda la captura en `ui_shots/iter_0.png`.
- Se verifica que se muestre: el título "Content Intelligence Database", el
  resumen del proyecto (Fase 1 / Fase 2), los KPIs del dataset (nº de posts,
  views totales, revenue total, rango de fechas) y la vista previa de la tabla.

## Estado

- Fase 0 (preparar terreno): **completada** — carga y validación del dataset.
- Fase 1 (análisis) y Fase 2 (IA): pendientes.
