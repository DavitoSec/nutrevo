/**
 * Cálculos nutricionales puros de NutriScan.
 *
 * Este módulo no depende de React ni del DOM. Los componentes visuales deben
 * importar estas funciones y limitarse a presentar sus resultados.
 */

export const SEXOS = Object.freeze({
  HOMBRE: 'hombre',
  MUJER: 'mujer',
});

export const OBJETIVOS = Object.freeze({
  DEFICIT: 'deficit',
  MANTENIMIENTO: 'mantenimiento',
  SUPERAVIT: 'superavit',
});

export const UNIDADES_ACTIVIDAD = Object.freeze({
  KM: 'km',
  PASOS: 'pasos',
});

export const CONSTANTES = Object.freeze({
  PASOS_POR_KM: 1300,
  KCAL_POR_KM_POR_KG: 0.75,
  KCAL_POR_KG_PESO: 7700,
  DIAS_POR_SEMANA: 7,
  LIMITE_CALORICO_MINIMO: 1200,
  PROTEINA_G_POR_KG: 2.0,
  PROTEINA_SEDENTARIO_G_POR_KG: 1.0,
  PROTEINA_MANTENIMIENTO_G_POR_KG: 1.5,
  PROTEINA_SUPERAVIT_G_POR_KG: 1.8,
  PROTEINA_DEFICIT_G_POR_KG: 2.2,
  GRASA_G_POR_KG: 0.8,
  GRASA_PORCENTAJE_MIN: 0.2,
  GRASA_PORCENTAJE_MAX: 0.3,
  PROTEINA_MIN_MANUAL_G_POR_KG: 0.8,
  PROTEINA_MAX_MANUAL_G_POR_KG: 2.6,
  GRASA_MIN_MANUAL_G_POR_KG: 0.55,
  GRASA_MIN_MANUAL_PCT: 0.15,
  GRASA_MAX_MANUAL_G_POR_KG: 1.5,
  GRASA_MAX_MANUAL_PCT: 0.4,
  CARBO_MIN_MANUAL_G: 50,
  CARBO_MIN_MANUAL_G_POR_KG: 0.8,
  KCAL_POR_GRAMO_PROTEINA: 4,
  KCAL_POR_GRAMO_CARBO: 4,
  KCAL_POR_GRAMO_GRASA: 9,
  AJUSTE_DEFICIT_CLASICO: -400,
  AJUSTE_MANTENIMIENTO_CLASICO: 0,
  AJUSTE_SUPERAVIT_CLASICO: 300,
  SEMANAS_POR_MES_PROMEDIO: 4.345,
});

// Rangos de ritmo semanal expresados en kg/semana.
export const RANGOS_RITMO = Object.freeze({
  [OBJETIVOS.DEFICIT]: Object.freeze({
    minimo: 0.15,
    maximo: 1.0,
    recomendadoMinimo: 0.3,
    recomendadoMaximo: 0.6,
    paso: 0.05,
  }),
  [OBJETIVOS.MANTENIMIENTO]: Object.freeze({
    minimo: 0,
    maximo: 0,
    recomendadoMinimo: 0,
    recomendadoMaximo: 0,
    paso: 0,
  }),
  [OBJETIVOS.SUPERAVIT]: Object.freeze({
    minimo: 0.1,
    maximo: 0.6,
    recomendadoMinimo: 0.15,
    recomendadoMaximo: 0.35,
    paso: 0.05,
  }),
});

export const ETIQUETAS_RITMO = Object.freeze({
  RECOMENDADO: 'Ritmo recomendado (sostenible)',
  CONSERVADOR: 'Ritmo conservador',
  AGRESIVO: 'Ritmo agresivo (mayor fatiga / riesgo de pérdida muscular o exceso graso)',
  MANTENIMIENTO: 'Mantenimiento',
});

export const ETIQUETAS_OBJETIVO = Object.freeze({
  [OBJETIVOS.DEFICIT]: 'Déficit calórico',
  [OBJETIVOS.MANTENIMIENTO]: 'Mantenimiento',
  [OBJETIVOS.SUPERAVIT]: 'Superávit calórico',
});

function aNumero(valor, valorPorDefecto = 0) {
  const numero = typeof valor === 'number' ? valor : Number(valor);
  return Number.isFinite(numero) ? numero : valorPorDefecto;
}

function limitar(valor, minimo, maximo) {
  return Math.min(Math.max(valor, minimo), maximo);
}

function redondear(valor, decimales = 2) {
  const factor = 10 ** decimales;
  return Math.round((valor + Number.EPSILON) * factor) / factor;
}

function pluralizar(cantidad, singular, plural) {
  return `${cantidad} ${cantidad === 1 ? singular : plural}`;
}

/**
 * Calcula la Tasa Metabólica Basal con la ecuación de Mifflin-St Jeor.
 * La fórmula se aplica sin redondeos intermedios.
 *
 * @param {{ sexo: string, pesoKg: number, alturaCm: number, edad: number }} datos
 * @returns {number} TMB en kcal/día.
 */
export function calcularTMB({ sexo, pesoKg, alturaCm, edad } = {}) {
  const peso = aNumero(pesoKg);
  const altura = aNumero(alturaCm);
  const anos = aNumero(edad);
  const ajusteSexo = sexo === SEXOS.MUJER ? -161 : 5;

  return 10 * peso + 6.25 * altura - 5 * anos + ajusteSexo;
}

/**
 * Devuelve el multiplicador de actividad según los días de fuerza semanales.
 * 0 días: 1.20 | 1-2: 1.30 | 3-4: 1.40 | 5-6: 1.50 | 7: 1.55
 *
 * @param {number} diasEntrenamiento
 * @returns {number}
 */
export function obtenerFactorFuerza(diasEntrenamiento) {
  const dias = limitar(Math.round(aNumero(diasEntrenamiento)), 0, 7);

  if (dias === 0) return 1.2;
  if (dias <= 2) return 1.3;
  if (dias <= 4) return 1.4;
  if (dias <= 6) return 1.5;
  return 1.55;
}

/**
 * Convierte kilómetros a pasos con la equivalencia 1 km = 1300 pasos.
 *
 * @param {number} km
 * @returns {number}
 */
export function kmAPasos(km) {
  return Math.round(Math.max(0, aNumero(km)) * CONSTANTES.PASOS_POR_KM);
}

