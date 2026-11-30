/**
 * Utilidades puras de seguimiento de peso y adherencia nutricional semanal.
 * No dependen de React ni del DOM.
 */

import { OBJETIVOS } from './nutritionCalc.js';
import {
  fechaDesdeISO,
  obtenerFechaLocalISO,
  sumarDias,
} from './dateUtils.js';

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

function redondear(valor, decimales = 1) {
  const factor = 10 ** decimales;
  return Math.round((valor + Number.EPSILON) * factor) / factor;
}

/**
 * Normaliza un registro individual de peso corporal.
 *
 * @param {object} registro
 * @returns {{
 *   fecha: string,
 *   pesoKg: number,
 *   nota: string,
 *   actualizadoEn: string
 * } | null}
 */
export function normalizarRegistroPeso(registro = {}) {
  if (!registro || typeof registro !== 'object') return null;

  const fechaTexto = String(registro.fecha || '').trim();
  const fechaValida = fechaDesdeISO(fechaTexto);
  const fecha = fechaValida ? fechaTexto : obtenerFechaLocalISO();

  const pesoBruto = aNumero(registro.pesoKg, NaN);
  if (!Number.isFinite(pesoBruto) || pesoBruto <= 0) return null;

  const pesoKg = redondear(limitar(pesoBruto, 30, 300), 1);
  const fechaAct = new Date(registro.actualizadoEn);

  return {
    fecha,
    pesoKg,
    nota: String(registro.nota || '').trim().slice(0, 160),
    actualizadoEn: Number.isNaN(fechaAct.getTime())
      ? new Date().toISOString()
      : fechaAct.toISOString(),
  };
}

/**
 * Normaliza y consolida una lista de pesos asegurando un único registro por fecha,
 * ordenado de la fecha más antigua a la más reciente.
 *
 * @param {Array<object>} lista
 * @returns {Array<object>}
 */
export function ordenarPesosCronologico(lista = []) {
  const porFecha = new Map();
  const entradas = Array.isArray(lista) ? lista : [];

  for (const item of entradas) {
    const normalizado = normalizarRegistroPeso(item);
    if (!normalizado) continue;
    porFecha.set(normalizado.fecha, normalizado);
  }

  return Array.from(porFecha.values()).sort((a, b) =>
    a.fecha.localeCompare(b.fecha)
  );
}

/**
 * Ordena los registros de peso del más reciente al más antiguo.
 *
 * @param {Array<object>} lista
 * @returns {Array<object>}
 */
export function ordenarPesosRecientes(lista = []) {
  return [...ordenarPesosCronologico(lista)].reverse();
}

/**
 * Inserta o actualiza el peso correspondiente a una fecha sin duplicar días.
 *
 * @param {Array<object>} lista
 * @param {object} nuevoRegistro
 * @returns {{
 *   lista: Array<object>,
 *   registro: object|null,
 *   actualizoExistente: boolean,
 *   esMasReciente: boolean
 * }}
 */
export function guardarRegistroPesoEnLista(lista = [], nuevoRegistro = {}) {
  const registro = normalizarRegistroPeso(nuevoRegistro);
  const actual = ordenarPesosCronologico(lista);

  if (!registro) {
    return {
      lista: actual,
      registro: null,
      actualizoExistente: false,
      esMasReciente: false,
    };
  }

  const actualizoExistente = actual.some((item) => item.fecha === registro.fecha);
  const combinada = ordenarPesosCronologico([...actual, registro]);
  const ultimo = combinada[combinada.length - 1];

  return {
    lista: combinada,
    registro,
    actualizoExistente,
    esMasReciente: Boolean(ultimo && ultimo.fecha === registro.fecha),
  };
}

/**
 * Devuelve el registro de peso con la fecha más reciente.
 *
 * @param {Array<object>} lista
 * @returns {object|null}
 */
export function obtenerPesoMasReciente(lista = []) {
  const ordenados = ordenarPesosCronologico(lista);
  return ordenados.length > 0 ? ordenados[ordenados.length - 1] : null;
}

/**
 * Calcula los días transcurridos entre dos fechas ISO (YYYY-MM-DD).
 *
 * @param {string} fechaInicioISO
 * @param {string} fechaFinISO
 * @returns {number}
 */
