/**
 * Servicio de visión artificial de NutriScan.
 *
 * - Lee la clave desde import.meta.env.VITE_API_KEY y, si no existe, desde
 *   localStorage (nunca se escribe una clave en el código).
 * - Compatible con OpenAI y Google Gemini.
 * - Limpia bloques Markdown antes de interpretar el JSON.
 * - Devuelve fallos controlados para que la interfaz permita entrada manual.
 */

export const PROVEEDORES_IA = Object.freeze({
  OPENAI: 'openai',
  GEMINI: 'gemini',
});

export const ETIQUETAS_PROVEEDOR = Object.freeze({
  [PROVEEDORES_IA.OPENAI]: 'OpenAI',
  [PROVEEDORES_IA.GEMINI]: 'Google Gemini',
});

export const MODELOS_PREDETERMINADOS = Object.freeze({
  [PROVEEDORES_IA.OPENAI]: 'gpt-4o-mini',
  [PROVEEDORES_IA.GEMINI]: 'gemini-1.5-flash',
});

export const CLAVES_ALMACENAMIENTO = Object.freeze({
  API_KEY: 'nutriscan_api_key',
  PROVEEDOR: 'nutriscan_ai_provider',
  MODELO: 'nutriscan_ai_model',
});

const SYSTEM_PROMPT = `Eres un nutricionista experto y preciso. Tu tarea es analizar la fotografía de un plato de comida junto con el texto contextual del usuario (si se proporciona) y estimar con la mayor exactitud posible los valores nutricionales.

Reglas de análisis:

1. Identifica todos los ingredientes visibles y sus proporciones aproximadas.
2. Considera grasas de cocinado o aceites implícitos según el aspecto de los alimentos.
3. Si el usuario incluye una nota indicando pesos o ingredientes específicos, dale prioridad absoluta a esos datos.
4. Responde ÚNICAMENTE con un objeto JSON estricto, sin bloques de código markdown, sin prefijos ni texto explicativo adicional.`;

const ESQUEMA_RESPUESTA = `La respuesta debe respetar exactamente esta estructura:
{
  "dish_name": "Nombre descriptivo del plato",
  "estimated_calories": 520,
  "protein_g": 48,
  "carbs_g": 55,
  "fat_g": 12,
  "confidence": "high",
  "notes": "Suposiciones relevantes del análisis"
}

"confidence" solo puede ser "high", "medium" o "low". Todos los valores numéricos deben ser mayores o iguales que cero. No añadas campos adicionales ni texto fuera del objeto JSON.`;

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

