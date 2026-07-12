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

  // ======================================================================
  // ANÁLISIS (Fase 1) — render de secciones + gráficos Canvas.
  // Convención: solo comillas simples en los strings de esta sección.
  // ======================================================================

  // Paleta (coincide con las variables CSS del tema oscuro).
  var COL = {
    bg: '#212a36',
    line: '#2b3543',
    text: '#e8edf4',
    muted: '#9aa7b8',
    accent: '#4f9dff',
    accent2: '#2ec7a6',
    warn: '#f5a623',
  };

  var ultimoAnalisis = null; // para redibujar los gráficos al redimensionar.

  // ---- Formateadores ----------------------------------------------------
  function fmtInt(n) {
    return Math.round(n || 0).toLocaleString('es-ES');
  }
  function fmtDec(n, d) {
    return (n || 0).toLocaleString('es-ES', {
      minimumFractionDigits: d,
      maximumFractionDigits: d,
    });
  }
  function fmtMoney(n) {
    return '$' + fmtDec(n || 0, 2);
  }
  function fmtK(n) {
    n = n || 0;
    var a = Math.abs(n);
    if (a >= 1000000) return fmtDec(n / 1000000, 1) + 'M';
    if (a >= 1000) return fmtDec(n / 1000, 1) + 'k';
    return fmtInt(n);
  }
  function fmtSig(v) {
    if (!isFinite(v)) return '0';
    var a = Math.abs(v);
    if (a === 0) return '0';
    if (a >= 100) return v.toFixed(0);
    if (a >= 1) return v.toFixed(2);
    if (a >= 0.01) return v.toFixed(4);
    return v.toExponential(2);
  }
  function escapar(s) {
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }

  // ---- Orquestador ------------------------------------------------------
  function renderAnalisis() {
    if (!window.Analisis || !estado.filas || !estado.filas.length) return;
    var a = window.Analisis.analizarTodo(estado.filas);
    ultimoAnalisis = a;
    renderPublicacion(a);
    renderDuracion(a);
    renderEficiencia(a);
    renderScore(a);
    renderOutliers(a);
    renderCorrelaciones(a);
    dibujarGraficos(a);
  }

  function llenarTabla(id, headers, filasHtml) {
    var t = $('#' + id);
    if (!t) return;
    t.querySelector('thead').innerHTML =
      '<tr>' + headers.map(function (h) { return '<th>' + h + '</th>'; }).join('') + '</tr>';
    t.querySelector('tbody').innerHTML = filasHtml;
  }

  // ---- 1) Estadísticas de publicación -----------------------------------
  function renderPublicacion(a) {
    var filasH = a.publicacion.topHoras
      .map(function (h, i) {
        return (
          '<tr><td class=\'rank\'>' + (i + 1) + '</td><td>' + h.etiqueta +
          '</td><td>' + fmtInt(h.count) + '</td><td>' + fmtInt(h.avgViews) +
          '</td><td>' + fmtMoney(h.avgRevenue) + '</td></tr>'
        );
      })
      .join('');
    llenarTabla('tablaTopHoras', ['#', 'Hora', 'Posts', 'Views prom.', 'Revenue prom.'], filasH);

    var filasD = a.publicacion.topDias
      .map(function (d, i) {
        return (
          '<tr><td class=\'rank\'>' + (i + 1) + '</td><td>' + d.etiqueta +
          '</td><td>' + fmtInt(d.count) + '</td><td>' + fmtInt(d.avgViews) +
          '</td><td>' + fmtMoney(d.avgRevenue) + '</td></tr>'
        );
      })
      .join('');
    llenarTabla('tablaTopDias', ['#', 'Día', 'Posts', 'Views prom.', 'Revenue prom.'], filasD);
  }

  // ---- 2) Rendimiento por duración --------------------------------------
  function renderDuracion(a) {
    var filas = a.duracion
      .map(function (r) {
        return (
          '<tr><td>' + r.etiqueta + '</td><td>' + fmtInt(r.count) +
          '</td><td>' + fmtInt(r.avgViews) + '</td><td>' + fmtDec(r.avgWatchTime, 1) +
          ' s</td><td>' + fmtMoney(r.avgRevenue) + '</td></tr>'
        );
      })
      .join('');
    llenarTabla(
      'tablaDuracion',
      ['Duración', 'Posts', 'Views prom.', 'Tiempo medio', 'Revenue prom.'],
      filas
    );
  }

  // ---- 3) Eficiencia por cada mil viewers -------------------------------
  function renderEficiencia(a) {
    var e = a.eficiencia;
    var cont = $('#kpisEficiencia');
    if (!cont) return;
    var tarjetas = [
      { valor: fmtMoney(e.revenuePor1k), etq: 'Revenue por 1k viewers' },
      { valor: fmtDec(e.engagementPor1k, 1), etq: 'Engagement por 1k viewers' },
      { valor: fmtDec(e.commentsPor1k, 1), etq: 'Comentarios por 1k viewers' },
      { valor: fmtDec(e.sharesPor1k, 1), etq: 'Compartidos por 1k viewers' },
    ];
    cont.innerHTML = tarjetas
      .map(function (t) {
        return '<div class=\'kpi\'><div class=\'valor\'>' + t.valor + '</div><div class=\'etq\'>' + t.etq + '</div></div>';
      })
      .join('');
  }

  // ---- 4-5) Score compuesto + top/bottom --------------------------------
  function itemScoreHtml(s) {
    var pct = s.score * 100;
    return (
      '<div class=\'item\'><div><div class=\'nombre\'>' + escapar(s.post_title) +
      '</div><div class=\'sub\'>' + fmtInt(s.views) + ' views · ' + fmtMoney(s.revenue) +
      '</div><div class=\'barra-score\' style=\'width:' + Math.max(4, pct) + '%\'></div></div>' +
      '<div class=\'puntaje\'>' + fmtDec(pct, 1) + '</div></div>'
    );
  }
  function renderScore(a) {
    var top = a.topBottom.top.map(itemScoreHtml).join('');
    var bottom = a.topBottom.bottom.map(itemScoreHtml).join('');
    if ($('#listaTop')) $('#listaTop').innerHTML = top;
    if ($('#listaBottom')) $('#listaBottom').innerHTML = bottom;
  }

  // ---- 6) Outliers ------------------------------------------------------
  function renderOutliers(a) {
    var cont = $('#listaOutliers');
    if (!cont) return;
    var lista = a.outliers.outliers;
    if (!lista.length) {
      cont.innerHTML = '<div class=\'vacio\'>No se detectaron outliers.</div>';
      return;
    }
    cont.innerHTML = lista
      .map(function (o) {
        var badges = o.marcas
          .map(function (m) {
            var cls = m.tipo === 'alto' ? 'badge-alto' : 'badge-bajo';
            var flecha = m.tipo === 'alto' ? '▲' : '▼';
            return '<span class=\'badge ' + cls + '\'>' + flecha + ' ' + m.metrica + '</span>';
          })
          .join('');
        return (
          '<div class=\'item\'><div class=\'nombre\'>' + escapar(o.post_title) +
          '</div><div>' + badges + '</div></div>'
        );
      })
      .join('');
  }

  // ---- 7) Correlaciones -------------------------------------------------
  function claseR(r) {
    var a = Math.abs(r);
    if (a >= 0.7) return 'r-fuerte';
    if (a >= 0.4) return 'r-media';
    return 'r-debil';
  }
  function renderCorrelaciones(a) {
    var filas = a.correlaciones
      .map(function (c) {
        var signo = c.b >= 0 ? '+ ' + fmtSig(c.b) : '- ' + fmtSig(Math.abs(c.b));
        var eq = 'y = ' + fmtSig(c.a) + '·x ' + signo;
        return (
          '<tr><td>' + c.etiqueta + '</td><td class=\'' + claseR(c.r) + '\'>' +
          fmtDec(c.r, 3) + '</td><td class=\'eq\'>' + eq + '</td><td>' + fmtInt(c.n) + '</td></tr>'
        );
      })
      .join('');
    llenarTabla(
      'tablaCorrelaciones',
      ['Par de variables', 'Pearson (r)', 'Regresión', 'n'],
      filas
    );
  }

  // ======================================================================
  // GRÁFICOS — Canvas API puro (sin librerías).
  // ======================================================================
  function prepararCanvas(canvas) {
    var dpr = window.devicePixelRatio || 1;
    var rect = canvas.getBoundingClientRect();
    var w = Math.max(320, Math.round(rect.width));
    var h = Math.round(rect.height) || 260;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    var ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { ctx: ctx, w: w, h: h };
  }

  function niceMax(v) {
    if (v <= 0) return 1;
    var pow = Math.pow(10, Math.floor(Math.log10(v)));
    var n = v / pow;
    var m = n <= 1 ? 1 : n <= 2 ? 2 : n <= 5 ? 5 : 10;
    return m * pow;
  }

  function dibujarGraficos(a) {
    var horas = a.publicacion.horas.map(function (h) {
      return { label: h.etiqueta.slice(0, 2), value: h.avgViews };
    });
    drawBarChart('chartHoras', horas, {
      color: COL.accent,
      labelEvery: 2,
      yFmt: fmtK,
    });

    var dias = a.publicacion.dias.map(function (d) {
      return { label: d.etiqueta.slice(0, 3), value: d.avgRevenue };
    });
    drawBarChart('chartDias', dias, {
      color: COL.accent2,
      labelEvery: 1,
      yFmt: function (v) { return '$' + fmtK(v); },
    });

    var reg = null;
    a.correlaciones.forEach(function (c) {
      if (c.clave === 'views_revenue') reg = c;
    });
    var xs = estado.filas.map(function (p) { return Number(p.views) || 0; });
    var ys = estado.filas.map(function (p) { return Number(p.revenue) || 0; });
    drawScatter('chartScatter', xs, ys, reg);
  }

  function drawBarChart(id, items, opts) {
    var canvas = document.getElementById(id);
    if (!canvas) return;
    var p = prepararCanvas(canvas);
    var ctx = p.ctx, W = p.w, H = p.h;
    ctx.clearRect(0, 0, W, H);
    var padL = 54, padR = 14, padT = 14, padB = 28;
    var plotW = W - padL - padR, plotH = H - padT - padB;
    var maxV = niceMax(Math.max.apply(null, items.map(function (i) { return i.value; }).concat([0])));

    ctx.font = '11px Segoe UI, sans-serif';
    var g = 4;
    for (var i = 0; i <= g; i++) {
      var yy = padT + plotH * (i / g);
      var val = maxV * (1 - i / g);
      ctx.strokeStyle = COL.line;
      ctx.beginPath();
      ctx.moveTo(padL, yy);
      ctx.lineTo(W - padR, yy);
      ctx.stroke();
      ctx.fillStyle = COL.muted;
      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';
      ctx.fillText(opts.yFmt ? opts.yFmt(val) : fmtK(val), padL - 8, yy);
    }

    var n = items.length;
    var gap = n > 12 ? 3 : 8;
    var bw = (plotW - gap * n) / n;
    for (var j = 0; j < n; j++) {
      var v = items[j].value;
      var bh = maxV > 0 ? plotH * (v / maxV) : 0;
      var x = padL + gap / 2 + j * (bw + gap);
      var y = padT + plotH - bh;
      ctx.fillStyle = opts.color || COL.accent;
      ctx.fillRect(x, y, Math.max(1, bw), bh);
      if (!opts.labelEvery || j % opts.labelEvery === 0) {
        ctx.fillStyle = COL.muted;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'top';
        ctx.fillText(items[j].label, x + bw / 2, padT + plotH + 6);
      }
    }
    ctx.strokeStyle = COL.line;
    ctx.beginPath();
    ctx.moveTo(padL, padT + plotH);
    ctx.lineTo(W - padR, padT + plotH);
    ctx.stroke();
  }

  function drawScatter(id, xs, ys, reg) {
    var canvas = document.getElementById(id);
    if (!canvas) return;
    var p = prepararCanvas(canvas);
    var ctx = p.ctx, W = p.w, H = p.h;
    ctx.clearRect(0, 0, W, H);
    var padL = 58, padR = 16, padT = 14, padB = 30;
    var plotW = W - padL - padR, plotH = H - padT - padB;

    var maxX = niceMax(Math.max.apply(null, xs.concat([1])));
    var maxY = niceMax(Math.max.apply(null, ys.concat([1])));

    function sx(x) { return padL + (x / maxX) * plotW; }
    function sy(y) { return padT + plotH - (y / maxY) * plotH; }

    // Grid + etiquetas de ejes.
    ctx.font = '11px Segoe UI, sans-serif';
    var g = 4;
    for (var i = 0; i <= g; i++) {
      var yy = padT + plotH * (i / g);
      ctx.strokeStyle = COL.line;
      ctx.beginPath();
      ctx.moveTo(padL, yy);
      ctx.lineTo(W - padR, yy);
      ctx.stroke();
      ctx.fillStyle = COL.muted;
      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';
      ctx.fillText('$' + fmtK(maxY * (1 - i / g)), padL - 8, yy);
    }
    for (var k = 0; k <= 4; k++) {
      var xx = padL + plotW * (k / 4);
      ctx.fillStyle = COL.muted;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      ctx.fillText(fmtK(maxX * (k / 4)), xx, padT + plotH + 6);
    }

    // Puntos.
    ctx.fillStyle = 'rgba(79,157,255,0.5)';
    for (var m = 0; m < xs.length; m++) {
      ctx.beginPath();
      ctx.arc(sx(xs[m]), sy(ys[m]), 2.4, 0, Math.PI * 2);
      ctx.fill();
    }

    // Recta de regresión y = a·x + b.
    if (reg) {
      var y0 = reg.a * 0 + reg.b;
      var y1 = reg.a * maxX + reg.b;
      ctx.strokeStyle = COL.accent2;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(sx(0), sy(Math.max(0, Math.min(maxY, y0))));
      ctx.lineTo(sx(maxX), sy(Math.max(0, Math.min(maxY, y1))));
      ctx.stroke();
      ctx.lineWidth = 1;
      ctx.fillStyle = COL.accent2;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.fillText('r = ' + fmtDec(reg.r, 3), padL + 6, padT + 4);
    }

    // Ejes.
    ctx.strokeStyle = COL.line;
    ctx.beginPath();
    ctx.moveTo(padL, padT);
    ctx.lineTo(padL, padT + plotH);
    ctx.lineTo(W - padR, padT + plotH);
    ctx.stroke();
  }

  // Redibujar los gráficos al redimensionar (los canvas dependen del ancho).
  var resizeTimer = null;
  window.addEventListener('resize', function () {
    if (!ultimoAnalisis) return;
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(function () {
      dibujarGraficos(ultimoAnalisis);
    }, 150);
  });

  function cargarTexto(texto, origen) {
    const { headers, filas } = parseCsv(texto);
    const faltan = validarColumnas(headers);
    estado.headers = headers;
    estado.filas = filas;
    // Exponer el array globalmente para el motor de analisis (analysis.js).
    window.postsData = filas;
    renderResumen();
    renderTabla();
    renderAnalisis();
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
