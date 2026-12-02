/**
 * Persistencia local de NutriScan.
 *
 * Incluye:
 * - Hook useLocalStorage con inicialización segura y sincronización entre pestañas.
 * - Exportación e importación de copias de seguridad en formato .json.
 *
 * Por seguridad, la clave de API nunca se incluye en los respaldos.
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  aligerarRegistroConImagen,
  normalizarComida,
  normalizarFavorito,
  rehidratarRegistroConImagen,
} from '../utils/mealUtils.js';
import { ordenarPesosCronologico } from '../utils/progressUtils.js';
import {
  fusionarHistorialHidratacion,
  normalizarHistorialHidratacion,
} from '../utils/hydrationCalc.js';
import {
  fusionarHistorialCardio,
  normalizarHistorialCardio,
} from '../utils/cardioUtils.js';
import { normalizarPerfil } from '../utils/profileUtils.js';
import {
  estaDisponibleIDB,
  guardarColeccionIDB,
  guardarImagenesLoteIDB,
  limpiarImagenesHuerfanasIDB,
  obtenerTodasImagenesIDB,
} from '../services/indexedDbService.js';

export const PREFIJO_CLAVES = 'nutriscan_';
export const VERSION_RESPALDO = 1;
export const NOMBRE_APP_RESPALDO = 'Nutrevo';
const APPS_RESPALDO_COMPATIBLES = new Set(['Nutrevo', 'NutrEvo', 'NutriScan']);
export const TAMANIO_MAXIMO_RESPALDO = 8 * 1024 * 1024;
export const UMBRAL_AVISO_IMAGEN_BYTES = 280 * 1024;
export const TOPE_ESTRICTO_IMAGEN_BYTES = 1024 * 1024;
export const UMBRAL_AVISO_TOTAL_BYTES = 2.5 * 1024 * 1024;
export const TOPE_ESTRICTO_TOTAL_BYTES = 4.5 * 1024 * 1024;
export const EVENTO_ERROR_ALMACENAMIENTO = 'nutriscan:storage-error';
export const MENSAJE_CUOTA_LLENA =
  'Se alcanzó el límite de almacenamiento del navegador (localStorage). Exporta una copia de seguridad y elimina comidas antiguas (sobre todo con foto) para liberar espacio.';

const CLAVES_EXCLUIDAS = new Set(['nutriscan_api_key']);

function esClaveExcluida(clave) {
  return (
    CLAVES_EXCLUIDAS.has(clave) ||
    String(clave || '').startsWith('nutriscan_api_key_')
  );
}

function esNavegador() {
  return typeof window !== 'undefined' && typeof window.localStorage !== 'undefined';
}

/**
 * Normaliza una clave para que todas las claves de la app compartan prefijo.
 *
 * @param {string} clave
 * @returns {string}
 */
export function normalizarClave(clave) {
  const limpia = String(clave || '').trim();
  if (!limpia) return `${PREFIJO_CLAVES}dato`;
  return limpia.startsWith(PREFIJO_CLAVES) ? limpia : `${PREFIJO_CLAVES}${limpia}`;
}

function leerDeAlmacen(clave, valorPorDefecto) {
  if (!esNavegador()) return valorPorDefecto;

  try {
    const guardado = window.localStorage.getItem(clave);
    if (guardado === null) return valorPorDefecto;

    try {
      return JSON.parse(guardado);
    } catch {
      // Compatibilidad con valores antiguos guardados como texto plano.
      return guardado;
    }
  } catch {
    return valorPorDefecto;
  }
}

/**
 * Detecta si un error de almacenamiento corresponde a cuota llena en localStorage.
 *
 * @param {unknown} error
 * @returns {boolean}
 */
export function esErrorCuotaAlmacenamiento(error) {
  if (!error || typeof error !== 'object') return false;

  if (
    error.name === 'QuotaExceededError' ||
    error.name === 'NS_ERROR_DOM_QUOTA_REACHED' ||
    error.code === 22 ||
    error.code === 1014
  ) {
    return true;
  }

  const mensaje = String(error.message || '').toLowerCase();
  return mensaje.includes('quota') || mensaje.includes('storage');
}

function notificarErrorAlmacenamiento(resultado) {
  if (typeof window === 'undefined' || typeof CustomEvent === 'undefined') return;

  window.dispatchEvent(
    new CustomEvent(EVENTO_ERROR_ALMACENAMIENTO, {
      detail: resultado,
    })
  );
}

