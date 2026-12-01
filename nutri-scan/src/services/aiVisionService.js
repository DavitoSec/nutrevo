/**
 * Servicio de visión artificial de Nutrevo.
 *
 * - Lee la clave desde import.meta.env.VITE_API_KEY y, si no existe, desde
 *   localStorage (nunca se escribe una clave en el código).
 * - Compatible con OpenAI y Google Gemini.
 * - Limpia bloques Markdown antes de interpretar el JSON.
 * - Devuelve fallos controlados para que la interfaz permita entrada manual.
 */

import { resolverIngredientesDesdeBD } from '../utils/mealUtils.js';

export const PROVEEDORES_IA = Object.freeze({
  GEMINI: 'gemini',
  GRATIS: 'gratis',
  OTRA: 'otra',
  OPENAI: 'openai',
});

export const ETIQUETAS_PROVEEDOR = Object.freeze({
  [PROVEEDORES_IA.GEMINI]: 'Gemini (recomendada)',
  [PROVEEDORES_IA.GRATIS]: 'Gratis',
  [PROVEEDORES_IA.OTRA]: 'Otra',
  [PROVEEDORES_IA.OPENAI]: 'Otra (GPT)',
});

export const MODELOS_GEMINI = Object.freeze([
  { id: 'gemini-3.8-flash', etiqueta: 'gemini-3.8-flash (Recomendado)' },
  { id: 'gemini-3.8-pro', etiqueta: 'gemini-3.8-pro' },
  { id: 'gemini-2.5-flash', etiqueta: 'gemini-2.5-flash' },
  { id: 'gemini-2.5-pro', etiqueta: 'gemini-2.5-pro' },
  { id: 'gemini-1.5-flash', etiqueta: 'gemini-1.5-flash' },
]);

export const MODELO_GRATIS_PRINCIPAL = Object.freeze({
  id: 'openrouter/free',
  etiqueta: 'OpenRouter Free (Visión automática)',
  servicio: 'OpenRouter (capa gratuita)',
  endpoint: 'https://openrouter.ai/api/v1/chat/completions',
  requiereApiKey: true,
});

export const COMPANIAS_OTRA = Object.freeze({
  gpt: Object.freeze({
    id: 'gpt',
    etiqueta: 'GPT (OpenAI)',
    protocolo: 'openai',
    endpoint: 'https://api.openai.com/v1/chat/completions',
    modelos: ['gpt-6-luna', 'gpt-5-mini', 'gpt-4o-mini', 'gpt-4o'],
  }),
  claude: Object.freeze({
    id: 'claude',
    etiqueta: 'Claude (Anthropic)',
    protocolo: 'anthropic',
    endpoint: 'https://api.anthropic.com/v1/messages',
    modelos: ['claude-haiku-5.5', 'claude-sonnet-5.5', 'claude-3-5-sonnet-latest'],
  }),
  grok: Object.freeze({
    id: 'grok',
    etiqueta: 'Grok (xAI)',
    protocolo: 'openai',
    endpoint: 'https://api.x.ai/v1/chat/completions',
    modelos: ['grok-4-vision', 'grok-3-mini'],
  }),
  meta: Object.freeze({
    id: 'meta',
    etiqueta: 'Meta (Llama)',
    protocolo: 'openai',
    endpoint: 'https://openrouter.ai/api/v1/chat/completions',
    modelos: ['meta-llama/llama-4-maverick-vision', 'meta-llama/llama-4-scout'],
  }),
  glm: Object.freeze({
    id: 'glm',
    etiqueta: 'GLM (Zhipu AI)',
    protocolo: 'openai',
    endpoint: 'https://open.bigmodel.cn/api/paas/v4/chat/completions',
    modelos: ['glm-4.5v', 'glm-4v-plus'],
  }),
  qwen: Object.freeze({
    id: 'qwen',
    etiqueta: 'Qwen (Alibaba)',
    protocolo: 'openai',
    endpoint: 'https://dashscope-intl.aliyuncs.com/compatible-mode/v1/chat/completions',
    modelos: ['qwen-3-vl-plus', 'qwen2.5-vl-72b-instruct'],
  }),
});

export const MODELOS_PREDETERMINADOS = Object.freeze({
  [PROVEEDORES_IA.GEMINI]: 'gemini-3.8-flash',
  [PROVEEDORES_IA.GRATIS]: MODELO_GRATIS_PRINCIPAL.id,
  [PROVEEDORES_IA.OTRA]: COMPANIAS_OTRA.gpt.modelos[0],
  [PROVEEDORES_IA.OPENAI]: COMPANIAS_OTRA.gpt.modelos[0],
});

export const CLAVES_ALMACENAMIENTO = Object.freeze({
  API_KEY: 'nutriscan_api_key',
  PROVEEDOR: 'nutriscan_ai_provider',
  COMPANIA: 'nutriscan_ai_company',
  MODELO: 'nutriscan_ai_model',
});

const SYSTEM_PROMPT = `Eres un nutricionista experto y preciso especializado en cocina española y mediterránea. Tu tarea es analizar la fotografía de un plato de comida junto con el texto contextual del usuario (si se proporciona) para identificar sus ingredientes y estimar el peso en gramos de cada uno. No calcules ni inventes las calorías ni los macronutrientes finales: la aplicación los calculará a partir de una base nutricional (BEDCA / USDA).

Reglas de análisis:

1. Identifica todos los ingredientes visibles y sus pesos aproximados en gramos (en estado listo para consumir salvo que la nota indique en crudo).
2. Incluye grasas de cocinado o aceites implícitos (por ejemplo aceite de oliva virgen extra o salsas) según el aspecto brillante, fritura o preparación del plato.
3. Si el usuario incluye una nota indicando pesos, cocción o ingredientes específicos, dale prioridad absoluta a esos datos.
4. Usa nombres claros y genéricos en español para cada ingrediente (ej. "Pechuga de pollo a la plancha", "Arroz blanco cocido", "Aceite de oliva virgen extra").
5. Responde ÚNICAMENTE con un objeto JSON estricto, sin bloques de código markdown, sin prefijos ni texto explicativo adicional.`;