/**
 * Convierte pasos a kilómetros con la equivalencia 1 km = 1300 pasos.
 *
 * @param {number} pasos
 * @returns {number}
 */
export function pasosAKm(pasos) {
  return Math.max(0, aNumero(pasos)) / CONSTANTES.PASOS_POR_KM;
}

/**
 * Gasto extra por actividad cardiovascular introducido en kilómetros.
 *
 * @param {number} pesoKg
 * @param {number} km
 * @returns {number} kcal adicionales.
 */
export function calcularKcalCardioDesdeKm(pesoKg, km) {
  return Math.max(0, aNumero(km)) * Math.max(0, aNumero(pesoKg)) * CONSTANTES.KCAL_POR_KM_POR_KG;
}

/**
 * Gasto extra por actividad cardiovascular introducido en pasos.
 *
 * @param {number} pesoKg
 * @param {number} pasos
 * @returns {number} kcal adicionales.
 */
export function calcularKcalCardioDesdePasos(pesoKg, pasos) {
  return (
    (Math.max(0, aNumero(pasos)) / CONSTANTES.PASOS_POR_KM) *
    Math.max(0, aNumero(pesoKg)) *
    CONSTANTES.KCAL_POR_KM_POR_KG
  );
}

/**
 * Calcula las kcal de cardio/NEAT según la unidad elegida.
 *
 * @param {{ pesoKg: number, unidad?: string, km?: number, pasos?: number }} datos
 * @returns {number}
 */
export function calcularKcalCardio({
  pesoKg,
  unidad = UNIDADES_ACTIVIDAD.KM,
  km = 0,
  pasos = 0,
} = {}) {
  if (unidad === UNIDADES_ACTIVIDAD.PASOS) {
    return calcularKcalCardioDesdePasos(pesoKg, pasos);
  }

  return calcularKcalCardioDesdeKm(pesoKg, km);
}

/**
 * Gasto calórico total diario.
 *
 * @param {{ tmb: number, factorFuerza: number, kcalCardio?: number }} datos
 * @returns {number}
 */
export function calcularTDEE({ tmb, factorFuerza, kcalCardio = 0 } = {}) {
  return aNumero(tmb) * aNumero(factorFuerza) + aNumero(kcalCardio);
}

/**
 * Devuelve una copia de los límites y de la zona recomendada del ritmo.
 *
 * @param {string} objetivo
 * @returns {{ minimo: number, maximo: number, recomendadoMinimo: number, recomendadoMaximo: number, paso: number }}
 */
export function obtenerRangoRitmo(objetivo) {
  const rango = RANGOS_RITMO[objetivo] || RANGOS_RITMO[OBJETIVOS.MANTENIMIENTO];
  return { ...rango };
}

/**
 * Ritmo inicial sugerido para el control deslizante.
 *
 * @param {string} objetivo
 * @returns {number} kg/semana.
 */
export function obtenerRitmoInicial(objetivo) {
  if (objetivo === OBJETIVOS.DEFICIT) return 0.45;
  if (objetivo === OBJETIVOS.SUPERAVIT) return 0.25;
  return 0;
}

/**
 * Limita el ritmo al rango permitido por el objetivo.
 *
 * @param {number} ritmoSemanalKg
 * @param {string} objetivo
 * @returns {number}
 */
export function limitarRitmoSemanal(ritmoSemanalKg, objetivo) {
  if (objetivo === OBJETIVOS.MANTENIMIENTO) return 0;

  const rango = obtenerRangoRitmo(objetivo);
  const valor = aNumero(ritmoSemanalKg, obtenerRitmoInicial(objetivo));

  return redondear(limitar(valor, rango.minimo, rango.maximo), 2);
}

/**
 * Evalúa si el ritmo es conservador, recomendado o agresivo.
 *
 * @param {number} ritmoSemanalKg
 * @param {string} objetivo
 * @returns {{ estado: string, etiqueta: string, recomendado: boolean, nivel: string }}
 */
export function evaluarRitmoSemanal(ritmoSemanalKg, objetivo) {
  if (objetivo === OBJETIVOS.MANTENIMIENTO) {
    return {
      estado: 'mantenimiento',
      etiqueta: ETIQUETAS_RITMO.MANTENIMIENTO,
      recomendado: true,
      nivel: 'neutral',
    };
  }

  const rango = obtenerRangoRitmo(objetivo);
  const ritmo = aNumero(ritmoSemanalKg);

  if (ritmo < rango.recomendadoMinimo) {
    return {
      estado: 'conservador',
      etiqueta: ETIQUETAS_RITMO.CONSERVADOR,
      recomendado: false,
      nivel: 'info',
    };
  }

  if (ritmo > rango.recomendadoMaximo) {
    return {
      estado: 'agresivo',
      etiqueta: ETIQUETAS_RITMO.AGRESIVO,
      recomendado: false,
      nivel: 'peligro',
    };
  }

  return {
    estado: 'recomendado',
    etiqueta: ETIQUETAS_RITMO.RECOMENDADO,
    recomendado: true,
    nivel: 'exito',
  };
}

/**
 * Ajuste calórico diario a partir del ritmo semanal.
 * Equivalencia: 7700 kcal por kg de peso.
 *
 * @param {number} ritmoSemanalKg
 * @returns {number} kcal/día (siempre positivo).
 */
export function calcularAjusteCaloricoDiario(ritmoSemanalKg) {
  return Math.round(
    (Math.abs(aNumero(ritmoSemanalKg)) * CONSTANTES.KCAL_POR_KG_PESO) / CONSTANTES.DIAS_POR_SEMANA
  );
}

/**
 * Calorías objetivo dinámicas según el ritmo semanal elegido.
 * En déficit se aplica un límite inferior de seguridad de 1200 kcal.
 *
 * @param {{ tdee: number, objetivo: string, ritmoSemanalKg?: number }} datos
 * @returns {number}
 */
export function calcularCaloriasObjetivo({ tdee, objetivo, ritmoSemanalKg } = {}) {
  const gasto = Math.max(0, aNumero(tdee));

  if (objetivo === OBJETIVOS.MANTENIMIENTO) {
    return Math.round(gasto);
  }

  const ritmo = limitarRitmoSemanal(ritmoSemanalKg, objetivo);
  const ajuste = calcularAjusteCaloricoDiario(ritmo);

  if (objetivo === OBJETIVOS.DEFICIT) {
    return Math.max(CONSTANTES.LIMITE_CALORICO_MINIMO, Math.round(gasto - ajuste));
  }

  return Math.round(gasto + ajuste);
}