export function diferenciaDiasISO(fechaInicioISO, fechaFinISO) {
  const inicio = fechaDesdeISO(fechaInicioISO);
  const fin = fechaDesdeISO(fechaFinISO);
  if (!inicio || !fin) return 0;

  const msPorDia = 24 * 60 * 60 * 1000;
  return Math.round((fin.getTime() - inicio.getTime()) / msPorDia);
}

/**
 * Calcula las métricas de evolución de peso para un periodo o historial.
 *
 * @param {Array<object>} pesos
 * @param {{ objetivo?: string, ritmoSemanalKg?: number, pesoObjetivoKg?: number }} plan
 * @param {{ diasVentana?: number | null, fechaReferencia?: string }} opciones
 * @returns {object}
 */
export function calcularResumenPeso(pesos = [], plan = {}, opciones = {}) {
  const todos = ordenarPesosCronologico(pesos);
  const fechaRef = opciones.fechaReferencia || obtenerFechaLocalISO();
  const diasVentana =
    typeof opciones.diasVentana === 'number' && opciones.diasVentana > 0
      ? opciones.diasVentana
      : null;

  let registros = todos;

  if (diasVentana !== null) {
    const fechaCorte = sumarDias(fechaRef, -(diasVentana - 1));
    const corteISO = fechaCorte ? obtenerFechaLocalISO(fechaCorte) : '';
    if (corteISO) {
      registros = todos.filter(
        (item) => item.fecha >= corteISO && item.fecha <= fechaRef
      );
    }
  }

  const ultimoGlobal = todos.length > 0 ? todos[todos.length - 1] : null;
  const primero = registros.length > 0 ? registros[0] : null;
  const ultimo = registros.length > 0 ? registros[registros.length - 1] : null;

  const variacionAcumulada =
    registros.length >= 2
      ? redondear(ultimo.pesoKg - primero.pesoKg, 1)
      : null;

  const diasTranscurridos =
    registros.length >= 2 ? diferenciaDiasISO(primero.fecha, ultimo.fecha) : 0;

  const ritmoSemanalReal =
    registros.length >= 2 && diasTranscurridos >= 1
      ? redondear(((ultimo.pesoKg - primero.pesoKg) / diasTranscurridos) * 7, 2)
      : null;

  const ritmoMagnitud = Math.abs(aNumero(plan.ritmoSemanalKg));
  let ritmoObjetivoConSigno = 0;

  if (plan.objetivo === OBJETIVOS.DEFICIT) {
    ritmoObjetivoConSigno = -ritmoMagnitud;
  } else if (plan.objetivo === OBJETIVOS.SUPERAVIT) {
    ritmoObjetivoConSigno = ritmoMagnitud;
  }

  return {
    todos,
    registros,
    ultimoGlobal,
    primero,
    ultimo,
    variacionAcumulada,
    diasTranscurridos,
    ritmoSemanalReal,
    ritmoObjetivoConSigno: redondear(ritmoObjetivoConSigno, 2),
    pesoObjetivoKg: aNumero(plan.pesoObjetivoKg),
  };
}

/**
 * Formatea una etiqueta corta en español para el eje X (ej. "Lun", "30/11").
 *
 * @param {string} fechaISO
 * @returns {{ diaSemana: string, fechaCorta: string }}
 */
export function formatearEtiquetaDiaCorto(fechaISO) {
  const fecha = fechaDesdeISO(fechaISO);
  if (!fecha) return { diaSemana: '', fechaCorta: fechaISO };

  const diaRaw = new Intl.DateTimeFormat('es-ES', { weekday: 'short' })
    .format(fecha)
    .replace('.', '');
  const diaSemana = diaRaw.charAt(0).toUpperCase() + diaRaw.slice(1, 3);
  const fechaCorta = `${fecha.getDate()}/${fecha.getMonth() + 1}`;

  return { diaSemana, fechaCorta };
}

/**
 * Calcula la adherencia diaria y promedios de los últimos 7 días.
 * Margen de cumplimiento: ±10% respecto al objetivo diario.
 *
 * @param {Array<object>} comidas
 * @param {{ caloriasObjetivo?: number, macros?: { proteinas_g?: number } }} plan
 * @param {string} fechaReferencia
 * @returns {object}
 */