const ESQUEMA_RESPUESTA = `La respuesta debe respetar exactamente esta estructura:
{
  "dish_name": "Pechuga de pollo a la plancha con arroz blanco y brócoli",
  "ingredients": [
    {
      "name": "Pechuga de pollo a la plancha",
      "grams": 150,
      "source_hint": "BEDCA",
      "notes": "Filete principal"
    },
    {
      "name": "Arroz blanco cocido",
      "grams": 150,
      "source_hint": "BEDCA",
      "notes": "Guarnición"
    },
    {
      "name": "Aceite de oliva virgen extra",
      "grams": 10,
      "source_hint": "BEDCA",
      "notes": "Aceite implícito de cocinado"
    }
  ],
  "confidence": "high",
  "notes": "Suposiciones relevantes del análisis"
}

"confidence" solo puede ser "high", "medium" o "low". "source_hint" puede ser "BEDCA" o "USDA". Todos los pesos en gramos deben ser mayores o iguales que cero. No añadas campos adicionales ni texto fuera del objeto JSON.`;

const TIMEOUT_PREDETERMINADO_MS = 45000;
const CONFIANZAS_VALIDAS = new Set(['high', 'medium', 'low']);

// Vite sustituye import.meta.env en tiempo de compilación. El respaldo vacío
// permite importar el módulo en pruebas de Node sin variables de entorno.
const ENTORNO = import.meta.env || {};

function esNavegador() {
  return typeof window !== 'undefined' && typeof window.localStorage !== 'undefined';
}

function leerAlmacen(clave) {
  if (!esNavegador()) return '';

  try {
    return window.localStorage.getItem(clave) || '';
  } catch {
    return '';
  }
}

function esErrorCuota(error) {
  if (!error || typeof error !== 'object') return false;

  if (
    error.name === 'QuotaExceededError' ||
    error.name === 'NS_ERROR_DOM_QUOTA_REACHED' ||
    error.code === 22 ||
    error.code === 1014
  ) {
    return true;
  }

  const mensaje = String(error.message || '').toLowerCase();
  return mensaje.includes('quota') || mensaje.includes('storage');
}

function escribirAlmacen(clave, valor) {
  if (!esNavegador()) {
    return { ok: false, error: 'El almacenamiento local no está disponible.' };
  }

  try {
    window.localStorage.setItem(clave, valor);
    return { ok: true };
  } catch (error) {
    if (esErrorCuota(error)) {
      return {
        ok: false,
        esCuota: true,
        error:
          'Se alcanzó el límite de almacenamiento del navegador (localStorage). Elimina comidas antiguas para liberar espacio.',
      };
    }

    return { ok: false, error: 'No se pudo guardar en el almacenamiento local.' };
  }
}

function eliminarAlmacen(clave) {
  if (!esNavegador()) return false;

  try {
    window.localStorage.removeItem(clave);
    return true;
  } catch {
    return false;
  }
}

function leerEntorno(nombre) {
  const valores = {
    VITE_API_KEY: ENTORNO.VITE_API_KEY,
    VITE_AI_PROVIDER: ENTORNO.VITE_AI_PROVIDER,
    VITE_AI_MODEL: ENTORNO.VITE_AI_MODEL,
  };

  const valor = valores[nombre];
  return typeof valor === 'string' ? valor.trim() : '';
}

function normalizarProveedor(proveedor) {
  if (proveedor === PROVEEDORES_IA.GRATIS) return PROVEEDORES_IA.GRATIS;
  if (proveedor === PROVEEDORES_IA.OTRA || proveedor === PROVEEDORES_IA.OPENAI) {
    return PROVEEDORES_IA.OTRA;
  }
  return PROVEEDORES_IA.GEMINI;
}

function normalizarCompania(compania) {
  const limpia = String(compania || '').trim().toLowerCase();
  return COMPANIAS_OTRA[limpia] ? limpia : 'gpt';
}

function deducirCompaniaPorModelo(modelo) {
  const texto = String(modelo || '').toLowerCase();
  if (texto.includes('claude')) return 'claude';
  if (texto.includes('grok')) return 'grok';
  if (texto.includes('llama') || texto.includes('meta')) return 'meta';
  if (texto.includes('glm')) return 'glm';
  if (texto.includes('qwen')) return 'qwen';
  return 'gpt';
}

function normalizarModelo(proveedor, modelo, compania = 'gpt') {
  const limpio = String(modelo || '').trim();

  if (proveedor === PROVEEDORES_IA.GRATIS) {
    // Sustituye identificadores heredados inexistentes por el enrutador oficial con visión.
    if (!limpio || limpio === 'deepseek/deepseek-v4.1-flash:free') {
      return MODELO_GRATIS_PRINCIPAL.id;
    }
    return limpio;
  }

  if (proveedor === PROVEEDORES_IA.GEMINI) {
    if (!limpio || !limpio.toLowerCase().includes('gemini')) {
      return MODELOS_PREDETERMINADOS[PROVEEDORES_IA.GEMINI];
    }
    return limpio;
  }

  const infoCompania = COMPANIAS_OTRA[normalizarCompania(compania)];
  if (!limpio || limpio.toLowerCase().includes('gemini')) {
    return infoCompania.modelos[0];
  }

  return limpio;
}

