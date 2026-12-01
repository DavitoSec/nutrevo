/**
 * Estimador puro de coste aproximado por cada 1.000 análisis de foto con IA.
 *
 * No depende de React ni del DOM. Centraliza las tarifas de referencia por
 * millón de tokens (USD) y los supuestos medios para fotos comprimidas a
 * 1024 px (JPEG 0.8), permitiendo actualizar precios fácilmente.
 */

import { PROVEEDORES_IA } from '../services/aiVisionService.js';

export const FOTOS_REFERENCIA = 1000;
export const TIPO_CAMBIO_USD_A_EUR = 0.92;

// Supuesto medio de consumo por foto en NutriScan:
// - Imagen comprimida hasta 1024 px (lado largo, JPEG 0.8): ~800 tokens
// - Prompt del sistema + nota de contexto: ~450 tokens
// - Respuesta JSON estructurada con ingredientes: ~220 tokens
export const SUPUESTOS_CONSUMO_FOTO = Object.freeze({
  tokensImagenEntrada: 800,
  tokensTextoEntrada: 450,
  tokensEntradaPorFoto: 1250,
  tokensSalidaPorFoto: 220,
});

/**
 * Tabla editable de tarifas orientativas en USD por millón de tokens.
 * Si un proveedor cambia sus precios, basta actualizar su entrada aquí.
 */
export const TARIFAS_MODELOS_IA = Object.freeze({
  // Capa gratuita
  'openrouter/free': Object.freeze({
    entradaUsdPorMillon: 0,
    salidaUsdPorMillon: 0,
    esGratis: true,
    esOrientativo: false,
  }),
  'google/gemma-4-26b-a4b-it:free': Object.freeze({
    entradaUsdPorMillon: 0,
    salidaUsdPorMillon: 0,
    esGratis: true,
    esOrientativo: false,
  }),
  'google/gemma-4-31b-it:free': Object.freeze({
    entradaUsdPorMillon: 0,
    salidaUsdPorMillon: 0,
    esGratis: true,
    esOrientativo: false,
  }),
  'nvidia/nemotron-3.5-super-vl:free': Object.freeze({
    entradaUsdPorMillon: 0,
    salidaUsdPorMillon: 0,
    esGratis: true,
    esOrientativo: false,
  }),
  'nvidia/nemotron-3-nano-omni-30b-a3b-reasoning:free': Object.freeze({
    entradaUsdPorMillon: 0,
    salidaUsdPorMillon: 0,
    esGratis: true,
    esOrientativo: false,
  }),
  'particle-ai/particle-1:free': Object.freeze({
    entradaUsdPorMillon: 0,
    salidaUsdPorMillon: 0,
    esGratis: true,
    esOrientativo: false,
  }),
  'deepseek/deepseek-v4.1-flash:free': Object.freeze({
    entradaUsdPorMillon: 0,
    salidaUsdPorMillon: 0,
    esGratis: true,
    esOrientativo: false,
  }),

  // Google Gemini
  'gemini-3.8-flash': Object.freeze({
    entradaUsdPorMillon: 0.15,
    salidaUsdPorMillon: 0.6,
    esGratis: false,
    esOrientativo: true,
  }),
  'gemini-3.5-flash-lite': Object.freeze({
    entradaUsdPorMillon: 0.1,
    salidaUsdPorMillon: 0.4,
    esGratis: false,
    esOrientativo: true,
  }),
  'gemini-3.8-pro': Object.freeze({
    entradaUsdPorMillon: 1.25,
    salidaUsdPorMillon: 10.0,
    esGratis: false,
    esOrientativo: true,
  }),
  'gemini-2.5-flash': Object.freeze({
    entradaUsdPorMillon: 0.3,
    salidaUsdPorMillon: 2.5,
    esGratis: false,
    esOrientativo: false,
  }),
  'gemini-2.5-pro': Object.freeze({
    entradaUsdPorMillon: 1.25,
    salidaUsdPorMillon: 10.0,
    esGratis: false,
    esOrientativo: false,
  }),
  'gemini-1.5-flash': Object.freeze({
    entradaUsdPorMillon: 0.075,
    salidaUsdPorMillon: 0.3,
    esGratis: false,
    esOrientativo: false,
  }),

  // OpenAI (GPT)
  'gpt-6-luna': Object.freeze({
    entradaUsdPorMillon: 0.25,
    salidaUsdPorMillon: 2.0,
    esGratis: false,
    esOrientativo: true,
  }),
  'gpt-5-mini': Object.freeze({
    entradaUsdPorMillon: 0.25,
    salidaUsdPorMillon: 2.0,
    esGratis: false,
    esOrientativo: false,
  }),
  'gpt-4o-mini': Object.freeze({
    entradaUsdPorMillon: 0.15,
    salidaUsdPorMillon: 0.6,
    esGratis: false,
    esOrientativo: false,
  }),
  'gpt-4o': Object.freeze({
    entradaUsdPorMillon: 2.5,
    salidaUsdPorMillon: 10.0,
    esGratis: false,
    esOrientativo: false,
  }),

  // Anthropic (Claude)
  'claude-haiku-5.5': Object.freeze({
    entradaUsdPorMillon: 0.8,
    salidaUsdPorMillon: 4.0,
    esGratis: false,
    esOrientativo: true,
  }),
  'claude-sonnet-5.5': Object.freeze({
    entradaUsdPorMillon: 3.0,
    salidaUsdPorMillon: 15.0,
    esGratis: false,
    esOrientativo: true,
  }),
  'claude-3-5-sonnet-latest': Object.freeze({
    entradaUsdPorMillon: 3.0,
    salidaUsdPorMillon: 15.0,
    esGratis: false,
    esOrientativo: false,
  }),

  // xAI (Grok)
  'grok-4-vision': Object.freeze({
    entradaUsdPorMillon: 2.0,
    salidaUsdPorMillon: 10.0,
    esGratis: false,
    esOrientativo: true,
  }),
  'grok-3-mini': Object.freeze({
    entradaUsdPorMillon: 0.3,
    salidaUsdPorMillon: 0.5,
    esGratis: false,
    esOrientativo: false,
  }),

  // Meta (Llama)
  'meta-llama/llama-4-maverick-vision': Object.freeze({
    entradaUsdPorMillon: 0.18,
    salidaUsdPorMillon: 0.6,
    esGratis: false,
    esOrientativo: true,
  }),
  'meta-llama/llama-4-scout': Object.freeze({
    entradaUsdPorMillon: 0.1,
    salidaUsdPorMillon: 0.3,
    esGratis: false,
    esOrientativo: true,
  }),

  // Zhipu AI (GLM)
  'glm-4.5v': Object.freeze({
    entradaUsdPorMillon: 0.35,
    salidaUsdPorMillon: 1.2,
    esGratis: false,
    esOrientativo: true,
  }),
  'glm-4v-plus': Object.freeze({
    entradaUsdPorMillon: 0.5,
    salidaUsdPorMillon: 1.5,
    esGratis: false,
    esOrientativo: true,
  }),

  // Alibaba (Qwen)
  'qwen-3-vl-plus': Object.freeze({
    entradaUsdPorMillon: 0.4,
    salidaUsdPorMillon: 1.2,
    esGratis: false,
    esOrientativo: true,
  }),
  'qwen2.5-vl-72b-instruct': Object.freeze({
    entradaUsdPorMillon: 0.4,
    salidaUsdPorMillon: 1.2,
    esGratis: false,
    esOrientativo: true,
  }),
});

