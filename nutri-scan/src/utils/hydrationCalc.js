/**
 * Cálculos puros de hidratación diaria, ventana despierto e hitos horarios.
 *
 * No depende de React ni del DOM. Todas las cantidades internas trabajan en ml
 * (mililitros) para evitar errores de coma flotante y se exponen también en litros.
 */

import { CONSTANTES, SEXOS, UNIDADES_ACTIVIDAD, pasosAKm } from './nutritionCalc.js';
import { obtenerFechaLocalISO } from './dateUtils.js';

export const HORA_DESPERTAR_DEFECTO = '09:00';
export const HORA_DORMIR_DEFECTO = '00:00';
export const AGUA_MINIMA_DIARIA_ML = 2000;
export const TOPE_CARDIO_AGUA_ML = 2100;

export const TRAMOS_HIDRATACION = Object.freeze([
  Object.freeze({ id: '1/4', etiqueta: '1/4', fraccion: 0.25, porcentaje: 25 }),
  Object.freeze({ id: '1/2', etiqueta: '1/2 (2/4)', fraccion: 0.5, porcentaje: 50 }),
  Object.freeze({ id: '3/4', etiqueta: '3/4', fraccion: 0.75, porcentaje: 75 }),
  Object.freeze({ id: '4/4', etiqueta: '4/4', fraccion: 1, porcentaje: 100 }),
]);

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

function redondearPaso50(ml) {
  return Math.round(Math.max(0, ml) / 50) * 50;
}

export function mlALitros(ml) {
  return Math.round((Math.max(0, aNumero(ml)) / 1000 + Number.EPSILON) * 100) / 100;
}

/**
 * Formatea una cantidad de agua en litros o ml con formato español limpio.
 *
 * @param {number} ml
 * @returns {string}
 */
export function formatearAguaLitros(ml) {
  const litros = Math.max(0, aNumero(ml)) / 1000;
  return `${new Intl.NumberFormat('es-ES', {
    minimumFractionDigits: litros % 1 === 0 ? 1 : 1,
    maximumFractionDigits: 2,
  }).format(Math.round((litros + Number.EPSILON) * 100) / 100)} L`;
}

/**
 * Formatea una cantidad en mililitros (ej. "1.750 ml").
 *
 * @param {number} ml
 * @returns {string}
 */
export function formatearAguaMl(ml) {
  return `${new Intl.NumberFormat('es-ES', {
    maximumFractionDigits: 0,
  }).format(Math.round(Math.max(0, aNumero(ml))))} ml`;
}

/**
 * Valida y normaliza una hora "HH:MM". Si no es válida, devuelve el respaldo.
 *
 * @param {string} horaTexto
 * @param {string} porDefecto
 * @returns {string}
 */
export function normalizarHoraHHMM(
  horaTexto,
  porDefecto = HORA_DESPERTAR_DEFECTO
) {
  const texto = String(horaTexto || '').trim();
  const coincidencia = texto.match(/^(\d{1,2}):(\d{2})$/);
  if (!coincidencia) return porDefecto;

  const horas = Number(coincidencia[1]);
  const minutos = Number(coincidencia[2]);
  if (
    !Number.isInteger(horas) ||
    !Number.isInteger(minutos) ||
    horas < 0 ||
    horas > 23 ||
    minutos < 0 ||
    minutos > 59
  ) {
    return porDefecto;
  }

  return `${String(horas).padStart(2, '0')}:${String(minutos).padStart(2, '0')}`;
}

/**
 * Convierte "HH:MM" en minutos desde la medianoche (0..1439).
 *
 * @param {string} horaTexto
 * @param {number} porDefectoMin
 * @returns {number}
 */
export function horaAMinutos(horaTexto, porDefectoMin = 0) {
  const normalizada = normalizarHoraHHMM(horaTexto, '');
  if (!normalizada) return porDefectoMin;
  const [horas, minutos] = normalizada.split(':').map(Number);
  return horas * 60 + minutos;
}

/**
 * Convierte un total de minutos (admitiendo valores >= 1440) a "HH:MM".
 *
 * @param {number} minutosTotales
 * @returns {string}
 */