function obtenerClaveAlmacenamientoApiKey({ proveedor, compania } = {}) {
  const prov = normalizarProveedor(
    proveedor ||
      leerAlmacen(CLAVES_ALMACENAMIENTO.PROVEEDOR) ||
      leerEntorno('VITE_AI_PROVIDER')
  );

  if (prov === PROVEEDORES_IA.GRATIS) {
    return `${CLAVES_ALMACENAMIENTO.API_KEY}_gratis`;
  }

  if (prov === PROVEEDORES_IA.OTRA) {
    const comp = normalizarCompania(
      compania || leerAlmacen(CLAVES_ALMACENAMIENTO.COMPANIA)
    );
    return `${CLAVES_ALMACENAMIENTO.API_KEY}_otra_${comp}`;
  }

  return `${CLAVES_ALMACENAMIENTO.API_KEY}_gemini`;
}

function resolverDestinoClaveLegacy(claveLegacy) {
  const limpia = String(claveLegacy || '').trim();
  if (!limpia) return null;

  if (limpia.startsWith('AIza')) {
    return `${CLAVES_ALMACENAMIENTO.API_KEY}_gemini`;
  }

  if (limpia.startsWith('sk-or-')) {
    const provGuardado = normalizarProveedor(
      leerAlmacen(CLAVES_ALMACENAMIENTO.PROVEEDOR)
    );
    const compGuardada = normalizarCompania(
      leerAlmacen(CLAVES_ALMACENAMIENTO.COMPANIA)
    );
    if (provGuardado === PROVEEDORES_IA.OTRA && compGuardada === 'meta') {
      return `${CLAVES_ALMACENAMIENTO.API_KEY}_otra_meta`;
    }
    return `${CLAVES_ALMACENAMIENTO.API_KEY}_gratis`;
  }

  if (limpia.startsWith('sk-ant-')) {
    return `${CLAVES_ALMACENAMIENTO.API_KEY}_otra_claude`;
  }

  const provGuardado = normalizarProveedor(
    leerAlmacen(CLAVES_ALMACENAMIENTO.PROVEEDOR)
  );
  const compGuardada = normalizarCompania(
    leerAlmacen(CLAVES_ALMACENAMIENTO.COMPANIA)
  );
  return obtenerClaveAlmacenamientoApiKey({
    proveedor: provGuardado,
    compania: compGuardada,
  });
}

function migrarClaveLegacySiExiste() {
  if (!esNavegador()) return;

  const legacy = leerAlmacen(CLAVES_ALMACENAMIENTO.API_KEY).trim();
  if (!legacy) return;

  const destino = resolverDestinoClaveLegacy(legacy);
  if (!destino) return;

  if (!leerAlmacen(destino).trim()) {
    const res = escribirAlmacen(destino, legacy);
    if (!res.ok) return;
  }

  eliminarAlmacen(CLAVES_ALMACENAMIENTO.API_KEY);
}

function leerClaveLocalParaProveedor(proveedor, compania) {
  migrarClaveLegacySiExiste();

  const claveEspecifica = obtenerClaveAlmacenamientoApiKey({
    proveedor,
    compania,
  });
  return leerAlmacen(claveEspecifica).trim();
}

/**
 * Clave de API efectiva para el proveedor indicado (por defecto el activo).
 * Prioriza la variable de entorno y después localStorage.
 *
 * @param {{ proveedor?: string, compania?: string }} opciones
 * @returns {string}
 */
export function obtenerApiKey(opciones = {}) {
  const claveEntorno = leerEntorno('VITE_API_KEY');
  if (claveEntorno) return claveEntorno;

  const proveedor = normalizarProveedor(
    opciones.proveedor ||
      leerAlmacen(CLAVES_ALMACENAMIENTO.PROVEEDOR) ||
      leerEntorno('VITE_AI_PROVIDER')
  );
  const compania = normalizarCompania(
    opciones.compania || leerAlmacen(CLAVES_ALMACENAMIENTO.COMPANIA)
  );

  return leerClaveLocalParaProveedor(proveedor, compania);
}

/**
 * Guarda o elimina la clave personal de un proveedor concreto en localStorage.
 *
 * @param {string} apiKey
 * @param {{ proveedor?: string, compania?: string }} opciones
 * @returns {{ ok: boolean, mensaje?: string, error?: string }}
 */
export function guardarApiKey(apiKey, opciones = {}) {
  const limpia = String(apiKey || '').trim();

  if (!esNavegador()) {
    return { ok: false, error: 'El almacenamiento local no está disponible.' };
  }

  // Migra antes de guardar para no perder ni sobreescribir una clave heredada.
  migrarClaveLegacySiExiste();

  const proveedor = normalizarProveedor(
    opciones.proveedor ||
      leerAlmacen(CLAVES_ALMACENAMIENTO.PROVEEDOR) ||
      leerEntorno('VITE_AI_PROVIDER')
  );
  const compania = normalizarCompania(
    opciones.compania || leerAlmacen(CLAVES_ALMACENAMIENTO.COMPANIA)
  );
  const claveDestino = obtenerClaveAlmacenamientoApiKey({
    proveedor,
    compania,
  });

  if (!limpia) {
    const eliminada = eliminarApiKey({ proveedor, compania });
    return eliminada
      ? { ok: true, mensaje: 'Clave de API eliminada del dispositivo.' }
      : { ok: false, error: 'No se pudo eliminar la clave de API.' };
  }

  const resultado = escribirAlmacen(claveDestino, limpia);

  return resultado.ok
    ? { ok: true, mensaje: 'Clave de API guardada en este dispositivo.' }
    : { ok: false, error: resultado.error || 'No se pudo guardar la clave de API.' };
}

