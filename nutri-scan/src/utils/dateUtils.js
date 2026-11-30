/**
 * Utilidades de fecha para NutriScan.
 * Se trabaja siempre con fechas locales en formato YYYY-MM-DD para evitar
 * desplazamientos de día provocados por UTC.
 */

function dosDigitos(valor) {
  return String(valor).padStart(2, '0');
}

/**
 * Devuelve la fecha local en formato YYYY-MM-DD.
 *
 * @param {Date} fecha
 * @returns {string}
 */
export function obtenerFechaLocalISO(fecha = new Date()) {
  const base = fecha instanceof Date ? fecha : new Date(fecha);

  if (Number.isNaN(base.getTime())) return '';

  return `${base.getFullYear()}-${dosDigitos(base.getMonth() + 1)}-${dosDigitos(
    base.getDate()
  )}`;
}

/**
 * Convierte YYYY-MM-DD en una fecha local.
 *
 * @param {string} fechaIso
 * @returns {Date|null}
 */
export function fechaDesdeISO(fechaIso) {
  const coincidencia = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(fechaIso || '').trim());
  if (!coincidencia) return null;

  const anio = Number(coincidencia[1]);
  const mes = Number(coincidencia[2]);
  const dia = Number(coincidencia[3]);
  const fecha = new Date(anio, mes - 1, dia);

  if (
    fecha.getFullYear() !== anio ||
    fecha.getMonth() !== mes - 1 ||
    fecha.getDate() !== dia
  ) {
    return null;
  }

  return fecha;
}

/**
 * Suma o resta días sin mutar la fecha original.
 *
 * @param {Date|string} fecha
 * @param {number} dias
 * @returns {Date|null}
 */
export function sumarDias(fecha, dias) {
  const base = fecha instanceof Date ? new Date(fecha.getTime()) : fechaDesdeISO(fecha);
  if (!base || Number.isNaN(base.getTime())) return null;

  base.setDate(base.getDate() + Math.trunc(Number(dias) || 0));
  return base;
}

/**
 * Fecha larga en español: "Lunes, 30 de noviembre".
 *
 * @param {Date|string} fecha
 * @returns {string}
 */
export function formatearFechaLarga(fecha) {
  const base =
    fecha instanceof Date ? fecha : fechaDesdeISO(fecha) || new Date(fecha);

  if (!base || Number.isNaN(base.getTime())) return '';

  const texto = new Intl.DateTimeFormat('es-ES', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  }).format(base);

  return texto.charAt(0).toUpperCase() + texto.slice(1);
}

/**
 * Hora local de un registro: "14:35".
 *
 * @param {Date|string} fecha
 * @returns {string}
 */
export function formatearHora(fecha) {
  const base = fecha instanceof Date ? fecha : new Date(fecha);
  if (!base || Number.isNaN(base.getTime())) return '';

  return new Intl.DateTimeFormat('es-ES', {
    hour: '2-digit',
    minute: '2-digit',
  }).format(base);
}

/**
 * Etiqueta amigable para la navegación histórica.
 *
 * @param {string} fechaIso
 * @param {Date} referencia
 * @returns {string}
 */
export function etiquetaFecha(fechaIso, referencia = new Date()) {
  const hoy = obtenerFechaLocalISO(referencia);
  const ayer = obtenerFechaLocalISO(sumarDias(referencia, -1));

  if (fechaIso === hoy) return 'Hoy';
  if (fechaIso === ayer) return 'Ayer';

  return formatearFechaLarga(fechaIso);
}

/**
 * Indica si una fecha ISO es posterior a hoy.
 *
 * @param {string} fechaIso
 * @param {Date} referencia
 * @returns {boolean}
 */
export function esFechaFutura(fechaIso, referencia = new Date()) {
  return String(fechaIso || '') > obtenerFechaLocalISO(referencia);
}

export default {
  obtenerFechaLocalISO,
  fechaDesdeISO,
  sumarDias,
  formatearFechaLarga,
  formatearHora,
  etiquetaFecha,
  esFechaFutura,
};
