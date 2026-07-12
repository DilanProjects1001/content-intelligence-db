/*
 * Content Intelligence Database — lógica base (Fase 0: preparar terreno).
 * Solo carga y valida el CSV y muestra un resumen. Los análisis (Fase 1) y
 * la clasificación con IA (Fase 2) se implementan en iteraciones siguientes.
 */

(function () {
  "use strict";

  // Columnas esperadas del dataset.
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

  // Columnas que deben interpretarse como números.
  const NUMERICAS = new Set([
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
  ]);

  const $ = (sel) => document.querySelector(sel);

  // ---- Parser CSV mínimo (sin dependencias) ------------------------------
  // Soporta comas simples; los datos generados no incluyen comillas ni comas
  // dentro de campos, pero manejamos comillas por robustez.
  function parseCsv(texto) {
    const lineas = texto.replace(/\r\n/g, "\n").trim().split("\n");
    if (lineas.length === 0) return { headers: [], filas: [] };
    const headers = splitLinea(lineas[0]);
    const filas = [];
    for (let i = 1; i < lineas.length; i++) {
      if (!lineas[i].trim()) continue;
      const celdas = splitLinea(lineas[i]);
      const obj = {};
      headers.forEach((h, idx) => {
        let v = celdas[idx] !== undefined ? celdas[idx] : "";
        if (NUMERICAS.has(h)) {
          const n = parseFloat(v);
          v = Number.isFinite(n) ? n : 0;
        }
        obj[h] = v;
      });
      filas.push(obj);
    }
    return { headers, filas };
  }

  function splitLinea(linea) {
    const out = [];
    let cur = "";
    let dentroComillas = false;
    for (let i = 0; i < linea.length; i++) {
      const c = linea[i];
      if (c === '"') {
        dentroComillas = !dentroComillas;
      } else if (c === "," && !dentroComillas) {
        out.push(cur);
        cur = "";
      } else {
        cur += c;
      }
    }
    out.push(cur);
    return out.map((s) => s.trim());
  }

  // ---- Formateo ----------------------------------------------------------
  function fmt(n) {
    if (!Number.isFinite(n)) return "—";
    return n.toLocaleString("es-ES");
  }
  function fmtMoneda(n) {
    if (!Number.isFinite(n)) return "—";
    return (
      "$" +
      n.toLocaleString("es-ES", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      })
    );
  }

  // ---- Estado ------------------------------------------------------------
  const estado = { headers: [], filas: [] };

  function setEstado(texto, clase) {
    const el = $("#estadoDatos");
    el.textContent = texto;
    el.className = "status" + (clase ? " " + clase : "");
  }

  // ---- Render ------------------------------------------------------------
  function validarColumnas(headers) {
    const faltan = COLUMNAS.filter((c) => !headers.includes(c));
    return faltan;
  }

  function renderResumen() {
    const filas = estado.filas;
    const kpis = $("#kpis");
    if (!filas.length) {
      kpis.innerHTML = "";
      return;
    }

    const totalViews = filas.reduce((a, f) => a + (f.views || 0), 0);
    const totalRevenue = filas.reduce((a, f) => a + (f.revenue || 0), 0);
    const fechas = filas
      .map((f) => f.publish_date)
      .filter(Boolean)
      .sort();
    const rango =
      fechas.length > 0 ? `${fechas[0]} → ${fechas[fechas.length - 1]}` : "—";

    const tarjetas = [
      { valor: fmt(filas.length), etq: "Posts en el dataset" },
      { valor: fmt(totalViews), etq: "Views totales" },
      { valor: fmtMoneda(totalRevenue), etq: "Revenue total" },
      { valor: rango, etq: "Rango de fechas", chico: true },
    ];

    kpis.innerHTML = tarjetas
      .map(
        (t) =>
          `<div class="kpi"><div class="valor" style="${
            t.chico ? "font-size:1.05rem;" : ""
          }">${t.valor}</div><div class="etq">${t.etq}</div></div>`
      )
      .join("");
  }

  function renderTabla() {
    const thead = $("#tablaPreview thead");
    const tbody = $("#tablaPreview tbody");
    if (!estado.filas.length) {
      thead.innerHTML = "";
      tbody.innerHTML = "";
      return;
    }
    thead.innerHTML =
      "<tr>" + COLUMNAS.map((c) => `<th>${c}</th>`).join("") + "</tr>";
    const primeras = estado.filas.slice(0, 10);
    tbody.innerHTML = primeras
      .map(
        (f) =>
          "<tr>" +
          COLUMNAS.map((c) => `<td>${f[c] !== undefined ? f[c] : ""}</td>`).join(
            ""
          ) +
          "</tr>"
      )
      .join("");
  }

  function cargarTexto(texto, origen) {
    const { headers, filas } = parseCsv(texto);
    const faltan = validarColumnas(headers);
    estado.headers = headers;
    estado.filas = filas;
    renderResumen();
    renderTabla();
    if (faltan.length) {
      setEstado(
        `⚠ ${filas.length} filas · faltan columnas: ${faltan.join(", ")}`,
        "err"
      );
    } else {
      setEstado(`✓ ${filas.length} posts cargados (${origen})`, "ok");
    }
  }

  // ---- Carga inicial -----------------------------------------------------
  function iniciar() {
    // 1) Preferimos los datos embebidos (funciona al abrir el HTML sin servidor).
    if (typeof window.POSTS_CSV === "string" && window.POSTS_CSV.length) {
      cargarTexto(window.POSTS_CSV, "datos embebidos");
    } else {
      // 2) Respaldo: intentar fetch del CSV (requiere servidor local).
      fetch("data/posts.csv")
        .then((r) => {
          if (!r.ok) throw new Error("HTTP " + r.status);
          return r.text();
        })
        .then((t) => cargarTexto(t, "data/posts.csv"))
        .catch(() => {
          setEstado(
            "No se pudieron cargar datos. Usa «Cargar otro CSV».",
            "err"
          );
        });
    }

    // Carga manual de un CSV distinto.
    $("#inputCsv").addEventListener("change", (e) => {
      const file = e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = (ev) => cargarTexto(String(ev.target.result), file.name);
      reader.readAsText(file, "utf-8");
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", iniciar);
  } else {
    iniciar();
  }
})();
