/**
 * Utilidades puras para el registro diario de cardio / NEAT y su reinicio
 * automático a partir de la hora de dormir configurada en el perfil.
 */

import { UNIDADES_ACTIVIDAD, kmAPasos, pasosAKm } from './nutritionCalc.js';
import {
  HORA_DESPERTAR_DEFECTO,
  HORA_DORMIR_DEFECTO,
  horaAMinutos,
  normalizarHoraHHMM,
} from './hydrationCalc.js';
import { obtenerFechaLocalISO, sumarDias } from './dateUtils.js';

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
 * Calcula la clave de ciclo diario (`YYYY-MM-DD`) activa para el cardio del día,
 * reiniciándose automáticamente cada día a partir de la hora de dormir del perfil.
 *
 * - Si dormir = "00:00": reinicio al comenzar cada día calendario (00:00).
 * - Si dormir <= despertar (ej. 09:00 -> 01:30): antes de las 01:30 sigue en el
 *   ciclo del día anterior; a partir de las 01:30 pasa al nuevo día en 0.
 * - Si dormir > despertar (ej. 09:00 -> 23:00): a partir de las 23:00 avanza al
 *   ciclo del día siguiente para reiniciar el contador a 0.
 *
 * @param {{
 *   ahora?: Date,
 *   horaDespertar?: string,
 *   horaDormir?: string
 * }} parametros
 * @returns {string}
 */
export function obtenerClaveDiaCardio({
  ahora = new Date(),
  horaDespertar = HORA_DESPERTAR_DEFECTO,
  horaDormir = HORA_DORMIR_DEFECTO,
} = {}) {
  const fechaRef =
    ahora instanceof Date && !Number.isNaN(ahora.getTime()) ? ahora : new Date();
  const hoyISO = obtenerFechaLocalISO(fechaRef);
  const despertar = normalizarHoraHHMM(horaDespertar, HORA_DESPERTAR_DEFECTO);
  const dormir = normalizarHoraHHMM(horaDormir, HORA_DORMIR_DEFECTO);
  const despertarMin = horaAMinutos(despertar, 9 * 60);
  const dormirMin = horaAMinutos(dormir, 0);
  const ahoraMin = fechaRef.getHours() * 60 + fechaRef.getMinutes();

  if (dormirMin === 0) {
    return hoyISO;
  }

  if (dormirMin <= despertarMin) {
    if (ahoraMin < dormirMin) {
      return obtenerFechaLocalISO(sumarDias(fechaRef, -1)) || hoyISO;
    }
    return hoyISO;
  }

  if (ahoraMin >= dormirMin) {
    return obtenerFechaLocalISO(sumarDias(fechaRef, 1)) || hoyISO;
  }

  return hoyISO;
}

export default {
  CARDIO_DIA_VACIO,
  normalizarCardioDia,
  normalizarHistorialCardio,
  fusionarHistorialCardio,
  obtenerClaveDiaCardio,
};
