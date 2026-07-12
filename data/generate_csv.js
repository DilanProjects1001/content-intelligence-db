/*
 * Generador de CSV sintético para Content Intelligence Database.
 * Produce cientos de posts con métricas realistas y correlaciones plausibles
 * (mejores horas/días, duración óptima, virales/outliers, engagement por calidad).
 *
 * Uso:  node data/generate_csv.js [numeroDePosts]
 * Salida: data/posts.csv  (y data/posts_data.js para carga sin servidor)
 *
 * El generador es DETERMINISTA (semilla fija) para que los resultados sean
 * reproducibles entre ejecuciones.
 */

const fs = require("fs");
const path = require("path");

// ---- PRNG determinista (mulberry32) --------------------------------------
function mulberry32(seed) {
  return function () {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rand = mulberry32(20260712);

function randInt(min, max) {
  return Math.floor(rand() * (max - min + 1)) + min;
}
function randFloat(min, max) {
  return rand() * (max - min) + min;
}
// Ruido gaussiano aproximado (suma de uniformes)
function gauss() {
  return (rand() + rand() + rand() + rand() - 2) / 2;
}
function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}
function pick(arr) {
  return arr[Math.floor(rand() * arr.length)];
}

// ---- Parámetros del modelo ------------------------------------------------
const N = parseInt(process.argv[2], 10) || 560;

// Multiplicador de rendimiento por hora del día (0-23). Picos tarde/noche.
const horaFactor = {};
for (let h = 0; h < 24; h++) {
  // Curva con pico ~19-21h y valle de madrugada
  const base = 0.55 + 0.45 * Math.exp(-Math.pow(h - 20, 2) / 40);
  const manana = 0.25 * Math.exp(-Math.pow(h - 8, 2) / 12); // pequeño repunte matinal
  horaFactor[h] = base + manana;
}

// Multiplicador por día de la semana (0=Domingo ... 6=Sábado)
const diaFactor = [1.12, 0.9, 0.92, 0.95, 1.0, 1.08, 1.15]; // finde mejor

// Rango de duración óptimo: retención y revenue mejor en 30-60s
function duracionQuality(dur) {
  if (dur <= 15) return 0.82;
  if (dur <= 30) return 0.95;
  if (dur <= 60) return 1.1; // óptimo
  if (dur <= 120) return 0.98;
  if (dur <= 240) return 0.85;
  return 0.72;
}

// ---- Generación -----------------------------------------------------------
const columnas = [
  "id",
  "publish_date",
  "publish_time",
  "duration_seconds",
  "views",
  "reach",
  "3s_views",
  "1min_views",
  "watch_time",
  "avg_watch_time",
  "revenue",
  "comments",
  "shares",
  "reactions",
  "clicks",
  "saves",
  "follows",
];

const filas = [];
const startDate = new Date(2025, 6, 1); // 1 de julio 2025

for (let i = 0; i < N; i++) {
  // Fecha: repartida ~12 meses hacia atrás desde start
  const diasAtras = randInt(0, 364);
  const fecha = new Date(startDate.getTime() - diasAtras * 86400000);
  const y = fecha.getFullYear();
  const m = String(fecha.getMonth() + 1).padStart(2, "0");
  const d = String(fecha.getDate()).padStart(2, "0");
  const publish_date = `${y}-${m}-${d}`;
  const dow = fecha.getDay();

  // Hora de publicación con sesgo hacia horas activas
  let hora;
  const r = rand();
  if (r < 0.45) hora = randInt(17, 22);
  else if (r < 0.7) hora = randInt(11, 16);
  else if (r < 0.9) hora = randInt(6, 10);
  else hora = randInt(0, 23);
  const minuto = pick([0, 5, 10, 15, 20, 30, 40, 45, 50]);
  const publish_time = `${String(hora).padStart(2, "0")}:${String(
    minuto
  ).padStart(2, "0")}`;

  // Duración
  const durBucketR = rand();
  let duration_seconds;
  if (durBucketR < 0.12) duration_seconds = randInt(5, 15);
  else if (durBucketR < 0.32) duration_seconds = randInt(16, 30);
  else if (durBucketR < 0.6) duration_seconds = randInt(31, 60);
  else if (durBucketR < 0.82) duration_seconds = randInt(61, 120);
  else if (durBucketR < 0.95) duration_seconds = randInt(121, 240);
  else duration_seconds = randInt(241, 600);

  // Factor de calidad intrínseca del post (algunos son buenos, otros no)
  const calidad = clamp(0.6 + gauss() * 0.6, 0.2, 1.9);

  const fHora = horaFactor[hora];
  const fDia = diaFactor[dow];
  const fDur = duracionQuality(duration_seconds);

  // Views base (log-normal aproximada) modulada por factores
  const baseViews = Math.exp(randFloat(7.5, 10.2)); // ~1.8k - 27k
  let views = Math.round(
    baseViews * calidad * fHora * fDia * (0.9 + 0.2 * rand())
  );

  // Virales ocasionales (outliers)
  if (rand() < 0.04) views = Math.round(views * randFloat(4, 14));
  views = Math.max(120, views);

  // Reach: relacionado con views (para video, views suele superar reach)
  const reach = Math.round(views * clamp(0.62 + gauss() * 0.15, 0.35, 0.98));

  // Retención hook: fracción que ve 3s, mejor con buena calidad
  const ret3s = clamp(0.55 + calidad * 0.15 + gauss() * 0.08, 0.35, 0.97);
  const views3s = Math.round(views * ret3s);

  // 1 min: depende de duración (si dura <60 casi nadie llega a 1min "completo")
  let ret1min;
  if (duration_seconds < 60) {
    ret1min = clamp(0.02 + gauss() * 0.02, 0, 0.08);
  } else {
    ret1min = clamp(0.12 + fDur * 0.12 + gauss() * 0.06, 0.02, 0.6);
  }
  const views1min = Math.round(views * ret1min);

  // Tiempo medio de visualización (segundos) <= duración
  const avgRetFrac = clamp(0.3 + fDur * 0.18 + gauss() * 0.12, 0.08, 0.95);
  const avg_watch_time = Math.round(duration_seconds * avgRetFrac * 10) / 10;
  const watch_time = Math.round(views * avg_watch_time); // segundos totales

  // Revenue: RPM base modulado por calidad, duración y retención
  const rpm = clamp(1.8 + fDur * 1.6 + calidad * 0.9 + gauss() * 0.7, 0.4, 8.5);
  const revenue =
    Math.round((views / 1000) * rpm * (0.85 + avgRetFrac * 0.5) * 100) / 100;

  // Engagement: escala con views * calidad, con tasas realistas
  const engCal = calidad * (0.8 + 0.4 * rand());
  const reactions = Math.round(
    views * clamp(0.02 + engCal * 0.02 + gauss() * 0.006, 0.002, 0.12)
  );
  const comments = Math.round(
    views * clamp(0.003 + engCal * 0.004 + gauss() * 0.0015, 0.0002, 0.03)
  );
  const shares = Math.round(
    views * clamp(0.004 + engCal * 0.006 + gauss() * 0.002, 0.0002, 0.05)
  );
  const saves = Math.round(
    views * clamp(0.003 + engCal * 0.005 + gauss() * 0.0018, 0.0001, 0.04)
  );
  const clicks = Math.round(
    views * clamp(0.006 + engCal * 0.005 + gauss() * 0.002, 0.0005, 0.06)
  );
  const follows = Math.round(
    views * clamp(0.0008 + engCal * 0.0015 + gauss() * 0.0006, 0, 0.02)
  );

  filas.push({
    id: `POST-${String(i + 1).padStart(4, "0")}`,
    publish_date,
    publish_time,
    duration_seconds,
    views,
    reach,
    "3s_views": views3s,
    "1min_views": views1min,
    watch_time,
    avg_watch_time,
    revenue,
    comments,
    shares,
    reactions,
    clicks,
    saves,
    follows,
  });
}

// ---- Escritura CSV --------------------------------------------------------
const lineas = [columnas.join(",")];
for (const f of filas) {
  lineas.push(columnas.map((c) => f[c]).join(","));
}
const csv = lineas.join("\n") + "\n";

const outCsv = path.join(__dirname, "posts.csv");
fs.writeFileSync(outCsv, csv, "utf8");

// Versión embebida en JS para que el dashboard cargue sin servidor (file://).
const js =
  "// Autogenerado por generate_csv.js — NO editar a mano.\n" +
  "window.POSTS_CSV = " +
  JSON.stringify(csv) +
  ";\n";
fs.writeFileSync(path.join(__dirname, "posts_data.js"), js, "utf8");

console.log(`Generados ${filas.length} posts -> ${outCsv}`);
console.log(`Embebido -> data/posts_data.js (${(js.length / 1024).toFixed(1)} KB)`);
