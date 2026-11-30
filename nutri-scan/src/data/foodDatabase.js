/**
 * Adaptador del catálogo de alimentos sueltos sobre la base unificada BEDCA/USDA
 * (`src/data/bdNutricional100g.js`), evitando duplicar datos nutricionales.
 */

import {
  BD_NUTRICIONAL_100G,
  CATEGORIAS_ALIMENTOS,
  buscarEnBdNutricional,
} from './bdNutricional100g.js';

export { CATEGORIAS_ALIMENTOS };
export const ALIMENTOS_BASE = BD_NUTRICIONAL_100G;
export const buscarAlimentos = buscarEnBdNutricional;

export default ALIMENTOS_BASE;