function escribirEnAlmacen(clave, valor) {
  if (!esNavegador()) {
    return {
      ok: false,
      esCuota: false,
      error: 'El almacenamiento local no está disponible.',
    };
  }

  try {
    if (valor === undefined) {
      window.localStorage.removeItem(clave);
      return { ok: true };
    }

    window.localStorage.setItem(clave, JSON.stringify(valor));
    return { ok: true };
  } catch (error) {
    console.warn('No se pudo guardar la información en el almacenamiento local.', error);
    const esCuota = esErrorCuotaAlmacenamiento(error);
    return {
      ok: false,
      esCuota,
      error: esCuota
        ? MENSAJE_CUOTA_LLENA
        : 'No se pudo guardar la información en el almacenamiento local.',
    };
  }
}

function eliminarDeAlmacen(clave) {
  if (!esNavegador()) return false;

  try {
    window.localStorage.removeItem(clave);
    return true;
  } catch (error) {
    console.warn('No se pudo eliminar la información del almacenamiento local.', error);
    return false;
  }
}

/**
 * Hook de estado persistido en localStorage.
 * Acepta actualizaciones funcionales igual que useState y devuelve una
 * tercera función para eliminar el valor.
 *
 * @template T
 * @param {string} clave
 * @param {T} valorInicial
 * @returns {[
 *   T,
 *   (nuevoValor: T | ((valorAnterior: T) => T)) => void,
 *   () => void,
 *   () => void
 * ]}
 */
export function useLocalStorage(clave, valorInicial) {
  const claveFinal = useMemo(() => normalizarClave(clave), [clave]);
  const valorInicialRef = useRef(valorInicial);
  const [valor, setValorEstado] = useState(() => leerDeAlmacen(claveFinal, valorInicial));
  const valorRef = useRef(valor);

  useEffect(() => {
    valorRef.current = valor;
  }, [valor]);

  const setValor = useCallback(
    (nuevoValor) => {
      const anterior = valorRef.current;
      const siguiente =
        typeof nuevoValor === 'function' ? nuevoValor(anterior) : nuevoValor;

      const resultado = escribirEnAlmacen(claveFinal, siguiente);

      if (!resultado.ok) {
        notificarErrorAlmacenamiento(resultado);
        return resultado;
      }

      valorRef.current = siguiente;
      setValorEstado(siguiente);
      return resultado;
    },
    [claveFinal]
  );

  const eliminar = useCallback(() => {
    eliminarDeAlmacen(claveFinal);
    valorRef.current = valorInicialRef.current;
    setValorEstado(valorInicialRef.current);
  }, [claveFinal]);

  // Permite volver a leer el almacenamiento después de importar un respaldo.
  const recargar = useCallback(() => {
    const nuevoValor = leerDeAlmacen(claveFinal, valorInicialRef.current);
    valorRef.current = nuevoValor;
    setValorEstado(nuevoValor);
  }, [claveFinal]);

  useEffect(() => {
    if (!esNavegador()) return undefined;

    const manejarCambio = (evento) => {
      if (evento.key !== claveFinal) return;
      if (evento.storageArea && evento.storageArea !== window.localStorage) return;

      if (evento.newValue === null) {
        valorRef.current = valorInicialRef.current;
        setValorEstado(valorInicialRef.current);
        return;
      }

      try {
        const nuevoValor = JSON.parse(evento.newValue);
        valorRef.current = nuevoValor;
        setValorEstado(nuevoValor);
      } catch {
        valorRef.current = evento.newValue;
        setValorEstado(evento.newValue);
      }
    };

    window.addEventListener('storage', manejarCambio);
    return () => window.removeEventListener('storage', manejarCambio);
  }, [claveFinal]);

  return [valor, setValor, eliminar, recargar];
}

/**
 * Crea el objeto de respaldo con todas las claves propias de NutriScan.
 * La clave de API se excluye deliberadamente.
 *
 * @returns {{ ok: true, respaldo: object, totalClaves: number } | { ok: false, error: string }}
 */
export function crearRespaldo() {
  if (!esNavegador()) {
    return { ok: false, error: 'El almacenamiento local no está disponible.' };
  }

  try {
    const datos = {};

    for (let indice = 0; indice < window.localStorage.length; indice += 1) {
      const clave = window.localStorage.key(indice);

      if (
        !clave ||
        !clave.startsWith(PREFIJO_CLAVES) ||
        esClaveExcluida(clave)
      ) {
        continue;
      }

      const valor = window.localStorage.getItem(clave);
      if (valor !== null) datos[clave] = valor;
    }

    // Garantiza que la colección de favoritos y el registro de hidratación
    // siempre viajen en el respaldo.
    if (!Object.prototype.hasOwnProperty.call(datos, 'nutriscan_favoritos')) {
      datos.nutriscan_favoritos = '[]';
    }
    if (!Object.prototype.hasOwnProperty.call(datos, 'nutriscan_hidratacion')) {
      datos.nutriscan_hidratacion = '{}';
    }
    if (!Object.prototype.hasOwnProperty.call(datos, 'nutriscan_cardio')) {
      datos.nutriscan_cardio = '{}';
    }

    return {
      ok: true,
      respaldo: {
        app: NOMBRE_APP_RESPALDO,
        version: VERSION_RESPALDO,
        exportadoEn: new Date().toISOString(),
        datos,
      },
      totalClaves: Object.keys(datos).length,
    };
  } catch (error) {
    console.warn('No se pudo crear el respaldo.', error);
    return {
      ok: false,
      error: 'No se pudo leer el almacenamiento local para crear el respaldo.',
    };
  }
}