export function minutosAHoraHHMM(minutosTotales) {
  const normalizados = ((Math.round(aNumero(minutosTotales)) % 1440) + 1440) % 1440;
  const horas = Math.floor(normalizados / 60);
  const minutos = normalizados % 60;
  return `${String(horas).padStart(2, '0')}:${String(minutos).padStart(2, '0')}`;
}

/**
 * Calcula la recomendación diaria de agua (en ml y L) con su desglose:
 * - Base corporal ajustada por sexo y composición (% grasa o IMC elevado para
 *   no inflar en exceso en sobrepeso), con suelo mínimo de 2.000 ml (2,0 L).
 * - Incremento progresivo por días de entrenamiento de fuerza (0 a +0,6 L).
 * - Incremento por actividad cardiovascular / NEAT (+0,35 L cada 5 km).
 *
 * @param {{
 *   pesoKg?: number,
 *   alturaCm?: number,
 *   sexo?: string,
 *   porcentajeGrasa?: number | string | null,
 *   diasEntrenamiento?: number,
 *   unidadActividad?: string,
 *   km?: number,
 *   pasos?: number
 * }} datos
 */
export function calcularAguaRecomendada(datos = {}) {
  const peso = limitar(aNumero(datos.pesoKg, 75), 30, 300);
  const altura = limitar(aNumero(datos.alturaCm, 175), 100, 250);
  const esMujer = datos.sexo === SEXOS.MUJER;

  const grasaRaw = datos.porcentajeGrasa;
  const tieneGrasa =
    grasaRaw !== '' &&
    grasaRaw !== null &&
    grasaRaw !== undefined &&
    Number.isFinite(aNumero(grasaRaw, NaN));
  const porcentajeGrasa = tieneGrasa
    ? limitar(aNumero(grasaRaw), 4, 65)
    : null;

  let pesoEfectivo = peso;
  let composicionAjustada = false;
  let motivoAjuste = 'Sin ajuste por composición';

  if (porcentajeGrasa !== null) {
    const umbralGrasa = esMujer ? 30 : 22;
    if (porcentajeGrasa > umbralGrasa) {
      const masaMagra = peso * (1 - porcentajeGrasa / 100);
      const grasaReferencia = peso * (umbralGrasa / 100);
      const excesoGrasa = peso * ((porcentajeGrasa - umbralGrasa) / 100);
      // El tejido adiposo contiene menos agua (~10-20%) que el músculo; se
      // pondera al 35% el exceso graso para evitar recomendaciones infladas.
      pesoEfectivo = masaMagra + grasaReferencia + excesoGrasa * 0.35;
      composicionAjustada = true;
      motivoAjuste = `Ajustado según tu ${Math.round(porcentajeGrasa)}% de grasa corporal`;
    }
  } else {
    const alturaM = altura / 100;
    const imc = alturaM > 0 ? peso / (alturaM * alturaM) : 0;
    if (imc > 27) {
      const pesoUmbral = 27 * alturaM * alturaM;
      const exceso = peso - pesoUmbral;
      pesoEfectivo = pesoUmbral + exceso * 0.45;
      composicionAjustada = true;
      motivoAjuste = 'Moderado para evitar sobreestimación por peso elevado';
    }
  }

  // Hombre: 35 ml/kg | Mujer: 32 ml/kg (diferencia fisiológica de agua corporal total).
  const mlPorKgBase = esMujer ? 32 : 35;
  const baseBruta = pesoEfectivo * mlPorKgBase;
  const baseMl = Math.max(AGUA_MINIMA_DIARIA_ML, redondearPaso50(baseBruta));

  // Fuerza: 0 a 7 días -> 0 a +600 ml progresivos (+0,6 L máximo).
  const diasFuerza = Math.round(limitar(aNumero(datos.diasEntrenamiento, 0), 0, 7));
  const fuerzaMl = redondearPaso50((diasFuerza / 7) * 600);

  // Cardio / NEAT: 1 km = 1300 pasos -> +0,35 L por cada 5 km (70 ml/km).
  const kmDirectos = Math.max(0, aNumero(datos.km, 0));
  const pasosDirectos = Math.max(0, aNumero(datos.pasos, 0));
  const kmActividad =
    datos.unidadActividad === UNIDADES_ACTIVIDAD.PASOS
      ? pasosAKm(pasosDirectos)
      : kmDirectos > 0
        ? kmDirectos
        : pasosDirectos / CONSTANTES.PASOS_POR_KM;

  const cardioMl = Math.min(
    TOPE_CARDIO_AGUA_ML,
    redondearPaso50(kmActividad * 70)
  );

  const totalMl = Math.max(AGUA_MINIMA_DIARIA_ML, baseMl + fuerzaMl + cardioMl);

  return {
    totalMl,
    totalLitros: mlALitros(totalMl),
    baseMl,
    baseLitros: mlALitros(baseMl),
    fuerzaMl,
    fuerzaLitros: mlALitros(fuerzaMl),
    cardioMl,
    cardioLitros: mlALitros(cardioMl),
    kmActividad: Math.round((kmActividad + Number.EPSILON) * 100) / 100,
    diasFuerza,
    mlPorKgBase,
    pesoEfectivo: Math.round((pesoEfectivo + Number.EPSILON) * 10) / 10,
    composicionAjustada,
    motivoAjuste,
  };
}

