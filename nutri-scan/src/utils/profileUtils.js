/**
 * Perfil local de NutriScan.
 *
 * Centraliza los valores predeterminados y la normalización de los datos
 * biométricos que llegan desde localStorage o desde un respaldo.
 */

import {
  OBJETIVOS,
  SEXOS,
  UNIDADES_ACTIVIDAD,
  determinarObjetivoPorPeso,
  kmAPasos,
  limitarRitmoSemanal,
  obtenerRitmoInicial,
  pasosAKm,
} from './nutritionCalc.js';
import {
  HORA_DESPERTAR_DEFECTO,
  HORA_DORMIR_DEFECTO,
  normalizarHoraHHMM,
} from './hydrationCalc.js';

export const PERFIL_PREDETERMINADO = Object.freeze({
  sexo: SEXOS.HOMBRE,
  edad: 30,
  pesoKg: 80,
  pesoObjetivoKg: 75,
  alturaCm: 175,
  porcentajeGrasa: '',
  diasEntrenamiento: 3,
  unidadActividad: UNIDADES_ACTIVIDAD.KM,
  km: 0,
  pasos: 0,
  ritmoSemanalKg: 0.45,
  horaDespertar: HORA_DESPERTAR_DEFECTO,
  horaDormir: HORA_DORMIR_DEFECTO,
  notificacionesHidratacion: false,
  macrosPersonalizados: null,
});

export function normalizarMacrosPersonalizados(crudo) {
  if (!crudo || typeof crudo !== 'object' || Array.isArray(crudo)) {
    return null;
  }

  if (crudo.activo === false) return null;

  const proteinas_g = Math.max(0, Math.round(aNumero(crudo.proteinas_g, 0)));
  const carbohidratos_g = Math.max(0, Math.round(aNumero(crudo.carbohidratos_g, 0)));
  const grasas_g = Math.max(0, Math.round(aNumero(crudo.grasas_g, 0)));

  if (proteinas_g + carbohidratos_g + grasas_g <= 0) {
    return null;
  }

  return {
    activo: true,
    proteinas_g,
    carbohidratos_g,
    grasas_g,
  };
}

function aNumero(valor, valorPorDefecto = 0) {
  const numero = typeof valor === 'number' ? valor : Number(valor);
  return Number.isFinite(numero) ? numero : valorPorDefecto;
}

function limitar(valor, minimo, maximo) {
  return Math.min(Math.max(valor, minimo), maximo);
}

function redondear(valor, decimales = 1) {
  const factor = 10 ** decimales;
  return Math.round((valor + Number.EPSILON) * factor) / factor;
}

/**
 * Normaliza un perfil para que la aplicación siempre reciba datos seguros.
 * Los valores fuera de rango se limitan a los mínimos y máximos admitidos.
 *
 * @param {object} perfil
 * @returns {{
 *   sexo: string,
 *   edad: number,
 *   pesoKg: number,
 *   pesoObjetivoKg: number,
 *   alturaCm: number,
 *   diasEntrenamiento: number,
 *   unidadActividad: string,
 *   km: number,
 *   pasos: number,
 *   ritmoSemanalKg: number
 * }}
 */
export function normalizarPerfil(perfil = {}) {
  const fuente =
    perfil && typeof perfil === 'object' && !Array.isArray(perfil) ? perfil : {};

  const sexo =
    fuente.sexo === SEXOS.MUJER ? SEXOS.MUJER : SEXOS.HOMBRE;
  const edad = Math.round(
    limitar(aNumero(fuente.edad, PERFIL_PREDETERMINADO.edad), 14, 100)
  );
  const pesoKg = redondear(
    limitar(aNumero(fuente.pesoKg, PERFIL_PREDETERMINADO.pesoKg), 30, 300),
    1
  );
  const pesoObjetivoKg = redondear(
    limitar(
      aNumero(fuente.pesoObjetivoKg, PERFIL_PREDETERMINADO.pesoObjetivoKg),
      30,
      300
    ),
    1
  );
  const alturaCm = Math.round(
    limitar(aNumero(fuente.alturaCm, PERFIL_PREDETERMINADO.alturaCm), 100, 250)
  );
  const grasaRaw = fuente.porcentajeGrasa;
  const grasaNumero =
    grasaRaw === '' || grasaRaw === null || grasaRaw === undefined
      ? NaN
      : Number(String(grasaRaw).replace(',', '.'));
  const porcentajeGrasa = Number.isFinite(grasaNumero)
    ? redondear(limitar(grasaNumero, 4, 65), 1)
    : '';
  const diasEntrenamiento = Math.round(
    limitar(
      aNumero(fuente.diasEntrenamiento, PERFIL_PREDETERMINADO.diasEntrenamiento),
      0,
      7
    )
  );

  const unidadActividad =
    fuente.unidadActividad === UNIDADES_ACTIVIDAD.PASOS
      ? UNIDADES_ACTIVIDAD.PASOS
      : UNIDADES_ACTIVIDAD.KM;

  let km = limitar(
    aNumero(fuente.km, PERFIL_PREDETERMINADO.km),
    0,
    150
  );
  let pasos = limitar(
    Math.round(aNumero(fuente.pasos, PERFIL_PREDETERMINADO.pasos)),
    0,
    200000
  );

  // La unidad activa manda y la otra magnitud se deriva con 1 km = 1300 pasos.
  if (unidadActividad === UNIDADES_ACTIVIDAD.PASOS) {
    km = redondear(pasosAKm(pasos), 2);
  } else {
    km = redondear(km, 2);
    pasos = kmAPasos(km);
  }

  const objetivo = determinarObjetivoPorPeso(pesoKg, pesoObjetivoKg);
  const ritmoSemanalKg =
    objetivo === OBJETIVOS.MANTENIMIENTO
      ? 0
      : limitarRitmoSemanal(
          aNumero(
            fuente.ritmoSemanalKg,
            obtenerRitmoInicial(objetivo)
          ),
          objetivo
        );

  const horaDespertar = normalizarHoraHHMM(
    fuente.horaDespertar,
    HORA_DESPERTAR_DEFECTO
  );
  const horaDormir = normalizarHoraHHMM(
    fuente.horaDormir,
    HORA_DORMIR_DEFECTO
  );
  const notificacionesHidratacion = Boolean(fuente.notificacionesHidratacion);
  const macrosPersonalizados = normalizarMacrosPersonalizados(
    fuente.macrosPersonalizados
  );

  return {
    sexo,
    edad,
    pesoKg,
    pesoObjetivoKg,
    alturaCm,
    porcentajeGrasa,
    diasEntrenamiento,
    unidadActividad,
    km,
    pasos,
    ritmoSemanalKg,
    horaDespertar,
    horaDormir,
    notificacionesHidratacion,
    macrosPersonalizados,
  };
}

export default normalizarPerfil;
