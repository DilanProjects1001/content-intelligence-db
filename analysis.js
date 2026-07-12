/*
 * Content Intelligence Database - Motor de analisis estadistico (Fase 1).
 *
 * Todas las funciones son puras: reciben un array de posts (objetos con las
 * columnas del CSV ya convertidas a numero) y devuelven resultados. No tocan
 * el DOM. El render vive en script.js.
 *
 * Convencion del proyecto: solo comillas simples en los strings.
 */

(function () {
  'use strict';

  // ---- Utilidades numericas ---------------------------------------------
  function num(v) {
    var n = typeof v === 'number' ? v : parseFloat(v);
    return Number.isFinite(n) ? n : 0;
  }

  function suma(arr) {
    var s = 0;
    for (var i = 0; i < arr.length; i++) s += arr[i];
    return s;
  }

  function promedio(arr) {
    return arr.length ? suma(arr) / arr.length : 0;
  }

  // Engagement de un post = reactions (likes) + comments + shares.
  function engagementDe(p) {
    return num(p.reactions) + num(p.comments) + num(p.shares);
  }

  // Titulo legible del post (el dataset solo trae id).
  function tituloDe(p) {
    return p.post_title || p.title || p.id || '(sin id)';
  }

  // Percentil (0..100) por interpolacion lineal sobre un array ya ordenado asc.
  function percentil(ordenado, pct) {
    if (!ordenado.length) return 0;
    if (ordenado.length === 1) return ordenado[0];
    var rango = (pct / 100) * (ordenado.length - 1);
    var lo = Math.floor(rango);
    var hi = Math.ceil(rango);
    if (lo === hi) return ordenado[lo];
    var frac = rango - lo;
    return ordenado[lo] * (1 - frac) + ordenado[hi] * frac;
  }

  // Hora entera (0..23) a partir de 'HH:MM'.
  function horaDe(p) {
    var t = String(p.publish_time || '');
    var h = parseInt(t.split(':')[0], 10);
    return Number.isFinite(h) ? h : 0;
  }

  // Dia de la semana (0=Domingo ... 6=Sabado) a partir de 'YYYY-MM-DD'.
  function diaSemanaDe(p) {
    var partes = String(p.publish_date || '').split('-');
    var y = parseInt(partes[0], 10);
    var m = parseInt(partes[1], 10);
    var d = parseInt(partes[2], 10);
    if (!Number.isFinite(y) || !Number.isFinite(m) || !Number.isFinite(d)) {
      return 0;
    }
    return new Date(y, m - 1, d).getDay();
  }

  var NOMBRES_DIAS = [
    'Domingo',
    'Lunes',
    'Martes',
    'Miercoles',
    'Jueves',
    'Viernes',
    'Sabado',
  ];

  // ---- 1) Mejores horas y dias ------------------------------------------
  // Devuelve tablas por hora (0..23) y por dia (0..6) con conteo y promedios,
  // mas top 5 horas y top 3 dias ordenados por views promedio.
  function mejoresHorasDias(posts) {
    var porHora = [];
    var porDia = [];
    var h, d;
    for (h = 0; h < 24; h++) {
      porHora.push({ clave: h, etiqueta: pad2(h) + ':00', views: [], revenue: [] });
    }
    for (d = 0; d < 7; d++) {
      porDia.push({ clave: d, etiqueta: NOMBRES_DIAS[d], views: [], revenue: [] });
    }

    posts.forEach(function (p) {
      var bh = porHora[horaDe(p)];
      var bd = porDia[diaSemanaDe(p)];
      bh.views.push(num(p.views));
      bh.revenue.push(num(p.revenue));
      bd.views.push(num(p.views));
      bd.revenue.push(num(p.revenue));
    });

    function resumir(b) {
      return {
        clave: b.clave,
        etiqueta: b.etiqueta,
        count: b.views.length,
        avgViews: promedio(b.views),
        avgRevenue: promedio(b.revenue),
      };
    }

    var horas = porHora.map(resumir);
    var dias = porDia.map(resumir);

    var topHoras = horas
      .filter(function (x) { return x.count > 0; })
      .slice()
      .sort(function (a, b) { return b.avgViews - a.avgViews; })
      .slice(0, 5);

    var topDias = dias
      .filter(function (x) { return x.count > 0; })
      .slice()
      .sort(function (a, b) { return b.avgViews - a.avgViews; })
      .slice(0, 3);

    return { horas: horas, dias: dias, topHoras: topHoras, topDias: topDias };
  }

  function pad2(n) {
    return (n < 10 ? '0' : '') + n;
  }

  // ---- 2) Rangos de duracion --------------------------------------------
  // Rangos: 0-15, 15-30, 30-60, 60-120, 2-4min, 4min+.
  function rangosDuracion(posts) {
    var defs = [
      { etiqueta: '0-15s', min: 0, max: 15 },
      { etiqueta: '15-30s', min: 15, max: 30 },
      { etiqueta: '30-60s', min: 30, max: 60 },
      { etiqueta: '60-120s', min: 60, max: 120 },
      { etiqueta: '2-4min', min: 120, max: 240 },
      { etiqueta: '4min+', min: 240, max: Infinity },
    ];
    var buckets = defs.map(function (def) {
      return {
        etiqueta: def.etiqueta,
        min: def.min,
        max: def.max,
        views: [],
        watch: [],
        revenue: [],
      };
    });

    posts.forEach(function (p) {
      var dur = num(p.duration_seconds);
      for (var i = 0; i < buckets.length; i++) {
        var b = buckets[i];
        // Limite superior exclusivo, salvo el ultimo bucket.
        if (dur >= b.min && (dur < b.max || b.max === Infinity)) {
          b.views.push(num(p.views));
          b.watch.push(num(p.avg_watch_time));
          b.revenue.push(num(p.revenue));
          break;
        }
      }
    });

    return buckets.map(function (b) {
      return {
        etiqueta: b.etiqueta,
        count: b.views.length,
        avgViews: promedio(b.views),
        avgWatchTime: promedio(b.watch),
        avgRevenue: promedio(b.revenue),
      };
    });
  }

  // ---- 3) Eficiencia por cada mil viewers -------------------------------
  // Normaliza metricas a "por cada 1000 espectadores" usando el total de views.
  function eficienciaMilViewers(posts) {
    var totalViews = suma(posts.map(function (p) { return num(p.views); }));
    var totalRevenue = suma(posts.map(function (p) { return num(p.revenue); }));
    var totalEng = suma(posts.map(engagementDe));
    var totalComments = suma(posts.map(function (p) { return num(p.comments); }));
    var totalShares = suma(posts.map(function (p) { return num(p.shares); }));

    var factor = totalViews > 0 ? 1000 / totalViews : 0;
    return {
      totalViews: totalViews,
      revenuePor1k: totalRevenue * factor,
      engagementPor1k: totalEng * factor,
      commentsPor1k: totalComments * factor,
      sharesPor1k: totalShares * factor,
    };
  }

  // ---- 4) Score compuesto -----------------------------------------------
  // Normalizacion min-max de views, revenue, engagement y watch_time; luego
  // promedio ponderado: 0.4 views + 0.3 revenue + 0.2 engagement + 0.1 watch.
  function scoreCompuesto(posts) {
    var datos = posts.map(function (p) {
      return {
        post: p,
        post_title: tituloDe(p),
        views: num(p.views),
        revenue: num(p.revenue),
        engagement: engagementDe(p),
        watch_time: num(p.watch_time),
      };
    });

    function rango(sel) {
      var vals = datos.map(sel);
      return { min: Math.min.apply(null, vals), max: Math.max.apply(null, vals) };
    }
    function norm(v, r) {
      return r.max > r.min ? (v - r.min) / (r.max - r.min) : 0;
    }

    var rViews = rango(function (d) { return d.views; });
    var rRev = rango(function (d) { return d.revenue; });
    var rEng = rango(function (d) { return d.engagement; });
    var rWatch = rango(function (d) { return d.watch_time; });

    var lista = datos.map(function (d) {
      var nViews = norm(d.views, rViews);
      var nRev = norm(d.revenue, rRev);
      var nEng = norm(d.engagement, rEng);
      var nWatch = norm(d.watch_time, rWatch);
      var score = 0.4 * nViews + 0.3 * nRev + 0.2 * nEng + 0.1 * nWatch;
      return {
        post_title: d.post_title,
        score: score, // 0..1
        views: d.views,
        revenue: d.revenue,
        engagement: d.engagement,
        watch_time: d.watch_time,
      };
    });

    lista.sort(function (a, b) { return b.score - a.score; });
    return lista;
  }

  // ---- 5) Top 25 y bottom 25 --------------------------------------------
  function topBottom(scored, n) {
    n = n || 25;
    var top = scored.slice(0, n);
    var bottom = scored.slice(Math.max(0, scored.length - n)).reverse();
    return { top: top, bottom: bottom };
  }

  // ---- 6) Outliers por IQR ----------------------------------------------
  // Marca posts cuyo valor > Q3 + 1.5*IQR o < Q1 - 1.5*IQR, para views,
  // revenue y engagement.
  function detectarOutliers(posts) {
    var metricas = [
      { clave: 'views', etiqueta: 'Views', sel: function (p) { return num(p.views); } },
      { clave: 'revenue', etiqueta: 'Revenue', sel: function (p) { return num(p.revenue); } },
      { clave: 'engagement', etiqueta: 'Engagement', sel: engagementDe },
    ];

    var limites = {};
    metricas.forEach(function (m) {
      var ordenado = posts.map(m.sel).sort(function (a, b) { return a - b; });
      var q1 = percentil(ordenado, 25);
      var q3 = percentil(ordenado, 75);
      var iqr = q3 - q1;
      limites[m.clave] = {
        etiqueta: m.etiqueta,
        q1: q1,
        q3: q3,
        iqr: iqr,
        inferior: q1 - 1.5 * iqr,
        superior: q3 + 1.5 * iqr,
      };
    });

    var lista = [];
    posts.forEach(function (p) {
      var marcas = [];
      metricas.forEach(function (m) {
        var v = m.sel(p);
        var lim = limites[m.clave];
        if (v > lim.superior) marcas.push({ metrica: m.etiqueta, tipo: 'alto', valor: v });
        else if (v < lim.inferior) marcas.push({ metrica: m.etiqueta, tipo: 'bajo', valor: v });
      });
      if (marcas.length) {
        lista.push({ post_title: tituloDe(p), marcas: marcas });
      }
    });

    return { limites: limites, outliers: lista };
  }

  // ---- 7) Correlacion (Pearson) y regresion lineal ----------------------
  function pearsonYRegresion(pares) {
    var n = pares.length;
    if (n < 2) return { n: n, r: 0, a: 0, b: 0 };
    var xs = pares.map(function (p) { return p[0]; });
    var ys = pares.map(function (p) { return p[1]; });
    var mx = promedio(xs);
    var my = promedio(ys);
    var sxy = 0, sxx = 0, syy = 0;
    for (var i = 0; i < n; i++) {
      var dx = xs[i] - mx;
      var dy = ys[i] - my;
      sxy += dx * dy;
      sxx += dx * dx;
      syy += dy * dy;
    }
    var r = sxx > 0 && syy > 0 ? sxy / Math.sqrt(sxx * syy) : 0;
    var a = sxx > 0 ? sxy / sxx : 0; // pendiente
    var b = my - a * mx; // interseccion
    return { n: n, r: r, a: a, b: b };
  }

  function correlaciones(posts) {
    var defs = [
      {
        clave: 'views_revenue',
        etiqueta: 'Views vs Revenue',
        x: 'views',
        y: 'revenue',
        fx: function (p) { return num(p.views); },
        fy: function (p) { return num(p.revenue); },
      },
      {
        clave: 'views_engagement',
        etiqueta: 'Views vs Engagement',
        x: 'views',
        y: 'engagement',
        fx: function (p) { return num(p.views); },
        fy: engagementDe,
      },
      {
        clave: 'duration_watch',
        etiqueta: 'Duracion vs Tiempo medio de vista',
        x: 'duration_seconds',
        y: 'avg_watch_time',
        fx: function (p) { return num(p.duration_seconds); },
        fy: function (p) { return num(p.avg_watch_time); },
      },
    ];

    return defs.map(function (def) {
      var pares = posts.map(function (p) { return [def.fx(p), def.fy(p)]; });
      var res = pearsonYRegresion(pares);
      return {
        clave: def.clave,
        etiqueta: def.etiqueta,
        xLabel: def.x,
        yLabel: def.y,
        r: res.r,
        a: res.a,
        b: res.b,
        n: res.n,
      };
    });
  }

  // Analisis completo en un solo objeto (comodo para el render).
  function analizarTodo(posts) {
    var scored = scoreCompuesto(posts);
    return {
      total: posts.length,
      publicacion: mejoresHorasDias(posts),
      duracion: rangosDuracion(posts),
      eficiencia: eficienciaMilViewers(posts),
      score: scored,
      topBottom: topBottom(scored, 25),
      outliers: detectarOutliers(posts),
      correlaciones: correlaciones(posts),
    };
  }

  // Exponer API.
  window.Analisis = {
    mejoresHorasDias: mejoresHorasDias,
    rangosDuracion: rangosDuracion,
    eficienciaMilViewers: eficienciaMilViewers,
    scoreCompuesto: scoreCompuesto,
    topBottom: topBottom,
    detectarOutliers: detectarOutliers,
    correlaciones: correlaciones,
    analizarTodo: analizarTodo,
    _util: { engagementDe: engagementDe, percentil: percentil, NOMBRES_DIAS: NOMBRES_DIAS },
  };
})();