/**
 * Calcula la ventana despierto en minutos y los 4 hitos (1/4, 1/2, 3/4, 4/4),
 * soportando horarios que cruzan la medianoche (ej. 09:00 -> 00:00 = 15 h).
 *
 * @param {{
 *   totalMl?: number,
 *   horaDespertar?: string,
 *   horaDormir?: string
 * }} parametros
 */
export function calcularHitosHidratacion({
  totalMl = AGUA_MINIMA_DIARIA_ML,
  horaDespertar = HORA_DESPERTAR_DEFECTO,
  horaDormir = HORA_DORMIR_DEFECTO,
} = {}) {
  const despertar = normalizarHoraHHMM(horaDespertar, HORA_DESPERTAR_DEFECTO);
  const dormir = normalizarHoraHHMM(horaDormir, HORA_DORMIR_DEFECTO);
  const despertarMin = horaAMinutos(despertar, 9 * 60);
  const dormirMin = horaAMinutos(dormir, 0);

  let duracionDespiertoMin =
    dormirMin > despertarMin
      ? dormirMin - despertarMin
      : 1440 - despertarMin + dormirMin;

  const cruzaMedianoche = dormirMin <= despertarMin;

  // Evita ventana nula si coinciden exactamente.
  if (duracionDespiertoMin <= 0) {
    duracionDespiertoMin = 16 * 60;
  }

  const totalObjetivoMl = Math.max(AGUA_MINIMA_DIARIA_ML, Math.round(aNumero(totalMl, 2000)));

  const hitos = TRAMOS_HIDRATACION.map((tramo) => {
    const minutosDesdeDespertar = Math.round(duracionDespiertoMin * tramo.fraccion);
    const minutosAbsolutos = despertarMin + minutosDesdeDespertar;
    const hora = minutosAHoraHHMM(minutosAbsolutos);
    const diaSiguiente = minutosAbsolutos >= 1440;
    const metaAcumuladaMl = Math.round(totalObjetivoMl * tramo.fraccion);

    return {
      id: tramo.id,
      etiqueta: tramo.etiqueta,
      fraccion: tramo.fraccion,
      porcentaje: tramo.porcentaje,
      minutosDesdeDespertar,
      hora,
      diaSiguiente,
      metaAcumuladaMl,
      metaAcumuladaLitros: mlALitros(metaAcumuladaMl),
    };
  });

  const horasEnteras = Math.floor(duracionDespiertoMin / 60);
  const minutosRestantes = duracionDespiertoMin % 60;

  return {
    horaDespertar: despertar,
    horaDormir: dormir,
    despertarMin,
    dormirMin,
    cruzaMedianoche,
    duracionDespiertoMin,
    duracionFormateada:
      minutosRestantes > 0
        ? `${horasEnteras} h ${minutosRestantes} min`
        : `${horasEnteras} h`,
    totalObjetivoMl,
    hitos,
  };
}

/**
 * Evalúa el progreso actual del día frente a los 4 hitos horarios.
 *
 * @param {{
 *   totalMl?: number,
 *   consumidoMl?: number,
 *   horaDespertar?: string,
 *   horaDormir?: string,
 *   ahora?: Date,
 *   fecha?: string,
 *   notificados?: string[]
 * }} parametros
 */
