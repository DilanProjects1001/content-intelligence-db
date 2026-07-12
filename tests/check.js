/*
 * Autotest sin navegador para Content Intelligence Database.
 * Valida la estructura de archivos y la integridad del dataset.
 * Uso: node tests/check.js   ->   exit 0 si todo OK, exit 1 si algo falla.
 */

const fs = require("fs");
const path = require("path");

const raiz = path.join(__dirname, "..");
let errores = 0;
let ok = 0;

function check(desc, condicion) {
  if (condicion) {
    ok++;
    console.log("  ✓ " + desc);
  } else {
    errores++;
    console.log("  ✗ " + desc);
  }
}

console.log("== Estructura de archivos ==");
const requeridos = [
  "index.html",
  "style.css",
  "script.js",
  "README.md",
  ".env.example",
  ".gitignore",
  "data/posts.csv",
  "data/posts_data.js",
  "data/generate_csv.js",
];
for (const f of requeridos) {
  check(f + " existe", fs.existsSync(path.join(raiz, f)));
}

console.log("\n== Integridad del CSV ==");
const COLUMNAS = [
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

const csvPath = path.join(raiz, "data/posts.csv");
if (fs.existsSync(csvPath)) {
  const texto = fs.readFileSync(csvPath, "utf8").trim();
  const lineas = texto.split("\n");
  const headers = lineas[0].split(",").map((s) => s.trim());

  check(
    "cabecera coincide exactamente con las columnas esperadas",
    headers.length === COLUMNAS.length &&
      COLUMNAS.every((c, i) => headers[i] === c)
  );

  const nFilas = lineas.length - 1;
  check("hay al menos 500 posts (" + nFilas + ")", nFilas >= 500);

  // Todas las filas tienen el número correcto de campos
  let campoOk = true;
  let fechaOk = true;
  let horaOk = true;
  const reFecha = /^\d{4}-\d{2}-\d{2}$/;
  const reHora = /^\d{2}:\d{2}$/;
  for (let i = 1; i < lineas.length; i++) {
    const celdas = lineas[i].split(",");
    if (celdas.length !== COLUMNAS.length) {
      campoOk = false;
      break;
    }
    if (!reFecha.test(celdas[1])) fechaOk = false;
    if (!reHora.test(celdas[2])) horaOk = false;
  }
  check("todas las filas tienen 17 campos", campoOk);
  check("publish_date con formato YYYY-MM-DD", fechaOk);
  check("publish_time con formato HH:MM", horaOk);

  // Coherencia numérica básica: views > 0 y no negativos
  let numOk = true;
  for (let i = 1; i < lineas.length; i++) {
    const c = lineas[i].split(",");
    const views = parseFloat(c[4]);
    const revenue = parseFloat(c[10]);
    if (!(views > 0) || !(revenue >= 0)) {
      numOk = false;
      break;
    }
  }
  check("views > 0 y revenue >= 0 en todas las filas", numOk);
} else {
  check("data/posts.csv existe para validar", false);
}

console.log("\n== Datos embebidos (posts_data.js) ==");
const dataJsPath = path.join(raiz, "data/posts_data.js");
if (fs.existsSync(dataJsPath)) {
  const contenido = fs.readFileSync(dataJsPath, "utf8");
  check("define window.POSTS_CSV", /window\.POSTS_CSV\s*=/.test(contenido));
  check("incluye la cabecera del CSV", contenido.includes("publish_date"));
}

console.log(
  `\nResultado: ${ok} pruebas OK, ${errores} fallos.` +
    (errores === 0 ? "  ✅ TODO CORRECTO" : "  ❌ HAY FALLOS")
);
process.exit(errores === 0 ? 0 : 1);
