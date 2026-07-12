/*
 * Content Intelligence Database - Fase 2.
 * Clasificación con IA. Expone window.LLM con:
 *   - clasifyWithLLM(description): Promise<tags>  (IA real si hay clave; mock si no)
 *   - mockClassify(seed): tags                    (determinista por semilla)
 *   - hayApiKey(): boolean
 *
 * Lectura de la clave (por orden de disponibilidad):
 *   1) process.env.LLM_API_KEY   (si corre en Node)
 *   2) window.LLM_API_KEY        (navegador; ver .env.example)
 * Si no hay clave, se usa el modo MOCK (etiquetas simuladas, sin conexión).
 *
 * Convención del proyecto: solo comillas simples en los strings.
 */

(function () {
  'use strict';

  function getEnv(nombre) {
    try {
      if (typeof process !== 'undefined' && process.env && process.env[nombre]) {
        return process.env[nombre];
      }
    } catch (e) {
      /* sin process en navegador */
    }
    if (typeof window !== 'undefined' && window[nombre]) return window[nombre];
    return '';
  }

  function apiKey() {
    return getEnv('LLM_API_KEY');
  }
  function proveedor() {
    return (getEnv('LLM_PROVIDER') || 'gemini').toLowerCase();
  }
  function modelo() {
    var m = getEnv('LLM_MODEL');
    if (m) return m;
    return proveedor() === 'openai' ? 'gpt-4o-mini' : 'gemini-2.5-flash';
  }
  function hayApiKey() {
    return !!apiKey();
  }

  function vars() {
    return (typeof window !== 'undefined' && window.CLASSIFICATION_VARS) || [];
  }

  // ---- Mock determinista -------------------------------------------------
  // Hash simple de string -> entero sin signo.
  function hash(str) {
    var h = 2166136261;
    for (var i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }

  // Genera etiquetas simuladas y estables para una semilla (p.ej. el id o la
  // descripción del post). Mismo seed -> mismas etiquetas.
  function mockClassify(seed) {
    var s = String(seed || 'seed');
    var tags = {};
    vars().forEach(function (v, idx) {
      var hv = hash(s + '|' + v.id + '|' + idx);
      if (v.type === 'boolean') {
        tags[v.id] = hv % 2 === 0;
      } else {
        var opts = v.options || [];
        tags[v.id] = opts.length ? opts[hv % opts.length] : '';
      }
    });
    return tags;
  }

  // ---- Prompt para IA real ----------------------------------------------
  function construirPrompt(description) {
    var lineas = vars().map(function (v) {
      if (v.type === 'boolean') {
        return '- ' + v.id + ' (booleano true/false): ' + v.label;
      }
      return '- ' + v.id + ' (uno de: ' + (v.options || []).join(' | ') + '): ' + v.label;
    });
    return (
      'Eres un clasificador experto de contenido en video corto. Analiza la ' +
      'descripción o transcripción del post y clasifícalo.\n' +
      'Devuelve SOLO un objeto JSON válido (sin markdown, sin texto adicional, ' +
      'sin comentarios) con EXACTAMENTE estas claves:\n' +
      lineas.join('\n') +
      '\n\nDescripción del post:\n' +
      description +
      '\n\nResponde únicamente con el JSON.'
    );
  }

  // Extrae el primer objeto JSON de un texto (por si el modelo añade ruido).
  function extraerJson(texto) {
    if (!texto) return null;
    var limpio = texto.replace(/```json/gi, '').replace(/```/g, '');
    var ini = limpio.indexOf('{');
    var fin = limpio.lastIndexOf('}');
    if (ini === -1 || fin === -1 || fin < ini) return null;
    try {
      return JSON.parse(limpio.slice(ini, fin + 1));
    } catch (e) {
      return null;
    }
  }

  // Normaliza la respuesta del modelo a los tipos esperados por cada variable.
  function normalizar(obj) {
    var out = {};
    vars().forEach(function (v) {
      var val = obj ? obj[v.id] : undefined;
      if (v.type === 'boolean') {
        out[v.id] = val === true || val === 'true' || val === 'sí' || val === 'si';
      } else {
        var opts = v.options || [];
        // Aceptar coincidencia exacta o, si no, la primera opción.
        out[v.id] = opts.indexOf(val) !== -1 ? val : opts[0] || '';
      }
    });
    return out;
  }

  // ---- Llamadas a proveedores -------------------------------------------
  function fetchGemini(prompt, key) {
    var url =
      'https://generativelanguage.googleapis.com/v1beta/models/' +
      modelo() +
      ':generateContent?key=' +
      encodeURIComponent(key);
    return fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: { temperature: 0.2, responseMimeType: 'application/json' },
      }),
    })
      .then(function (r) {
        if (!r.ok) throw new Error('Gemini HTTP ' + r.status);
        return r.json();
      })
      .then(function (data) {
        var texto =
          data &&
          data.candidates &&
          data.candidates[0] &&
          data.candidates[0].content &&
          data.candidates[0].content.parts &&
          data.candidates[0].content.parts[0] &&
          data.candidates[0].content.parts[0].text;
        return normalizar(extraerJson(texto));
      });
  }

  function fetchOpenAI(prompt, key) {
    var url = 'https://api.openai.com/v1/chat/completions';
    return fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer ' + key,
      },
      body: JSON.stringify({
        model: modelo(),
        temperature: 0.2,
        response_format: { type: 'json_object' },
        messages: [
          { role: 'system', content: 'Devuelve únicamente JSON válido.' },
          { role: 'user', content: prompt },
        ],
      }),
    })
      .then(function (r) {
        if (!r.ok) throw new Error('OpenAI HTTP ' + r.status);
        return r.json();
      })
      .then(function (data) {
        var texto =
          data && data.choices && data.choices[0] && data.choices[0].message &&
          data.choices[0].message.content;
        return normalizar(extraerJson(texto));
      });
  }

  // ---- API pública -------------------------------------------------------
  // Devuelve SIEMPRE una promesa que resuelve a un objeto de etiquetas.
  function clasifyWithLLM(description) {
    var key = apiKey();
    if (!key) {
      // Sin clave: mock (estable por descripción).
      return Promise.resolve(mockClassify(description));
    }
    var prompt = construirPrompt(description);
    var llamada = proveedor() === 'openai' ? fetchOpenAI(prompt, key) : fetchGemini(prompt, key);
    return llamada.catch(function (err) {
      // Ante cualquier error de red/API, degradar a mock para no romper la UI.
      if (typeof console !== 'undefined') {
        console.warn('Fallo IA, usando mock:', err && err.message);
      }
      return mockClassify(description);
    });
  }

  var api = {
    clasifyWithLLM: clasifyWithLLM,
    mockClassify: mockClassify,
    hayApiKey: hayApiKey,
    proveedor: proveedor,
  };

  if (typeof window !== 'undefined') window.LLM = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})();