/**
 * Elimina la clave de API guardada en localStorage para el proveedor indicado.
 *
 * @param {{ proveedor?: string, compania?: string }} opciones
 * @returns {boolean}
 */
export function eliminarApiKey(opciones = {}) {
  migrarClaveLegacySiExiste();

  const proveedor = normalizarProveedor(
    opciones.proveedor ||
      leerAlmacen(CLAVES_ALMACENAMIENTO.PROVEEDOR) ||
      leerEntorno('VITE_AI_PROVIDER')
  );
  const compania = normalizarCompania(
    opciones.compania || leerAlmacen(CLAVES_ALMACENAMIENTO.COMPANIA)
  );
  const claveDestino = obtenerClaveAlmacenamientoApiKey({
    proveedor,
    compania,
  });

  return eliminarAlmacen(claveDestino);
}

/**
 * Devuelve un resumen booleano (sin exponer secretos) de qué proveedores y
 * compañías tienen una clave guardada localmente en este dispositivo.
 */
export function obtenerResumenClavesGuardadas() {
  migrarClaveLegacySiExiste();

  const gemini = Boolean(leerClaveLocalParaProveedor(PROVEEDORES_IA.GEMINI));
  const gratis = Boolean(leerClaveLocalParaProveedor(PROVEEDORES_IA.GRATIS));
  const otra = {};
  let algunaOtra = false;

  for (const idCompania of Object.keys(COMPANIAS_OTRA)) {
    const tiene = Boolean(
      leerClaveLocalParaProveedor(PROVEEDORES_IA.OTRA, idCompania)
    );
    otra[idCompania] = tiene;
    if (tiene) algunaOtra = true;
  }

  return {
    gemini,
    gratis,
    otra,
    algunaOtra,
  };
}

/**
 * Devuelve la configuración de IA sin exponer la clave.
 * Permite consultar el estado de clave de un proveedor/compañía concretos.
 *
 * @param {{ proveedor?: string, compania?: string }} filtros
 * @returns {{
 *   proveedor: string,
 *   compania: string,
 *   modelo: string,
 *   tieneApiKey: boolean,
 *   origenClave: 'entorno' | 'local' | 'ninguna'
 * }}
 */
export function obtenerConfiguracionIA(filtros = {}) {
  const proveedorCrudo =
    filtros.proveedor ||
    leerAlmacen(CLAVES_ALMACENAMIENTO.PROVEEDOR) ||
    leerEntorno('VITE_AI_PROVIDER');
  const proveedor = normalizarProveedor(proveedorCrudo);
  const modeloCrudo =
    leerAlmacen(CLAVES_ALMACENAMIENTO.MODELO) || leerEntorno('VITE_AI_MODEL');
  const companiaAlmacenada =
    filtros.compania || leerAlmacen(CLAVES_ALMACENAMIENTO.COMPANIA);
  const compania = normalizarCompania(
    companiaAlmacenada || deducirCompaniaPorModelo(modeloCrudo)
  );
  const modelo = normalizarModelo(proveedor, modeloCrudo, compania);

  const claveEntorno = leerEntorno('VITE_API_KEY');
  const claveLocal = leerClaveLocalParaProveedor(proveedor, compania);

  return {
    proveedor,
    compania,
    modelo,
    tieneApiKey: Boolean(claveEntorno || claveLocal),
    origenClave: claveEntorno ? 'entorno' : claveLocal ? 'local' : 'ninguna',
  };
}

/**
 * Guarda el proveedor, compañía (si aplica) y modelo elegidos por el usuario.
 *
 * @param {{ proveedor?: string, compania?: string, modelo?: string }} configuracion
 * @returns {{ ok: boolean, configuracion?: object, error?: string }}
 */
export function guardarConfiguracionIA({ proveedor, compania, modelo } = {}) {
  const proveedorFinal = normalizarProveedor(proveedor);
  const companiaFinal = normalizarCompania(compania);
  const modeloFinal = normalizarModelo(proveedorFinal, modelo, companiaFinal);

  if (!esNavegador()) {
    return { ok: false, error: 'El almacenamiento local no está disponible.' };
  }

  const resultadoProveedor = escribirAlmacen(
    CLAVES_ALMACENAMIENTO.PROVEEDOR,
    proveedorFinal
  );
  if (!resultadoProveedor.ok) {
    return {
      ok: false,
      error: resultadoProveedor.error || 'No se pudo guardar la configuración de IA.',
    };
  }

  const resultadoCompania = escribirAlmacen(
    CLAVES_ALMACENAMIENTO.COMPANIA,
    companiaFinal
  );
  if (!resultadoCompania.ok) {
    return {
      ok: false,
      error: resultadoCompania.error || 'No se pudo guardar la configuración de IA.',
    };
  }

  const resultadoModelo = escribirAlmacen(CLAVES_ALMACENAMIENTO.MODELO, modeloFinal);

  if (!resultadoModelo.ok) {
    return {
      ok: false,
      error: resultadoModelo.error || 'No se pudo guardar la configuración de IA.',
    };
  }

  return {
    ok: true,
    configuracion: {
      proveedor: proveedorFinal,
      compania: companiaFinal,
      modelo: modeloFinal,
    },
  };
}

