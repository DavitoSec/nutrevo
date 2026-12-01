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
  { id: 'gemini-3.5-flash-lite', etiqueta: 'gemini-3.5-flash-lite (Más rápido)' },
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
  endpointModelos: 'https://openrouter.ai/api/v1/models',
  requiereApiKey: true,
});

export const MODELOS_GRATIS_VISION_PREFERIDOS = Object.freeze([
  'google/gemma-4-26b-a4b-it:free',
  'google/gemma-4-31b-it:free',
  'nvidia/nemotron-3.5-super-vl:free',
  'nvidia/nemotron-3-nano-omni-30b-a3b-reasoning:free',
  'particle-ai/particle-1:free',
]);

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

const SYSTEM_PROMPT = `Eres un nutricionista experto especializado en cocina española y mediterránea. Analiza la fotografía del plato junto con el texto contextual del usuario (si se proporciona) para identificar sus ingredientes visibles y estimar su peso en gramos (en estado listo para consumir salvo que la nota indique en crudo). No calcules calorías ni macronutrientes finales: la aplicación los calculará con la base BEDCA/USDA.

Reglas de análisis:

1. Identifica todos los ingredientes visibles y su peso aproximado en gramos.
2. Incluye grasas de cocinado, aceites o salsas implícitas (por ejemplo "Aceite de oliva virgen extra") si el plato presenta brillo, fritura o aliño.
3. Si el usuario aporta una nota con pesos, cocción o ingredientes específicos, dale prioridad absoluta.
4. Usa nombres claros y genéricos en español para cada ingrediente (ej. "Pechuga de pollo a la plancha", "Arroz blanco cocido", "Aceite de oliva virgen extra").
5. Responde ÚNICAMENTE con un objeto JSON válido, sin Markdown, sin etiquetas <think> ni texto adicional.`;

const ESQUEMA_RESPUESTA = `Formato JSON exacto:
{
  "dish_name": "Pechuga de pollo a la plancha con arroz blanco y brócoli",
  "ingredients": [
    { "name": "Pechuga de pollo a la plancha", "grams": 150 },
    { "name": "Arroz blanco cocido", "grams": 150 },
    { "name": "Aceite de oliva virgen extra", "grams": 10 }
  ],
  "confidence": "high",
  "notes": "Suposiciones relevantes de cocción o aceites"
}

"confidence" solo puede ser "high", "medium" o "low". "grams" debe ser un número mayor o igual que cero. No añadas texto fuera del objeto JSON.`;

const TIMEOUT_PREDETERMINADO_MS = 90000;
const TIMEOUT_INTENTO_GRATIS_MS = 32000;
const TIMEOUT_CATALOGO_OPENROUTER_MS = 3500;
const TTL_CACHE_MODELOS_GRATIS_MS = 30 * 60 * 1000;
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

function eliminarBloquesRazonamiento(texto) {
  let limpio = String(texto || '')
    .replace(/<think\b[^>]*>[\s\S]*?<\/think>/gi, '\n')
    .replace(/<reasoning\b[^>]*>[\s\S]*?<\/reasoning>/gi, '\n')
    .replace(/<thought\b[^>]*>[\s\S]*?<\/thought>/gi, '\n');

  // Si un modelo emitió cierre sin apertura al principio, descartamos el pensamiento previo.
  const cierres = [
    limpio.toLowerCase().lastIndexOf('</think>'),
    limpio.toLowerCase().lastIndexOf('</reasoning>'),
    limpio.toLowerCase().lastIndexOf('</thought>'),
  ];
  const ultimoCierre = Math.max(...cierres);
  if (ultimoCierre >= 0) {
    const finTag = limpio.indexOf('>', ultimoCierre);
    if (finTag >= 0) {
      limpio = limpio.slice(finTag + 1);
    }
  }

  return limpio.trim();
}

function extraerObjetosBalanceados(texto) {
  const fuente = String(texto || '');
  const encontrados = [];
  let enCadena = false;
  let escape = false;
  let profundidad = 0;
  let inicio = -1;
  let primerInicio = -1;

  for (let i = 0; i < fuente.length; i += 1) {
    const ch = fuente[i];

    if (escape) {
      escape = false;
      continue;
    }

    if (enCadena) {
      if (ch === '\\') escape = true;
      else if (ch === '"') enCadena = false;
      continue;
    }

    if (ch === '"') {
      enCadena = true;
      continue;
    }

    if (ch === '{') {
      if (profundidad === 0) {
        inicio = i;
        if (primerInicio < 0) primerInicio = i;
      }
      profundidad += 1;
    } else if (ch === '}' && profundidad > 0) {
      profundidad -= 1;
      if (profundidad === 0 && inicio >= 0) {
        encontrados.push(fuente.slice(inicio, i + 1));
        inicio = -1;
      }
    }
  }

  // Si quedó un objeto sin cerrar (respuesta truncada), lo incluimos al final como respaldo.
  if (profundidad > 0 && inicio >= 0) {
    encontrados.push(fuente.slice(inicio));
  } else if (encontrados.length === 0 && primerInicio >= 0) {
    encontrados.push(fuente.slice(primerInicio));
  }

  return encontrados;
}

