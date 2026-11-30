/**
 * Servicio de consulta a la API pública de Open Food Facts para NutriScan.
 *
 * - Funciona íntegramente en el cliente (Zero Backend) sin consumir llamadas de IA.
 * - Consulta world.openfoodfacts.org con respaldo en es.openfoodfacts.org.
 * - Normaliza nombre y valores nutricionales por 100 g evitando NaN o negativos.
 * - Devuelve fallos controlados en español sin lanzar excepciones sin capturar.
 */

const ENDPOINTS_OPEN_FOOD_FACTS = [
  'https://world.openfoodfacts.org/api/v2/product',
  'https://es.openfoodfacts.org/api/v2/product',
];

const TIMEOUT_PREDETERMINADO_MS = 12000;

function aNumeroValido(valor) {
  if (valor === undefined || valor === null || valor === '') return null;

  const numero =
    typeof valor === 'number'
      ? valor
      : Number(String(valor).replace(',', '.').trim());

  if (!Number.isFinite(numero) || numero < 0) return null;
  return numero;
}

function redondearUnDecimal(valor) {
  return Math.round(valor * 10) / 10;
}

/**
 * Limpia un código de barras conservando solo los dígitos.
 *
 * @param {string} codigo
 * @returns {string}
 */
export function limpiarCodigoBarras(codigo) {
  return String(codigo || '').replace(/\D/g, '').trim();
}

/**
 * Comprueba si un código de barras tiene longitud compatible con EAN/UPC/GTIN.
 *
 * @param {string} codigo
 * @returns {boolean}
 */
export function esCodigoBarrasValido(codigo) {
  const limpio = limpiarCodigoBarras(codigo);
  return /^\d{6,14}$/.test(limpio);
}

/**
 * Construye un nombre legible del producto en español priorizando marca y nombre.
 *
 * @param {object} producto
 * @param {string} codigo
 * @returns {{ nombre: string, marca: string }}
 */
export function extraerNombreProducto(producto = {}, codigo = '') {
  const nombreCrudo = String(
    producto.product_name_es ||
      producto.product_name ||
      producto.generic_name_es ||
      producto.generic_name ||
      ''
  ).trim();

  const marcaCompleta = String(producto.brands || '').trim();
  const marcaPrincipal = marcaCompleta
    ? marcaCompleta.split(',')[0].trim()
    : '';

  let nombre = nombreCrudo;

  if (!nombre && marcaPrincipal) {
    nombre = marcaPrincipal;
  } else if (
    nombre &&
    marcaPrincipal &&
    !nombre.toLowerCase().includes(marcaPrincipal.toLowerCase())
  ) {
    nombre = `${nombre} · ${marcaPrincipal}`;
  }

  if (!nombre) {
    nombre = codigo ? `Producto (${codigo})` : 'Producto sin nombre';
  }

  return {
    nombre: nombre.slice(0, 160),
    marca: marcaPrincipal.slice(0, 80),
  };
}

/**
 * Extrae y normaliza los valores nutricionales por 100 g desde `nutriments`.
 *
 * @param {object} producto
 * @returns {{
 *   calorias100g: number,
 *   proteinas100g: number,
 *   carbohidratos100g: number,
 *   grasas100g: number,
 *   camposFaltantes: string[],
 *   datosIncompletos: boolean,
 *   sinDatosNutricionales: boolean
 * }}
 */
export function extraerNutrientesProducto(producto = {}) {
  const nutriments =
    producto && typeof producto.nutriments === 'object' && producto.nutriments !== null
      ? producto.nutriments
      : {};

  let caloriasCrudas = aNumeroValido(nutriments['energy-kcal_100g']);

  if (caloriasCrudas === null) {
    const kj = aNumeroValido(nutriments['energy-kj_100g']);
    if (kj !== null) {
      caloriasCrudas = kj / 4.184;
    } else {
      const energiaGeneral = aNumeroValido(nutriments.energy_100g);
      if (energiaGeneral !== null) {
        const unidad = String(nutriments.energy_unit || '').toLowerCase();
        caloriasCrudas =
          unidad === 'kcal' ? energiaGeneral : energiaGeneral / 4.184;
      }
    }
  }

  const proteinasCrudas = aNumeroValido(nutriments.proteins_100g);
  const carbohidratosCrudos = aNumeroValido(nutriments.carbohydrates_100g);
  const grasasCrudas = aNumeroValido(nutriments.fat_100g);

  const camposFaltantes = [];
  if (caloriasCrudas === null) camposFaltantes.push('calorías');
  if (proteinasCrudas === null) camposFaltantes.push('proteínas');
  if (carbohidratosCrudos === null) camposFaltantes.push('carbohidratos');
  if (grasasCrudas === null) camposFaltantes.push('grasas');

  return {
    calorias100g: caloriasCrudas !== null ? Math.round(caloriasCrudas) : 0,
    proteinas100g:
      proteinasCrudas !== null ? redondearUnDecimal(proteinasCrudas) : 0,
    carbohidratos100g:
      carbohidratosCrudos !== null ? redondearUnDecimal(carbohidratosCrudos) : 0,
    grasas100g: grasasCrudas !== null ? redondearUnDecimal(grasasCrudas) : 0,
    camposFaltantes,
    datosIncompletos: camposFaltantes.length > 0,
    sinDatosNutricionales: camposFaltantes.length === 4,
  };
}