/**
 * Variante clásica solicitada originalmente: -400 / 0 / +300 kcal.
 * Se mantiene como utilidad independiente y no aplica el límite de 1200 kcal.
 *
 * @param {number} tdee
 * @param {string} objetivo
 * @returns {number}
 */
export function calcularCaloriasObjetivoClasico(tdee, objetivo) {
  const gasto = Math.max(0, aNumero(tdee));

  if (objetivo === OBJETIVOS.DEFICIT) {
    return Math.round(gasto + CONSTANTES.AJUSTE_DEFICIT_CLASICO);
  }

  if (objetivo === OBJETIVOS.SUPERAVIT) {
    return Math.round(gasto + CONSTANTES.AJUSTE_SUPERAVIT_CLASICO);
  }

  return Math.round(gasto + CONSTANTES.AJUSTE_MANTENIMIENTO_CLASICO);
}

/**
 * Devuelve el multiplicador de proteína recomendado (g/kg) según los días de
 * entrenamiento de fuerza semanales y el objetivo nutricional:
 * - Sedentario (0 días): 1,0 g/kg independientemente del objetivo.
 * - Fuerza (>= 1 día): 1,5 g/kg (mantener) | 1,8 g/kg (superávit) | 2,2 g/kg (déficit).
 *
 * @param {{ diasEntrenamiento?: number, objetivo?: string }} datos
 * @returns {number}
 */
export function obtenerFactorProteina({
  diasEntrenamiento = 0,
  objetivo = OBJETIVOS.MANTENIMIENTO,
} = {}) {
  const dias = limitar(Math.round(aNumero(diasEntrenamiento)), 0, 7);

  if (dias === 0) {
    return CONSTANTES.PROTEINA_SEDENTARIO_G_POR_KG;
  }

  if (objetivo === OBJETIVOS.DEFICIT) {
    return CONSTANTES.PROTEINA_DEFICIT_G_POR_KG;
  }

  if (objetivo === OBJETIVOS.SUPERAVIT) {
    return CONSTANTES.PROTEINA_SUPERAVIT_G_POR_KG;
  }

  return CONSTANTES.PROTEINA_MANTENIMIENTO_G_POR_KG;
}

function describirAjusteGrasas(ajusteGrasas) {
  if (ajusteGrasas === 'minimo_20') {
    return 'Reajustadas al mínimo del 20 %';
  }
  if (ajusteGrasas === 'maximo_30') {
    return 'Reajustadas al máximo del 30 %';
  }
  if (ajusteGrasas === 'personalizado') {
    return 'Ajuste manual';
  }
  return 'Base 0,8 g/kg';
}

function construirResultadoMacros({
  proteinas_g,
  grasas_g,
  carbohidratos_g,
  caloriasObjetivo,
  pesoKg,
  proteinaPorKg,
  ajusteGrasas,
  esPersonalizado = false,
}) {
  const p = Math.max(0, Math.round(aNumero(proteinas_g)));
  const g = Math.max(0, Math.round(aNumero(grasas_g)));
  const c = Math.max(0, Math.round(aNumero(carbohidratos_g)));
  const peso = Math.max(0, aNumero(pesoKg));
  const caloriasRef = Math.max(0, aNumero(caloriasObjetivo));

  const caloriasProteinas = p * CONSTANTES.KCAL_POR_GRAMO_PROTEINA;
  const caloriasGrasas = g * CONSTANTES.KCAL_POR_GRAMO_GRASA;
  const caloriasCarbohidratos = c * CONSTANTES.KCAL_POR_GRAMO_CARBO;
  const caloriasTotales = caloriasProteinas + caloriasGrasas + caloriasCarbohidratos;
  const basePct = caloriasRef > 0 ? caloriasRef : caloriasTotales;

  const porcentaje = (kcal) =>
    basePct > 0 ? Math.round((kcal / basePct) * 100) : 0;

  return {
    proteinas_g: p,
    grasas_g: g,
    carbohidratos_g: c,
    calorias_proteinas: caloriasProteinas,
    calorias_grasas: caloriasGrasas,
    calorias_carbohidratos: caloriasCarbohidratos,
    calorias_restantes: caloriasRef - (caloriasProteinas + caloriasGrasas),
    calorias_totales: caloriasTotales,
    porcentaje_proteinas: porcentaje(caloriasProteinas),
    porcentaje_grasas: porcentaje(caloriasGrasas),
    porcentaje_carbohidratos: porcentaje(caloriasCarbohidratos),
    proteina_por_kg:
      proteinaPorKg !== undefined
        ? redondear(proteinaPorKg, 2)
        : peso > 0
          ? redondear(p / peso, 2)
          : 0,
    grasa_por_kg_objetivo: CONSTANTES.GRASA_G_POR_KG,
    grasa_por_kg_real: peso > 0 ? redondear(g / peso, 2) : 0,
    carbo_por_kg_real: peso > 0 ? redondear(c / peso, 2) : 0,
    ajuste_grasas: ajusteGrasas,
    etiqueta_ajuste_grasas: describirAjusteGrasas(ajusteGrasas),
    es_personalizado: Boolean(esPersonalizado),
  };
}

/**
 * Reparto diario automático de macronutrientes:
 * - Proteínas: 1,0 g/kg (sedentario) o 1,5 / 1,8 / 2,2 g/kg según objetivo.
 * - Grasas: base 0,8 g/kg acotada entre el 20 % y el 30 % de calorías objetivo.
 * - Carbohidratos: calorías restantes divididas entre 4.
 *
 * @param {{
 *   pesoKg: number,
 *   caloriasObjetivo: number,
 *   diasEntrenamiento?: number,
 *   objetivo?: string
 * }} datos
 */