export function evaluarEstadoHitosHidratacion({
  totalMl = AGUA_MINIMA_DIARIA_ML,
  consumidoMl = 0,
  horaDespertar = HORA_DESPERTAR_DEFECTO,
  horaDormir = HORA_DORMIR_DEFECTO,
  ahora = new Date(),
  fecha = obtenerFechaLocalISO(),
  notificados = [],
} = {}) {
  const planHorario = calcularHitosHidratacion({
    totalMl,
    horaDespertar,
    horaDormir,
  });

  const hoyISO = obtenerFechaLocalISO(ahora);
  const esHoy = fecha === hoyISO;
  const esPasado = fecha < hoyISO;
  const yaNotificados = new Set(Array.isArray(notificados) ? notificados : []);
  const consumido = Math.max(0, Math.round(aNumero(consumidoMl, 0)));

  let minutosTranscurridos = 0;

  if (esPasado) {
    minutosTranscurridos = planHorario.duracionDespiertoMin;
  } else if (esHoy) {
    const ahoraMin = ahora.getHours() * 60 + ahora.getMinutes();

    if (ahoraMin >= planHorario.despertarMin) {
      minutosTranscurridos = ahoraMin - planHorario.despertarMin;
    } else if (
      planHorario.cruzaMedianoche &&
      planHorario.dormirMin > 0 &&
      ahoraMin <= planHorario.dormirMin
    ) {
      // Madrugada previa a la hora de dormir (ej. 00:30 antes de dormir a 01:00).
      minutosTranscurridos = 1440 - planHorario.despertarMin + ahoraMin;
    } else {
      minutosTranscurridos = 0;
    }
  }

  const hitosConEstado = planHorario.hitos.map((hito) => {
    const alcanzadoHora = esPasado
      ? true
      : esHoy
        ? minutosTranscurridos >= hito.minutosDesdeDespertar
        : false;
    const cumplidoAgua = consumido >= hito.metaAcumuladaMl;
    const faltaMl = Math.max(0, hito.metaAcumuladaMl - consumido);
    const atrasado = alcanzadoHora && !cumplidoAgua;
    const yaNotificado = yaNotificados.has(hito.id);

    return {
      ...hito,
      alcanzadoHora,
      cumplidoAgua,
      faltaMl,
      atrasado,
      yaNotificado,
    };
  });

  const hitosAlcanzadosNoNotificados = hitosConEstado.filter(
    (hito) => hito.alcanzadoHora && !hito.yaNotificado
  );
  const pendientesDeAviso = hitosAlcanzadosNoNotificados.filter(
    (hito) => hito.atrasado
  );

  // Si pasaron varios hitos antes de abrir la app, priorizamos notificar el más
  // reciente pendiente para evitar ráfagas repetitivas, y marcamos todos los
  // alcanzados hasta ese momento como procesados hoy.
  const hitoANotificar =
    pendientesDeAviso.length > 0
      ? pendientesDeAviso[pendientesDeAviso.length - 1]
      : null;

  const hitoEnCursoAtrasado =
    [...hitosConEstado].reverse().find((hito) => hito.atrasado) || null;

  const proximoHito =
    hitosConEstado.find((hito) => !hito.alcanzadoHora) || null;

  return {
    ...planHorario,
    esHoy,
    consumidoMl: consumido,
    porcentajeTotal:
      planHorario.totalObjetivoMl > 0
        ? Math.min(100, Math.round((consumido / planHorario.totalObjetivoMl) * 100))
        : 0,
    faltaTotalMl: Math.max(0, planHorario.totalObjetivoMl - consumido),
    minutosTranscurridos,
    hitos: hitosConEstado,
    hitosAlcanzadosIds: hitosAlcanzadosNoNotificados.map((h) => h.id),
    hitoANotificar,
    hitoEnCursoAtrasado,
    proximoHito,
  };
}

/**
 * Construye un título y mensaje descriptivo, amigable y motivador en español
 * para la notificación de hidratación de un tramo del día.
 *
 * @param {object} hito
 * @param {{ consumidoMl?: number, totalObjetivoMl?: number, sexo?: string }} contexto
 * @returns {{ titulo: string, cuerpo: string }}
 */