/**
 * Prompt de sistema completo, incluyendo el contrato JSON.
 *
 * @returns {string}
 */
export function construirPromptSistema() {
  return `${SYSTEM_PROMPT}\n\n${ESQUEMA_RESPUESTA}`;
}

function construirMensajeUsuario(nota) {
  const contexto = String(nota || '').trim().slice(0, 600);

  if (!contexto) {
    return 'Analiza la comida de la fotografía y estima sus valores nutricionales.';
  }

  return `Analiza la comida de la fotografía. Contexto aportado por el usuario (tiene prioridad absoluta): ${contexto}`;
}

function extraerImagen(imagen) {
  const dataUrl =
    typeof imagen === 'string' ? imagen : imagen && typeof imagen.dataUrl === 'string'
      ? imagen.dataUrl
      : '';

  if (!dataUrl) return null;

  const coincidencia =
    /^data:(image\/[a-zA-Z0-9.+-]+);base64,([A-Za-z0-9+/=\s]+)$/.exec(dataUrl.trim());

  if (!coincidencia) return null;

  const tipoMime =
    coincidencia[1].toLowerCase() === 'image/jpg'
      ? 'image/jpeg'
      : coincidencia[1].toLowerCase();
  const base64 = coincidencia[2].replace(/\s/g, '');

  if (!base64) return null;

  return {
    dataUrl: `data:${tipoMime};base64,${base64}`,
    base64,
    tipoMime,
  };
}

/**
 * Elimina bloques Markdown y texto alrededor del objeto JSON.
 *
 * @param {string} texto
 * @returns {string}
 */
export function limpiarRespuestaIA(texto) {
  let limpio = String(texto || '')
    .replace(/^\uFEFF/, '')
    .trim();

  if (!limpio) return '';

  const bloque = limpio.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (bloque && bloque[1]) {
    limpio = bloque[1].trim();
  } else {
    limpio = limpio
      .replace(/^```(?:json)?\s*/i, '')
      .replace(/\s*```$/i, '')
      .trim();
  }

  const inicio = limpio.indexOf('{');
  const fin = limpio.lastIndexOf('}');

  if (inicio >= 0 && fin > inicio) {
    limpio = limpio.slice(inicio, fin + 1).trim();
  }

  return limpio;
}

function aNumeroNoNegativo(valor) {
  if (typeof valor === 'number') {
    return Number.isFinite(valor) ? Math.max(0, valor) : 0;
  }

  if (typeof valor === 'string') {
    const numero = Number.parseFloat(valor.replace(',', '.').replace(/[^\d.-]/g, ''));
    return Number.isFinite(numero) ? Math.max(0, numero) : 0;
  }

  return 0;
}

function normalizarConfianza(valor) {
  const confianza = String(valor || '').trim().toLowerCase();
  const equivalencias = {
    high: 'high',
    alta: 'high',
    medium: 'medium',
    media: 'medium',
    low: 'low',
    baja: 'low',
  };

  return CONFIANZAS_VALIDAS.has(equivalencias[confianza])
    ? equivalencias[confianza]
    : 'medium';
}

/**
 * Interpreta y normaliza el JSON devuelto por el modelo, resolviendo cada
 * ingrediente contra el catálogo local BEDCA/USDA para calcular en cliente
 * las calorías y macronutrientes finales del plato.
 *
 * @param {string} texto
 * @returns {{
 *   dish_name: string,
 *   ingredients: Array<object>,
 *   estimated_calories: number,
 *   protein_g: number,
 *   carbs_g: number,
 *   fat_g: number,
 *   coincidencias_bd: number,
 *   pendientes_revision: number,
 *   confidence: string,
 *   notes: string
 * }}
 */
export function normalizarRespuestaIA(texto) {
  const limpio = limpiarRespuestaIA(texto);

  if (!limpio) {
    throw new Error('La respuesta de la IA está vacía.');
  }

  let crudo;

  try {
    crudo = JSON.parse(limpio);
  } catch {
    throw new Error('La respuesta de la IA no contiene un JSON válido.');
  }

  if (Array.isArray(crudo) && crudo.length === 1 && crudo[0] && typeof crudo[0] === 'object') {
    crudo = crudo[0];
  }

  if (!crudo || typeof crudo !== 'object' || Array.isArray(crudo)) {
    throw new Error('La respuesta de la IA no tiene la estructura esperada.');
  }

  const nombre = String(crudo.dish_name || crudo.nombre || 'Comida sin identificar')
    .trim()
    .slice(0, 160);

  const ingredientesCrudos = Array.isArray(crudo.ingredients)
    ? crudo.ingredients
    : Array.isArray(crudo.ingredientes)
      ? crudo.ingredientes
      : null;

  if (ingredientesCrudos && ingredientesCrudos.length > 0) {
    const { ingredientes, totales } = resolverIngredientesDesdeBD(ingredientesCrudos);

    return {
      dish_name: nombre || 'Comida sin identificar',
      ingredients: ingredientes,
      estimated_calories: totales.calorias,
      protein_g: totales.proteinas,
      carbs_g: totales.carbohidratos,
      fat_g: totales.grasas,
      coincidencias_bd: totales.coincidenciasBD,
      pendientes_revision: totales.pendientesRevision,
      confidence: normalizarConfianza(crudo.confidence ?? crudo.confianza),
      notes: String(crudo.notes || crudo.notas || '')
        .trim()
        .slice(0, 500),
    };
  }

  // Respaldo si el modelo devolviese únicamente valores agregados sin desglose.
  const caloriasCrudas = crudo.estimated_calories ?? crudo.calorias;

  if (caloriasCrudas === undefined || caloriasCrudas === null) {
    throw new Error('La respuesta de la IA no contiene ingredientes ni calorías estimadas.');
  }

  return {
    dish_name: nombre || 'Comida sin identificar',
    ingredients: [],
    estimated_calories: Math.round(aNumeroNoNegativo(caloriasCrudas)),
    protein_g:
      Math.round(aNumeroNoNegativo(crudo.protein_g ?? crudo.proteinas) * 10) / 10,
    carbs_g: Math.round(aNumeroNoNegativo(crudo.carbs_g ?? crudo.carbohidratos) * 10) / 10,
    fat_g: Math.round(aNumeroNoNegativo(crudo.fat_g ?? crudo.grasas) * 10) / 10,
    coincidencias_bd: 0,
    pendientes_revision: 0,
    confidence: normalizarConfianza(crudo.confidence ?? crudo.confianza),
    notes: String(crudo.notes || crudo.notas || '')
      .trim()
      .slice(0, 500),
  };
}