const TARIFAS_RESPALDO_POR_COMPANIA = Object.freeze({
  gpt: Object.freeze({
    entradaUsdPorMillon: 0.25,
    salidaUsdPorMillon: 2.0,
    esGratis: false,
    esOrientativo: true,
  }),
  claude: Object.freeze({
    entradaUsdPorMillon: 3.0,
    salidaUsdPorMillon: 15.0,
    esGratis: false,
    esOrientativo: true,
  }),
  grok: Object.freeze({
    entradaUsdPorMillon: 2.0,
    salidaUsdPorMillon: 10.0,
    esGratis: false,
    esOrientativo: true,
  }),
  meta: Object.freeze({
    entradaUsdPorMillon: 0.18,
    salidaUsdPorMillon: 0.6,
    esGratis: false,
    esOrientativo: true,
  }),
  glm: Object.freeze({
    entradaUsdPorMillon: 0.35,
    salidaUsdPorMillon: 1.2,
    esGratis: false,
    esOrientativo: true,
  }),
  qwen: Object.freeze({
    entradaUsdPorMillon: 0.4,
    salidaUsdPorMillon: 1.2,
    esGratis: false,
    esOrientativo: true,
  }),
});

function redondearDosDecimales(valor) {
  return Math.round((Math.max(0, Number(valor) || 0) + Number.EPSILON) * 100) / 100;
}

export function formatearMonedaEur(valor) {
  return `${new Intl.NumberFormat('es-ES', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(redondearDosDecimales(valor))} €`;
}

export function formatearMonedaUsd(valor) {
  return `${new Intl.NumberFormat('es-ES', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(redondearDosDecimales(valor))} $`;
}

/**
 * Obtiene la tarifa orientativa (entrada/salida por millón de tokens) de un
 * modelo o proveedor.
 *
 * @param {{ proveedor?: string, compania?: string, modelo?: string }} configuracion
 */
