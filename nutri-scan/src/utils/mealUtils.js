/**
 * Utilidades de las comidas registradas.
 * Mantienen un formato estable para localStorage y para los respaldos.
 */

import { emparejarIngrediente } from '../data/bdNutricional100g.js';

export const TOMAS_COMIDA = Object.freeze([
  'Desayuno',
  'Comida',
  'Cena',
  'Snack',
]);

/**
 * Determina la toma predeterminada según la hora local:
 * - Hasta 11:30 -> "Desayuno"
 * - 11:31 a 16:30 -> "Comida"
 * - Desde 19:30 -> "Cena"
 * - Resto de horas -> "Snack"
 *
 * @param {Date|string} fecha
 * @returns {'Desayuno'|'Comida'|'Cena'|'Snack'}
 */
export function obtenerTomaPorHora(fecha = new Date()) {
  const base = fecha instanceof Date ? fecha : new Date(fecha);
  const valida = Number.isNaN(base.getTime()) ? new Date() : base;
  const minutos = valida.getHours() * 60 + valida.getMinutes();

  if (minutos <= 11 * 60 + 30) return 'Desayuno';
  if (minutos <= 16 * 60 + 30) return 'Comida';
  if (minutos >= 19 * 60 + 30) return 'Cena';
  return 'Snack';
}

/**
 * Normaliza la etiqueta de toma conservando compatibilidad con registros antiguos.
 *
 * @param {string} toma
 * @param {Date|string} fechaFallback
 * @returns {'Desayuno'|'Comida'|'Cena'|'Snack'}
 */
export function normalizarToma(toma, fechaFallback = new Date()) {
  const limpia = String(toma || '').trim().toLowerCase();
  const encontrada = TOMAS_COMIDA.find((t) => t.toLowerCase() === limpia);
  return encontrada || obtenerTomaPorHora(fechaFallback);
}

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
  const fechaValida = Number.isNaN(fecha.getTime()) ? new Date() : fecha;

  const base = {
    id:
      typeof comida.id === 'string' && comida.id.trim()
        ? comida.id
        : crearIdComida(),
    nombre:
      String(comida.nombre || '').trim().slice(0, 160) || 'Comida sin nombre',
    toma: normalizarToma(comida.toma ?? comida.momento, fechaValida),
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
    creadoEn: fechaValida.toISOString(),
  };

  if (typeof comida.imagenId === 'string' && comida.imagenId.trim()) {
    base.imagenId = comida.imagenId.trim();
  }

  if (Array.isArray(comida.ingredientes) && comida.ingredientes.length > 0) {
    base.ingredientes = normalizarListaIngredientes(comida.ingredientes);
  }

  if (comida.esReceta) {
    base.esReceta = true;
  }

  return base;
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

/**
 * Normaliza un plato favorito para guardarlo en localStorage y respaldos.
 *
 * @param {object} favorito
 * @returns {object}
 */