/**
 * Genera un nombre de archivo con la fecha local.
 *
 * @param {Date} fecha
 * @returns {string}
 */
export function generarNombreRespaldo(fecha = new Date()) {
  const anio = fecha.getFullYear();
  const mes = String(fecha.getMonth() + 1).padStart(2, '0');
  const dia = String(fecha.getDate()).padStart(2, '0');

  return `nutrevo-respaldo-${anio}-${mes}-${dia}.json`;
}

/**
 * Crea el respaldo completo en formato .json rehidratando en cada comida y
 * favorito las fotografías almacenadas en IndexedDB. Nunca exporta API keys.
 */
export async function crearRespaldoCompleto() {
  const base = crearRespaldo();
  if (!base.ok) return base;

  const mapaImagenes = estaDisponibleIDB()
    ? await obtenerTodasImagenesIDB()
    : {};

  try {
    const datos = { ...base.respaldo.datos };

    if (datos.nutriscan_comidas) {
      const listaComidas = parsearJsonSeguro(datos.nutriscan_comidas, []);
      if (Array.isArray(listaComidas)) {
        const rehidratadas = listaComidas.map((item) => {
          const conFoto = rehidratarRegistroConImagen(item, mapaImagenes);
          const { imagenId, ...limpia } = conFoto || {};
          return limpia;
        });
        datos.nutriscan_comidas = JSON.stringify(rehidratadas);
      }
    }

    if (datos.nutriscan_favoritos) {
      const listaFavs = parsearJsonSeguro(datos.nutriscan_favoritos, []);
      if (Array.isArray(listaFavs)) {
        const rehidratados = listaFavs.map((item) => {
          const conFoto = rehidratarRegistroConImagen(item, mapaImagenes);
          const { imagenId, ...limpia } = conFoto || {};
          return limpia;
        });
        datos.nutriscan_favoritos = JSON.stringify(rehidratados);
      }
    }

    return {
      ok: true,
      respaldo: {
        ...base.respaldo,
        datos,
      },
      totalClaves: Object.keys(datos).length,
    };
  } catch (error) {
    console.warn('No se pudieron rehidratar las imágenes del respaldo.', error);
    return base;
  }
}

/**
 * Descarga un respaldo .json en el navegador (incluyendo fotos desde IndexedDB).
 *
 * @returns {Promise<{ ok: boolean, nombreArchivo?: string, totalClaves?: number, mensaje?: string, error?: string }>}
 */