function extraerTextoRespuesta(respuestaJson, proveedor, compania = 'gpt') {
  if (proveedor === PROVEEDORES_IA.GEMINI) {
    const partes = respuestaJson?.candidates?.[0]?.content?.parts;
    if (!Array.isArray(partes)) return '';

    // En modelos con razonamiento (thinking), ignoramos las partes internas de
    // pensamiento para no contaminar ni truncar el JSON final.
    const partesFinales = partes.filter((parte) => !parte?.thought);
    const origen = partesFinales.length > 0 ? partesFinales : partes;

    return origen
      .map((parte) => (typeof parte?.text === 'string' ? parte.text : ''))
      .filter(Boolean)
      .join('\n')
      .trim();
  }

  if (proveedor === PROVEEDORES_IA.OTRA && compania === 'claude') {
    const bloques = respuestaJson?.content;
    if (!Array.isArray(bloques)) return '';

    return bloques
      .map((bloque) => (typeof bloque?.text === 'string' ? bloque.text : ''))
      .filter(Boolean)
      .join('\n')
      .trim();
  }

  const contenido = respuestaJson?.choices?.[0]?.message?.content;

  if (typeof contenido === 'string') return contenido.trim();

  if (Array.isArray(contenido)) {
    return contenido
      .map((parte) =>
        typeof parte === 'string' ? parte : typeof parte?.text === 'string' ? parte.text : ''
      )
      .filter(Boolean)
      .join('\n')
      .trim();
  }

  return '';
}

async function llamarOpenAICompatible({
  endpoint,
  clave,
  modelo,
  imagen,
  nota,
  senal,
  usarJsonEstricto = true,
  esOpenRouter = false,
}) {
  const headers = {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${clave}`,
  };

  if (esOpenRouter) {
    headers['X-Title'] = 'Nutrevo';
    if (typeof window !== 'undefined' && window.location?.origin) {
      headers['HTTP-Referer'] = window.location.origin;
    }
  }

  const cuerpo = {
    model: modelo,
    temperature: 0.2,
    max_tokens: 1200,
    messages: [
      {
        role: 'system',
        content: construirPromptSistema(),
      },
      {
        role: 'user',
        content: [
          {
            type: 'text',
            text: construirMensajeUsuario(nota),
          },
          {
            type: 'image_url',
            image_url: { url: imagen.dataUrl },
          },
        ],
      },
    ],
  };

  if (usarJsonEstricto) {
    cuerpo.response_format = { type: 'json_object' };
  }

  return fetch(endpoint, {
    method: 'POST',
    headers,
    body: JSON.stringify(cuerpo),
    signal: senal,
  });
}

async function llamarAnthropic({ endpoint, clave, modelo, imagen, nota, senal }) {
  return fetch(endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': clave,
      'anthropic-version': '2023-06-01',
      'anthropic-dangerous-direct-browser-access': 'true',
    },
    body: JSON.stringify({
      model: modelo,
      max_tokens: 1200,
      temperature: 0.2,
      system: construirPromptSistema(),
      messages: [
        {
          role: 'user',
          content: [
            {
              type: 'image',
              source: {
                type: 'base64',
                media_type: imagen.tipoMime,
                data: imagen.base64,
              },
            },
            {
              type: 'text',
              text: construirMensajeUsuario(nota),
            },
          ],
        },
      ],
    }),
    signal: senal,
  });
}

async function llamarGemini({ clave, modelo, imagen, nota, senal }) {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    modelo
  )}:generateContent`;

  return fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-goog-api-key': clave,
    },
    body: JSON.stringify({
      systemInstruction: {
        parts: [{ text: construirPromptSistema() }],
      },
      contents: [
        {
          role: 'user',
          parts: [
            { text: construirMensajeUsuario(nota) },
            {
              inlineData: {
                mimeType: imagen.tipoMime,
                data: imagen.base64,
              },
            },
          ],
        },
      ],
      generationConfig: {
        temperature: 0.2,
        maxOutputTokens: 4096,
        responseMimeType: 'application/json',
        responseSchema: {
          type: 'OBJECT',
          properties: {
            dish_name: { type: 'STRING' },
            ingredients: {
              type: 'ARRAY',
              items: {
                type: 'OBJECT',
                properties: {
                  name: { type: 'STRING' },
                  grams: { type: 'NUMBER' },
                  source_hint: { type: 'STRING' },
                  notes: { type: 'STRING' },
                },
                required: ['name', 'grams'],
              },
            },
            confidence: { type: 'STRING' },
            notes: { type: 'STRING' },
          },
          required: ['dish_name', 'ingredients', 'confidence', 'notes'],
        },
      },
    }),
    signal: senal,
  });
}