function escribirAlmacen(clave, valor) {
  if (!esNavegador()) return false;

  try {
    window.localStorage.setItem(clave, valor);
    return true;
  } catch {
    return false;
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
  return proveedor === PROVEEDORES_IA.GEMINI
    ? PROVEEDORES_IA.GEMINI
    : PROVEEDORES_IA.OPENAI;
}

function normalizarModelo(proveedor, modelo) {
  const limpio = String(modelo || '').trim();
  if (!limpio) return MODELOS_PREDETERMINADOS[proveedor];

  const enMinusculas = limpio.toLowerCase();

  if (proveedor === PROVEEDORES_IA.GEMINI && !enMinusculas.includes('gemini')) {
    return MODELOS_PREDETERMINADOS[proveedor];
  }

  if (proveedor === PROVEEDORES_IA.OPENAI && enMinusculas.includes('gemini')) {
    return MODELOS_PREDETERMINADOS[proveedor];
  }

  return limpio;
}

/**
 * Clave de API efectiva. Prioriza la variable de entorno y después localStorage.
 *
 * @returns {string}
 */
export function obtenerApiKey() {
  const claveEntorno = leerEntorno('VITE_API_KEY');
  if (claveEntorno) return claveEntorno;

  return leerAlmacen(CLAVES_ALMACENAMIENTO.API_KEY).trim();
}

/**
 * Guarda o elimina la clave personal en localStorage.
 *
 * @param {string} apiKey
 * @returns {{ ok: boolean, mensaje?: string, error?: string }}
 */
export function guardarApiKey(apiKey) {
  const limpia = String(apiKey || '').trim();

  if (!esNavegador()) {
    return { ok: false, error: 'El almacenamiento local no está disponible.' };
  }

  if (!limpia) {
    const eliminada = eliminarAlmacen(CLAVES_ALMACENAMIENTO.API_KEY);
    return eliminada
      ? { ok: true, mensaje: 'Clave de API eliminada del dispositivo.' }
      : { ok: false, error: 'No se pudo eliminar la clave de API.' };
  }

  const guardada = escribirAlmacen(CLAVES_ALMACENAMIENTO.API_KEY, limpia);

  return guardada
    ? { ok: true, mensaje: 'Clave de API guardada en este dispositivo.' }
    : { ok: false, error: 'No se pudo guardar la clave de API.' };
}

/**
 * Elimina la clave de API guardada en localStorage.
 *
 * @returns {boolean}
 */
export function eliminarApiKey() {
  return eliminarAlmacen(CLAVES_ALMACENAMIENTO.API_KEY);
}

/**
 * Devuelve la configuración de IA sin exponer la clave.
 *
 * @returns {{
 *   proveedor: string,
 *   modelo: string,
 *   tieneApiKey: boolean,
 *   origenClave: 'entorno' | 'local' | 'ninguna'
 * }}
 */
export function obtenerConfiguracionIA() {
  const proveedor = normalizarProveedor(
    leerAlmacen(CLAVES_ALMACENAMIENTO.PROVEEDOR) || leerEntorno('VITE_AI_PROVIDER')
  );
  const modelo = normalizarModelo(
    proveedor,
    leerAlmacen(CLAVES_ALMACENAMIENTO.MODELO) || leerEntorno('VITE_AI_MODEL')
  );

  const claveEntorno = leerEntorno('VITE_API_KEY');
  const claveLocal = leerAlmacen(CLAVES_ALMACENAMIENTO.API_KEY).trim();

  return {
    proveedor,
    modelo,
    tieneApiKey: Boolean(claveEntorno || claveLocal),
    origenClave: claveEntorno ? 'entorno' : claveLocal ? 'local' : 'ninguna',
  };
}

/**
 * Guarda el proveedor y el modelo elegidos por el usuario.
 *
 * @param {{ proveedor?: string, modelo?: string }} configuracion
 * @returns {{ ok: boolean, configuracion?: object, error?: string }}
 */
export function guardarConfiguracionIA({ proveedor, modelo } = {}) {
  const proveedorFinal = normalizarProveedor(proveedor);
  const modeloFinal = normalizarModelo(proveedorFinal, modelo);

  if (!esNavegador()) {
    return { ok: false, error: 'El almacenamiento local no está disponible.' };
  }

  const guardadoProveedor = escribirAlmacen(
    CLAVES_ALMACENAMIENTO.PROVEEDOR,
    proveedorFinal
  );
  const guardadoModelo = escribirAlmacen(CLAVES_ALMACENAMIENTO.MODELO, modeloFinal);

  if (!guardadoProveedor || !guardadoModelo) {
    return { ok: false, error: 'No se pudo guardar la configuración de IA.' };
  }

  return {
    ok: true,
    configuracion: {
      proveedor: proveedorFinal,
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
 * Interpreta y normaliza el JSON devuelto por el modelo.
 *
 * @param {string} texto
 * @returns {{
 *   dish_name: string,
 *   estimated_calories: number,
 *   protein_g: number,
 *   carbs_g: number,
 *   fat_g: number,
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

  const caloriasCrudas = crudo.estimated_calories ?? crudo.calorias;

  if (caloriasCrudas === undefined || caloriasCrudas === null) {
    throw new Error('La respuesta de la IA no contiene las calorías estimadas.');
  }

  const nombre = String(crudo.dish_name || crudo.nombre || 'Comida sin identificar')
    .trim()
    .slice(0, 160);

  return {
    dish_name: nombre || 'Comida sin identificar',
    estimated_calories: Math.round(
      aNumeroNoNegativo(crudo.estimated_calories ?? crudo.calorias)
    ),
    protein_g:
      Math.round(aNumeroNoNegativo(crudo.protein_g ?? crudo.proteinas) * 10) / 10,
    carbs_g: Math.round(aNumeroNoNegativo(crudo.carbs_g ?? crudo.carbohidratos) * 10) / 10,
    fat_g: Math.round(aNumeroNoNegativo(crudo.fat_g ?? crudo.grasas) * 10) / 10,
    confidence: normalizarConfianza(crudo.confidence ?? crudo.confianza),
    notes: String(crudo.notes || crudo.notas || '')
      .trim()
      .slice(0, 500),
  };
}

function extraerTextoRespuesta(respuestaJson, proveedor) {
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

async function llamarOpenAI({ clave, modelo, imagen, nota, senal }) {
  return fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${clave}`,
    },
    body: JSON.stringify({
      model: modelo,
      temperature: 0.2,
      max_tokens: 700,
      response_format: { type: 'json_object' },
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
            estimated_calories: { type: 'NUMBER' },
            protein_g: { type: 'NUMBER' },
            carbs_g: { type: 'NUMBER' },
            fat_g: { type: 'NUMBER' },
            confidence: { type: 'STRING' },
            notes: { type: 'STRING' },
          },
          required: [
            'dish_name',
            'estimated_calories',
            'protein_g',
            'carbs_g',
            'fat_g',
            'confidence',
            'notes',
          ],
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
  const modeloFinal = normalizarModelo(
    proveedorFinal,
    modelo ||
      (proveedorFinal === configuracion.proveedor ? configuracion.modelo : '')
  );
  const clave = String(apiKey || obtenerApiKey()).trim();

  if (!clave) {
    return crearFallo(
      'No hay una clave de API configurada. Añádela en Ajustes o define VITE_API_KEY.',
      'SIN_CLAVE_API'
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
    const respuesta =
      proveedorFinal === PROVEEDORES_IA.GEMINI
        ? await llamarGemini({
            clave,
            modelo: modeloFinal,
            imagen: imagenNormalizada,
            nota,
            senal: controlador.signal,
          })
        : await llamarOpenAI({
            clave,
            modelo: modeloFinal,
            imagen: imagenNormalizada,
            nota,
            senal: controlador.signal,
          });

    if (!respuesta.ok) {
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

    const texto = extraerTextoRespuesta(json, proveedorFinal);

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