export function calcularMacros({
  pesoKg,
  caloriasObjetivo,
  diasEntrenamiento = 0,
  objetivo = OBJETIVOS.MANTENIMIENTO,
} = {}) {
  const peso = Math.max(0, aNumero(pesoKg));
  const calorias = Math.max(0, aNumero(caloriasObjetivo));

  const factorProteina = obtenerFactorProteina({
    diasEntrenamiento,
    objetivo,
  });
  const proteinas_g = Math.round(peso * factorProteina);

  const grasasBaseG = Math.round(peso * CONSTANTES.GRASA_G_POR_KG);
  const kcalGrasasBase = grasasBaseG * CONSTANTES.KCAL_POR_GRAMO_GRASA;
  let grasas_g = grasasBaseG;
  let ajusteGrasas = 'base_0_8';

  if (calorias > 0) {
    const minKcalGrasas = CONSTANTES.GRASA_PORCENTAJE_MIN * calorias;
    const maxKcalGrasas = CONSTANTES.GRASA_PORCENTAJE_MAX * calorias;

    if (kcalGrasasBase < minKcalGrasas) {
      grasas_g = Math.round(minKcalGrasas / CONSTANTES.KCAL_POR_GRAMO_GRASA);
      ajusteGrasas = 'minimo_20';
    } else if (kcalGrasasBase > maxKcalGrasas) {
      grasas_g = Math.round(maxKcalGrasas / CONSTANTES.KCAL_POR_GRAMO_GRASA);
      ajusteGrasas = 'maximo_30';
    }
  }

  const caloriasRestantes =
    calorias -
    (proteinas_g * CONSTANTES.KCAL_POR_GRAMO_PROTEINA +
      grasas_g * CONSTANTES.KCAL_POR_GRAMO_GRASA);
  const carbohidratos_g = Math.max(
    0,
    Math.round(caloriasRestantes / CONSTANTES.KCAL_POR_GRAMO_CARBO)
  );

  return construirResultadoMacros({
    proteinas_g,
    grasas_g,
    carbohidratos_g,
    caloriasObjetivo: calorias,
    pesoKg: peso,
    proteinaPorKg: factorProteina,
    ajusteGrasas,
    esPersonalizado: false,
  });
}

/**
 * Calcula los límites fisiológicos de seguridad para el ajuste manual de
 * proteínas, grasas y carbohidratos.
 *
 * @param {{ pesoKg: number, caloriasObjetivo: number }} datos
 */
export function obtenerLimitesMacros({ pesoKg, caloriasObjetivo } = {}) {
  const peso = Math.max(30, aNumero(pesoKg, 75));
  const calorias = Math.max(CONSTANTES.LIMITE_CALORICO_MINIMO, aNumero(caloriasObjetivo, 1800));

  const minPTeorico = Math.max(0, Math.round(peso * CONSTANTES.PROTEINA_MIN_MANUAL_G_POR_KG));
  const maxPTeorico = Math.max(
    minPTeorico,
    Math.round(peso * CONSTANTES.PROTEINA_MAX_MANUAL_G_POR_KG)
  );

  const minGPorPeso = Math.round(peso * CONSTANTES.GRASA_MIN_MANUAL_G_POR_KG);
  const minGPorPct = Math.round(
    (CONSTANTES.GRASA_MIN_MANUAL_PCT * calorias) / CONSTANTES.KCAL_POR_GRAMO_GRASA
  );
  const minGTeorico = Math.max(0, minGPorPeso, minGPorPct);

  const maxGPorPeso = Math.round(peso * CONSTANTES.GRASA_MAX_MANUAL_G_POR_KG);
  const maxGPorPct = Math.round(
    (CONSTANTES.GRASA_MAX_MANUAL_PCT * calorias) / CONSTANTES.KCAL_POR_GRAMO_GRASA
  );
  const maxGTeorico = Math.max(minGTeorico, Math.min(maxGPorPeso, maxGPorPct));

  const minCTeorico = Math.max(
    CONSTANTES.CARBO_MIN_MANUAL_G,
    Math.round(peso * CONSTANTES.CARBO_MIN_MANUAL_G_POR_KG)
  );

  // Garantiza coherencia matemática incluso en pesos altos con calorías en el suelo de 1200 kcal.
  let minP = minPTeorico;
  let minG = minGTeorico;
  let minC = minCTeorico;
  const sumaMinKcal =
    minP * CONSTANTES.KCAL_POR_GRAMO_PROTEINA +
    minG * CONSTANTES.KCAL_POR_GRAMO_GRASA +
    minC * CONSTANTES.KCAL_POR_GRAMO_CARBO;

  if (sumaMinKcal > calorias) {
    const disponibleC = Math.max(
      0,
      Math.floor(
        (calorias -
          minP * CONSTANTES.KCAL_POR_GRAMO_PROTEINA -
          minG * CONSTANTES.KCAL_POR_GRAMO_GRASA) /
          CONSTANTES.KCAL_POR_GRAMO_CARBO
      )
    );
    minC = Math.min(minCTeorico, Math.max(CONSTANTES.CARBO_MIN_MANUAL_G, disponibleC));
    if (
      minP * CONSTANTES.KCAL_POR_GRAMO_PROTEINA +
        minG * CONSTANTES.KCAL_POR_GRAMO_GRASA +
        minC * CONSTANTES.KCAL_POR_GRAMO_CARBO >
      calorias
    ) {
      minC = Math.max(0, disponibleC);
    }
  }

  const maxP = Math.max(
    minP,
    Math.min(
      maxPTeorico,
      Math.floor(
        (calorias -
          minG * CONSTANTES.KCAL_POR_GRAMO_GRASA -
          minC * CONSTANTES.KCAL_POR_GRAMO_CARBO) /
          CONSTANTES.KCAL_POR_GRAMO_PROTEINA
      )
    )
  );

  const maxG = Math.max(
    minG,
    Math.min(
      maxGTeorico,
      Math.floor(
        (calorias -
          minP * CONSTANTES.KCAL_POR_GRAMO_PROTEINA -
          minC * CONSTANTES.KCAL_POR_GRAMO_CARBO) /
          CONSTANTES.KCAL_POR_GRAMO_GRASA
      )
    )
  );

  const maxC = Math.max(
    minC,
    Math.floor(
      (calorias -
        minP * CONSTANTES.KCAL_POR_GRAMO_PROTEINA -
        minG * CONSTANTES.KCAL_POR_GRAMO_GRASA) /
        CONSTANTES.KCAL_POR_GRAMO_CARBO
    )
  );

  return {
    proteinas: {
      min: minP,
      max: maxP,
      minPorKg: CONSTANTES.PROTEINA_MIN_MANUAL_G_POR_KG,
      maxPorKg: CONSTANTES.PROTEINA_MAX_MANUAL_G_POR_KG,
    },
    grasas: {
      min: minG,
      max: maxG,
      minPorKg: CONSTANTES.GRASA_MIN_MANUAL_G_POR_KG,
      maxPorKg: CONSTANTES.GRASA_MAX_MANUAL_G_POR_KG,
      minPct: Math.round(CONSTANTES.GRASA_MIN_MANUAL_PCT * 100),
      maxPct: Math.round(CONSTANTES.GRASA_MAX_MANUAL_PCT * 100),
    },
    carbohidratos: {
      min: minC,
      max: maxC,
      minG: CONSTANTES.CARBO_MIN_MANUAL_G,
      minPorKg: CONSTANTES.CARBO_MIN_MANUAL_G_POR_KG,
    },
  };
}