function codigoErrorHttp(estado) {
  if (estado === 401 || estado === 403) return 'CLAVE_INVALIDA';
  if (estado === 429) return 'LIMITE_SOLICITUDES';
  if (estado === 413) return 'IMAGEN_DEMASIADO_GRANDE';
  if (estado >= 500) return 'SERVICIO_NO_DISPONIBLE';
  return 'ERROR_API';
}

function mensajeErrorHttp(estado) {
  if (estado === 401 || estado === 403) {
    return 'La clave de API no es válida o no tiene permisos para este modelo.';
  }

  if (estado === 429) {
    return 'Se alcanzó el límite de solicitudes del servicio de IA. Espera un momento e inténtalo de nuevo.';
  }

  if (estado === 413) {
    return 'La imagen es demasiado grande para el servicio de IA. Prueba con otra foto.';
  }

  if (estado >= 500) {
    return 'El servicio de IA no está disponible en este momento. Inténtalo más tarde.';
  }

  return 'No se pudo completar el análisis de la imagen. Inténtalo de nuevo.';
}

function crearFallo(error, codigo, extra = {}) {
  return {
    ok: false,
    datos: null,
    error,
    codigo,
    permiteEntradaManual: true,
    ...extra,
  };
}

/**
 * Analiza una fotografía de comida.
 *
 * Nunca lanza una excepción por fallos esperados: devuelve un objeto con
 * ok: false y permiteEntradaManual: true para que la UI ofrezca el formulario.
 *
 * @param {{
 *   imagen: string | { dataUrl: string },
 *   nota?: string,
 *   proveedor?: string,
 *   modelo?: string,
 *   apiKey?: string,
 *   senal?: AbortSignal,
 *   timeoutMs?: number
 * }} opciones
 * @returns {Promise<{
 *   ok: boolean,
 *   datos: object|null,
 *   error?: string,
 *   codigo?: string,
 *   permiteEntradaManual?: boolean,
 *   proveedor?: string,
 *   modelo?: string
 * }>}
 */
