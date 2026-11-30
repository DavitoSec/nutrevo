/**
 * Utilidades de las comidas registradas.
 * Mantienen un formato estable para localStorage y para los respaldos.
 */

function aNumero(valor) {
  const numero = typeof valor === 'number' ? valor : Number(valor);
  return Number.isFinite(numero) ? numero : 0;
}

function redondearUnDecimal(valor) {
  return Math.round(valor * 10) / 10;
}

/**
 * Genera un identificador único para una comida.
 *
 * @returns {string}
 */
export function crearIdComida() {
  try {
    if (globalThis.crypto?.randomUUID) return globalThis.crypto.randomUUID();
  } catch {
    // Se usa el respaldo inferior si crypto no está disponible.
  }

  return `comida-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

/**
 * Normaliza una comida para evitar datos corruptos en la interfaz.
 *
 * @param {object} comida
 * @returns {{
 *   id: string,
 *   nombre: string,
 *   calorias: number,
 *   proteinas: number,
 *   carbohidratos: number,
 *   grasas: number,
 *   imagen: string|null,
 *   nota: string,
 *   creadoEn: string
 * }}
 */
export function normalizarComida(comida = {}) {
  const fecha = new Date(comida.creadoEn);

  return {
    id:
      typeof comida.id === 'string' && comida.id.trim()
        ? comida.id
        : crearIdComida(),
    nombre:
      String(comida.nombre || '').trim().slice(0, 160) || 'Comida sin nombre',
    calorias: Math.max(0, Math.round(aNumero(comida.calorias))),
    proteinas: Math.max(0, redondearUnDecimal(aNumero(comida.proteinas))),
    carbohidratos: Math.max(
      0,
      redondearUnDecimal(aNumero(comida.carbohidratos))
    ),
    grasas: Math.max(0, redondearUnDecimal(aNumero(comida.grasas))),
    imagen:
      typeof comida.imagen === 'string' && comida.imagen.startsWith('data:image/')
        ? comida.imagen
        : null,
    nota: String(comida.nota || '').trim().slice(0, 500),
    creadoEn: Number.isNaN(fecha.getTime())
      ? new Date().toISOString()
      : fecha.toISOString(),
  };
}

/**
 * Calcula los totales consumidos de un listado de comidas.
 *
 * @param {Array<object>} comidas
 * @returns {{ calorias: number, proteinas: number, carbohidratos: number, grasas: number }}
 */
export function calcularTotalesComidas(comidas = []) {
  const lista = Array.isArray(comidas) ? comidas : [];

  const totales = lista.reduce(
    (acumulado, comida) => ({
      calorias: acumulado.calorias + aNumero(comida.calorias),
      proteinas: acumulado.proteinas + aNumero(comida.proteinas),
      carbohidratos:
        acumulado.carbohidratos + aNumero(comida.carbohidratos),
      grasas: acumulado.grasas + aNumero(comida.grasas),
    }),
    { calorias: 0, proteinas: 0, carbohidratos: 0, grasas: 0 }
  );

  return {
    calorias: Math.round(totales.calorias),
    proteinas: redondearUnDecimal(totales.proteinas),
    carbohidratos: redondearUnDecimal(totales.carbohidratos),
    grasas: redondearUnDecimal(totales.grasas),
  };
}

/**
 * Ordena las comidas de un día de más antigua a más reciente.
 *
 * @param {Array<object>} comidas
 * @returns {Array<object>}
 */
export function ordenarComidasPorHora(comidas = []) {
  return [...(Array.isArray(comidas) ? comidas : [])].sort((a, b) => {
    const fechaA = new Date(a?.creadoEn).getTime();
    const fechaB = new Date(b?.creadoEn).getTime();

    if (Number.isNaN(fechaA) && Number.isNaN(fechaB)) return 0;
    if (Number.isNaN(fechaA)) return 1;
    if (Number.isNaN(fechaB)) return -1;

    return fechaA - fechaB;
  });
}

export default {
  crearIdComida,
  normalizarComida,
  calcularTotalesComidas,
  ordenarComidasPorHora,
};