/**
 * Sincroniza los 3 macronutrientes tras mover una barra deslizante, respetando
 * en todo momento las calorías objetivo y los límites fisiológicos de seguridad.
 *
 * @param {{
 *   pesoKg: number,
 *   caloriasObjetivo: number,
 *   macroEditado?: 'proteinas' | 'carbohidratos' | 'grasas',
 *   valorGramos?: number,
 *   actuales?: { proteinas_g?: number, carbohidratos_g?: number, grasas_g?: number }
 * }} parametros
 */
export function ajustarMacrosPersonalizados({
  pesoKg,
  caloriasObjetivo,
  macroEditado = 'proteinas',
  valorGramos,
  actuales = {},
} = {}) {
  const peso = Math.max(30, aNumero(pesoKg, 75));
  const calorias = Math.max(
    CONSTANTES.LIMITE_CALORICO_MINIMO,
    Math.round(aNumero(caloriasObjetivo, 1800))
  );
  const limites = obtenerLimitesMacros({ pesoKg: peso, caloriasObjetivo: calorias });

  const clampP = (v) =>
    Math.round(limitar(aNumero(v), limites.proteinas.min, limites.proteinas.max));
  const clampG = (v) =>
    Math.round(limitar(aNumero(v), limites.grasas.min, limites.grasas.max));
  const clampC = (v) =>
    Math.round(
      limitar(aNumero(v), limites.carbohidratos.min, limites.carbohidratos.max)
    );

  let p = clampP(actuales.proteinas_g ?? limites.proteinas.min);
  let g = clampG(actuales.grasas_g ?? limites.grasas.min);
  let c = clampC(actuales.carbohidratos_g ?? limites.carbohidratos.min);
  let avisoLimite = '';

  const solicitadoRaw =
    valorGramos !== undefined ? Math.round(aNumero(valorGramos)) : null;

  if (macroEditado === 'proteinas') {
    const objetivoP = solicitadoRaw !== null ? solicitadoRaw : p;
    p = clampP(objetivoP);
    if (objetivoP < limites.proteinas.min) {
      avisoLimite = `Mínimo de seguridad en proteínas: ${limites.proteinas.min} g (0,8 g/kg).`;
    } else if (objetivoP > limites.proteinas.max) {
      avisoLimite = `Máximo prudente de proteínas: ${limites.proteinas.max} g para proteger grasas y carbohidratos.`;
    }

    const cLibre = Math.round(
      (calorias -
        p * CONSTANTES.KCAL_POR_GRAMO_PROTEINA -
        g * CONSTANTES.KCAL_POR_GRAMO_GRASA) /
        CONSTANTES.KCAL_POR_GRAMO_CARBO
    );

    if (cLibre >= limites.carbohidratos.min && cLibre <= limites.carbohidratos.max) {
      c = cLibre;
    } else if (cLibre < limites.carbohidratos.min) {
      c = limites.carbohidratos.min;
      const gLibre = Math.floor(
        (calorias -
          p * CONSTANTES.KCAL_POR_GRAMO_PROTEINA -
          c * CONSTANTES.KCAL_POR_GRAMO_CARBO) /
          CONSTANTES.KCAL_POR_GRAMO_GRASA
      );
      if (gLibre >= limites.grasas.min) {
        g = clampG(gLibre);
        c = clampC(
          Math.round(
            (calorias -
              p * CONSTANTES.KCAL_POR_GRAMO_PROTEINA -
              g * CONSTANTES.KCAL_POR_GRAMO_GRASA) /
              CONSTANTES.KCAL_POR_GRAMO_CARBO
          )
        );
      } else {
        g = limites.grasas.min;
        p = clampP(
          Math.floor(
            (calorias -
              g * CONSTANTES.KCAL_POR_GRAMO_GRASA -
              c * CONSTANTES.KCAL_POR_GRAMO_CARBO) /
              CONSTANTES.KCAL_POR_GRAMO_PROTEINA
          )
        );
        avisoLimite = `Límite alcanzado: necesitas al menos ${limites.grasas.min} g de grasa y ${limites.carbohidratos.min} g de carbohidratos.`;
      }
    } else {
      c = limites.carbohidratos.max;
      g = clampG(
        Math.round(
          (calorias -
            p * CONSTANTES.KCAL_POR_GRAMO_PROTEINA -
            c * CONSTANTES.KCAL_POR_GRAMO_CARBO) /
            CONSTANTES.KCAL_POR_GRAMO_GRASA
        )
      );
    }
  } else if (macroEditado === 'grasas') {
    const objetivoG = solicitadoRaw !== null ? solicitadoRaw : g;
    g = clampG(objetivoG);
    if (objetivoG < limites.grasas.min) {
      avisoLimite = `Mínimo de seguridad en grasas: ${limites.grasas.min} g (soporte hormonal y vitamínico).`;
    } else if (objetivoG > limites.grasas.max) {
      avisoLimite = `Máximo prudente en grasas: ${limites.grasas.max} g (tope del 40 % o 1,5 g/kg).`;
    }

    const cLibre = Math.round(
      (calorias -
        p * CONSTANTES.KCAL_POR_GRAMO_PROTEINA -
        g * CONSTANTES.KCAL_POR_GRAMO_GRASA) /
        CONSTANTES.KCAL_POR_GRAMO_CARBO
    );

    if (cLibre >= limites.carbohidratos.min && cLibre <= limites.carbohidratos.max) {
      c = cLibre;
    } else if (cLibre < limites.carbohidratos.min) {
      c = limites.carbohidratos.min;
      const pLibre = Math.floor(
        (calorias -
          g * CONSTANTES.KCAL_POR_GRAMO_GRASA -
          c * CONSTANTES.KCAL_POR_GRAMO_CARBO) /
          CONSTANTES.KCAL_POR_GRAMO_PROTEINA
      );
      if (pLibre >= limites.proteinas.min) {
        p = clampP(pLibre);
        c = clampC(
          Math.round(
            (calorias -
              p * CONSTANTES.KCAL_POR_GRAMO_PROTEINA -
              g * CONSTANTES.KCAL_POR_GRAMO_GRASA) /
              CONSTANTES.KCAL_POR_GRAMO_CARBO
          )
        );
      } else {
        p = limites.proteinas.min;
        g = clampG(
          Math.floor(
            (calorias -
              p * CONSTANTES.KCAL_POR_GRAMO_PROTEINA -
              c * CONSTANTES.KCAL_POR_GRAMO_CARBO) /
              CONSTANTES.KCAL_POR_GRAMO_GRASA
          )
        );
        avisoLimite = `Límite alcanzado: necesitas al menos ${limites.proteinas.min} g de proteína y ${limites.carbohidratos.min} g de carbohidratos.`;
      }
    } else {
      c = limites.carbohidratos.max;
      p = clampP(
        Math.round(
          (calorias -
            g * CONSTANTES.KCAL_POR_GRAMO_GRASA -
            c * CONSTANTES.KCAL_POR_GRAMO_CARBO) /
            CONSTANTES.KCAL_POR_GRAMO_PROTEINA
        )
      );
    }
  } else {
    // macroEditado === 'carbohidratos'
    const objetivoC = solicitadoRaw !== null ? solicitadoRaw : c;
    c = clampC(objetivoC);
    if (objetivoC < limites.carbohidratos.min) {
      avisoLimite = `Mínimo de seguridad en carbohidratos: ${limites.carbohidratos.min} g para evitar déficit energético severo.`;
    } else if (objetivoC > limites.carbohidratos.max) {
      avisoLimite = `Máximo de carbohidratos alcanzado (${limites.carbohidratos.max} g) para cubrir los mínimos de proteína y grasa.`;
    }

    const gLibre = Math.round(
      (calorias -
        c * CONSTANTES.KCAL_POR_GRAMO_CARBO -
        p * CONSTANTES.KCAL_POR_GRAMO_PROTEINA) /
        CONSTANTES.KCAL_POR_GRAMO_GRASA
    );

    if (gLibre >= limites.grasas.min && gLibre <= limites.grasas.max) {
      g = gLibre;
    } else if (gLibre < limites.grasas.min) {
      g = limites.grasas.min;
      const pLibre = Math.floor(
        (calorias -
          c * CONSTANTES.KCAL_POR_GRAMO_CARBO -
          g * CONSTANTES.KCAL_POR_GRAMO_GRASA) /
          CONSTANTES.KCAL_POR_GRAMO_PROTEINA
      );
      if (pLibre >= limites.proteinas.min) {
        p = clampP(pLibre);
      } else {
        p = limites.proteinas.min;
        c = clampC(
          Math.floor(
            (calorias -
              p * CONSTANTES.KCAL_POR_GRAMO_PROTEINA -
              g * CONSTANTES.KCAL_POR_GRAMO_GRASA) /
              CONSTANTES.KCAL_POR_GRAMO_CARBO
          )
        );
        avisoLimite = `Límite alcanzado: necesitas al menos ${limites.proteinas.min} g de proteína y ${limites.grasas.min} g de grasa.`;
      }
    } else {
      g = limites.grasas.max;
      p = clampP(
        Math.round(
          (calorias -
            c * CONSTANTES.KCAL_POR_GRAMO_CARBO -
            g * CONSTANTES.KCAL_POR_GRAMO_GRASA) /
            CONSTANTES.KCAL_POR_GRAMO_PROTEINA
        )
      );
      const total =
        p * CONSTANTES.KCAL_POR_GRAMO_PROTEINA +
        c * CONSTANTES.KCAL_POR_GRAMO_CARBO +
        g * CONSTANTES.KCAL_POR_GRAMO_GRASA;
      if (Math.abs(calorias - total) > 25) {
        c = clampC(
          Math.round(
            (calorias -
              p * CONSTANTES.KCAL_POR_GRAMO_PROTEINA -
              g * CONSTANTES.KCAL_POR_GRAMO_GRASA) /
              CONSTANTES.KCAL_POR_GRAMO_CARBO
          )
        );
      }
    }
  }

  return {
    macros: construirResultadoMacros({
      proteinas_g: p,
      grasas_g: g,
      carbohidratos_g: c,
      caloriasObjetivo: calorias,
      pesoKg: peso,
      proteinaPorKg: peso > 0 ? p / peso : 0,
      ajusteGrasas: 'personalizado',
      esPersonalizado: true,
    }),
    limites,
    avisoLimite,
  };
}