/**
 * Normaliza la respuesta completa de un producto de Open Food Facts.
 *
 * @param {object} respuestaJson
 * @param {string} codigoFallback
 * @returns {object|null}
 */
export function normalizarProductoOpenFoodFacts(respuestaJson, codigoFallback = '') {
  if (!respuestaJson || typeof respuestaJson !== 'object') return null;

  const producto = respuestaJson.product;
  if (respuestaJson.status === 0 || !producto || typeof producto !== 'object') {
    return null;
  }

  const codigo = limpiarCodigoBarras(
    respuestaJson.code || producto.code || codigoFallback
  );
  const { nombre, marca } = extraerNombreProducto(producto, codigo);
  const nutrientes = extraerNutrientesProducto(producto);

  const porcionRaw = aNumeroValido(producto.serving_quantity);
  const porcionSugeridaG =
    porcionRaw !== null && porcionRaw > 0 && porcionRaw <= 2000
      ? redondearUnDecimal(porcionRaw)
      : 100;

  return {
    codigo,
    nombre,
    marca,
    cantidadEnvase: String(producto.quantity || '').trim().slice(0, 80),
    tamanoPorcionTexto: String(producto.serving_size || '').trim().slice(0, 80),
    porcionSugeridaG,
    ...nutrientes,
  };
}

async function consultarEndpoint({ url, timeoutMs, senal }) {
  const controlador = new AbortController();
  const duracion = Math.min(
    Math.max(Number(timeoutMs) || TIMEOUT_PREDETERMINADO_MS, 3000),
    30000
  );
  const temporizador = globalThis.setTimeout(() => controlador.abort(), duracion);
  const abortarExterno = () => controlador.abort();

  if (senal) {
    if (senal.aborted) controlador.abort();
    else senal.addEventListener('abort', abortarExterno, { once: true });
  }

  try {
    const respuesta = await fetch(url, {
      method: 'GET',
      headers: {
        Accept: 'application/json',
      },
      signal: controlador.signal,
    });

    if (respuesta.status === 404) {
      return { estado: 'no_encontrado' };
    }

    if (!respuesta.ok) {
      return {
        estado: 'error_http',
        httpStatus: respuesta.status,
      };
    }

    const json = await respuesta.json();
    return { estado: 'ok', json };
  } catch (error) {
    if (error?.name === 'AbortError') {
      if (senal?.aborted) return { estado: 'cancelado' };
      return { estado: 'timeout' };
    }

    return { estado: 'error_red' };
  } finally {
    globalThis.clearTimeout(temporizador);
    senal?.removeEventListener?.('abort', abortarExterno);
  }
}

/**
 * Busca un producto por su código de barras (EAN/UPC) en Open Food Facts.
 *
 * @param {string} codigoBarras
 * @param {{ senal?: AbortSignal, timeoutMs?: number }} opciones
 * @returns {Promise<{
 *   ok: boolean,
 *   producto?: object,
 *   codigo?: string,
 *   error?: string
 * }>}
 */
export async function consultarProductoPorCodigo(
  codigoBarras,
  { senal, timeoutMs = TIMEOUT_PREDETERMINADO_MS } = {}
) {
  const codigo = limpiarCodigoBarras(codigoBarras);

  if (!esCodigoBarrasValido(codigo)) {
    return {
      ok: false,
      codigo: 'CODIGO_INVALIDO',
      error:
        'Introduce un código de barras válido de entre 6 y 14 dígitos (EAN o UPC).',
    };
  }

  if (typeof fetch !== 'function') {
    return {
      ok: false,
      codigo: 'NAVEGADOR_NO_COMPATIBLE',
      error:
        'Este navegador no permite consultar productos en línea. Introduce los datos manualmente.',
    };
  }

  let ultimoFallo = null;
  let huboNoEncontrado = false;

  for (const baseUrl of ENDPOINTS_OPEN_FOOD_FACTS) {
    if (senal?.aborted) {
      return {
        ok: false,
        codigo: 'CANCELADO',
        error: 'Consulta cancelada.',
      };
    }

    const url = `${baseUrl}/${encodeURIComponent(codigo)}.json`;
    const resultado = await consultarEndpoint({ url, timeoutMs, senal });

    if (resultado.estado === 'cancelado') {
      return {
        ok: false,
        codigo: 'CANCELADO',
        error: 'Consulta cancelada.',
      };
    }

    if (resultado.estado === 'ok') {
      const producto = normalizarProductoOpenFoodFacts(resultado.json, codigo);

      if (producto) {
        return {
          ok: true,
          producto,
        };
      }

      huboNoEncontrado = true;
      continue;
    }

    if (resultado.estado === 'no_encontrado') {
      huboNoEncontrado = true;
      continue;
    }

    ultimoFallo = resultado.estado;
  }

  if (huboNoEncontrado && !ultimoFallo) {
    return {
      ok: false,
      codigo: 'NO_ENCONTRADO',
      error: `No encontramos el código ${codigo} en Open Food Facts. Puedes introducir el alimento manualmente.`,
    };
  }

  if (ultimoFallo === 'timeout') {
    return {
      ok: false,
      codigo: 'TIEMPO_AGOTADO',
      error:
        'La consulta a Open Food Facts tardó demasiado. Comprueba tu conexión e inténtalo de nuevo.',
    };
  }

  return {
    ok: false,
    codigo: 'ERROR_RED',
    error:
      'No se pudo conectar con Open Food Facts. Revisa tu conexión o introduce los datos manualmente.',
  };
}

export default consultarProductoPorCodigo;