export function construirTextoNotificacionHito(hito, contexto = {}) {
  const totalMl = Math.max(0, aNumero(contexto.totalObjetivoMl, 0));
  const consumidoMl = Math.max(0, aNumero(contexto.consumidoMl, 0));
  const adjetivoHidratado =
    contexto.sexo === SEXOS.MUJER ? 'hidratada' : 'hidratado';

  if (!hito) {
    return {
      titulo: '💧 ¡Hora de beber agua!',
      cuerpo: `Tómate un respiro y bebe un vaso de agua para mantenerte bien ${adjetivoHidratado} hoy.`,
    };
  }

  const metaTexto = formatearAguaLitros(hito.metaAcumuladaMl);
  const faltaTexto = formatearAguaMl(hito.faltaMl);
  const objetivoDiarioTexto =
    totalMl > 0 ? formatearAguaLitros(totalMl) : metaTexto;

  switch (hito.id) {
    case '1/4':
      return {
        titulo: `💧 ¡Empieza el día bien ${adjetivoHidratado}!`,
        cuerpo: `Ya ha pasado el primer tramo de tu día (${hito.hora}). Bebe ${faltaTexto} para llegar a ${metaTexto} y coger buen ritmo hacia tu meta de ${objetivoDiarioTexto}.`,
      };
    case '1/2':
      return {
        titulo: '💧 ¡Vas por la mitad del día!',
        cuerpo: `Un buen vaso de agua ahora te mantendrá con energía. Te faltan ${faltaTexto} para alcanzar los ${metaTexto} recomendados a esta hora (${hito.hora}).`,
      };
    case '3/4':
      return {
        titulo: '💧 ¡Último empujón con tu agua!',
        cuerpo: `Entras en la recta final del día (${hito.hora}). Toma ${faltaTexto} para ponerte en ${metaTexto} y llegar cómodo a tu objetivo de ${objetivoDiarioTexto}.`,
      };
    case '4/4':
      return {
        titulo: '💧 ¡Cierra el día cumpliendo tu meta!',
        cuerpo: `Estás a solo ${faltaTexto} de completar tus ${objetivoDiarioTexto} diarios (${consumidoMl > 0 ? `llevas ${formatearAguaLitros(consumidoMl)}` : 'aún puedes rematarlo'}). ¡Un último vaso antes de dormir!`,
      };
    default:
      return {
        titulo: '💧 ¡Hora de beber un vaso de agua!',
        cuerpo: `Te faltan ${faltaTexto} para alcanzar ${metaTexto} en este tramo del día.`,
      };
  }
}

/**
 * Construye una notificación de ejemplo realista (idéntica en tono a las
 * reales) para cuando el usuario pulsa "Probar notificación".
 *
 * @param {{ consumidoMl?: number, totalObjetivoMl?: number, proximoHito?: object | null }} datos
 * @returns {{ titulo: string, cuerpo: string }}
 */
export function construirTextoNotificacionEjemplo({
  consumidoMl = 0,
  totalObjetivoMl = 2000,
  proximoHito = null,
} = {}) {
  const consumido = Math.max(0, Math.round(aNumero(consumidoMl, 0)));
  const total = Math.max(AGUA_MINIMA_DIARIA_ML, Math.round(aNumero(totalObjetivoMl, 2000)));
  const restante = Math.max(0, total - consumido);

  if (consumido >= total) {
    return {
      titulo: '💧 ¡Objetivo de hidratación cumplido!',
      cuerpo: `Así llegarán tus recordatorios para beber agua. Hoy ya llevas ${formatearAguaLitros(
        consumido
      )} y has completado tu meta diaria. ¡Buen trabajo!`,
    };
  }

  if (proximoHito) {
    const faltaTramo = Math.max(0, proximoHito.metaAcumuladaMl - consumido);
    if (faltaTramo > 0) {
      return {
        titulo: '💧 ¡Hora de hidratarte!',
        cuerpo: `Llevas ${formatearAguaLitros(
          consumido
        )} de ${formatearAguaLitros(total)}. Tómate un vaso de agua: te faltan ${formatearAguaMl(
          faltaTramo
        )} para el objetivo de las ${proximoHito.hora} (${formatearAguaLitros(
          proximoHito.metaAcumuladaMl
        )}).`,
      };
    }

    return {
      titulo: '💧 ¡Vas genial con tu hidratación!',
      cuerpo: `Ya llevas ${formatearAguaLitros(
        consumido
      )} y vas por delante del tramo de las ${proximoHito.hora}. Sigue así para completar tus ${formatearAguaLitros(
        total
      )} diarios.`,
    };
  }

  return {
    titulo: '💧 ¡Tómate un vaso de agua!',
    cuerpo: `Llevas ${formatearAguaLitros(
      consumido
    )} hoy y te faltan ${formatearAguaMl(
      restante
    )} para completar tu objetivo de ${formatearAguaLitros(total)}. ¡Tú puedes!`,
  };
}