export function calcularAdherenciaSemanal(
  comidas = [],
  plan = {},
  fechaReferencia = obtenerFechaLocalISO()
) {
  const listaComidas = Array.isArray(comidas) ? comidas : [];
  const caloriasMeta = Math.max(0, Math.round(aNumero(plan.caloriasObjetivo)));
  const proteinasMeta = Math.max(
    0,
    Math.round(aNumero(plan.macros?.proteinas_g))
  );

  // Agrupa todas las comidas por fecha local YYYY-MM-DD.
  const porDia = new Map();
  for (const comida of listaComidas) {
    if (!comida?.creadoEn) continue;
    const fechaISO = obtenerFechaLocalISO(new Date(comida.creadoEn));
    if (!fechaISO) continue;

    const previo = porDia.get(fechaISO) || {
      calorias: 0,
      proteinas: 0,
      carbohidratos: 0,
      grasas: 0,
      numComidas: 0,
    };

    porDia.set(fechaISO, {
      calorias: previo.calorias + Math.max(0, aNumero(comida.calorias)),
      proteinas: previo.proteinas + Math.max(0, aNumero(comida.proteinas)),
      carbohidratos:
        previo.carbohidratos + Math.max(0, aNumero(comida.carbohidratos)),
      grasas: previo.grasas + Math.max(0, aNumero(comida.grasas)),
      numComidas: previo.numComidas + 1,
    });
  }

  const dias = [];
  for (let offset = -6; offset <= 0; offset += 1) {
    const fechaObj = sumarDias(fechaReferencia, offset);
    const fechaISO = fechaObj ? obtenerFechaLocalISO(fechaObj) : '';
    const totales = porDia.get(fechaISO) || {
      calorias: 0,
      proteinas: 0,
      carbohidratos: 0,
      grasas: 0,
      numComidas: 0,
    };

    const calorias = Math.round(totales.calorias);
    const proteinas = redondear(totales.proteinas, 1);
    const tieneRegistros = totales.numComidas > 0;

    const cumpleCalorias =
      tieneRegistros &&
      caloriasMeta > 0 &&
      Math.abs(calorias - caloriasMeta) <= caloriasMeta * 0.1;

    const cumpleProteinas =
      tieneRegistros &&
      proteinasMeta > 0 &&
      Math.abs(proteinas - proteinasMeta) <= proteinasMeta * 0.1;

    const { diaSemana, fechaCorta } = formatearEtiquetaDiaCorto(fechaISO);

    dias.push({
      fechaISO,
      diaSemana,
      fechaCorta,
      calorias,
      proteinas,
      carbohidratos: redondear(totales.carbohidratos, 1),
      grasas: redondear(totales.grasas, 1),
      numComidas: totales.numComidas,
      tieneRegistros,
      cumpleCalorias,
      cumpleProteinas,
    });
  }

  const diasConRegistros = dias.filter((d) => d.tieneRegistros);
  const totalRegistrados = diasConRegistros.length;

  const sumaCalorias = diasConRegistros.reduce((acc, d) => acc + d.calorias, 0);
  const sumaProteinas = diasConRegistros.reduce(
    (acc, d) => acc + d.proteinas,
    0
  );

  return {
    dias,
    caloriasMeta,
    proteinasMeta,
    totalDiasRegistrados: totalRegistrados,
    promedioCalorias:
      totalRegistrados > 0 ? Math.round(sumaCalorias / totalRegistrados) : 0,
    promedioProteinas:
      totalRegistrados > 0 ? redondear(sumaProteinas / totalRegistrados, 1) : 0,
    diasCumplidosCalorias: dias.filter((d) => d.cumpleCalorias).length,
    diasCumplidosProteinas: dias.filter((d) => d.cumpleProteinas).length,
  };
}

export default {
  normalizarRegistroPeso,
  ordenarPesosCronologico,
  ordenarPesosRecientes,
  guardarRegistroPesoEnLista,
  obtenerPesoMasReciente,
  calcularResumenPeso,
  calcularAdherenciaSemanal,
};