export async function descargarRespaldo() {
  const resultado = await crearRespaldoCompleto();
  if (!resultado.ok) return resultado;

  if (typeof document === 'undefined' || typeof URL === 'undefined') {
    return { ok: false, error: 'La descarga no está disponible en este entorno.' };
  }

  try {
    const nombreArchivo = generarNombreRespaldo();
    const contenido = JSON.stringify(resultado.respaldo, null, 2);
    const blob = new Blob([contenido], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const enlace = document.createElement('a');

    enlace.href = url;
    enlace.download = nombreArchivo;
    enlace.rel = 'noopener';
    document.body.appendChild(enlace);
    enlace.click();
    enlace.remove();

    window.setTimeout(() => URL.revokeObjectURL(url), 1000);

    return {
      ok: true,
      nombreArchivo,
      totalClaves: resultado.totalClaves,
      mensaje: `Respaldo descargado con ${resultado.totalClaves} ${
        resultado.totalClaves === 1 ? 'grupo de datos' : 'grupos de datos'
      }.`,
    };
  } catch (error) {
    console.warn('No se pudo descargar el respaldo.', error);
    return { ok: false, error: 'No se pudo descargar el archivo de respaldo.' };
  }
}

/**
 * Valida la estructura de un respaldo antes de importarlo.
 *
 * @param {unknown} respaldo
 * @returns {{ ok: true, datos: object, omitidos: number } | { ok: false, error: string }}
 */
export function validarRespaldo(respaldo) {
  if (!respaldo || typeof respaldo !== 'object' || Array.isArray(respaldo)) {
    return { ok: false, error: 'El archivo no contiene un respaldo válido.' };
  }

  if (!APPS_RESPALDO_COMPATIBLES.has(respaldo.app)) {
    return { ok: false, error: 'El archivo no es un respaldo de Nutrevo.' };
  }

  if (!Number.isInteger(respaldo.version) || respaldo.version < 1) {
    return { ok: false, error: 'La versión del respaldo no es válida.' };
  }

  if (respaldo.version > VERSION_RESPALDO) {
    return {
      ok: false,
      error: 'El respaldo pertenece a una versión más reciente de Nutrevo.',
    };
  }

  if (
    !respaldo.datos ||
    typeof respaldo.datos !== 'object' ||
    Array.isArray(respaldo.datos)
  ) {
    return { ok: false, error: 'El respaldo no contiene datos compatibles.' };
  }

  const claves = Object.keys(respaldo.datos);

  if (claves.length > 1000) {
    return { ok: false, error: 'El respaldo contiene demasiados datos.' };
  }

  const datos = {};
  let omitidos = 0;

  for (const clave of claves) {
    if (
      !clave.startsWith(PREFIJO_CLAVES) ||
      esClaveExcluida(clave) ||
      clave.length > 120
    ) {
      omitidos += 1;
      continue;
    }

    const valor = respaldo.datos[clave];

    if (valor === null || valor === undefined) {
      omitidos += 1;
      continue;
    }

    datos[clave] = valor;
  }

  if (Object.keys(datos).length === 0) {
    return {
      ok: false,
      error: 'El respaldo no contiene datos compatibles con Nutrevo.',
    };
  }

  return { ok: true, datos, omitidos };
}

function parsearJsonSeguro(valor, respaldo = null) {
  if (typeof valor !== 'string') return valor ?? respaldo;
  try {
    return JSON.parse(valor);
  } catch {
    return respaldo;
  }
}

function calcularBytesImagenDataUrl(dataUrl) {
  if (typeof dataUrl !== 'string' || !dataUrl.startsWith('data:image/')) {
    return 0;
  }
  const idx = dataUrl.indexOf(',');
  if (idx < 0) return dataUrl.length;
  const base64 = dataUrl.slice(idx + 1).replace(/=+$/, '');
  return Math.floor((base64.length * 3) / 4);
}

/**
 * Formatea un tamaño en bytes para mostrarlo al usuario en español.
 *
 * @param {number} bytes
 * @returns {string}
 */
export function formatearTamanioAlmacenamiento(bytes) {
  const valor = Math.max(0, Number(bytes) || 0);
  if (valor < 1024) return `${Math.round(valor)} B`;
  if (valor < 1024 * 1024) {
    return `${Math.round(valor / 1024)} KB`;
  }
  return `${new Intl.NumberFormat('es-ES', {
    minimumFractionDigits: 1,
    maximumFractionDigits: 2,
  }).format(valor / (1024 * 1024))} MB`;
}

function firmaFavorito(item) {
  return [
    String(item.nombre || '').trim().toLowerCase(),
    Math.round(Number(item.calorias) || 0),
    Math.round((Number(item.proteinas) || 0) * 10),
    Math.round((Number(item.carbohidratos) || 0) * 10),
    Math.round((Number(item.grasas) || 0) * 10),
    String(item.nota || '').trim().toLowerCase(),
  ].join('|');
}

function validarListaFavoritos(entrada, omitirImagenesPesadas = false) {
  if (!Array.isArray(entrada)) return { lista: [], imagenesOmitidas: 0 };

  const lista = [];
  const idsVistos = new Set();
  const firmasVistas = new Set();
  let imagenesOmitidas = 0;

  for (const crudo of entrada) {
    if (!crudo || typeof crudo !== 'object' || Array.isArray(crudo)) continue;
    const nombre = String(crudo.nombre || '').trim();
    if (!nombre) continue;

    let item = normalizarFavorito(crudo);
    if (
      omitirImagenesPesadas &&
      item.imagen &&
      calcularBytesImagenDataUrl(item.imagen) >= UMBRAL_AVISO_IMAGEN_BYTES
    ) {
      item = { ...item, imagen: null };
      imagenesOmitidas += 1;
    }

    const firma = firmaFavorito(item);
    if (idsVistos.has(item.id) || firmasVistas.has(firma)) continue;

    idsVistos.add(item.id);
    firmasVistas.add(firma);
    lista.push(item);
  }

  return { lista, imagenesOmitidas };
}

function validarListaComidas(entrada, omitirImagenesPesadas = false) {
  if (!Array.isArray(entrada)) return { lista: [], imagenesOmitidas: 0 };

  const lista = [];
  const idsVistos = new Set();
  let imagenesOmitidas = 0;

  for (const crudo of entrada) {
    if (!crudo || typeof crudo !== 'object' || Array.isArray(crudo)) continue;
    let item = normalizarComida(crudo);
    if (
      omitirImagenesPesadas &&
      item.imagen &&
      calcularBytesImagenDataUrl(item.imagen) >= UMBRAL_AVISO_IMAGEN_BYTES
    ) {
      item = { ...item, imagen: null };
      imagenesOmitidas += 1;
    }

    if (idsVistos.has(item.id)) continue;
    idsVistos.add(item.id);
    lista.push(item);
  }

  return { lista, imagenesOmitidas };
}

async function parsearEntradaRespaldo(entrada) {
  try {
    if (typeof entrada === 'string') {
      return { ok: true, respaldo: JSON.parse(entrada) };
    }

    if (
      entrada &&
      typeof entrada === 'object' &&
      typeof entrada.text === 'function'
    ) {
      if (entrada.size > TAMANIO_MAXIMO_RESPALDO) {
        return {
          ok: false,
          error: 'El archivo de respaldo supera el tamaño máximo permitido de 8 MB.',
        };
      }

      const texto = await entrada.text();
      return { ok: true, respaldo: JSON.parse(texto) };
    }

    if (entrada && typeof entrada === 'object') {
      return { ok: true, respaldo: entrada };
    }

    return { ok: false, error: 'Selecciona un archivo de respaldo válido.' };
  } catch {
    return {
      ok: false,
      error: 'No se pudo leer el archivo. Comprueba que sea un JSON válido.',
    };
  }
}

/**
 * Inspecciona un respaldo antes de importarlo para detectar el contenido y
 * advertir sobre imágenes pesadas o exceso de almacenamiento local.
 *
 * @param {File|Blob|string|object} entrada
 * @returns {Promise<object>}
 */
export async function analizarRespaldoAntesDeImportar(entrada) {
  const lectura = await parsearEntradaRespaldo(entrada);
  if (!lectura.ok) return lectura;

  const validacion = validarRespaldo(lectura.respaldo);
  if (!validacion.ok) return validacion;

  const comidas = parsearJsonSeguro(validacion.datos.nutriscan_comidas, []);
  const favoritos = parsearJsonSeguro(validacion.datos.nutriscan_favoritos, []);
  const pesos = parsearJsonSeguro(validacion.datos.nutriscan_pesos, []);
  const hidratacion = normalizarHistorialHidratacion(
    parsearJsonSeguro(validacion.datos.nutriscan_hidratacion, {})
  );

  const elementosConImagen = [
    ...(Array.isArray(comidas) ? comidas : []),
    ...(Array.isArray(favoritos) ? favoritos : []),
  ];

  let totalImagenes = 0;
  let imagenesConAviso = 0;
  let imagenesExcesivas = 0;
  let maxImagenBytes = 0;
  let bytesImagenesTotal = 0;

  for (const item of elementosConImagen) {
    if (!item || typeof item !== 'object' || typeof item.imagen !== 'string') {
      continue;
    }

    const bytes = calcularBytesImagenDataUrl(item.imagen);
    if (bytes <= 0) continue;

    totalImagenes += 1;
    bytesImagenesTotal += bytes;
    if (bytes > maxImagenBytes) maxImagenBytes = bytes;
    if (bytes >= UMBRAL_AVISO_IMAGEN_BYTES) imagenesConAviso += 1;
    if (bytes > TOPE_ESTRICTO_IMAGEN_BYTES) imagenesExcesivas += 1;
  }

  let impactoEstimadoBytes = 0;
  for (const valor of Object.values(validacion.datos)) {
    const texto = typeof valor === 'string' ? valor : JSON.stringify(valor) || '';
    impactoEstimadoBytes += texto.length * 2;
  }

  const superaTopeEstricto =
    imagenesExcesivas > 0 || impactoEstimadoBytes > TOPE_ESTRICTO_TOTAL_BYTES;
  const superaUmbralAviso =
    imagenesConAviso > 0 || impactoEstimadoBytes >= UMBRAL_AVISO_TOTAL_BYTES;

  return {
    ok: true,
    respaldo: lectura.respaldo,
    validacion,
    resumen: {
      totalComidas: Array.isArray(comidas) ? comidas.length : 0,
      totalFavoritos: Array.isArray(favoritos) ? favoritos.length : 0,
      totalPesos: Array.isArray(pesos) ? pesos.length : 0,
      totalDiasHidratacion: Object.keys(hidratacion).length,
      tienePerfil: Boolean(validacion.datos.nutriscan_perfil),
      omitidos: validacion.omitidos,
    },
    imagenes: {
      totalImagenes,
      imagenesConAviso,
      imagenesExcesivas,
      maxImagenBytes,
      bytesImagenesTotal,
      impactoEstimadoBytes,
      superaUmbralAviso,
      superaTopeEstricto,
    },
  };
}

/**
 * Importa un respaldo desde un archivo .json o desde el texto JSON.
 *
 * @param {File|Blob|string|object} entrada
 * @param {{ reemplazar?: boolean, omitirImagenesPesadas?: boolean }} opciones
 * @returns {Promise<{
 *   ok: boolean,
 *   importados?: number,
 *   omitidos?: number,
 *   imagenesOmitidas?: number,
 *   requiereLimpiezaImagenes?: boolean,
 *   mensaje?: string,
 *   advertencia?: string,
 *   error?: string
 * }>}
 */
export async function importarRespaldo(entrada, opciones = {}) {
  if (!esNavegador()) {
    return { ok: false, error: 'El almacenamiento local no está disponible.' };
  }

  const analisis = await analizarRespaldoAntesDeImportar(entrada);
  if (!analisis.ok) return analisis;

  const { validacion, imagenes } = analisis;
  const reemplazar = Boolean(opciones.reemplazar);
  const omitirImagenesPesadas = Boolean(opciones.omitirImagenesPesadas);

  if (imagenes.superaTopeEstricto && !omitirImagenesPesadas) {
    return {
      ok: false,
      requiereLimpiezaImagenes: true,
      error: `El respaldo supera el límite de seguridad (${formatearTamanioAlmacenamiento(
        TOPE_ESTRICTO_IMAGEN_BYTES
      )} por imagen o ${formatearTamanioAlmacenamiento(
        TOPE_ESTRICTO_TOTAL_BYTES
      )} en total). Activa la opción de omitir imágenes pesadas para importarlo sin dañar el almacenamiento.`,
    };
  }

  const clavesRespaldo = new Set(Object.keys(validacion.datos));
  let importados = 0;
  let omitidos = validacion.omitidos;
  let imagenesOmitidas = 0;

  const idbDisponible = estaDisponibleIDB();
  const mapaImagenesPrevias =
    idbDisponible && !reemplazar ? await obtenerTodasImagenesIDB() : {};
  const imagenesParaIDB = [];
  const idsImagenesActivas = new Set();
  const coleccionesParaIDB = [];

  try {
    if (reemplazar) {
      const clavesActuales = [];

      for (let indice = 0; indice < window.localStorage.length; indice += 1) {
        const clave = window.localStorage.key(indice);
        if (
          clave &&
          clave.startsWith(PREFIJO_CLAVES) &&
          !esClaveExcluida(clave)
        ) {
          clavesActuales.push(clave);
        }
      }

      for (const clave of clavesActuales) {
        if (!clavesRespaldo.has(clave)) window.localStorage.removeItem(clave);
      }
    }

    const procesarListaConFotos = (listaValidada, prefijo) => {
      if (!idbDisponible) return listaValidada;

      return listaValidada.map((item) => {
        const { registroLigero, entradaImagen } = aligerarRegistroConImagen(
          item,
          { prefijo }
        );
        if (entradaImagen) {
          imagenesParaIDB.push(entradaImagen);
          idsImagenesActivas.add(entradaImagen.id);
        } else if (registroLigero?.imagenId) {
          idsImagenesActivas.add(registroLigero.imagenId);
        }
        return registroLigero;
      });
    };

    for (const [clave, valor] of Object.entries(validacion.datos)) {
      let serializado;

      if (clave === 'nutriscan_favoritos') {
        const importadosFavs = parsearJsonSeguro(valor, []);
        const existentesRaw = reemplazar
          ? []
          : parsearJsonSeguro(window.localStorage.getItem(clave), []);
        const existentesFavs = Array.isArray(existentesRaw)
          ? existentesRaw.map((item) =>
              rehidratarRegistroConImagen(item, mapaImagenesPrevias)
            )
          : [];
        const combinados = [
          ...existentesFavs,
          ...(Array.isArray(importadosFavs) ? importadosFavs : []),
        ];
        const resultadoFavs = validarListaFavoritos(
          combinados,
          omitirImagenesPesadas
        );
        imagenesOmitidas += resultadoFavs.imagenesOmitidas;
        const listaFinal = procesarListaConFotos(resultadoFavs.lista, 'fav');
        coleccionesParaIDB.push({ clave, valor: listaFinal });
        serializado = JSON.stringify(listaFinal);
      } else if (clave === 'nutriscan_comidas') {
        const importadasComidas = parsearJsonSeguro(valor, []);
        const existentesRaw = reemplazar
          ? []
          : parsearJsonSeguro(window.localStorage.getItem(clave), []);
        const existentesComidas = Array.isArray(existentesRaw)
          ? existentesRaw.map((item) =>
              rehidratarRegistroConImagen(item, mapaImagenesPrevias)
            )
          : [];
        const combinadas = [
          ...existentesComidas,
          ...(Array.isArray(importadasComidas) ? importadasComidas : []),
        ];
        const resultadoComidas = validarListaComidas(
          combinadas,
          omitirImagenesPesadas
        );
        imagenesOmitidas += resultadoComidas.imagenesOmitidas;
        const listaFinal = procesarListaConFotos(
          resultadoComidas.lista,
          'comida'
        );
        coleccionesParaIDB.push({ clave, valor: listaFinal });
        serializado = JSON.stringify(listaFinal);
      } else if (clave === 'nutriscan_pesos' && !reemplazar) {
        const importadosPesos = parsearJsonSeguro(valor, []);
        const existentesPesos = parsearJsonSeguro(
          window.localStorage.getItem(clave),
          []
        );
        const combinadosPesos = ordenarPesosCronologico([
          ...(Array.isArray(existentesPesos) ? existentesPesos : []),
          ...(Array.isArray(importadosPesos) ? importadosPesos : []),
        ]);
        coleccionesParaIDB.push({ clave, valor: combinadosPesos });
        serializado = JSON.stringify(combinadosPesos);
      } else if (clave === 'nutriscan_hidratacion') {
        const importadaHidratacion = parsearJsonSeguro(valor, {});
        const existenteHidratacion = reemplazar
          ? {}
          : parsearJsonSeguro(window.localStorage.getItem(clave), {});
        const combinadaHidratacion = reemplazar
          ? normalizarHistorialHidratacion(importadaHidratacion)
          : fusionarHistorialHidratacion(
              existenteHidratacion,
              importadaHidratacion
            );
        coleccionesParaIDB.push({ clave, valor: combinadaHidratacion });
        serializado = JSON.stringify(combinadaHidratacion);
      } else if (clave === 'nutriscan_cardio') {
        const importadoCardio = parsearJsonSeguro(valor, {});
        const existenteCardio = reemplazar
          ? {}
          : parsearJsonSeguro(window.localStorage.getItem(clave), {});
        const combinadoCardio = reemplazar
          ? normalizarHistorialCardio(importadoCardio)
          : fusionarHistorialCardio(existenteCardio, importadoCardio);
        coleccionesParaIDB.push({ clave, valor: combinadoCardio });
        serializado = JSON.stringify(combinadoCardio);
      } else if (clave === 'nutriscan_perfil') {
        const importadoPerfil = parsearJsonSeguro(valor, null);
        if (importadoPerfil && typeof importadoPerfil === 'object') {
          const perfilNormalizado = normalizarPerfil(importadoPerfil);
          serializado = JSON.stringify(perfilNormalizado);
        } else {
          serializado = typeof valor === 'string' ? valor : JSON.stringify(valor);
        }
      } else {
        serializado = typeof valor === 'string' ? valor : JSON.stringify(valor);
      }

      if (serializado === undefined) {
        omitidos += 1;
        continue;
      }

      if (
        idbDisponible &&
        imagenesParaIDB.length > 0 &&
        (clave === 'nutriscan_favoritos' || clave === 'nutriscan_comidas')
      ) {
        const loteActual = imagenesParaIDB.splice(0, imagenesParaIDB.length);
        const resImgs = await guardarImagenesLoteIDB(loteActual);

        // Si IndexedDB falla, rehidratamos antes de escribir en localStorage para no perder fotos.
        if (!resImgs.ok) {
          const mapaFallback = { ...mapaImagenesPrevias };
          for (const img of loteActual) {
            mapaFallback[img.id] = img.dataUrl;
          }
          const listaFallback = parsearJsonSeguro(serializado, []).map((item) =>
            rehidratarRegistroConImagen(item, mapaFallback)
          );
          serializado = JSON.stringify(listaFallback);
        }
      }

      window.localStorage.setItem(clave, serializado);
      importados += 1;
    }

    if (idbDisponible) {
      if (imagenesParaIDB.length > 0) {
        await guardarImagenesLoteIDB(imagenesParaIDB);
      }
      for (const col of coleccionesParaIDB) {
        await guardarColeccionIDB(col.clave, col.valor);
      }
      if (reemplazar) {
        await limpiarImagenesHuerfanasIDB(idsImagenesActivas);
      }
    }
  } catch (error) {
    console.warn('No se pudo completar la importación del respaldo.', error);
    const esCuota = esErrorCuotaAlmacenamiento(error);
    return {
      ok: false,
      esCuota,
      error: esCuota
        ? MENSAJE_CUOTA_LLENA
        : 'No se pudo guardar el respaldo en el almacenamiento local.',
    };
  }

  if (importados === 0) {
    return {
      ok: false,
      error: 'No se pudo importar ningún dato del respaldo.',
    };
  }

  const notas = [];
  if (validacion.omitidos > 0) {
    notas.push(
      'Algunos datos no compatibles o credenciales fueron omitidos por seguridad.'
    );
  }
  if (imagenesOmitidas > 0) {
    notas.push(
      `Se omitieron ${imagenesOmitidas} ${
        imagenesOmitidas === 1 ? 'imagen pesada' : 'imágenes pesadas'
      } para proteger el espacio del navegador.`
    );
  }

  const advertencia = notas.length > 0 ? notas.join(' ') : undefined;

  return {
    ok: true,
    importados,
    omitidos,
    imagenesOmitidas,
    mensaje: reemplazar
      ? `Se importaron ${importados} ${importados === 1 ? 'grupo de datos' : 'grupos de datos'} y se reemplazó la información anterior.`
      : `Se importaron ${importados} ${importados === 1 ? 'grupo de datos' : 'grupos de datos'} y se conservaron y fusionaron los datos existentes.`,
    ...(advertencia ? { advertencia } : {}),
  };
}

/**
 * Migra automáticamente cualquier imagen Base64 incrustada en localStorage hacia
 * IndexedDB y aligera los objetos de localStorage conservando `imagenId`.
 * También sincroniza las colecciones principales en IndexedDB.
 *
 * @param {IDBFactory} [customIDB]
 * @returns {Promise<{
 *   ok: boolean,
 *   migradas: number,
 *   mapaImagenes: Record<string, string>,
 *   comidasActualizadas: boolean,
 *   favoritosActualizados: boolean,
 *   borradorActualizado: boolean
 * }>}
 */
export async function migrarAlmacenamientoAIDB(customIDB) {
  if (!esNavegador() || !estaDisponibleIDB(customIDB)) {
    return {
      ok: false,
      migradas: 0,
      mapaImagenes: {},
      comidasActualizadas: false,
      favoritosActualizados: false,
      borradorActualizado: false,
    };
  }

  const loteImagenes = [];
  const prepararColeccion = (clave, prefijo) => {
    const crudo = parsearJsonSeguro(window.localStorage.getItem(clave), null);
    if (!Array.isArray(crudo)) return { modificada: false, lista: null };

    let modificada = false;
    const ligera = crudo.map((item) => {
      const { registroLigero, entradaImagen } = aligerarRegistroConImagen(
        item,
        { prefijo }
      );
      if (entradaImagen) {
        loteImagenes.push(entradaImagen);
        modificada = true;
      }
      return registroLigero;
    });

    return { modificada, lista: ligera };
  };

  const resComidas = prepararColeccion('nutriscan_comidas', 'comida');
  const resFavs = prepararColeccion('nutriscan_favoritos', 'fav');

  let migradas = 0;
  let comidasActualizadas = false;
  let favoritosActualizados = false;

  if (loteImagenes.length > 0) {
    const guardado = await guardarImagenesLoteIDB(loteImagenes, customIDB);
    if (guardado.ok) {
      migradas = loteImagenes.length;
      try {
        if (resComidas.modificada && resComidas.lista) {
          window.localStorage.setItem(
            'nutriscan_comidas',
            JSON.stringify(resComidas.lista)
          );
          comidasActualizadas = true;
        }
        if (resFavs.modificada && resFavs.lista) {
          window.localStorage.setItem(
            'nutriscan_favoritos',
            JSON.stringify(resFavs.lista)
          );
          favoritosActualizados = true;
        }
      } catch (error) {
        console.warn('No se pudo actualizar localStorage tras migrar imágenes.', error);
      }
    }
  }

  // Sincroniza las colecciones principales en el almacén `colecciones` de IDB.
  const clavesColeccion = [
    'nutriscan_comidas',
    'nutriscan_favoritos',
    'nutriscan_pesos',
    'nutriscan_hidratacion',
    'nutriscan_cardio',
  ];
  for (const clave of clavesColeccion) {
    const val = parsearJsonSeguro(window.localStorage.getItem(clave), null);
    if (val !== null) {
      await guardarColeccionIDB(clave, val, customIDB);
    }
  }

  const mapaImagenes = await obtenerTodasImagenesIDB(customIDB);
  return {
    ok: true,
    migradas,
    mapaImagenes,
    comidasActualizadas,
    favoritosActualizados,
  };
}

export default useLocalStorage;
