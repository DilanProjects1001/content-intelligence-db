/*
 * Content Intelligence Database - Fase 2 (interfaz).
 * - Panel de etiquetado al hacer clic en un post del ranking.
 * - Guarda etiquetas en post.tags (window.postsData).
 * - Botón 'Clasificar con IA' -> window.LLM.clasifyWithLLM(description).
 * - Sección 'Preguntas cruzadas' que cruza etiquetas con métricas (Canvas).
 *
 * No modifica la lógica de la Fase 1; solo consume window.postsData y los
 * elementos del ranking ya renderizados por script.js.
 *
 * Convención del proyecto: solo comillas simples en los strings.
 */

(function () {
  'use strict';

  var COL = {
    line: '#2b3543',
    muted: '#9aa7b8',
    accent: '#4f9dff',
    accent2: '#2ec7a6',
    warn: '#f5a623',
  };

  // ---- Utilidades numéricas / formato -----------------------------------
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
  function num(v) {
    var n = typeof v === 'number' ? v : parseFloat(v);
    return isFinite(n) ? n : 0;
  }
  function engagementDe(p) {
    return num(p.reactions) + num(p.comments) + num(p.shares);
  }
  function promedio(arr) {
    if (!arr.length) return 0;
    var s = 0;
    for (var i = 0; i < arr.length; i++) s += arr[i];
    return s / arr.length;
  }
  function escapar(s) {
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }

  function posts() {
    return window.postsData || [];
  }
  function vars() {
    return window.CLASSIFICATION_VARS || [];
  }
  function varPorId(id) {
    var vs = vars();
    for (var i = 0; i < vs.length; i++) if (vs[i].id === id) return vs[i];
    return null;
  }

  // Descripción sintética del post (sustituto de transcripción) para la IA.
  function descripcionDe(p) {
    return (
      'Post ' + p.id + '. Duración ' + num(p.duration_seconds) + ' segundos. ' +
      fmtInt(p.views) + ' views, ' + fmtInt(p.reach) + ' de alcance. ' +
      'Revenue ' + fmtMoney(p.revenue) + '. ' +
      'Reacciones ' + fmtInt(p.reactions) + ', comentarios ' + fmtInt(p.comments) +
      ', compartidos ' + fmtInt(p.shares) + ', guardados ' + fmtInt(p.saves) +
      ', clics ' + fmtInt(p.clicks) + ', tiempo medio ' + num(p.avg_watch_time) + 's.'
    );
  }

  // ---- Etiquetado inicial (mock) para poblar las preguntas cruzadas -----
  function asegurarEtiquetas() {
    if (!window.LLM || typeof window.LLM.mockClassify !== 'function') return;
    posts().forEach(function (p) {
      if (!p.tags) p.tags = window.LLM.mockClassify(p.id);
    });
  }

  // =======================================================================
  // PANEL DE ETIQUETADO (modal)
  // =======================================================================
  var postActual = null;

  function abrirModal(id) {
    var p = posts().filter(function (x) { return x.id === id; })[0];
    if (!p) return;
    postActual = p;
    if (!p.tags) p.tags = {};

    document.getElementById('modalTitulo').textContent = 'Etiquetar ' + p.id;
    document.getElementById('modalSub').textContent =
      fmtInt(p.views) + ' views · ' + fmtMoney(p.revenue) + ' · ' +
      num(p.duration_seconds) + 's';

    var form = document.getElementById('tagForm');
    form.innerHTML = vars()
      .map(function (v) {
        return campoHtml(v, p.tags[v.id]);
      })
      .join('');

    document.getElementById('modalEstado').textContent = '';
    document.getElementById('modalTag').removeAttribute('hidden');
  }

  function cerrarModal() {
    document.getElementById('modalTag').setAttribute('hidden', '');
    postActual = null;
  }

  function campoHtml(v, valor) {
    if (v.type === 'boolean') {
      var checked = valor === true ? ' checked' : '';
      return (
        '<label class=\'campo campo-bool\'>' +
        '<input type=\'checkbox\' data-var=\'' + v.id + '\'' + checked + '>' +
        '<span>' + escapar(v.label) + '</span></label>'
      );
    }
    var opts = (v.options || [])
      .map(function (o) {
        var sel = o === valor ? ' selected' : '';
        return '<option value=\'' + escapar(o) + '\'' + sel + '>' + escapar(o) + '</option>';
      })
      .join('');
    return (
      '<label class=\'campo\'><span class=\'campo-label\'>' + escapar(v.label) + '</span>' +
      '<select data-var=\'' + v.id + '\'>' + opts + '</select></label>'
    );
  }

  function leerFormulario() {
    var tags = {};
    var form = document.getElementById('tagForm');
    form.querySelectorAll('[data-var]').forEach(function (el) {
      var id = el.getAttribute('data-var');
      var v = varPorId(id);
      if (!v) return;
      tags[id] = v.type === 'boolean' ? el.checked : el.value;
    });
    return tags;
  }

  function aplicarTagsAlFormulario(tags) {
    var form = document.getElementById('tagForm');
    form.querySelectorAll('[data-var]').forEach(function (el) {
      var id = el.getAttribute('data-var');
      var v = varPorId(id);
      if (!v) return;
      if (v.type === 'boolean') el.checked = tags[id] === true;
      else if (tags[id] !== undefined) el.value = tags[id];
    });
  }

  function guardarEtiquetas() {
    if (!postActual) return;
    postActual.tags = leerFormulario();
    document.getElementById('modalEstado').textContent = '✓ Etiquetas guardadas.';
    renderCrossQueries();
    setTimeout(cerrarModal, 500);
  }

  function clasificarConIA() {
    if (!postActual || !window.LLM) return;
    var btn = document.getElementById('btnIA');
    var estado = document.getElementById('modalEstado');
    var textoOrig = btn.textContent;
    btn.disabled = true;
    btn.textContent = 'Clasificando…';
    estado.textContent = window.LLM.hayApiKey()
      ? 'Consultando IA (' + window.LLM.proveedor() + ')…'
      : 'Sin clave de API: generando etiquetas de ejemplo (mock)…';

    window.LLM.clasifyWithLLM(descripcionDe(postActual))
      .then(function (tags) {
        aplicarTagsAlFormulario(tags);
        estado.textContent = window.LLM.hayApiKey()
          ? '✓ Sugerencia de IA aplicada. Revisa y guarda.'
          : '✓ Etiquetas mock aplicadas. Revisa y guarda.';
      })
      .catch(function (e) {
        estado.textContent = 'Error al clasificar: ' + (e && e.message);
      })
      .then(function () {
        btn.disabled = false;
        btn.textContent = textoOrig;
      });
  }

  // =======================================================================
  // PREGUNTAS CRUZADAS
  // =======================================================================
  function conTags() {
    return posts().filter(function (p) { return p.tags && Object.keys(p.tags).length; });
  }

  // Agrupa por variable booleana -> { si:{n,avg}, no:{n,avg} }.
  function grupoBool(tagId, metricFn) {
    var si = [], no = [];
    conTags().forEach(function (p) {
      (p.tags[tagId] === true ? si : no).push(metricFn(p));
    });
    return {
      labels: ['Sí', 'No'],
      values: [promedio(si), promedio(no)],
      counts: [si.length, no.length],
    };
  }

  // Agrupa por variable select -> arrays por opción con datos.
  function grupoSelect(tagId, metricFn) {
    var v = varPorId(tagId);
    var mapa = {};
    (v.options || []).forEach(function (o) { mapa[o] = []; });
    conTags().forEach(function (p) {
      var val = p.tags[tagId];
      if (mapa[val]) mapa[val].push(metricFn(p));
    });
    var labels = [], values = [], counts = [];
    (v.options || []).forEach(function (o) {
      if (mapa[o].length) {
        labels.push(o);
        values.push(promedio(mapa[o]));
        counts.push(mapa[o].length);
      }
    });
    return { labels: labels, values: values, counts: counts };
  }

  function pctDif(a, b) {
    if (!b) return 0;
    return ((a - b) / b) * 100;
  }

  // Definición de las preguntas (>=5).
  var PREGUNTAS = [
    {
      pregunta: '¿Los videos con narración tienen más engagement?',
      unidad: 'engagement prom.',
      fmt: function (v) { return fmtDec(v, 1); },
      color: COL.accent,
      calc: function () {
        var g = grupoBool('narracion', engagementDe);
        var d = pctDif(g.values[0], g.values[1]);
        g.conclusion =
          'Con narración promedian ' + fmtDec(g.values[0], 1) + ' vs ' +
          fmtDec(g.values[1], 1) + ' sin ella (' + (d >= 0 ? '+' : '') +
          fmtDec(d, 1) + '%).';
        return g;
      },
    },
    {
      pregunta: '¿Los videos con CTA tienen más clics?',
      unidad: 'clics prom.',
      fmt: function (v) { return fmtDec(v, 1); },
      color: COL.accent,
      calc: function () {
        var g = grupoBool('cta', function (p) { return num(p.clicks); });
        var d = pctDif(g.values[0], g.values[1]);
        g.conclusion =
          'Con CTA: ' + fmtDec(g.values[0], 1) + ' clics vs ' +
          fmtDec(g.values[1], 1) + ' sin CTA (' + (d >= 0 ? '+' : '') +
          fmtDec(d, 1) + '%).';
        return g;
      },
    },
    {
      pregunta: '¿Los videos con dron generan más revenue?',
      unidad: 'revenue prom.',
      fmt: fmtMoney,
      color: COL.accent2,
      calc: function () {
        var g = grupoBool('drone', function (p) { return num(p.revenue); });
        var d = pctDif(g.values[0], g.values[1]);
        g.conclusion =
          'Con dron: ' + fmtMoney(g.values[0]) + ' vs ' + fmtMoney(g.values[1]) +
          ' sin dron (' + (d >= 0 ? '+' : '') + fmtDec(d, 1) + '%).';
        return g;
      },
    },
    {
      pregunta: '¿La fauna rinde mejor que los paisajes? (views)',
      unidad: 'views prom.',
      fmt: fmtK,
      color: COL.warn,
      calc: function () {
        var fauna = [], paisaje = [];
        conTags().forEach(function (p) {
          if (p.tags.animal === true) fauna.push(num(p.views));
          if (p.tags.paisaje === true) paisaje.push(num(p.views));
        });
        var vf = promedio(fauna), vp = promedio(paisaje);
        var d = pctDif(vf, vp);
        return {
          labels: ['Fauna', 'Paisaje'],
          values: [vf, vp],
          counts: [fauna.length, paisaje.length],
          conclusion:
            'Fauna: ' + fmtInt(vf) + ' views vs paisaje: ' + fmtInt(vp) +
            ' (' + (d >= 0 ? '+' : '') + fmtDec(d, 1) + '%).',
        };
      },
    },
    {
      pregunta: '¿Qué tipo de hook genera más views?',
      unidad: 'views prom.',
      fmt: fmtK,
      color: COL.accent,
      calc: function () {
        var g = grupoSelect('hook', function (p) { return num(p.views); });
        var mejor = mejorDe(g);
        g.conclusion = mejor
          ? 'El hook con más views es "' + mejor.label + '" (' + fmtInt(mejor.value) + ').'
          : 'Sin datos suficientes.';
        return g;
      },
    },
    {
      pregunta: '¿La música influye en el engagement?',
      unidad: 'engagement prom.',
      fmt: function (v) { return fmtDec(v, 1); },
      color: COL.accent2,
      calc: function () {
        var g = grupoSelect('musica', engagementDe);
        var mejor = mejorDe(g);
        g.conclusion = mejor
          ? 'Mayor engagement con "' + mejor.label + '" (' + fmtDec(mejor.value, 1) + ').'
          : 'Sin datos suficientes.';
        return g;
      },
    },
    {
      pregunta: '¿Mayor nivel de producción = más revenue?',
      unidad: 'revenue prom.',
      fmt: fmtMoney,
      color: COL.accent2,
      calc: function () {
        var g = grupoSelect('nivel_produccion', function (p) { return num(p.revenue); });
        var mejor = mejorDe(g);
        g.conclusion = mejor
          ? 'El mayor revenue se da con producción "' + mejor.label + '" (' + fmtMoney(mejor.value) + ').'
          : 'Sin datos suficientes.';
        return g;
      },
    },
  ];

  function mejorDe(g) {
    if (!g.labels.length) return null;
    var iMax = 0;
    for (var i = 1; i < g.values.length; i++) if (g.values[i] > g.values[iMax]) iMax = i;
    return { label: g.labels[iMax], value: g.values[iMax] };
  }

  function renderCrossQueries() {
    var cont = document.getElementById('crossQueries');
    var banner = document.getElementById('crossBanner');
    if (!cont) return;

    var etiquetados = conTags().length;
    if (banner) {
      var mock = !window.LLM || !window.LLM.hayApiKey();
      banner.innerHTML =
        etiquetados +
        ' de ' + posts().length + ' posts etiquetados' +
        (mock
          ? ' · <strong>etiquetas de demostración (mock)</strong>. Configura una clave de API para clasificar con IA real.'
          : '.');
    }

    if (!etiquetados) {
      cont.innerHTML = '<div class=\'vacio\'>Aún no hay posts etiquetados.</div>';
      return;
    }

    // Estructura de cada pregunta: bloque con título, canvas y conclusión.
    cont.innerHTML = PREGUNTAS.map(function (q, i) {
      return (
        '<div class=\'cross-item\'>' +
        '<h3>' + escapar(q.pregunta) + '</h3>' +
        '<canvas id=\'crossCanvas' + i + '\' class=\'canvas-chart canvas-cross\'></canvas>' +
        '<p class=\'cross-conc\' id=\'crossConc' + i + '\'></p>' +
        '</div>'
      );
    }).join('');

    PREGUNTAS.forEach(function (q, i) {
      var g = q.calc();
      document.getElementById('crossConc' + i).textContent = g.conclusion || '';
      drawBars('crossCanvas' + i, g.labels, g.values, g.counts, {
        color: q.color,
        fmt: q.fmt,
      });
    });
  }

  // =======================================================================
  // GRÁFICO DE BARRAS (Canvas puro)
  // =======================================================================
  function prepararCanvas(canvas) {
    var dpr = window.devicePixelRatio || 1;
    var rect = canvas.getBoundingClientRect();
    var w = Math.max(280, Math.round(rect.width));
    var h = Math.round(rect.height) || 200;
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

  function drawBars(id, labels, values, counts, opts) {
    var canvas = document.getElementById(id);
    if (!canvas) return;
    var p = prepararCanvas(canvas);
    var ctx = p.ctx, W = p.w, H = p.h;
    ctx.clearRect(0, 0, W, H);
    var padL = 58, padR = 14, padT = 14, padB = 40;
    var plotW = W - padL - padR, plotH = H - padT - padB;
    var maxV = niceMax(Math.max.apply(null, values.concat([0])));

    ctx.font = '11px Segoe UI, sans-serif';
    var g = 4;
    for (var k = 0; k <= g; k++) {
      var yy = padT + plotH * (k / g);
      ctx.strokeStyle = COL.line;
      ctx.beginPath();
      ctx.moveTo(padL, yy);
      ctx.lineTo(W - padR, yy);
      ctx.stroke();
      ctx.fillStyle = COL.muted;
      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';
      ctx.fillText((opts.fmt || fmtK)(maxV * (1 - k / g)), padL - 8, yy);
    }

    var n = labels.length;
    var gap = 18;
    var bw = n ? (plotW - gap * n) / n : 0;
    for (var j = 0; j < n; j++) {
      var v = values[j];
      var bh = maxV > 0 ? plotH * (v / maxV) : 0;
      var x = padL + gap / 2 + j * (bw + gap);
      var y = padT + plotH - bh;
      ctx.fillStyle = opts.color || COL.accent;
      ctx.fillRect(x, y, Math.max(1, bw), bh);
      // Valor encima de la barra.
      ctx.fillStyle = COL.muted;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'bottom';
      ctx.fillText((opts.fmt || fmtK)(v), x + bw / 2, y - 3);
      // Etiqueta + n debajo.
      ctx.textBaseline = 'top';
      ctx.fillStyle = COL.muted;
      wrapLabel(ctx, labels[j], x + bw / 2, padT + plotH + 6, bw + gap);
      ctx.fillText('n=' + (counts ? counts[j] : ''), x + bw / 2, padT + plotH + 22);
    }
    ctx.strokeStyle = COL.line;
    ctx.beginPath();
    ctx.moveTo(padL, padT + plotH);
    ctx.lineTo(W - padR, padT + plotH);
    ctx.stroke();
  }

  function wrapLabel(ctx, texto, cx, y, maxW) {
    // Recorte simple si la etiqueta es muy larga.
    var t = String(texto);
    if (ctx.measureText(t).width <= maxW) {
      ctx.fillText(t, cx, y);
      return;
    }
    while (t.length > 3 && ctx.measureText(t + '…').width > maxW) {
      t = t.slice(0, -1);
    }
    ctx.fillText(t + '…', cx, y);
  }

  // =======================================================================
  // INICIALIZACIÓN
  // =======================================================================
  function conectarEventos() {
    // Clic en un post del ranking -> abrir panel de etiquetado.
    document.addEventListener('click', function (e) {
      var item = e.target.closest && e.target.closest('#listaTop .item, #listaBottom .item');
      if (!item) return;
      var nombre = item.querySelector('.nombre');
      if (nombre) abrirModal(nombre.textContent.trim());
    });

    var btnGuardar = document.getElementById('btnGuardar');
    var btnIA = document.getElementById('btnIA');
    var btnCerrar = document.getElementById('btnCerrar');
    var overlay = document.getElementById('modalTag');
    if (btnGuardar) btnGuardar.addEventListener('click', guardarEtiquetas);
    if (btnIA) btnIA.addEventListener('click', clasificarConIA);
    if (btnCerrar) btnCerrar.addEventListener('click', cerrarModal);
    if (overlay) {
      overlay.addEventListener('click', function (e) {
        if (e.target === overlay) cerrarModal();
      });
    }
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') cerrarModal();
    });

    var btnTodo = document.getElementById('btnClasificarTodo');
    if (btnTodo) {
      btnTodo.addEventListener('click', function () {
        posts().forEach(function (p) {
          p.tags = window.LLM.mockClassify(p.id);
        });
        renderCrossQueries();
      });
    }

    var resizeTimer = null;
    window.addEventListener('resize', function () {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(renderCrossQueries, 200);
    });
  }

  function iniciar() {
    var intentos = 0;
    (function esperarDatos() {
      if (posts().length) {
        asegurarEtiquetas();
        conectarEventos();
        renderCrossQueries();
      } else if (intentos++ < 30) {
        setTimeout(esperarDatos, 100);
      }
    })();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', iniciar);
  } else {
    iniciar();
  }

  window.Phase2 = { abrirModal: abrirModal, renderCrossQueries: renderCrossQueries };
})();
