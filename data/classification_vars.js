/*
 * Content Intelligence Database - Fase 2.
 * Definición de las variables de clasificación de contenido (~30).
 * Cada objeto: { id, label, type: 'select' | 'boolean', options?: [...] }.
 *
 * Convención del proyecto: solo comillas simples en los strings.
 */

window.CLASSIFICATION_VARS = [
  {
    id: 'tema',
    label: 'Tema principal',
    type: 'select',
    options: [
      'Naturaleza',
      'Viajes',
      'Comida',
      'Animales',
      'Historia',
      'Tecnología',
      'Deportes',
      'Estilo de vida',
      'Educación',
      'Otro',
    ],
  },
  {
    id: 'hook',
    label: 'Tipo de hook (gancho inicial)',
    type: 'select',
    options: ['Pregunta', 'Dato impactante', 'Acción inmediata', 'Suspenso', 'Humor', 'Ninguno'],
  },
  {
    id: 'estilo_apertura',
    label: 'Estilo de apertura',
    type: 'select',
    options: ['Primer plano', 'Plano general', 'Texto en pantalla', 'Voz en off', 'Acción directa'],
  },
  {
    id: 'edicion',
    label: 'Ritmo de edición',
    type: 'select',
    options: ['Dinámica', 'Moderada', 'Mínima'],
  },
  {
    id: 'cambios_escena',
    label: 'Cambios de escena',
    type: 'select',
    options: ['Pocos', 'Medios', 'Muchos'],
  },
  {
    id: 'musica',
    label: 'Música',
    type: 'select',
    options: ['Sin música', 'Instrumental', 'Audio en tendencia', 'Voz + música'],
  },
  {
    id: 'ritmo',
    label: 'Ritmo general',
    type: 'select',
    options: ['Lento', 'Medio', 'Rápido'],
  },
  {
    id: 'tono',
    label: 'Tono',
    type: 'select',
    options: ['Informativo', 'Emotivo', 'Divertido', 'Inspirador', 'Neutral'],
  },
  {
    id: 'nivel_produccion',
    label: 'Nivel de producción',
    type: 'select',
    options: ['Bajo', 'Medio', 'Alto'],
  },
  {
    id: 'calidad_imagen',
    label: 'Calidad de imagen',
    type: 'select',
    options: ['SD', 'HD', '4K'],
  },
  {
    id: 'orientacion',
    label: 'Orientación',
    type: 'select',
    options: ['Vertical', 'Horizontal', 'Cuadrado'],
  },
  {
    id: 'voz',
    label: 'Tipo de voz',
    type: 'select',
    options: ['Masculina', 'Femenina', 'Sin voz', 'Voz IA'],
  },
  {
    id: 'idioma',
    label: 'Idioma',
    type: 'select',
    options: ['Español', 'Inglés', 'Sin diálogo'],
  },
  {
    id: 'localizacion',
    label: 'Localización',
    type: 'select',
    options: ['Interior', 'Exterior', 'Mixto'],
  },
  {
    id: 'cta_tipo',
    label: 'Tipo de llamada a la acción',
    type: 'select',
    options: ['Seguir', 'Comentar', 'Compartir', 'Link / Bio', 'Ninguno'],
  },
  { id: 'narracion', label: '¿Tiene narración / voz en off?', type: 'boolean' },
  { id: 'talking_head', label: '¿Es talking head (persona hablando)?', type: 'boolean' },
  { id: 'pov', label: '¿Es en primera persona (POV)?', type: 'boolean' },
  { id: 'drone', label: '¿Usa tomas con dron?', type: 'boolean' },
  { id: 'historico', label: '¿Contenido histórico?', type: 'boolean' },
  { id: 'paisaje', label: '¿Muestra paisajes?', type: 'boolean' },
  { id: 'animal', label: '¿Muestra animales / fauna?', type: 'boolean' },
  { id: 'comida', label: '¿Muestra comida?', type: 'boolean' },
  { id: 'cta', label: '¿Incluye llamada a la acción (CTA)?', type: 'boolean' },
  { id: 'texto_en_pantalla', label: '¿Tiene texto en pantalla?', type: 'boolean' },
  { id: 'subtitulos', label: '¿Tiene subtítulos?', type: 'boolean' },
  { id: 'persona_en_pantalla', label: '¿Aparece una persona?', type: 'boolean' },
  { id: 'efectos_visuales', label: '¿Usa efectos visuales?', type: 'boolean' },
  { id: 'trending_audio', label: '¿Usa audio en tendencia?', type: 'boolean' },
  { id: 'primer_plano_producto', label: '¿Hay primer plano de producto?', type: 'boolean' },
];