/**
 * Deduce el objetivo comparando el peso actual con el peso objetivo.
 *
 * @param {number} pesoActualKg
 * @param {number} pesoObjetivoKg
 * @returns {string} deficit | mantenimiento | superavit.
 */
export function determinarObjetivoPorPeso(pesoActualKg, pesoObjetivoKg) {
  const actual = aNumero(pesoActualKg);
  const objetivo = aNumero(pesoObjetivoKg, actual);

  if (Math.abs(actual - objetivo) < 0.01) return OBJETIVOS.MANTENIMIENTO;
  return objetivo < actual ? OBJETIVOS.DEFICIT : OBJETIVOS.SUPERAVIT;
}

/**
 * Devuelve la etiqueta legible del objetivo.
 *
 * @param {string} objetivo
 * @returns {string}
 */
export function obtenerEtiquetaObjetivo(objetivo) {
  return ETIQUETAS_OBJETIVO[objetivo] || ETIQUETAS_OBJETIVO[OBJETIVOS.MANTENIMIENTO];
}

/**
 * Semanas necesarias para alcanzar el peso objetivo.
 *
 * @param {{ pesoActualKg: number, pesoObjetivoKg: number, ritmoSemanalKg: number }} datos
 * @returns {number|null} null si no existe un ritmo válido.
 */
