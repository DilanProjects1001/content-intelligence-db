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

## Motor de análisis (Fase 1) — verificación manual

Se validó `analysis.js` con un arnés Node (sandbox con `window`) sobre los 560
posts, confirmando:

- Los 6 rangos de duración suman exactamente el total de posts (560).
- Top 5 horas y top 3 días con conteo y promedios coherentes.
- Eficiencia por 1.000 viewers (revenue, engagement, comentarios, compartidos).
- Score compuesto siempre en el rango [0, 1] (se muestra ×100 en la UI).
- Detección de outliers por IQR (42 detectados en el dataset sintético).
- Correlaciones de Pearson y regresión y = a·x + b para los 3 pares:
  views-revenue (r≈0.996), views-engagement (r≈0.990),
  duración-tiempo medio de vista (r≈0.994).

Render verificado abriendo `index.html` en Edge headless: todas las secciones se
pueblan (tablas, listas top/bottom de 25, 42 outliers, 3 correlaciones) y los 3
gráficos Canvas dibujan (barras por hora, barras por día, dispersión con recta).
Evidencia visual: `ui_shots/iter_2.png` (página completa).

## Estado

- Fase 0 (preparar terreno): **completada**.
- Fase 1 (análisis estadístico + gráficos): **completada**.
- Fase 2 (clasificación con IA): pendiente.