export async function analizarComida({
  imagen,
  nota = '',
  proveedor,
  compania,
  modelo,
  apiKey,
  senal,
  timeoutMs = TIMEOUT_PREDETERMINADO_MS,
} = {}) {
  const imagenNormalizada = extraerImagen(imagen);

  if (!imagenNormalizada) {
    return crearFallo(
      'La imagen no es válida. Vuelve a tomar la foto o elige otra desde la galería.',
      'IMAGEN_INVALIDA'
    );
  }

  const configuracion = obtenerConfiguracionIA();
  const proveedorFinal = normalizarProveedor(proveedor || configuracion.proveedor);
  const companiaFinal = normalizarCompania(compania || configuracion.compania);
  const modeloFinal = normalizarModelo(
    proveedorFinal,
    modelo ||
      (proveedorFinal === configuracion.proveedor ? configuracion.modelo : ''),
    companiaFinal
  );
  const clave = String(
    apiKey ||
      obtenerApiKey({
        proveedor: proveedorFinal,
        compania: companiaFinal,
      })
  ).trim();

  if (!clave) {
    return crearFallo(
      proveedorFinal === PROVEEDORES_IA.GRATIS
        ? 'Falta tu clave gratuita de OpenRouter (sk-or-v1-...) para usar la opción Gratis. Añádela en Perfil o introduce los datos manualmente.'
        : 'No hay una clave de API configurada para este proveedor. Añádela en Perfil o define VITE_API_KEY.',
      'SIN_CLAVE_API'
    );
  }

  if (proveedorFinal === PROVEEDORES_IA.GRATIS) {
    if (clave.startsWith('AIza')) {
      return crearFallo(
        'La clave guardada parece de Google Gemini (AIza...). Para la opción Gratis necesitas una clave gratuita de OpenRouter (sk-or-v1-...).',
        'CLAVE_INCOMPATIBLE'
      );
    }
    if (clave.startsWith('sk-') && !clave.startsWith('sk-or-')) {
      return crearFallo(
        'Para la opción Gratis debes usar una clave de OpenRouter (empieza por sk-or-v1-...), no una clave directa de otro proveedor.',
        'CLAVE_INCOMPATIBLE'
      );
    }
  } else if (
    proveedorFinal === PROVEEDORES_IA.GEMINI &&
    clave.startsWith('sk-or-')
  ) {
    return crearFallo(
      'Has seleccionado Gemini pero la clave introducida es de OpenRouter (sk-or-...). Cambia a Gratis o introduce tu clave AIza... de Gemini.',
      'CLAVE_INCOMPATIBLE'
    );
  }

  if (typeof fetch !== 'function') {
    return crearFallo(
      'Este navegador no puede conectarse al servicio de IA. Introduce los datos manualmente.',
      'NAVEGADOR_NO_COMPATIBLE'
    );
  }

  const controlador = new AbortController();
  const duracion = Math.min(Math.max(Number(timeoutMs) || TIMEOUT_PREDETERMINADO_MS, 5000), 120000);
  const temporizador = globalThis.setTimeout(() => controlador.abort(), duracion);
  const abortarExterno = () => controlador.abort();

  if (senal) {
    if (senal.aborted) controlador.abort();
    else senal.addEventListener('abort', abortarExterno, { once: true });
  }

  try {
    let respuesta;

    if (proveedorFinal === PROVEEDORES_IA.GEMINI) {
      respuesta = await llamarGemini({
        clave,
        modelo: modeloFinal,
        imagen: imagenNormalizada,
        nota,
        senal: controlador.signal,
      });
    } else if (proveedorFinal === PROVEEDORES_IA.GRATIS) {
      respuesta = await llamarOpenAICompatible({
        endpoint: MODELO_GRATIS_PRINCIPAL.endpoint,
        clave,
        modelo: modeloFinal,
        imagen: imagenNormalizada,
        nota,
        senal: controlador.signal,
        usarJsonEstricto: false,
        esOpenRouter: true,
      });
    } else {
      const infoCompania = COMPANIAS_OTRA[companiaFinal] || COMPANIAS_OTRA.gpt;

      if (infoCompania.protocolo === 'anthropic') {
        respuesta = await llamarAnthropic({
          endpoint: infoCompania.endpoint,
          clave,
          modelo: modeloFinal,
          imagen: imagenNormalizada,
          nota,
          senal: controlador.signal,
        });
      } else {
        respuesta = await llamarOpenAICompatible({
          endpoint: infoCompania.endpoint,
          clave,
          modelo: modeloFinal,
          imagen: imagenNormalizada,
          nota,
          senal: controlador.signal,
          usarJsonEstricto: companiaFinal === 'gpt' || companiaFinal === 'grok',
          esOpenRouter: infoCompania.endpoint.includes('openrouter.ai'),
        });
      }
    }

    if (!respuesta.ok) {
      let detalleError = '';
      try {
        const errorJson = await respuesta.json();
        detalleError = String(
          errorJson?.error?.message || errorJson?.message || ''
        ).toLowerCase();
      } catch {
        // Ignora errores al leer el cuerpo de error.
      }

      if (
        (respuesta.status === 400 ||
          respuesta.status === 404 ||
          respuesta.status === 422) &&
        (detalleError.includes('image') ||
          detalleError.includes('vision') ||
          detalleError.includes('multimodal') ||
          detalleError.includes('no endpoints found') ||
          proveedorFinal === PROVEEDORES_IA.GRATIS)
      ) {
        return crearFallo(
          proveedorFinal === PROVEEDORES_IA.GRATIS
            ? 'No hay ningún modelo gratuito con visión disponible en OpenRouter ahora mismo o tu clave no admite esta petición. Prueba de nuevo en un minuto, cambia a Gemini o introduce los datos manualmente.'
            : 'Este modelo no admite análisis de imágenes o no está disponible con tu clave. Prueba otro modelo o introduce los datos manualmente.',
          'VISION_NO_SOPORTADA',
          { estadoHttp: respuesta.status }
        );
      }

      if (respuesta.status === 402) {
        return crearFallo(
          proveedorFinal === PROVEEDORES_IA.GEMINI
            ? 'Tu cuenta de Gemini requiere añadir crédito o facturación activa (mínimo 5 € en Google AI Studio / Cloud Billing).'
            : 'Tu cuenta en este proveedor no tiene crédito suficiente para procesar la petición.',
          'SIN_CREDITO',
          { estadoHttp: respuesta.status }
        );
      }

      return crearFallo(
        mensajeErrorHttp(respuesta.status),
        codigoErrorHttp(respuesta.status),
        { estadoHttp: respuesta.status }
      );
    }

    let json;

    try {
      json = await respuesta.json();
    } catch {
      return crearFallo(
        'El servicio de IA devolvió una respuesta ilegible. Puedes introducir los datos manualmente.',
        'RESPUESTA_ILEGIBLE'
      );
    }

    const texto = extraerTextoRespuesta(json, proveedorFinal, companiaFinal);

    if (!texto) {
      return crearFallo(
        'La IA no devolvió una estimación para esta imagen. Introduce los datos manualmente.',
        'RESPUESTA_VACIA'
      );
    }

    let datos;

    try {
      datos = normalizarRespuestaIA(texto);
    } catch (errorFormato) {
      const razonFin = json?.candidates?.[0]?.finishReason;
      console.warn('No se pudo interpretar la respuesta JSON de la IA.', {
        proveedor: proveedorFinal,
        modelo: modeloFinal,
        razonFin,
        motivo: errorFormato?.message,
      });

      if (razonFin === 'MAX_TOKENS') {
        return crearFallo(
          'La respuesta de la IA se cortó antes de completarse. Inténtalo de nuevo o introduce los datos manualmente.',
          'FORMATO_INVALIDO'
        );
      }

      return crearFallo(
        'La IA devolvió un formato que no se pudo interpretar. Puedes introducir los datos manualmente.',
        'FORMATO_INVALIDO'
      );
    }

    return {
      ok: true,
      datos,
      proveedor: proveedorFinal,
      modelo: modeloFinal,
    };
  } catch (error) {
    if (error?.name === 'AbortError') {
      if (senal?.aborted) {
        return crearFallo('El análisis fue cancelado.', 'CANCELADO');
      }

      return crearFallo(
        'El análisis tardó demasiado. Inténtalo de nuevo o introduce los datos manualmente.',
        'TIEMPO_AGOTADO'
      );
    }

    return crearFallo(
      'No se pudo conectar con el servicio de IA. Revisa tu conexión e inténtalo de nuevo.',
      'ERROR_RED'
    );
  } finally {
    globalThis.clearTimeout(temporizador);
    senal?.removeEventListener?.('abort', abortarExterno);
  }
}

export default analizarComida;