export function calcularSemanasEstimadas({
  pesoActualKg,
  pesoObjetivoKg,
  ritmoSemanalKg,
} = {}) {
  const diferencia = Math.abs(aNumero(pesoActualKg) - aNumero(pesoObjetivoKg));
  const ritmo = Math.abs(aNumero(ritmoSemanalKg));

  if (diferencia < 0.01) return 0;
  if (ritmo <= 0) return null;

  return diferencia / ritmo;
}

/**
 * Días necesarios para alcanzar el peso objetivo (redondeo hacia arriba).
 *
 * @param {{ pesoActualKg: number, pesoObjetivoKg: number, ritmoSemanalKg: number }} datos
 * @returns {number|null}
 */
export function calcularDiasEstimados(datos = {}) {
  const semanas = calcularSemanasEstimadas(datos);
  if (semanas === null) return null;
  return Math.ceil(semanas * CONSTANTES.DIAS_POR_SEMANA);
}

function normalizarFecha(fecha) {
  if (fecha instanceof Date) {
    return Number.isNaN(fecha.getTime()) ? null : new Date(fecha.getTime());
  }

  if (typeof fecha === 'string') {
    const texto = fecha.trim();
    const coincidencia = /^(\d{4})-(\d{2})-(\d{2})$/.exec(texto);

    if (coincidencia) {
      const fechaLocal = new Date(
        Number(coincidencia[1]),
        Number(coincidencia[2]) - 1,
        Number(coincidencia[3])
      );
      return Number.isNaN(fechaLocal.getTime()) ? null : fechaLocal;
    }
  }

  const fechaConvertida = new Date(fecha);
  return Number.isNaN(fechaConvertida.getTime()) ? null : fechaConvertida;
}

/**
 * Suma días a una fecha sin mutar el valor original.
 *
 * @param {Date|string} fechaInicio
 * @param {number} dias
 * @returns {Date|null}
 */
export function calcularFechaObjetivo(fechaInicio = new Date(), dias = 0) {
  if (dias === null || !Number.isFinite(Number(dias))) return null;

  const base = normalizarFecha(fechaInicio);
  if (!base) return null;

  const resultado = new Date(base.getFullYear(), base.getMonth(), base.getDate());
  resultado.setDate(resultado.getDate() + Math.max(0, Math.ceil(Number(dias))));

  return resultado;
}

/**
 * Formatea una duración en semanas de forma legible en español.
 * Menos de 8 semanas: semanas redondeadas. Desde 8: meses y semanas.
 *
 * @param {number} semanas
 * @returns {string}
 */
export function formatearTiempoEstimado(semanas) {
  const valor = aNumero(semanas);

  if (valor <= 0) return '0 semanas';

  if (valor < 8) {
    return pluralizar(Math.max(1, Math.round(valor)), 'semana', 'semanas');
  }

  const totalSemanas = Math.max(8, Math.round(valor));
  let meses = Math.floor(totalSemanas / CONSTANTES.SEMANAS_POR_MES_PROMEDIO);
  let semanasRestantes = Math.round(
    totalSemanas - meses * CONSTANTES.SEMANAS_POR_MES_PROMEDIO
  );

  // Evita expresiones como "1 mes y 4 semanas".
  if (semanasRestantes >= 4) {
    meses += 1;
    semanasRestantes = 0;
  }

  if (meses === 0) return pluralizar(totalSemanas, 'semana', 'semanas');
  if (semanasRestantes === 0) return pluralizar(meses, 'mes', 'meses');

  return `${pluralizar(meses, 'mes', 'meses')} y ${pluralizar(
    semanasRestantes,
    'semana',
    'semanas'
  )}`;
}

/**
 * Formatea una fecha como "5 de diciembre" o "5 de diciembre de 2027"
 * cuando el año difiere del año de referencia.
 *
 * @param {Date|string} fecha
 * @param {Date|string} fechaReferencia
 * @returns {string}
 */
export function formatearFechaObjetivo(fecha, fechaReferencia = new Date()) {
  const fechaNormalizada = normalizarFecha(fecha);
  if (!fechaNormalizada) return '';

  const referencia = normalizarFecha(fechaReferencia) || new Date();
  const dia = new Intl.DateTimeFormat('es-ES', { day: 'numeric' }).format(
    fechaNormalizada
  );
  const mes = new Intl.DateTimeFormat('es-ES', { month: 'long' }).format(
    fechaNormalizada
  );
  const incluirAnio = fechaNormalizada.getFullYear() !== referencia.getFullYear();

  return `${dia} de ${mes}${incluirAnio ? ` de ${fechaNormalizada.getFullYear()}` : ''}`;
}

/**
 * Construye el mensaje dinámico obligatorio bajo el control deslizante.
 *
 * @param {{
 *   fechaInicio?: Date|string,
 *   pesoActualKg: number,
 *   pesoObjetivoKg: number,
 *   ritmoSemanalKg: number,
 *   objetivo?: string
 * }} datos
 * @returns {string}
 */
export function construirMensajeObjetivo({
  fechaInicio = new Date(),
  pesoActualKg,
  pesoObjetivoKg,
  ritmoSemanalKg,
  objetivo,
} = {}) {
  const objetivoFinal =
    objetivo || determinarObjetivoPorPeso(pesoActualKg, pesoObjetivoKg);
  const diferencia = Math.abs(aNumero(pesoActualKg) - aNumero(pesoObjetivoKg));

  if (objetivoFinal === OBJETIVOS.MANTENIMIENTO || diferencia < 0.01) {
    return 'Tu peso actual ya coincide con tu peso objetivo.';
  }

  const semanas = calcularSemanasEstimadas({
    pesoActualKg,
    pesoObjetivoKg,
    ritmoSemanalKg,
  });

  if (semanas === null || !Number.isFinite(semanas)) {
    return 'Indica un ritmo semanal para calcular la fecha estimada.';
  }

  const dias = Math.ceil(semanas * CONSTANTES.DIAS_POR_SEMANA);
  const fecha = calcularFechaObjetivo(fechaInicio, dias);

  if (!fecha) return 'No se pudo calcular la fecha estimada.';

  return `Cumplir tu objetivo te llevará ${formatearTiempoEstimado(
    semanas
  )} y lo habrás logrado para el día ${formatearFechaObjetivo(fecha, fechaInicio)}.`;
}