export function normalizarFavorito(favorito = {}) {
  const base = normalizarComida(favorito);

  return {
    ...base,
    id:
      typeof favorito.id === 'string' && favorito.id.trim()
        ? favorito.id
        : `fav-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
  };
}

/**
 * Ordena los platos favoritos del más reciente al más antiguo.
 *
 * @param {Array<object>} favoritos
 * @returns {Array<object>}
 */
export function ordenarFavoritos(favoritos = []) {
  return [...(Array.isArray(favoritos) ? favoritos : [])].sort((a, b) => {
    const fechaA = new Date(a?.creadoEn).getTime();
    const fechaB = new Date(b?.creadoEn).getTime();

    if (Number.isNaN(fechaA) && Number.isNaN(fechaB)) return 0;
    if (Number.isNaN(fechaA)) return 1;
    if (Number.isNaN(fechaB)) return -1;

    return fechaB - fechaA;
  });
}

/**
 * Calcula calorías y macronutrientes de un alimento para un peso en gramos.
 *
 * @param {{ calorias100g: number, proteinas100g: number, carbohidratos100g: number, grasas100g: number }} alimento
 * @param {number} gramos
 * @returns {{ gramos: number, calorias: number, proteinas: number, carbohidratos: number, grasas: number }}
 */
export function calcularNutrientesPorGramos(alimento = {}, gramos = 0) {
  const peso = Math.max(0, aNumero(gramos));
  const factor = peso / 100;

  return {
    gramos: redondearUnDecimal(peso),
    calorias: Math.max(0, Math.round(aNumero(alimento.calorias100g) * factor)),
    proteinas: Math.max(
      0,
      redondearUnDecimal(aNumero(alimento.proteinas100g) * factor)
    ),
    carbohidratos: Math.max(
      0,
      redondearUnDecimal(aNumero(alimento.carbohidratos100g) * factor)
    ),
    grasas: Math.max(0, redondearUnDecimal(aNumero(alimento.grasas100g) * factor)),
  };
}

/**
 * Normaliza un ingrediente individual vinculado al catálogo BEDCA/USDA.
 *
 * @param {object} ingrediente
 * @param {number} indice
 * @returns {object}
 */
export function normalizarIngrediente(ingrediente = {}, indice = 0) {
  const gramos = Math.max(0, redondearUnDecimal(aNumero(ingrediente.gramos ?? ingrediente.grams)));
  const calorias100g = Math.max(
    0,
    aNumero(ingrediente.calorias_100g ?? ingrediente.calorias100g)
  );
  const proteinas100g = Math.max(
    0,
    aNumero(ingrediente.proteinas_100g ?? ingrediente.proteinas100g)
  );
  const carbohidratos100g = Math.max(
    0,
    aNumero(ingrediente.carbohidratos_100g ?? ingrediente.carbohidratos100g)
  );
  const grasas100g = Math.max(
    0,
    aNumero(ingrediente.grasas_100g ?? ingrediente.grasas100g)
  );

  const estadoMatch =
    ingrediente.estadoMatch === 'coincidencia' || ingrediente.alimentoId
      ? 'coincidencia'
      : ingrediente.estadoMatch === 'manual'
        ? 'manual'
        : 'sin_coincidencia';

  const salida = {
    id:
      typeof ingrediente.id === 'string' && ingrediente.id.trim()
        ? ingrediente.id
        : `ing-${Date.now()}-${indice}-${Math.random().toString(36).slice(2, 6)}`,
    alimentoId: ingrediente.alimentoId || null,
    nombre:
      String(ingrediente.nombre || ingrediente.name || 'Ingrediente')
        .trim()
        .slice(0, 120) || 'Ingrediente',
    nombreCatalogo: String(ingrediente.nombreCatalogo || '').trim().slice(0, 120),
    fuente: String(
      ingrediente.fuente ||
        (estadoMatch === 'coincidencia'
          ? 'BEDCA'
          : estadoMatch === 'manual'
            ? 'Manual'
            : 'Sin coincidencia')
    ).trim(),
    gramos,
    calorias_100g: calorias100g,
    proteinas_100g: redondearUnDecimal(proteinas100g),
    carbohidratos_100g: redondearUnDecimal(carbohidratos100g),
    grasas_100g: redondearUnDecimal(grasas100g),
    estadoMatch,
    notas: String(ingrediente.notas || ingrediente.notes || '').trim().slice(0, 200),
  };

  const caloriasDirectas = Math.max(0, aNumero(ingrediente.caloriasDirectas));
  const proteinasDirectas = Math.max(0, aNumero(ingrediente.proteinasDirectas));
  const carbohidratosDirectos = Math.max(
    0,
    aNumero(ingrediente.carbohidratosDirectos)
  );
  const grasasDirectas = Math.max(0, aNumero(ingrediente.grasasDirectas));

  if (
    caloriasDirectas > 0 ||
    proteinasDirectas > 0 ||
    carbohidratosDirectos > 0 ||
    grasasDirectas > 0
  ) {
    salida.caloriasDirectas = Math.round(caloriasDirectas);
    salida.proteinasDirectas = redondearUnDecimal(proteinasDirectas);
    salida.carbohidratosDirectos = redondearUnDecimal(carbohidratosDirectos);
    salida.grasasDirectas = redondearUnDecimal(grasasDirectas);
  }

  return salida;
}

/**
 * Normaliza un listado de ingredientes.
 *
 * @param {Array<object>} ingredientes
 * @returns {Array<object>}
 */
export function normalizarListaIngredientes(ingredientes = []) {
  if (!Array.isArray(ingredientes)) return [];
  return ingredientes
    .filter((item) => item && typeof item === 'object')
    .slice(0, 25)
    .map((item, idx) => normalizarIngrediente(item, idx));
}

/**
 * Calcula los nutrientes de un ingrediente a partir de su gramaje y valores por 100 g.
 *
 * @param {object} ingrediente
 * @returns {{ calorias: number, proteinas: number, carbohidratos: number, grasas: number }}
 */
export function calcularValoresIngrediente(ingrediente = {}) {
  const c100 = aNumero(ingrediente.calorias_100g ?? ingrediente.calorias100g);
  const p100 = aNumero(ingrediente.proteinas_100g ?? ingrediente.proteinas100g);
  const ch100 = aNumero(
    ingrediente.carbohidratos_100g ?? ingrediente.carbohidratos100g
  );
  const g100 = aNumero(ingrediente.grasas_100g ?? ingrediente.grasas100g);
  const tienePor100g = c100 > 0 || p100 > 0 || ch100 > 0 || g100 > 0;

  if (!tienePor100g && ingrediente.caloriasDirectas !== undefined) {
    return {
      calorias: Math.max(0, Math.round(aNumero(ingrediente.caloriasDirectas))),
      proteinas: Math.max(
        0,
        redondearUnDecimal(aNumero(ingrediente.proteinasDirectas))
      ),
      carbohidratos: Math.max(
        0,
        redondearUnDecimal(aNumero(ingrediente.carbohidratosDirectos))
      ),
      grasas: Math.max(0, redondearUnDecimal(aNumero(ingrediente.grasasDirectas))),
    };
  }

  const gramos = Math.max(0, aNumero(ingrediente.gramos));
  const factor = gramos / 100;

  return {
    calorias: Math.max(0, Math.round(c100 * factor)),
    proteinas: Math.max(0, redondearUnDecimal(p100 * factor)),
    carbohidratos: Math.max(0, redondearUnDecimal(ch100 * factor)),
    grasas: Math.max(0, redondearUnDecimal(g100 * factor)),
  };
}

/**
 * Suma calorías y macronutrientes totales de una lista de ingredientes.
 *
 * @param {Array<object>} ingredientes
 * @returns {{
 *   calorias: number,
 *   proteinas: number,
 *   carbohidratos: number,
 *   grasas: number,
 *   coincidenciasBD: number,
 *   pendientesRevision: number
 * }}
 */
export function sumarIngredientesPlato(ingredientes = []) {
  const lista = Array.isArray(ingredientes) ? ingredientes : [];
  let calorias = 0;
  let proteinas = 0;
  let carbohidratos = 0;
  let grasas = 0;
  let coincidenciasBD = 0;
  let pendientesRevision = 0;

  for (const item of lista) {
    const vals = calcularValoresIngrediente(item);
    calorias += vals.calorias;
    proteinas += vals.proteinas;
    carbohidratos += vals.carbohidratos;
    grasas += vals.grasas;

    if (item.estadoMatch === 'coincidencia' || item.estadoMatch === 'manual') {
      coincidenciasBD += 1;
    } else {
      pendientesRevision += 1;
    }
  }

  return {
    calorias: Math.round(calorias),
    proteinas: redondearUnDecimal(proteinas),
    carbohidratos: redondearUnDecimal(carbohidratos),
    grasas: redondearUnDecimal(grasas),
    coincidenciasBD,
    pendientesRevision,
  };
}

/**
 * Empareja ingredientes detectados por la IA contra la base BEDCA/USDA y
 * calcula en cliente las calorías y macros totales del plato.
 *
 * @param {Array<object>} ingredientesIA
 * @returns {{ ingredientes: Array<object>, totales: object }}
 */
export function resolverIngredientesDesdeBD(ingredientesIA = []) {
  const lista = Array.isArray(ingredientesIA) ? ingredientesIA : [];

  const resueltos = lista
    .filter((item) => item && typeof item === 'object')
    .slice(0, 25)
    .map((item, idx) => {
      const nombreOriginal = String(item.name || item.nombre || '')
        .trim()
        .slice(0, 120);
      const gramos = Math.max(
        0,
        redondearUnDecimal(aNumero(item.grams ?? item.gramos))
      );
      const notas = String(item.notes || item.notas || '').trim().slice(0, 200);
      const emparejado = emparejarIngrediente(nombreOriginal);

      if (emparejado.encontrado && emparejado.alimento) {
        const { alimento } = emparejado;
        return normalizarIngrediente(
          {
            alimentoId: alimento.id,
            nombre: nombreOriginal || alimento.nombre,
            nombreCatalogo: alimento.nombre,
            fuente: alimento.fuente,
            gramos,
            calorias_100g: alimento.calorias_100g,
            proteinas_100g: alimento.proteinas_100g,
            carbohidratos_100g: alimento.carbohidratos_100g,
            grasas_100g: alimento.grasas_100g,
            estadoMatch: 'coincidencia',
            notas,
          },
          idx
        );
      }

      return normalizarIngrediente(
        {
          alimentoId: null,
          nombre: nombreOriginal || 'Ingrediente sin identificar',
          nombreCatalogo: '',
          fuente: 'Requiere revisión',
          gramos,
          calorias_100g: 0,
          proteinas_100g: 0,
          carbohidratos_100g: 0,
          grasas_100g: 0,
          estadoMatch: 'sin_coincidencia',
          notas,
        },
        idx
      );
    });

  return {
    ingredientes: resueltos,
    totales: sumarIngredientesPlato(resueltos),
  };
}

/**
 * Propone un nombre legible en español combinando los ingredientes principales
 * de una receta (ej. "Gnochis con atún, queso y tomate frito").
 *
 * @param {Array<object>} elementos
 * @returns {string}
 */
export function proponerNombreReceta(elementos = []) {
  const lista = Array.isArray(elementos) ? elementos : [];
  const nombresLimpios = lista
    .map((item) =>
      String(item?.nombre || '')
        .replace(/\s*\(\d+(?:[.,]\d+)?\s*(?:g|ml)\)\s*$/i, '')
        .trim()
    )
    .filter(Boolean);

  if (nombresLimpios.length === 0) return 'Receta casera';
  if (nombresLimpios.length === 1) return nombresLimpios[0].slice(0, 160);

  const primero = nombresLimpios[0];
  const resto = nombresLimpios.slice(1, 5).map((n) => n.toLowerCase());

  if (resto.length === 1) {
    return `${primero} con ${resto[0]}`.slice(0, 160);
  }

  const ultimo = resto[resto.length - 1];
  const intermedios = resto.slice(0, -1).join(', ');
  return `${primero} con ${intermedios} y ${ultimo}`.slice(0, 160);
}

function formatearGramosEtiqueta(valor) {
  return new Intl.NumberFormat('es-ES', { maximumFractionDigits: 1 }).format(
    Math.max(0, aNumero(valor))
  );
}

/**
 * Obtiene el peso total en gramos de un elemento añadido a una receta
 * (a partir de sus ingredientes o de su campo `gramos`), o `null` si no aplica.
 *
 * @param {object} elemento
 * @returns {number|null}
 */
export function obtenerGramosElementoReceta(elemento = {}) {
  if (!elemento || typeof elemento !== 'object') return null;

  if (Array.isArray(elemento.ingredientes) && elemento.ingredientes.length > 0) {
    const suma = elemento.ingredientes.reduce(
      (acc, ing) => acc + Math.max(0, aNumero(ing?.gramos)),
      0
    );
    if (suma > 0) return redondearUnDecimal(suma);
  }

  if (elemento.gramos !== undefined && aNumero(elemento.gramos) > 0) {
    return redondearUnDecimal(aNumero(elemento.gramos));
  }

  return null;
}

/**
 * Actualiza el peso en gramos de un elemento de una receta y recalcula
 * automáticamente sus calorías y macronutrientes (tanto para productos con
 * valores por 100 g como Open Food Facts / BEDCA como para platos escalables).
 *
 * @param {object} elemento
 * @param {number} nuevosGramos
 * @returns {object}
 */
export function actualizarPesoElementoReceta(elemento = {}, nuevosGramos = 0) {
  if (!elemento || typeof elemento !== 'object') return elemento;

  const gramosObjetivo = Math.max(0, redondearUnDecimal(aNumero(nuevosGramos)));
  const nombreOriginal = String(elemento.nombre || 'Ingrediente').trim();

  const actualizarNombreConGramos = (base) => {
    if (/\(\s*\d+(?:[.,]\d+)?\s*(?:g|ml)\s*\)\s*$/i.test(base)) {
      return base
        .replace(
          /\(\s*\d+(?:[.,]\d+)?\s*(?:g|ml)\s*\)\s*$/i,
          `(${formatearGramosEtiqueta(gramosObjetivo)} g)`
        )
        .slice(0, 160);
    }
    return base;
  };

  if (Array.isArray(elemento.ingredientes) && elemento.ingredientes.length > 0) {
    let nuevosIngredientes;

    if (elemento.ingredientes.length === 1) {
      const unico = elemento.ingredientes[0];
      const tienePor100g =
        aNumero(unico.calorias_100g ?? unico.calorias100g) > 0 ||
        aNumero(unico.proteinas_100g ?? unico.proteinas100g) > 0 ||
        aNumero(unico.carbohidratos_100g ?? unico.carbohidratos100g) > 0 ||
        aNumero(unico.grasas_100g ?? unico.grasas100g) > 0;

      if (tienePor100g) {
        nuevosIngredientes = [{ ...unico, gramos: gramosObjetivo }];
      } else {
        const gramosPrevios = Math.max(0, aNumero(unico.gramos));
        const factor = gramosPrevios > 0 ? gramosObjetivo / gramosPrevios : 0;
        nuevosIngredientes = [
          {
            ...unico,
            gramos: gramosObjetivo,
            caloriasDirectas: Math.max(
              0,
              Math.round(aNumero(unico.caloriasDirectas ?? elemento.calorias) * factor)
            ),
            proteinasDirectas: Math.max(
              0,
              redondearUnDecimal(
                aNumero(unico.proteinasDirectas ?? elemento.proteinas) * factor
              )
            ),
            carbohidratosDirectos: Math.max(
              0,
              redondearUnDecimal(
                aNumero(unico.carbohidratosDirectos ?? elemento.carbohidratos) *
                  factor
              )
            ),
            grasasDirectas: Math.max(
              0,
              redondearUnDecimal(
                aNumero(unico.grasasDirectas ?? elemento.grasas) * factor
              )
            ),
          },
        ];
      }
    } else {
      const totalPrevio = elemento.ingredientes.reduce(
        (acc, ing) => acc + Math.max(0, aNumero(ing?.gramos)),
        0
      );
      const factor = totalPrevio > 0 ? gramosObjetivo / totalPrevio : 0;

      nuevosIngredientes = elemento.ingredientes.map((ing) => {
        const gramosEsc = redondearUnDecimal(Math.max(0, aNumero(ing.gramos)) * factor);
        if (ing.caloriasDirectas !== undefined) {
          return {
            ...ing,
            gramos: gramosEsc,
            caloriasDirectas: Math.max(0, Math.round(aNumero(ing.caloriasDirectas) * factor)),
            proteinasDirectas: Math.max(
              0,
              redondearUnDecimal(aNumero(ing.proteinasDirectas) * factor)
            ),
            carbohidratosDirectos: Math.max(
              0,
              redondearUnDecimal(aNumero(ing.carbohidratosDirectos) * factor)
            ),
            grasasDirectas: Math.max(
              0,
              redondearUnDecimal(aNumero(ing.grasasDirectas) * factor)
            ),
          };
        }
        return { ...ing, gramos: gramosEsc };
      });
    }

    const totales = sumarIngredientesPlato(nuevosIngredientes);
    return {
      ...elemento,
      nombre: actualizarNombreConGramos(nombreOriginal),
      gramos: gramosObjetivo,
      calorias: totales.calorias,
      proteinas: totales.proteinas,
      carbohidratos: totales.carbohidratos,
      grasas: totales.grasas,
      ingredientes: nuevosIngredientes,
    };
  }

  const gramosBase = Math.max(0, aNumero(elemento.gramos));
  const factor = gramosBase > 0 ? gramosObjetivo / gramosBase : 0;

  return {
    ...elemento,
    nombre: actualizarNombreConGramos(nombreOriginal),
    gramos: gramosObjetivo,
    calorias: Math.max(0, Math.round(aNumero(elemento.calorias) * factor)),
    proteinas: Math.max(0, redondearUnDecimal(aNumero(elemento.proteinas) * factor)),
    carbohidratos: Math.max(
      0,
      redondearUnDecimal(aNumero(elemento.carbohidratos) * factor)
    ),
    grasas: Math.max(0, redondearUnDecimal(aNumero(elemento.grasas) * factor)),
  };
}

/**
 * Consolida varios alimentos o sub-platos acumulados en una única receta lista
 * para revisar, editar o guardar.
 *
 * @param {Array<object>} elementos
 * @param {{ toma?: string }} opciones
 * @returns {object}
 */
export function consolidarReceta(elementos = [], opciones = {}) {
  const lista = Array.isArray(elementos) ? elementos : [];
  const ingredientesConsolidados = [];
  let primeraImagen = null;
  const notasUnicas = [];

  for (let i = 0; i < lista.length; i += 1) {
    const item = lista[i];
    if (!item || typeof item !== 'object') continue;

    if (!primeraImagen && typeof item.imagen === 'string' && item.imagen.startsWith('data:image/')) {
      primeraImagen = item.imagen;
    }

    if (item.nota && !notasUnicas.includes(item.nota)) {
      notasUnicas.push(item.nota);
    }

    if (Array.isArray(item.ingredientes) && item.ingredientes.length > 0) {
      for (const sub of item.ingredientes) {
        ingredientesConsolidados.push(
          normalizarIngrediente(
            {
              ...sub,
              id: `rec-${i}-${ingredientesConsolidados.length}-${Date.now()}`,
            },
            ingredientesConsolidados.length
          )
        );
      }
    } else {
      ingredientesConsolidados.push(
        normalizarIngrediente(
          {
            id: `rec-${i}-${ingredientesConsolidados.length}-${Date.now()}`,
            nombre: item.nombre || 'Ingrediente',
            fuente: 'Manual',
            gramos: aNumero(item.gramos),
            caloriasDirectas: aNumero(item.calorias),
            proteinasDirectas: aNumero(item.proteinas),
            carbohidratosDirectos: aNumero(item.carbohidratos),
            grasasDirectas: aNumero(item.grasas),
            estadoMatch: 'manual',
            notas: item.nota || '',
          },
          ingredientesConsolidados.length
        )
      );
    }
  }

  const totales = calcularTotalesComidas(lista);

  return {
    nombre: proponerNombreReceta(lista),
    toma: normalizarToma(opciones.toma, new Date()),
    calorias: totales.calorias,
    proteinas: totales.proteinas,
    carbohidratos: totales.carbohidratos,
    grasas: totales.grasas,
    imagen: primeraImagen,
    nota: notasUnicas.join(' · ').slice(0, 500),
    ingredientes: ingredientesConsolidados,
    esReceta: true,
  };
}

/**
 * Extrae el Base64 de un registro (comida, receta o favorito) para guardarlo en
 * IndexedDB y deja solo la referencia `imagenId` en localStorage.
 *
 * @param {object} registro
 * @param {{ prefijo?: string, forzarNuevoId?: boolean }} [opciones]
 */
export function aligerarRegistroConImagen(registro = {}, opciones = {}) {
  if (!registro || typeof registro !== 'object') {
    return { registroLigero: registro, entradaImagen: null };
  }

  const prefijo = String(opciones.prefijo || 'img').trim() || 'img';
  const tieneDataUrl =
    typeof registro.imagen === 'string' &&
    registro.imagen.startsWith('data:image/');

  if (!tieneDataUrl) {
    return {
      registroLigero: registro,
      entradaImagen: null,
    };
  }

  const idBase =
    typeof registro.id === 'string' && registro.id.trim()
      ? registro.id.trim()
      : crearIdComida();
  const imagenId =
    !opciones.forzarNuevoId &&
    typeof registro.imagenId === 'string' &&
    registro.imagenId.trim()
      ? registro.imagenId.trim()
      : `${prefijo}_${idBase}`;

  return {
    registroLigero: {
      ...registro,
      imagen: null,
      imagenId,
    },
    entradaImagen: {
      id: imagenId,
      dataUrl: registro.imagen,
    },
  };
}

/**
 * Rehidrata un registro usando su `imagen` en línea o su referencia `imagenId`
 * en el mapa cargado desde IndexedDB.
 *
 * @param {object} registro
 * @param {Record<string, string>} mapaImagenes
 */
export function rehidratarRegistroConImagen(registro, mapaImagenes = {}) {
  if (!registro || typeof registro !== 'object') return registro;

  if (
    typeof registro.imagen === 'string' &&
    registro.imagen.startsWith('data:image/')
  ) {
    return registro;
  }

  const imagenId =
    typeof registro.imagenId === 'string' ? registro.imagenId.trim() : '';
  if (!imagenId) return registro;

  const dataUrl = mapaImagenes?.[imagenId];
  if (typeof dataUrl === 'string' && dataUrl.startsWith('data:image/')) {
    return {
      ...registro,
      imagen: dataUrl,
    };
  }

  return registro;
}

export default {
  TOMAS_COMIDA,
  obtenerTomaPorHora,
  normalizarToma,
  crearIdComida,
  normalizarComida,
  normalizarFavorito,
  normalizarIngrediente,
  normalizarListaIngredientes,
  calcularValoresIngrediente,
  sumarIngredientesPlato,
  resolverIngredientesDesdeBD,
  proponerNombreReceta,
  obtenerGramosElementoReceta,
  actualizarPesoElementoReceta,
  consolidarReceta,
  aligerarRegistroConImagen,
  rehidratarRegistroConImagen,
  calcularTotalesComidas,
  calcularNutrientesPorGramos,
  ordenarComidasPorHora,
  ordenarFavoritos,
};
