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

export const PREFIJO_CLAVES = 'nutriscan_';
export const VERSION_RESPALDO = 1;
export const NOMBRE_APP_RESPALDO = 'NutriScan';
export const TAMANIO_MAXIMO_RESPALDO = 5 * 1024 * 1024;

const CLAVES_EXCLUIDAS = new Set(['nutriscan_api_key']);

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

function escribirEnAlmacen(clave, valor) {
  if (!esNavegador()) return false;

  try {
    if (valor === undefined) {
      window.localStorage.removeItem(clave);
      return true;
    }

    window.localStorage.setItem(clave, JSON.stringify(valor));
    return true;
  } catch (error) {
    console.warn('No se pudo guardar la información en el almacenamiento local.', error);
    return false;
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

      valorRef.current = siguiente;
      setValorEstado(siguiente);
      escribirEnAlmacen(claveFinal, siguiente);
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
        CLAVES_EXCLUIDAS.has(clave)
      ) {
        continue;
      }

      const valor = window.localStorage.getItem(clave);
      if (valor !== null) datos[clave] = valor;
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

  return `nutriscan-respaldo-${anio}-${mes}-${dia}.json`;
}

/**
 * Descarga un respaldo .json en el navegador.
 *
 * @returns {{ ok: boolean, nombreArchivo?: string, totalClaves?: number, mensaje?: string, error?: string }}
 */
export function descargarRespaldo() {
  const resultado = crearRespaldo();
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

  if (respaldo.app !== NOMBRE_APP_RESPALDO) {
    return { ok: false, error: 'El archivo no es un respaldo de NutriScan.' };
  }

  if (!Number.isInteger(respaldo.version) || respaldo.version < 1) {
    return { ok: false, error: 'La versión del respaldo no es válida.' };
  }

  if (respaldo.version > VERSION_RESPALDO) {
    return {
      ok: false,
      error: 'El respaldo pertenece a una versión más reciente de NutriScan.',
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
      CLAVES_EXCLUIDAS.has(clave) ||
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
      error: 'El respaldo no contiene datos compatibles con NutriScan.',
    };
  }

  return { ok: true, datos, omitidos };
}

/**
 * Importa un respaldo desde un archivo .json o desde el texto JSON.
 *
 * @param {File|Blob|string|object} entrada
 * @param {{ reemplazar?: boolean }} opciones
 * @returns {Promise<{
 *   ok: boolean,
 *   importados?: number,
 *   omitidos?: number,
 *   mensaje?: string,
 *   advertencia?: string,
 *   error?: string
 * }>}
 */
export async function importarRespaldo(entrada, opciones = {}) {
  if (!esNavegador()) {
    return { ok: false, error: 'El almacenamiento local no está disponible.' };
  }

  let respaldo;

  try {
    if (typeof entrada === 'string') {
      respaldo = JSON.parse(entrada);
    } else if (
      entrada &&
      typeof entrada === 'object' &&
      typeof entrada.text === 'function'
    ) {
      if (entrada.size > TAMANIO_MAXIMO_RESPALDO) {
        return {
          ok: false,
          error: 'El archivo de respaldo supera el tamaño máximo de 5 MB.',
        };
      }

      const texto = await entrada.text();
      respaldo = JSON.parse(texto);
    } else if (entrada && typeof entrada === 'object') {
      respaldo = entrada;
    } else {
      return { ok: false, error: 'Selecciona un archivo de respaldo válido.' };
    }
  } catch {
    return {
      ok: false,
      error: 'No se pudo leer el archivo. Comprueba que sea un JSON válido.',
    };
  }

  const validacion = validarRespaldo(respaldo);
  if (!validacion.ok) return validacion;

  const reemplazar = Boolean(opciones.reemplazar);
  const clavesRespaldo = new Set(Object.keys(validacion.datos));
  let importados = 0;
  let omitidos = validacion.omitidos;

  try {
    if (reemplazar) {
      const clavesActuales = [];

      for (let indice = 0; indice < window.localStorage.length; indice += 1) {
        const clave = window.localStorage.key(indice);
        if (
          clave &&
          clave.startsWith(PREFIJO_CLAVES) &&
          !CLAVES_EXCLUIDAS.has(clave)
        ) {
          clavesActuales.push(clave);
        }
      }

      for (const clave of clavesActuales) {
        if (!clavesRespaldo.has(clave)) window.localStorage.removeItem(clave);
      }
    }

    for (const [clave, valor] of Object.entries(validacion.datos)) {
      const serializado =
        typeof valor === 'string' ? valor : JSON.stringify(valor);

      if (serializado === undefined) {
        omitidos += 1;
        continue;
      }

      window.localStorage.setItem(clave, serializado);
      importados += 1;
    }
  } catch (error) {
    console.warn('No se pudo completar la importación del respaldo.', error);
    return {
      ok: false,
      error: 'No se pudo guardar el respaldo. Es posible que el almacenamiento esté lleno.',
    };
  }

  if (importados === 0) {
    return {
      ok: false,
      error: 'No se pudo importar ningún dato del respaldo.',
    };
  }

  const advertencia =
    validacion.omitidos > 0
      ? 'Algunos datos no compatibles o credenciales fueron omitidos por seguridad.'
      : undefined;

  return {
    ok: true,
    importados,
    omitidos,
    mensaje: reemplazar
      ? `Se importaron ${importados} ${importados === 1 ? 'grupo de datos' : 'grupos de datos'} y se reemplazó la información anterior.`
      : `Se importaron ${importados} ${importados === 1 ? 'grupo de datos' : 'grupos de datos'} y se conservó la información existente.`,
    ...(advertencia ? { advertencia } : {}),
  };
}

export default useLocalStorage;