export function obtenerTarifaModeloIA({
  proveedor,
  compania = 'gpt',
  modelo = '',
} = {}) {
  const modeloLimpio = String(modelo || '').trim();

  if (
    proveedor === PROVEEDORES_IA.GRATIS ||
    modeloLimpio.endsWith(':free') ||
    modeloLimpio === 'openrouter/free'
  ) {
    return TARIFAS_MODELOS_IA['openrouter/free'];
  }

  if (modeloLimpio && TARIFAS_MODELOS_IA[modeloLimpio]) {
    return TARIFAS_MODELOS_IA[modeloLimpio];
  }

  if (proveedor === PROVEEDORES_IA.GEMINI) {
    return modeloLimpio.toLowerCase().includes('pro')
      ? TARIFAS_MODELOS_IA['gemini-3.8-pro']
      : TARIFAS_MODELOS_IA['gemini-3.8-flash'];
  }

  const claveCompania = String(compania || 'gpt').trim().toLowerCase();
  return (
    TARIFAS_RESPALDO_POR_COMPANIA[claveCompania] ||
    TARIFAS_RESPALDO_POR_COMPANIA.gpt
  );
}

/**
 * Estima el coste aproximado para 1.000 análisis de foto con IA (o la cantidad
 * indicada) usando el consumo medio por foto comprimida de NutriScan.
 *
 * @param {{
 *   proveedor?: string,
 *   compania?: string,
 *   modelo?: string,
 *   cantidadFotos?: number,
 *   tipoCambioUsdEur?: number,
 *   tarifaPersonalizada?: { entradaUsdPorMillon: number, salidaUsdPorMillon: number, esGratis?: boolean }
 * }} parametros
 */
export function estimarCosteFotosIA({
  proveedor,
  compania = 'gpt',
  modelo = '',
  cantidadFotos = FOTOS_REFERENCIA,
  tipoCambioUsdEur = TIPO_CAMBIO_USD_A_EUR,
  tarifaPersonalizada = null,
} = {}) {
  const fotos = Math.max(1, Math.round(Number(cantidadFotos) || FOTOS_REFERENCIA));
  const tipoCambio = Math.max(0.1, Number(tipoCambioUsdEur) || TIPO_CAMBIO_USD_A_EUR);

  const tarifa =
    tarifaPersonalizada && typeof tarifaPersonalizada === 'object'
      ? tarifaPersonalizada
      : obtenerTarifaModeloIA({ proveedor, compania, modelo });

  if (tarifa.esGratis) {
    const fotosTexto = new Intl.NumberFormat('es-ES', {
      useGrouping: 'always',
    }).format(fotos);
    return {
      fotos,
      esGratis: true,
      costeUsd: 0,
      costeEur: 0,
      etiquetaCompacta: 'Gratis (0,00 €)',
      etiquetaUsd: '0,00 $',
      textoPrincipal: `Coste aprox. ${fotosTexto} fotos: Gratis (0,00 €)`,
      tarifa,
      supuestos: {
        ...SUPUESTOS_CONSUMO_FOTO,
        tipoCambioUsdEur: tipoCambio,
      },
    };
  }

  const totalTokensEntrada =
    fotos * SUPUESTOS_CONSUMO_FOTO.tokensEntradaPorFoto;
  const totalTokensSalida =
    fotos * SUPUESTOS_CONSUMO_FOTO.tokensSalidaPorFoto;

  const costeEntradaUsd =
    (totalTokensEntrada / 1_000_000) *
    Math.max(0, Number(tarifa.entradaUsdPorMillon) || 0);
  const costeSalidaUsd =
    (totalTokensSalida / 1_000_000) *
    Math.max(0, Number(tarifa.salidaUsdPorMillon) || 0);

  const costeUsd = redondearDosDecimales(costeEntradaUsd + costeSalidaUsd);
  const costeEur = redondearDosDecimales(costeUsd * tipoCambio);
  const eurTexto = formatearMonedaEur(costeEur);
  const usdTexto = formatearMonedaUsd(costeUsd);
  const fotosTexto = new Intl.NumberFormat('es-ES', {
    useGrouping: 'always',
  }).format(fotos);

  return {
    fotos,
    esGratis: false,
    costeUsd,
    costeEur,
    etiquetaCompacta: `~${eurTexto}`,
    etiquetaUsd: `~${usdTexto}`,
    textoPrincipal: `Coste aprox. ${fotosTexto} fotos: ~${eurTexto}`,
    tarifa,
    supuestos: {
      ...SUPUESTOS_CONSUMO_FOTO,
      tipoCambioUsdEur: tipoCambio,
    },
  };
}