function eliminarComentariosYComasFinales(texto) {
  const fuente = String(texto || '').replace(/\u00A0/g, ' ');
  let salida = '';
  let enCadena = false;
  let escape = false;

  for (let i = 0; i < fuente.length; i += 1) {
    const ch = fuente[i];
    const sig = fuente[i + 1];

    if (escape) {
      salida += ch;
      escape = false;
      continue;
    }

    if (enCadena) {
      if (ch === '\\') escape = true;
      else if (ch === '"') enCadena = false;
      salida += ch;
      continue;
    }

    if (ch === '"') {
      enCadena = true;
      salida += ch;
      continue;
    }

    // Comentario de línea //
    if (ch === '/' && sig === '/') {
      while (i < fuente.length && fuente[i] !== '\n') i += 1;
      salida += '\n';
      continue;
    }

    // Comentario de bloque /* ... */
    if (ch === '/' && sig === '*') {
      i += 2;
      while (i < fuente.length && !(fuente[i] === '*' && fuente[i + 1] === '/')) {
        i += 1;
      }
      i += 1;
      continue;
    }

    // Comas finales antes de } o ]
    if (ch === ',') {
      let j = i + 1;
      while (j < fuente.length && /\s/.test(fuente[j])) j += 1;
      if (fuente[j] === '}' || fuente[j] === ']') {
        continue;
      }
    }

    salida += ch;
  }

  return salida;
}

function intentarCerrarJsonTruncado(texto) {
  const fuente = String(texto || '').trim();
  if (!fuente.startsWith('{')) return null;

  // Buscamos los últimos cierres de objeto '}' completos para descartar un último elemento cortado.
  const posiciones = [];
  let enCadena = false;
  let escape = false;

  for (let i = 0; i < fuente.length; i += 1) {
    const ch = fuente[i];
    if (escape) {
      escape = false;
      continue;
    }
    if (enCadena) {
      if (ch === '\\') escape = true;
      else if (ch === '"') enCadena = false;
      continue;
    }
    if (ch === '"') {
      enCadena = true;
      continue;
    }
    if (ch === '}' || ch === ']') {
      posiciones.push(i);
    }
  }

  for (let idx = posiciones.length - 1; idx >= 0; idx -= 1) {
    const prefijo = fuente
      .slice(0, posiciones[idx] + 1)
      .replace(/,\s*$/, '');
    const pila = [];
    let cad = false;
    let esc = false;

    for (let i = 0; i < prefijo.length; i += 1) {
      const ch = prefijo[i];
      if (esc) {
        esc = false;
        continue;
      }
      if (cad) {
        if (ch === '\\') esc = true;
        else if (ch === '"') cad = false;
        continue;
      }
      if (ch === '"') {
        cad = true;
      } else if (ch === '{') {
        pila.push('}');
      } else if (ch === '[') {
        pila.push(']');
      } else if ((ch === '}' || ch === ']') && pila.length > 0) {
        pila.pop();
      }
    }

    if (cad) continue;

    const candidato = prefijo + pila.reverse().join('');
    try {
      const parsed = JSON.parse(eliminarComentariosYComasFinales(candidato));
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        const tieneDatos =
          (Array.isArray(parsed.ingredients) && parsed.ingredients.length > 0) ||
          (Array.isArray(parsed.ingredientes) && parsed.ingredientes.length > 0) ||
          parsed.estimated_calories !== undefined ||
          parsed.calorias !== undefined;
        if (tieneDatos) return parsed;
      }
    } catch {
      // Probamos el corte anterior.
    }
  }

  return null;
}

function intentarParsearObjetoJson(candidato) {
  const base = String(candidato || '').trim();
  if (!base) return null;

  const variantes = [
    base,
    eliminarComentariosYComasFinales(base),
    eliminarComentariosYComasFinales(base.replace(/[\u201C\u201D]/g, '"')),
  ];

  for (const texto of variantes) {
    try {
      let parsed = JSON.parse(texto);
      if (Array.isArray(parsed) && parsed.length === 1 && parsed[0] && typeof parsed[0] === 'object') {
        parsed = parsed[0];
      }
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        return parsed;
      }
    } catch {
      // Continuamos con la siguiente variante de saneamiento.
    }
  }

  return intentarCerrarJsonTruncado(variantes[1]);
}

function recopilarCandidatosJson(texto) {
  const sinRazonamiento = eliminarBloquesRazonamiento(
    String(texto || '').replace(/^\uFEFF/, '').trim()
  );
  if (!sinRazonamiento) return [];

  const vistos = new Set();
  const candidatos = [];
  const agregar = (valor) => {
    const limpio = String(valor || '').trim();
    if (!limpio || vistos.has(limpio)) return;
    vistos.add(limpio);
    candidatos.push(limpio);
  };

  // 1. Bloques Markdown explícitos (```json ... ``` o ``` ... ```)
  const regexBloques = /```(?:json)?\s*([\s\S]*?)```/gi;
  let coincidencia;
  while ((coincidencia = regexBloques.exec(sinRazonamiento)) !== null) {
    const contenidoBloque = coincidencia[1].trim();
    for (const obj of extraerObjetosBalanceados(contenidoBloque)) {
      agregar(obj);
    }
    agregar(contenidoBloque);
  }

  // 2. Objetos JSON balanceados fuera o con cercas sin cerrar
  const sinCercas = sinRazonamiento
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();

  for (const obj of extraerObjetosBalanceados(sinCercas)) {
    agregar(obj);
  }

  // Priorizamos candidatos que parezcan contener los campos del esquema nutricional.
  return candidatos.sort((a, b) => {
    const peso = (txt) => {
      let score = 0;
      if (/"(?:dish_name|dishName|nombre|plato)"/i.test(txt)) score += 2;
      if (/"(?:ingredients|ingredientes|items|alimentos|estimated_calories|calorias)"/i.test(txt)) {
        score += 3;
      }
      return score;
    };
    return peso(b) - peso(a);
  });
}

