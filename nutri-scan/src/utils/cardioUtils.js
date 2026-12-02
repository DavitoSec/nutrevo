/**
 * Utilidades puras para el registro diario de cardio / NEAT y su reinicio
 * automático cada día a las 00:00.
 */

import { UNIDADES_ACTIVIDAD, kmAPasos, pasosAKm } from './nutritionCalc.js';
import { obtenerFechaLocalISO } from './dateUtils.js';

export const CARDIO_DIA_VACIO = Object.freeze({
  unidadActividad: UNIDADES_ACTIVIDAD.KM,
  km: 0,
  pasos: 0,
});

function aNumero(valor, valorPorDefecto = 0) {
  const numero =
    typeof valor === 'number'
      ? valor
      : Number(String(valor ?? '').replace(',', '.'));
  return Number.isFinite(numero) ? numero : valorPorDefecto;
}

function limitar(valor, minimo, maximo) {
  return Math.min(Math.max(valor, minimo), maximo);
}

function redondear(valor, decimales = 2) {
  const factor = 10 ** decimales;
  return Math.round((valor + Number.EPSILON) * factor) / factor;
}

/**
 * Normaliza un registro diario de cardio manteniendo coherencia bidireccional
 * entre kilómetros y pasos (1 km = 1300 pasos).
 *
 * @param {object} entrada
 * @param {string} [unidadRespaldo]
 * @returns {{ unidadActividad: string, km: number, pasos: number }}
 */
export function normalizarCardioDia(
  entrada = {},
  unidadRespaldo = UNIDADES_ACTIVIDAD.KM
) {
  const fuente =
    entrada && typeof entrada === 'object' && !Array.isArray(entrada)
      ? entrada
      : {};

  const respaldoUnidad =
    unidadRespaldo === UNIDADES_ACTIVIDAD.PASOS
      ? UNIDADES_ACTIVIDAD.PASOS
      : UNIDADES_ACTIVIDAD.KM;

  const unidadActividad =
    fuente.unidadActividad === UNIDADES_ACTIVIDAD.PASOS
      ? UNIDADES_ACTIVIDAD.PASOS
      : fuente.unidadActividad === UNIDADES_ACTIVIDAD.KM
        ? UNIDADES_ACTIVIDAD.KM
        : respaldoUnidad;

  let km = limitar(Math.max(0, aNumero(fuente.km, 0)), 0, 150);
  let pasos = limitar(Math.max(0, Math.round(aNumero(fuente.pasos, 0))), 0, 200000);

  if (unidadActividad === UNIDADES_ACTIVIDAD.PASOS) {
    km = redondear(pasosAKm(pasos), 2);
  } else {
    km = redondear(km, 2);
    pasos = kmAPasos(km);
  }

  return {
    unidadActividad,
    km,
    pasos,
  };
}

/**
 * Normaliza el mapa completo de registros diarios de cardio (`YYYY-MM-DD`).
 *
 * @param {unknown} crudo
 * @returns {Record<string, { unidadActividad: string, km: number, pasos: number }>}
 */
export function normalizarHistorialCardio(crudo = {}) {
  if (!crudo || typeof crudo !== 'object' || Array.isArray(crudo)) return {};

  const salida = {};

  for (const [clave, valor] of Object.entries(crudo)) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(clave)) continue;
    salida[clave] = normalizarCardioDia(valor);
  }

  return salida;
}

/**
 * Fusiona dos historiales diarios de cardio al importar una copia de seguridad.
 *
 * @param {object} existente
 * @param {object} importado
 */
export function fusionarHistorialCardio(existente = {}, importado = {}) {
  const base = normalizarHistorialCardio(existente);
  const entrante = normalizarHistorialCardio(importado);
  const combinado = { ...base };

  for (const [fecha, dia] of Object.entries(entrante)) {
    const previo = combinado[fecha];
    if (!previo || (previo.km === 0 && previo.pasos === 0)) {
      combinado[fecha] = dia;
    } else if (dia.km > previo.km || dia.pasos > previo.pasos) {
      combinado[fecha] = dia;
    }
  }

  return combinado;
}

/**
 * Calcula la clave de día (`YYYY-MM-DD`) activa para el cardio del día,
 * reiniciándose automáticamente cada día a las 00:00.
 *
 * @param {{ ahora?: Date }} [parametros]
 * @returns {string}
 */
export function obtenerClaveDiaCardio({ ahora = new Date() } = {}) {
  const fechaRef =
    ahora instanceof Date && !Number.isNaN(ahora.getTime()) ? ahora : new Date();
  return obtenerFechaLocalISO(fechaRef);
}

export default {
  CARDIO_DIA_VACIO,
  normalizarCardioDia,
  normalizarHistorialCardio,
  fusionarHistorialCardio,
  obtenerClaveDiaCardio,
};