/**
 * Calcula el plan nutricional completo a partir del perfil del usuario.
 *
 * @param {{
 *   sexo?: string,
 *   edad?: number,
 *   pesoKg?: number,
 *   pesoObjetivoKg?: number,
 *   alturaCm?: number,
 *   diasEntrenamiento?: number,
 *   unidadActividad?: string,
 *   km?: number,
 *   pasos?: number,
 *   objetivo?: string,
 *   ritmoSemanalKg?: number,
 *   fechaInicio?: Date|string
 * }} datos
 * @returns {object}
 */
export function calcularPlanNutricional(datos = {}) {
  const pesoKg = Math.max(0, aNumero(datos.pesoKg));
  const alturaCm = Math.max(0, aNumero(datos.alturaCm));
  const edad = Math.max(0, aNumero(datos.edad));
  const pesoObjetivoKg = Math.max(0, aNumero(datos.pesoObjetivoKg, pesoKg));
  const sexo = datos.sexo === SEXOS.MUJER ? SEXOS.MUJER : SEXOS.HOMBRE;
  const diasEntrenamiento = limitar(Math.round(aNumero(datos.diasEntrenamiento)), 0, 7);

  const objetivo =
    datos.objetivo && ETIQUETAS_OBJETIVO[datos.objetivo]
      ? datos.objetivo
      : determinarObjetivoPorPeso(pesoKg, pesoObjetivoKg);

  const ritmoSemanalKg =
    objetivo === OBJETIVOS.MANTENIMIENTO
      ? 0
      : limitarRitmoSemanal(datos.ritmoSemanalKg, objetivo);

  const tmb = calcularTMB({ sexo, pesoKg, alturaCm, edad });
  const factorFuerza = obtenerFactorFuerza(diasEntrenamiento);

  const unidadActividad =
    datos.unidadActividad === UNIDADES_ACTIVIDAD.PASOS
      ? UNIDADES_ACTIVIDAD.PASOS
      : UNIDADES_ACTIVIDAD.KM;

  const km =
    unidadActividad === UNIDADES_ACTIVIDAD.KM
      ? Math.max(0, aNumero(datos.km))
      : pasosAKm(datos.pasos);
  const pasos =
    unidadActividad === UNIDADES_ACTIVIDAD.PASOS
      ? Math.max(0, Math.round(aNumero(datos.pasos)))
      : kmAPasos(km);

  const kcalCardio =
    unidadActividad === UNIDADES_ACTIVIDAD.PASOS
      ? calcularKcalCardioDesdePasos(pesoKg, pasos)
      : calcularKcalCardioDesdeKm(pesoKg, km);

  const tdee = calcularTDEE({ tmb, factorFuerza, kcalCardio });
  const ajusteCaloricoDiario =
    objetivo === OBJETIVOS.MANTENIMIENTO ? 0 : calcularAjusteCaloricoDiario(ritmoSemanalKg);
  const caloriasObjetivo = calcularCaloriasObjetivo({
    tdee,
    objetivo,
    ritmoSemanalKg,
  });
  const macrosRecomendados = calcularMacros({
    pesoKg,
    caloriasObjetivo,
    diasEntrenamiento,
    objetivo,
  });

  const personalizadoActivo = Boolean(
    datos.macrosPersonalizados &&
      typeof datos.macrosPersonalizados === 'object' &&
      datos.macrosPersonalizados.activo !== false &&
      (Number(datos.macrosPersonalizados.proteinas_g) > 0 ||
        Number(datos.macrosPersonalizados.grasas_g) > 0 ||
        Number(datos.macrosPersonalizados.carbohidratos_g) > 0)
  );

  const macros = personalizadoActivo
    ? ajustarMacrosPersonalizados({
        pesoKg,
        caloriasObjetivo,
        macroEditado: 'proteinas',
        valorGramos: datos.macrosPersonalizados.proteinas_g,
        actuales: {
          proteinas_g: datos.macrosPersonalizados.proteinas_g,
          grasas_g: datos.macrosPersonalizados.grasas_g,
          carbohidratos_g: datos.macrosPersonalizados.carbohidratos_g,
        },
      }).macros
    : macrosRecomendados;

  const fechaInicio = datos.fechaInicio || new Date();
  const diferenciaKg = Math.abs(pesoKg - pesoObjetivoKg);
  const semanas = calcularSemanasEstimadas({
    pesoActualKg: pesoKg,
    pesoObjetivoKg,
    ritmoSemanalKg,
  });
  const dias = calcularDiasEstimados({
    pesoActualKg: pesoKg,
    pesoObjetivoKg,
    ritmoSemanalKg,
  });
  const fechaObjetivo = calcularFechaObjetivo(fechaInicio, dias);
  const fechaObjetivoTexto = fechaObjetivo
    ? formatearFechaObjetivo(fechaObjetivo, fechaInicio)
    : '';
  const mensajeObjetivo = construirMensajeObjetivo({
    fechaInicio,
    pesoActualKg: pesoKg,
    pesoObjetivoKg,
    ritmoSemanalKg,
    objetivo,
  });

  return {
    sexo,
    edad,
    pesoKg,
    pesoObjetivoKg,
    alturaCm,
    objetivo,
    etiquetaObjetivo: obtenerEtiquetaObjetivo(objetivo),
    diasEntrenamiento,
    factorFuerza,
    tmb,
    unidadActividad,
    kmEquivalentes: km,
    pasosEquivalentes: pasos,
    kcalCardio,
    tdee,
    ritmoSemanalKg,
    ajusteCaloricoDiario,
    caloriasObjetivo,
    macros,
    macrosRecomendados,
    limitesMacros: obtenerLimitesMacros({ pesoKg, caloriasObjetivo }),
    rangoRitmo: obtenerRangoRitmo(objetivo),
    estadoRitmo: evaluarRitmoSemanal(ritmoSemanalKg, objetivo),
    estimacion: {
      diferenciaKg,
      semanas,
      dias,
      fechaObjetivo,
      fechaObjetivoTexto,
      tiempoFormateado:
        semanas === null ? '' : formatearTiempoEstimado(semanas),
      mensaje: mensajeObjetivo,
    },
  };
}