/**
 * Elimina bloques de razonamiento (<think>), Markdown y texto alrededor del objeto JSON.
 *
 * @param {string} texto
 * @returns {string}
 */
export function limpiarRespuestaIA(texto) {
  const sinRazonamiento = eliminarBloquesRazonamiento(
    String(texto || '').replace(/^\uFEFF/, '').trim()
  );

  if (!sinRazonamiento) return '';

  const candidatos = recopilarCandidatosJson(sinRazonamiento);
  for (const candidato of candidatos) {
    if (intentarParsearObjetoJson(candidato)) {
      return candidato;
    }
  }

  if (candidatos.length > 0) {
    return candidatos[0];
  }

  return sinRazonamiento
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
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

function normalizarListaIngredientesCruda(crudo) {
  const lista = Array.isArray(crudo.ingredients)
    ? crudo.ingredients
    : Array.isArray(crudo.ingredientes)
      ? crudo.ingredientes
      : Array.isArray(crudo.items)
        ? crudo.items
        : Array.isArray(crudo.alimentos)
          ? crudo.alimentos
          : null;

  if (!lista) return null;

  return lista
    .map((item) => {
      if (typeof item === 'string') {
        const limpio = item.trim();
        if (!limpio) return null;

        const matchInicio = /^(\d+(?:[.,]\d+)?)\s*(?:g|gr|gramos?|ml)\s+(?:de\s+)?(.+)$/i.exec(
          limpio
        );
        if (matchInicio) {
          return {
            name: matchInicio[2].trim(),
            grams: aNumeroNoNegativo(matchInicio[1]),
          };
        }

        const matchFin = /^(.+?)\s*[-:(]\s*(\d+(?:[.,]\d+)?)\s*(?:g|gr|gramos?|ml)\)?$/i.exec(
          limpio
        );
        if (matchFin) {
          return {
            name: matchFin[1].trim(),
            grams: aNumeroNoNegativo(matchFin[2]),
          };
        }

        return { name: limpio, grams: 100 };
      }

      if (!item || typeof item !== 'object') return null;

      return {
        ...item,
        name:
          item.name ??
          item.nombre ??
          item.ingredient ??
          item.ingrediente ??
          item.item ??
          '',
        grams:
          item.grams ??
          item.gramos ??
          item.weight_g ??
          item.peso_g ??
          item.cantidad_g ??
          item.amount_g ??
          item.weight ??
          item.cantidad ??
          0,
      };
    })
    .filter((item) => item && String(item.name || '').trim());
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
  const entrada = String(texto || '').trim();
  if (!entrada) {
    throw new Error('La respuesta de la IA está vacía.');
  }

  let crudo = null;
  const candidatos = recopilarCandidatosJson(entrada);

  for (const candidato of candidatos) {
    crudo = intentarParsearObjetoJson(candidato);
    if (crudo) break;
  }

  if (!crudo) {
    const limpio = limpiarRespuestaIA(entrada);
    if (!limpio) {
      throw new Error('La respuesta de la IA está vacía.');
    }
    crudo = intentarParsearObjetoJson(limpio);
  }

  if (!crudo || typeof crudo !== 'object' || Array.isArray(crudo)) {
    throw new Error('La respuesta de la IA no contiene un JSON válido.');
  }

  const nombre = String(
    crudo.dish_name ||
      crudo.dishName ||
      crudo.nombre ||
      crudo.plato ||
      crudo.meal_name ||
      'Comida sin identificar'
  )
    .trim()
    .slice(0, 160);

  const ingredientesCrudos = normalizarListaIngredientesCruda(crudo);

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
  const caloriasCrudas =
    crudo.estimated_calories ?? crudo.calories ?? crudo.calorias ?? crudo.kcal;

  if (caloriasCrudas === undefined || caloriasCrudas === null) {
    throw new Error('La respuesta de la IA no contiene ingredientes ni calorías estimadas.');
  }

  return {
    dish_name: nombre || 'Comida sin identificar',
    ingredients: [],
    estimated_calories: Math.round(aNumeroNoNegativo(caloriasCrudas)),
    protein_g:
      Math.round(
        aNumeroNoNegativo(crudo.protein_g ?? crudo.protein ?? crudo.proteinas) * 10
      ) / 10,
    carbs_g:
      Math.round(
        aNumeroNoNegativo(crudo.carbs_g ?? crudo.carbs ?? crudo.carbohidratos) * 10
      ) / 10,
    fat_g:
      Math.round(
        aNumeroNoNegativo(crudo.fat_g ?? crudo.fat ?? crudo.grasas) * 10
      ) / 10,
    coincidencias_bd: 0,
    pendientes_revision: 0,
    confidence: normalizarConfianza(crudo.confidence ?? crudo.confianza),
    notes: String(crudo.notes || crudo.notas || '')
      .trim()
      .slice(0, 500),
  };
}

function extraerTextosRespuesta(respuestaJson, proveedor, compania = 'gpt') {
  if (proveedor === PROVEEDORES_IA.GEMINI) {
    const partes = respuestaJson?.candidates?.[0]?.content?.parts;
    if (!Array.isArray(partes)) return { primario: '', respaldo: '' };

    // En modelos con razonamiento (thinking), priorizamos las partes finales.
    const partesFinales = partes.filter((parte) => !parte?.thought);
    const origen = partesFinales.length > 0 ? partesFinales : partes;

    const primario = origen
      .map((parte) => (typeof parte?.text === 'string' ? parte.text : ''))
      .filter(Boolean)
      .join('\n')
      .trim();

    const respaldo =
      partesFinales.length < partes.length
        ? partes
            .map((parte) => (typeof parte?.text === 'string' ? parte.text : ''))
            .filter(Boolean)
            .join('\n')
            .trim()
        : '';

    return { primario, respaldo };
  }

  if (proveedor === PROVEEDORES_IA.OTRA && compania === 'claude') {
    const bloques = respuestaJson?.content;
    if (!Array.isArray(bloques)) return { primario: '', respaldo: '' };

    const primario = bloques
      .map((bloque) => (typeof bloque?.text === 'string' ? bloque.text : ''))
      .filter(Boolean)
      .join('\n')
      .trim();

    return { primario, respaldo: '' };
  }

  const mensaje = respuestaJson?.choices?.[0]?.message;
  const contenido = mensaje?.content;
  let primario = '';

  if (typeof contenido === 'string') {
    primario = contenido.trim();
  } else if (Array.isArray(contenido)) {
    primario = contenido
      .map((parte) =>
        typeof parte === 'string' ? parte : typeof parte?.text === 'string' ? parte.text : ''
      )
      .filter(Boolean)
      .join('\n')
      .trim();
  } else if (typeof respuestaJson?.choices?.[0]?.text === 'string') {
    primario = respuestaJson.choices[0].text.trim();
  }

  const razonamiento = [mensaje?.reasoning, mensaje?.reasoning_content]
    .filter((valor) => typeof valor === 'string' && valor.trim())
    .join('\n')
    .trim();

  return {
    primario: primario || razonamiento,
    respaldo: primario && razonamiento ? razonamiento : '',
  };
}

let cacheModelosGratis = {
  timestamp: 0,
  modelos: [...MODELOS_GRATIS_VISION_PREFERIDOS],
  soporteJson: new Set([
    'google/gemma-4-26b-a4b-it:free',
    'google/gemma-4-31b-it:free',
    'nvidia/nemotron-3.5-super-vl:free',
    'particle-ai/particle-1:free',
  ]),
};

function puntuarModeloGratisVision(modeloObj) {
  const id = String(modeloObj?.id || '');
  const idxPreferido = MODELOS_GRATIS_VISION_PREFERIDOS.indexOf(id);
  if (idxPreferido >= 0) return 1000 - idxPreferido * 10;

  let puntos = 100;
  const params = Array.isArray(modeloObj?.supported_parameters)
    ? modeloObj.supported_parameters
    : [];
  if (params.includes('response_format')) puntos += 50;
  if (params.includes('structured_outputs')) puntos += 30;

  const lower = id.toLowerCase();
  if (lower.includes('gemma')) puntos += 40;
  else if (lower.includes('qwen')) puntos += 35;
  else if (lower.includes('llama')) puntos += 30;
  else if (lower.includes('mistral')) puntos += 25;
  else if (lower.includes('nemotron')) puntos += 20;

  return puntos;
}

/**
 * Consulta la lista pública de modelos gratuitos con capacidad de visión de
 * OpenRouter (cacheada 30 minutos) para mantener actualizada la cascada gratis.
 *
 * @param {{ forzar?: boolean, senal?: AbortSignal }} opciones
 * @returns {Promise<{ modelos: string[], soporteJson: Set<string> }>}
 */
export async function descubrirModelosGratisVision({ forzar = false, senal } = {}) {
  const ahora = Date.now();
  if (
    !forzar &&
    cacheModelosGratis.timestamp > 0 &&
    ahora - cacheModelosGratis.timestamp < TTL_CACHE_MODELOS_GRATIS_MS
  ) {
    return {
      modelos: [...cacheModelosGratis.modelos],
      soporteJson: new Set(cacheModelosGratis.soporteJson),
    };
  }

  if (typeof fetch !== 'function' || senal?.aborted) {
    return {
      modelos: [...cacheModelosGratis.modelos],
      soporteJson: new Set(cacheModelosGratis.soporteJson),
    };
  }

  const controlador = new AbortController();
  const temporizador = globalThis.setTimeout(
    () => controlador.abort(),
    TIMEOUT_CATALOGO_OPENROUTER_MS
  );
  const abortar = () => controlador.abort();
  senal?.addEventListener?.('abort', abortar, { once: true });

  try {
    const respuesta = await fetch(MODELO_GRATIS_PRINCIPAL.endpointModelos, {
      method: 'GET',
      signal: controlador.signal,
    });

    if (!respuesta.ok) {
      return {
        modelos: [...cacheModelosGratis.modelos],
        soporteJson: new Set(cacheModelosGratis.soporteJson),
      };
    }

    const json = await respuesta.json();
    const lista = Array.isArray(json?.data) ? json.data : [];

    const filtrados = lista.filter((m) => {
      const id = String(m?.id || '');
      if (!id.endsWith(':free')) return false;
      const lower = id.toLowerCase();
      if (
        lower.includes('embed') ||
        lower.includes('rerank') ||
        lower.includes('decider')
      ) {
        return false;
      }
      const entradas = m?.architecture?.input_modalities;
      const salidas = m?.architecture?.output_modalities;
      return (
        Array.isArray(entradas) &&
        entradas.includes('image') &&
        Array.isArray(salidas) &&
        salidas.includes('text')
      );
    });

    if (filtrados.length > 0) {
      filtrados.sort((a, b) => puntuarModeloGratisVision(b) - puntuarModeloGratisVision(a));
      const ids = filtrados.map((m) => m.id);
      const soporteJson = new Set(cacheModelosGratis.soporteJson);

      for (const m of filtrados) {
        if (
          Array.isArray(m.supported_parameters) &&
          m.supported_parameters.includes('response_format')
        ) {
          soporteJson.add(m.id);
        }
      }

      cacheModelosGratis = {
        timestamp: ahora,
        modelos: ids,
        soporteJson,
      };
    }
  } catch {
    // Silencioso: usamos la lista priorizada local si falla la consulta de catálogo.
  } finally {
    globalThis.clearTimeout(temporizador);
    senal?.removeEventListener?.('abort', abortar);
  }

  return {
    modelos: [...cacheModelosGratis.modelos],
    soporteJson: new Set(cacheModelosGratis.soporteJson),
  };
}

/**
 * Precarga en segundo plano el catálogo gratuito de visión de OpenRouter.
 */
export function precargarModelosGratisVision() {
  descubrirModelosGratisVision().catch(() => {});
}

/**
 * Calcula la configuración de razonamiento (thinking) óptima para reducir la
 * latencia en Gemini 2.5 y 3.x sin degradar el reconocimiento visual.
 *
 * @param {string} modelo
 * @returns {object|null}
 */
export function construirThinkingConfigGemini(modelo) {
  const id = String(modelo || '').trim().toLowerCase();
  if (!id || id.includes('gemini-1.')) return null;

  if (id.includes('gemini-2.5')) {
    return id.includes('pro') ? { thinkingBudget: 128 } : { thinkingBudget: 0 };
  }

  if (id.includes('gemini-3')) {
    if (
      id.includes('lite') ||
      id.includes('gemini-3-flash') ||
      id.includes('gemini-3.6')
    ) {
      return { thinkingLevel: 'minimal' };
    }
    return { thinkingLevel: 'low' };
  }

  return null;
}

async function llamarOpenAICompatible({
  endpoint,
  clave,
  modelo,
  modelosFallback,
  imagen,
  nota,
  senal,
  usarJsonEstricto = true,
  esOpenRouter = false,
  maxTokens = 2048,
  reasoning = null,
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
    temperature: 0.2,
    max_tokens: maxTokens,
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

  if (Array.isArray(modelosFallback) && modelosFallback.length > 1) {
    cuerpo.model = modelosFallback[0];
    cuerpo.models = modelosFallback.slice(0, 3);
  } else {
    cuerpo.model = modelo;
  }

  if (usarJsonEstricto) {
    cuerpo.response_format = { type: 'json_object' };
  }

  if (reasoning && typeof reasoning === 'object') {
    cuerpo.reasoning = reasoning;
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
      max_tokens: 2048,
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

async function llamarGemini({
  clave,
  modelo,
  imagen,
  nota,
  senal,
  thinkingConfig,
  usarSchema = true,
}) {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    modelo
  )}:generateContent`;

  const generationConfig = {
    temperature: 0.2,
    maxOutputTokens: 2048,
    responseMimeType: 'application/json',
  };

  if (thinkingConfig && typeof thinkingConfig === 'object') {
    generationConfig.thinkingConfig = thinkingConfig;
  }

  if (usarSchema) {
    generationConfig.responseSchema = {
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
            },
            required: ['name', 'grams'],
          },
        },
        confidence: { type: 'STRING' },
        notes: { type: 'STRING' },
      },
      required: ['dish_name', 'ingredients', 'confidence', 'notes'],
    };
  }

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
      generationConfig,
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

function esperarAbortable(ms, senal) {
  return new Promise((resolver, rechazar) => {
    if (senal?.aborted) {
      const error = new Error('AbortError');
      error.name = 'AbortError';
      rechazar(error);
      return;
    }

    const temporizador = globalThis.setTimeout(() => {
      senal?.removeEventListener?.('abort', alAbortar);
      resolver();
    }, ms);

    function alAbortar() {
      globalThis.clearTimeout(temporizador);
      const error = new Error('AbortError');
      error.name = 'AbortError';
      rechazar(error);
    }

    senal?.addEventListener?.('abort', alAbortar, { once: true });
  });
}

async function leerDetalleError(respuesta) {
  try {
    const errorJson = await respuesta.json();
    return String(errorJson?.error?.message || errorJson?.message || '').toLowerCase();
  } catch {
    return '';
  }
}

function interpretarRespuestaJsonExitosa({
  json,
  proveedor,
  compania,
  modelo,
}) {
  const { primario, respaldo } = extraerTextosRespuesta(json, proveedor, compania);
  const textos = [primario, respaldo].filter(Boolean);

  if (textos.length === 0) {
    return crearFallo(
      'La IA no devolvió una estimación para esta imagen. Introduce los datos manualmente.',
      'RESPUESTA_VACIA'
    );
  }

  let ultimoErrorFormato = null;

  for (const texto of textos) {
    try {
      const datos = normalizarRespuestaIA(texto);
      return {
        ok: true,
        datos,
        proveedor,
        modelo: json?.model || modelo,
      };
    } catch (errorFormato) {
      ultimoErrorFormato = errorFormato;
    }
  }

  const razonFin =
    json?.candidates?.[0]?.finishReason || json?.choices?.[0]?.finish_reason;

  console.warn('No se pudo interpretar la respuesta JSON de la IA.', {
    proveedor,
    modelo: json?.model || modelo,
    razonFin,
    motivo: ultimoErrorFormato?.message,
  });

  if (razonFin === 'MAX_TOKENS' || razonFin === 'length') {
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

async function ejecutarConControladorParcial({
  senalPadre,
  timeoutMs,
  ejecutar,
}) {
  const controladorLocal = new AbortController();
  let motivoLocal = null;

  const alAbortarPadre = () => {
    motivoLocal = 'padre';
    controladorLocal.abort();
  };

  if (senalPadre?.aborted) {
    motivoLocal = 'padre';
    controladorLocal.abort();
  } else {
    senalPadre?.addEventListener?.('abort', alAbortarPadre, { once: true });
  }

  const temporizador = globalThis.setTimeout(() => {
    motivoLocal = 'parcial';
    controladorLocal.abort();
  }, Math.max(4000, timeoutMs));

  try {
    return await ejecutar(controladorLocal.signal);
  } catch (error) {
    if (error?.name === 'AbortError' && motivoLocal === 'parcial' && !senalPadre?.aborted) {
      const errTimeout = new Error('Intento parcial agotado');
      errTimeout.esTimeoutParcial = true;
      throw errTimeout;
    }
    throw error;
  } finally {
    globalThis.clearTimeout(temporizador);
    senalPadre?.removeEventListener?.('abort', alAbortarPadre);
  }
}

async function analizarConGemini({
  clave,
  modelo,
  imagen,
  nota,
  senal,
  onProgreso,
}) {
  let thinkingConfig = construirThinkingConfigGemini(modelo);
  let usarSchema = true;
  let reintentadoTransitorio = false;
  let intentos = 0;

  while (intentos < 4) {
    intentos += 1;
    const respuesta = await llamarGemini({
      clave,
      modelo,
      imagen,
      nota,
      senal,
      thinkingConfig,
      usarSchema,
    });

    if (!respuesta.ok) {
      const detalle = await leerDetalleError(respuesta);

      if (respuesta.status === 402) {
        return crearFallo(
          'Tu cuenta de Gemini requiere añadir crédito o facturación activa (mínimo 5 € en Google AI Studio / Cloud Billing).',
          'SIN_CREDITO',
          { estadoHttp: respuesta.status }
        );
      }

      if (respuesta.status === 401 || respuesta.status === 403) {
        return crearFallo(mensajeErrorHttp(respuesta.status), 'CLAVE_INVALIDA', {
          estadoHttp: respuesta.status,
        });
      }

      // Si el modelo concreto rechaza thinkingConfig, reajustamos automáticamente.
      if (
        respuesta.status === 400 &&
        thinkingConfig &&
        (detalle.includes('thinking') ||
          detalle.includes('level') ||
          detalle.includes('budget'))
      ) {
        if (thinkingConfig.thinkingLevel === 'minimal') {
          thinkingConfig = { thinkingLevel: 'low' };
        } else {
          thinkingConfig = null;
        }
        continue;
      }

      // Si rechaza responseSchema, mantenemos responseMimeType JSON sin esquema estricto.
      if (
        respuesta.status === 400 &&
        usarSchema &&
        (detalle.includes('schema') || detalle.includes('responseschema'))
      ) {
        usarSchema = false;
        continue;
      }

      if (
        (respuesta.status === 400 ||
          respuesta.status === 404 ||
          respuesta.status === 422) &&
        (detalle.includes('image') ||
          detalle.includes('vision') ||
          detalle.includes('multimodal'))
      ) {
        return crearFallo(
          'Este modelo no admite análisis de imágenes o no está disponible con tu clave. Prueba otro modelo o introduce los datos manualmente.',
          'VISION_NO_SOPORTADA',
          { estadoHttp: respuesta.status }
        );
      }

      if (
        !reintentadoTransitorio &&
        (respuesta.status === 429 || respuesta.status >= 500)
      ) {
        reintentadoTransitorio = true;
        onProgreso?.('Gemini está saturado; reintentando automáticamente…');
        await esperarAbortable(1100, senal);
        continue;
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
      if (!reintentadoTransitorio) {
        reintentadoTransitorio = true;
        onProgreso?.('Reintentando lectura de respuesta…');
        await esperarAbortable(600, senal);
        continue;
      }
      return crearFallo(
        'El servicio de IA devolvió una respuesta ilegible. Puedes introducir los datos manualmente.',
        'RESPUESTA_ILEGIBLE'
      );
    }

    const resultado = interpretarRespuestaJsonExitosa({
      json,
      proveedor: PROVEEDORES_IA.GEMINI,
      compania: 'gpt',
      modelo,
    });

    if (resultado.ok) return resultado;

    if (usarSchema) {
      usarSchema = false;
      thinkingConfig = null;
      onProgreso?.('Reintentando análisis en formato flexible…');
      continue;
    }

    return resultado;
  }

  return crearFallo(
    'No se pudo completar el análisis con Gemini. Inténtalo de nuevo.',
    'ERROR_API'
  );
}

async function analizarConOpenRouterGratis({
  clave,
  modelo,
  imagen,
  nota,
  senal,
  finDeadline,
  onProgreso,
}) {
  const esModoAutomatico =
    !modelo || modelo === MODELO_GRATIS_PRINCIPAL.id;

  const intentarLoteOpenRouter = async ({
    modelos,
    usarJsonEstricto,
    reasoning,
    timeoutParcialMs,
  }) => {
    const tiempoRestante = finDeadline - Date.now();
    if (tiempoRestante <= 4000) {
      return crearFallo(
        'El análisis tardó demasiado. Inténtalo de nuevo o introduce los datos manualmente.',
        'TIEMPO_AGOTADO'
      );
    }

    const limite = Math.min(timeoutParcialMs, tiempoRestante);

    let respuesta;
    try {
      respuesta = await ejecutarConControladorParcial({
        senalPadre: senal,
        timeoutMs: limite,
        ejecutar: (senalLocal) =>
          llamarOpenAICompatible({
            endpoint: MODELO_GRATIS_PRINCIPAL.endpoint,
            clave,
            modelo: modelos[0],
            modelosFallback: modelos.length > 1 ? modelos : undefined,
            imagen,
            nota,
            senal: senalLocal,
            usarJsonEstricto,
            esOpenRouter: true,
            maxTokens: 2048,
            reasoning,
          }),
      });
    } catch (error) {
      if (error?.esTimeoutParcial) {
        return crearFallo(
          'El modelo gratuito tardó demasiado en responder.',
          'TIEMPO_PARCIAL_AGOTADO'
        );
      }
      throw error;
    }

    if (!respuesta.ok) {
      const detalle = await leerDetalleError(respuesta);

      if (respuesta.status === 401 || respuesta.status === 403) {
        return crearFallo(
          'Tu clave de OpenRouter no es válida o fue revocada. Revísala en Perfil.',
          'CLAVE_INVALIDA',
          { estadoHttp: respuesta.status, fatal: true }
        );
      }

      if (respuesta.status === 402) {
        return crearFallo(
          'Tu cuenta en OpenRouter no admite esta petición en este momento.',
          'SIN_CREDITO',
          { estadoHttp: respuesta.status, fatal: true }
        );
      }

      if (
        (respuesta.status === 400 ||
          respuesta.status === 404 ||
          respuesta.status === 422) &&
        (detalle.includes('image') ||
          detalle.includes('vision') ||
          detalle.includes('multimodal') ||
          detalle.includes('no endpoints found'))
      ) {
        return crearFallo(
          'No hay ningún modelo gratuito con visión disponible en OpenRouter ahora mismo o tu clave no admite esta petición. Prueba de nuevo en un minuto, cambia a Gemini o introduce los datos manualmente.',
          'VISION_NO_SOPORTADA',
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
        'El servicio gratuito devolvió una respuesta ilegible.',
        'RESPUESTA_ILEGIBLE'
      );
    }

    return interpretarRespuestaJsonExitosa({
      json,
      proveedor: PROVEEDORES_IA.GRATIS,
      compania: 'gpt',
      modelo: modelos[0],
    });
  };

  if (!esModoAutomatico) {
    const paso1 = await intentarLoteOpenRouter({
      modelos: [modelo],
      usarJsonEstricto: true,
      reasoning: { effort: 'low' },
      timeoutParcialMs: TIMEOUT_INTENTO_GRATIS_MS,
    });
    if (paso1.ok || paso1.fatal) return paso1;

    onProgreso?.('Probando en modo compatible…');
    const paso2 = await intentarLoteOpenRouter({
      modelos: [modelo],
      usarJsonEstricto: false,
      reasoning: null,
      timeoutParcialMs: TIMEOUT_INTENTO_GRATIS_MS,
    });
    if (paso2.ok || paso2.fatal) return paso2;
  }

  // Capa 1: Lote rápido con los mejores modelos gratuitos con visión y soporte JSON.
  const candidatosIniciales = cacheModelosGratis.modelos.slice(0, 3);
  const todosSoportanJson = candidatosIniciales.every((id) =>
    cacheModelosGratis.soporteJson.has(id)
  );

  const intento1 = await intentarLoteOpenRouter({
    modelos: candidatosIniciales,
    usarJsonEstricto: todosSoportanJson,
    reasoning: { effort: 'low' },
    timeoutParcialMs: TIMEOUT_INTENTO_GRATIS_MS,
  });
  if (intento1.ok || intento1.fatal) return intento1;

  // Capa 2: Actualizamos el catálogo vivo de OpenRouter y probamos los siguientes modelos sin restricciones estrictas.
  onProgreso?.('Probando otro modelo gratuito con visión…');
  const catalogoVivo = await descubrirModelosGratisVision({ senal });
  const yaProbados = new Set(candidatosIniciales);
  const restantes = catalogoVivo.modelos.filter((id) => !yaProbados.has(id));

  let ultimoFallo = intento1;

  if (restantes.length > 0 && finDeadline - Date.now() > 6000) {
    const lote2 = restantes.slice(0, 3);
    const intento2 = await intentarLoteOpenRouter({
      modelos: lote2,
      usarJsonEstricto: false,
      reasoning: null,
      timeoutParcialMs: TIMEOUT_INTENTO_GRATIS_MS,
    });
    if (intento2.ok || intento2.fatal) return intento2;
    ultimoFallo = intento2;
  }

  // Capa 3: Respaldo final mediante el enrutador oficial openrouter/free.
  if (finDeadline - Date.now() > 6000) {
    onProgreso?.('Consultando enrutador automático gratuito…');
    const intento3 = await intentarLoteOpenRouter({
      modelos: [MODELO_GRATIS_PRINCIPAL.id],
      usarJsonEstricto: false,
      reasoning: null,
      timeoutParcialMs: TIMEOUT_INTENTO_GRATIS_MS,
    });
    if (intento3.ok || intento3.fatal) return intento3;
    ultimoFallo = intento3;
  }

  if (ultimoFallo.codigo === 'TIEMPO_PARCIAL_AGOTADO') {
    return crearFallo(
      'Los modelos gratuitos están tardando demasiado en responder. Prueba de nuevo en un momento, usa Gemini o introduce los datos manualmente.',
      'TIEMPO_AGOTADO'
    );
  }

  return crearFallo(
    ultimoFallo.error ||
      'No se pudo completar el análisis con los modelos gratuitos en este momento. Inténtalo de nuevo, usa Gemini o introduce los datos manualmente.',
    ultimoFallo.codigo || 'ERROR_API',
    { estadoHttp: ultimoFallo.estadoHttp }
  );
}

async function analizarConOtroProveedor({
  compania,
  clave,
  modelo,
  imagen,
  nota,
  senal,
  onProgreso,
}) {
  const infoCompania = COMPANIAS_OTRA[compania] || COMPANIAS_OTRA.gpt;
  const esAnthropic = infoCompania.protocolo === 'anthropic';
  let usarJsonEstricto = compania === 'gpt' || compania === 'grok';
  const esOpenRouter = infoCompania.endpoint.includes('openrouter.ai');
  let reintentadoTransitorio = false;

  for (let intento = 0; intento < 3; intento += 1) {
    const respuesta = esAnthropic
      ? await llamarAnthropic({
          endpoint: infoCompania.endpoint,
          clave,
          modelo,
          imagen,
          nota,
          senal,
        })
      : await llamarOpenAICompatible({
          endpoint: infoCompania.endpoint,
          clave,
          modelo,
          imagen,
          nota,
          senal,
          usarJsonEstricto,
          esOpenRouter,
          maxTokens: 2048,
        });

    if (!respuesta.ok) {
      const detalle = await leerDetalleError(respuesta);

      if (respuesta.status === 401 || respuesta.status === 403) {
        return crearFallo(mensajeErrorHttp(respuesta.status), 'CLAVE_INVALIDA', {
          estadoHttp: respuesta.status,
        });
      }

      if (respuesta.status === 402) {
        return crearFallo(
          'Tu cuenta en este proveedor no tiene crédito suficiente para procesar la petición.',
          'SIN_CREDITO',
          { estadoHttp: respuesta.status }
        );
      }

      if (
        respuesta.status === 400 &&
        usarJsonEstricto &&
        detalle.includes('response_format')
      ) {
        usarJsonEstricto = false;
        continue;
      }

      if (
        (respuesta.status === 400 ||
          respuesta.status === 404 ||
          respuesta.status === 422) &&
        (detalle.includes('image') ||
          detalle.includes('vision') ||
          detalle.includes('multimodal'))
      ) {
        return crearFallo(
          'Este modelo no admite análisis de imágenes o no está disponible con tu clave. Prueba otro modelo o introduce los datos manualmente.',
          'VISION_NO_SOPORTADA',
          { estadoHttp: respuesta.status }
        );
      }

      if (
        !reintentadoTransitorio &&
        (respuesta.status === 429 || respuesta.status >= 500)
      ) {
        reintentadoTransitorio = true;
        onProgreso?.('Reintentando conexión con el proveedor…');
        await esperarAbortable(1000, senal);
        continue;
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

    const resultado = interpretarRespuestaJsonExitosa({
      json,
      proveedor: PROVEEDORES_IA.OTRA,
      compania,
      modelo,
    });

    if (resultado.ok) return resultado;

    if (usarJsonEstricto) {
      usarJsonEstricto = false;
      onProgreso?.('Reintentando análisis en modo flexible…');
      continue;
    }

    return resultado;
  }

  return crearFallo(
    'No se pudo completar el análisis de la imagen. Inténtalo de nuevo.',
    'ERROR_API'
  );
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
 *   compania?: string,
 *   modelo?: string,
 *   apiKey?: string,
 *   senal?: AbortSignal,
 *   timeoutMs?: number,
 *   onProgreso?: (mensaje: string) => void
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
  onProgreso,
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
  const duracion = Math.min(
    Math.max(Number(timeoutMs) || TIMEOUT_PREDETERMINADO_MS, 5000),
    150000
  );
  let abortadoPorTimeout = false;
  const temporizador = globalThis.setTimeout(() => {
    abortadoPorTimeout = true;
    controlador.abort();
  }, duracion);
  const abortarExterno = () => controlador.abort();

  if (senal) {
    if (senal.aborted) controlador.abort();
    else senal.addEventListener('abort', abortarExterno, { once: true });
  }

  const finDeadline = Date.now() + duracion;

  try {
    if (proveedorFinal === PROVEEDORES_IA.GEMINI) {
      return await analizarConGemini({
        clave,
        modelo: modeloFinal,
        imagen: imagenNormalizada,
        nota,
        senal: controlador.signal,
        onProgreso,
      });
    }

    if (proveedorFinal === PROVEEDORES_IA.GRATIS) {
      return await analizarConOpenRouterGratis({
        clave,
        modelo: modeloFinal,
        imagen: imagenNormalizada,
        nota,
        senal: controlador.signal,
        finDeadline,
        onProgreso,
      });
    }

    return await analizarConOtroProveedor({
      compania: companiaFinal,
      clave,
      modelo: modeloFinal,
      imagen: imagenNormalizada,
      nota,
      senal: controlador.signal,
      onProgreso,
    });
  } catch (error) {
    if (error?.name === 'AbortError') {
      if (senal?.aborted && !abortadoPorTimeout) {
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