/**
 * Normaliza un registro diario de hidratación almacenado en localStorage.
 *
 * @param {object} entrada
 */
export function normalizarDiaHidratacion(entrada = {}) {
  const fuente =
    entrada && typeof entrada === 'object' && !Array.isArray(entrada)
      ? entrada
      : {};

  const registrosBrutos = Array.isArray(fuente.registros)
    ? fuente.registros
    : [];

  const registros = registrosBrutos
    .filter((item) => item && typeof item === 'object')
    .map((item, indice) => ({
      id:
        typeof item.id === 'string' && item.id.trim()
          ? item.id.trim()
          : `agua_${indice}_${Date.now()}`,
      ml: Math.max(0, Math.round(aNumero(item.ml, 0))),
      hora:
        typeof item.hora === 'string' && item.hora.trim()
          ? item.hora.trim()
          : '',
      tipo: typeof item.tipo === 'string' ? item.tipo : 'aporte',
    }))
    .filter((item) => item.ml > 0 || item.tipo === 'ajuste');

  const consumidoGuardado = Math.max(
    0,
    Math.round(aNumero(fuente.consumidoMl, 0))
  );
  const sumaRegistros = registros.reduce((acc, item) => acc + item.ml, 0);

  const consumidoMl =
    registros.length > 0 && consumidoGuardado === 0
      ? sumaRegistros
      : consumidoGuardado;

  const notificados = Array.isArray(fuente.notificados)
    ? Array.from(
        new Set(
          fuente.notificados.filter((id) =>
            TRAMOS_HIDRATACION.some((tramo) => tramo.id === id)
          )
        )
      )
    : [];

  return {
    consumidoMl,
    registros,
    notificados,
  };
}

/**
 * Normaliza el diccionario completo de hidratación por fecha ("YYYY-MM-DD").
 *
 * @param {object} mapa
 */
export function normalizarHistorialHidratacion(mapa = {}) {
  if (!mapa || typeof mapa !== 'object' || Array.isArray(mapa)) return {};

  const salida = {};
  for (const [fechaClave, valor] of Object.entries(mapa)) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(fechaClave)) continue;
    salida[fechaClave] = normalizarDiaHidratacion(valor);
  }
  return salida;
}

/**
 * Fusiona dos historiales diarios de hidratación (útil al importar respaldos).
 *
 * @param {object} actual
 * @param {object} entrante
 */
export function fusionarHistorialHidratacion(actual = {}, entrante = {}) {
  const base = normalizarHistorialHidratacion(actual);
  const nuevo = normalizarHistorialHidratacion(entrante);
  const resultado = { ...base };

  for (const [fechaClave, diaEntrante] of Object.entries(nuevo)) {
    const diaActual = resultado[fechaClave];
    if (!diaActual) {
      resultado[fechaClave] = diaEntrante;
      continue;
    }

    // Conserva el mayor progreso registrado para evitar pérdidas al fusionar.
    const usarEntrante = diaEntrante.consumidoMl >= diaActual.consumidoMl;
    const registrosCombinados = usarEntrante
      ? diaEntrante.registros
      : diaActual.registros;

    resultado[fechaClave] = normalizarDiaHidratacion({
      consumidoMl: Math.max(diaActual.consumidoMl, diaEntrante.consumidoMl),
      registros: registrosCombinados,
      notificados: [...diaActual.notificados, ...diaEntrante.notificados],
    });
  }

  return resultado;
}
