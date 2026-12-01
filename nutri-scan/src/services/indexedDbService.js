/**
 * Servicio de persistencia local en IndexedDB para Nutrevo.
 *
 * Almacena datos de mayor volumen completamente en el dispositivo del usuario:
 * - Almacén `imagenes`: fotografías Base64 / Data URL de comidas, recetas y favoritos.
 * - Almacén `colecciones`: respaldo estructural en cliente para colecciones extensas.
 *
 * Si el navegador o entorno no soporta IndexedDB (o hay bloqueo/cuota), todas
 * las operaciones devuelven fallos controlados sin romper la aplicación.
 */

export const NOMBRE_BD_IDB = 'nutrevo_db';
export const VERSION_BD_IDB = 1;
export const STORE_IMAGENES = 'imagenes';
export const STORE_COLECCIONES = 'colecciones';

let promesaConexion = null;

function obtenerFabricaIDB(customIDB) {
  if (customIDB !== undefined) return customIDB;
  if (typeof window !== 'undefined' && window.indexedDB) {
    return window.indexedDB;
  }
  if (typeof globalThis !== 'undefined' && globalThis.indexedDB) {
    return globalThis.indexedDB;
  }
  return null;
}

/**
 * Indica si IndexedDB está disponible en el entorno actual.
 *
 * @param {IDBFactory} [customIDB]
 * @returns {boolean}
 */
export function estaDisponibleIDB(customIDB) {
  const fabrica = obtenerFabricaIDB(customIDB);
  return Boolean(fabrica && typeof fabrica.open === 'function');
}

function esErrorCuotaIDB(error) {
  if (!error || typeof error !== 'object') return false;
  const nombre = String(error.name || '');
  const mensaje = String(error.message || '').toLowerCase();
  return (
    nombre === 'QuotaExceededError' ||
    nombre === 'NS_ERROR_DOM_QUOTA_REACHED' ||
    mensaje.includes('quota')
  );
}

/**
 * Abre (o reutiliza) la conexión con `nutrevo_db`.
 *
 * @param {IDBFactory} [customIDB]
 * @returns {Promise<IDBDatabase | null>}
 */
export function abrirBaseDatosIDB(customIDB) {
  const fabrica = obtenerFabricaIDB(customIDB);
  if (!fabrica || typeof fabrica.open !== 'function') {
    return Promise.resolve(null);
  }

  if (!customIDB && promesaConexion) {
    return promesaConexion;
  }

  const promesa = new Promise((resolve) => {
    try {
      const solicitud = fabrica.open(NOMBRE_BD_IDB, VERSION_BD_IDB);

      solicitud.onupgradeneeded = (evento) => {
        const bd = evento.target?.result;
        if (!bd) return;

        if (!bd.objectStoreNames.contains(STORE_IMAGENES)) {
          bd.createObjectStore(STORE_IMAGENES, { keyPath: 'id' });
        }

        if (!bd.objectStoreNames.contains(STORE_COLECCIONES)) {
          bd.createObjectStore(STORE_COLECCIONES, { keyPath: 'clave' });
        }
      };

      solicitud.onblocked = () => {
        console.warn(
          'La actualización de IndexedDB está bloqueada por otra pestaña abierta.'
        );
      };

      solicitud.onsuccess = (evento) => {
        const bd = evento.target?.result || null;
        if (bd) {
          bd.onversionchange = () => {
            try {
              bd.close();
            } catch {
              // Ignorado al cerrar por cambio de versión en otra pestaña.
            }
            if (!customIDB) promesaConexion = null;
          };
          bd.onclose = () => {
            if (!customIDB) promesaConexion = null;
          };
        }
        resolve(bd);
      };

      solicitud.onerror = (evento) => {
        console.warn(
          'No se pudo abrir IndexedDB; se usará almacenamiento alternativo.',
          evento?.target?.error
        );
        if (!customIDB) promesaConexion = null;
        resolve(null);
      };
    } catch (error) {
      console.warn('Error al inicializar IndexedDB.', error);
      if (!customIDB) promesaConexion = null;
      resolve(null);
    }
  });

  if (!customIDB) {
    promesaConexion = promesa;
  }

  return promesa;
}

export function crearIdImagenParaElemento(idElemento) {
  const limpio = String(idElemento || '').trim();
  if (limpio) return `img_${limpio}`;
  return `img_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

function calcularBytesDataUrl(dataUrl) {
  if (typeof dataUrl !== 'string' || !dataUrl.startsWith('data:image/')) {
    return 0;
  }
  const idx = dataUrl.indexOf(',');
  if (idx < 0) return dataUrl.length;
  const base64 = dataUrl.slice(idx + 1).replace(/=+$/, '');
  return Math.floor((base64.length * 3) / 4);
}

/**
 * Guarda o actualiza una imagen en IndexedDB.
 *
 * @param {string} id
 * @param {string} dataUrl
 * @param {IDBFactory} [customIDB]
 */
export async function guardarImagenIDB(id, dataUrl, customIDB) {
  if (!id || typeof dataUrl !== 'string' || !dataUrl.startsWith('data:image/')) {
    return { ok: false, error: 'Imagen no válida para guardar.' };
  }

  const bd = await abrirBaseDatosIDB(customIDB);
  if (!bd) {
    return { ok: false, noDisponible: true, error: 'IndexedDB no disponible.' };
  }

  return new Promise((resolve) => {
    try {
      const tx = bd.transaction(STORE_IMAGENES, 'readwrite');
      const store = tx.objectStore(STORE_IMAGENES);

      store.put({
        id,
        dataUrl,
        bytes: calcularBytesDataUrl(dataUrl),
        actualizadoEn: new Date().toISOString(),
      });

      tx.oncomplete = () => resolve({ ok: true, id });
      tx.onerror = () => {
        const error = tx.error;
        resolve({
          ok: false,
          esCuota: esErrorCuotaIDB(error),
          error: esErrorCuotaIDB(error)
            ? 'No queda suficiente espacio en IndexedDB para guardar esta imagen.'
            : 'No se pudo guardar la imagen en IndexedDB.',
        });
      };
      tx.onabort = () => {
        const error = tx.error;
        resolve({
          ok: false,
          esCuota: esErrorCuotaIDB(error),
          error: 'Se canceló el guardado de la imagen en IndexedDB.',
        });
      };
    } catch (error) {
      resolve({
        ok: false,
        esCuota: esErrorCuotaIDB(error),
        error: 'No se pudo acceder al almacén de imágenes.',
      });
    }
  });
}

/**
 * Guarda múltiples imágenes en una única transacción de IndexedDB.
 *
 * @param {Array<{ id: string, dataUrl: string }>} elementos
 * @param {IDBFactory} [customIDB]
 */
export async function guardarImagenesLoteIDB(elementos = [], customIDB) {
  const validos = (Array.isArray(elementos) ? elementos : []).filter(
    (item) =>
      item &&
      typeof item.id === 'string' &&
      item.id &&
      typeof item.dataUrl === 'string' &&
      item.dataUrl.startsWith('data:image/')
  );

  if (validos.length === 0) {
    return { ok: true, guardadas: 0 };
  }

  const bd = await abrirBaseDatosIDB(customIDB);
  if (!bd) {
    return { ok: false, noDisponible: true, error: 'IndexedDB no disponible.' };
  }

  return new Promise((resolve) => {
    try {
      const tx = bd.transaction(STORE_IMAGENES, 'readwrite');
      const store = tx.objectStore(STORE_IMAGENES);
      const ahora = new Date().toISOString();

      for (const item of validos) {
        store.put({
          id: item.id,
          dataUrl: item.dataUrl,
          bytes: calcularBytesDataUrl(item.dataUrl),
          actualizadoEn: ahora,
        });
      }

      tx.oncomplete = () => resolve({ ok: true, guardadas: validos.length });
      tx.onerror = () => {
        const error = tx.error;
        resolve({
          ok: false,
          esCuota: esErrorCuotaIDB(error),
          error: esErrorCuotaIDB(error)
            ? 'Se superó la cuota disponible en IndexedDB al guardar imágenes.'
            : 'No se pudieron guardar las imágenes en IndexedDB.',
        });
      };
      tx.onabort = () => {
        resolve({
          ok: false,
          esCuota: esErrorCuotaIDB(tx.error),
          error: 'Se canceló la escritura por lotes en IndexedDB.',
        });
      };
    } catch (error) {
      resolve({
        ok: false,
        esCuota: esErrorCuotaIDB(error),
        error: 'No se pudieron almacenar las imágenes en IndexedDB.',
      });
    }
  });
}

/**
 * Recupera una imagen por su id desde IndexedDB.
 *
 * @param {string} id
 * @param {IDBFactory} [customIDB]
 * @returns {Promise<string | null>}
 */
export async function obtenerImagenIDB(id, customIDB) {
  if (!id) return null;
  const bd = await abrirBaseDatosIDB(customIDB);
  if (!bd) return null;

  return new Promise((resolve) => {
    try {
      const tx = bd.transaction(STORE_IMAGENES, 'readonly');
      const req = tx.objectStore(STORE_IMAGENES).get(id);

      req.onsuccess = () => resolve(req.result?.dataUrl || null);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

/**
 * Lee todas las imágenes almacenadas en IndexedDB como un diccionario `{ [id]: dataUrl }`.
 *
 * @param {IDBFactory} [customIDB]
 * @returns {Promise<Record<string, string>>}
 */
export async function obtenerTodasImagenesIDB(customIDB) {
  const bd = await abrirBaseDatosIDB(customIDB);
  if (!bd) return {};

  return new Promise((resolve) => {
    try {
      const tx = bd.transaction(STORE_IMAGENES, 'readonly');
      const req = tx.objectStore(STORE_IMAGENES).getAll();

      req.onsuccess = () => {
        const mapa = {};
        const registros = Array.isArray(req.result) ? req.result : [];
        for (const reg of registros) {
          if (reg?.id && typeof reg?.dataUrl === 'string') {
            mapa[reg.id] = reg.dataUrl;
          }
        }
        resolve(mapa);
      };
      req.onerror = () => resolve({});
    } catch {
      resolve({});
    }
  });
}

/**
 * Elimina una imagen por su id en IndexedDB.
 *
 * @param {string} id
 * @param {IDBFactory} [customIDB]
 */
export async function eliminarImagenIDB(id, customIDB) {
  if (!id) return { ok: true };
  const bd = await abrirBaseDatosIDB(customIDB);
  if (!bd) return { ok: false, noDisponible: true };

  return new Promise((resolve) => {
    try {
      const tx = bd.transaction(STORE_IMAGENES, 'readwrite');
      tx.objectStore(STORE_IMAGENES).delete(id);
      tx.oncomplete = () => resolve({ ok: true });
      tx.onerror = () => resolve({ ok: false });
    } catch {
      resolve({ ok: false });
    }
  });
}

/**
 * Elimina imágenes huérfanas que ya no estén referenciadas por ningún registro activo.
 *
 * @param {Set<string>|Array<string>} idsActivos
 * @param {IDBFactory} [customIDB]
 */
export async function limpiarImagenesHuerfanasIDB(idsActivos = [], customIDB) {
  const bd = await abrirBaseDatosIDB(customIDB);
  if (!bd) return { ok: false, eliminadas: 0 };

  const activos =
    idsActivos instanceof Set ? idsActivos : new Set(idsActivos || []);

  return new Promise((resolve) => {
    try {
      const tx = bd.transaction(STORE_IMAGENES, 'readwrite');
      const store = tx.objectStore(STORE_IMAGENES);
      const reqClaves = store.getAllKeys();
      let eliminadas = 0;

      reqClaves.onsuccess = () => {
        const claves = Array.isArray(reqClaves.result) ? reqClaves.result : [];
        for (const clave of claves) {
          if (!activos.has(clave)) {
            store.delete(clave);
            eliminadas += 1;
          }
        }
      };

      tx.oncomplete = () => resolve({ ok: true, eliminadas });
      tx.onerror = () => resolve({ ok: false, eliminadas: 0 });
    } catch {
      resolve({ ok: false, eliminadas: 0 });
    }
  });
}

/**
 * Guarda una colección estructurada en el almacén `colecciones` de IndexedDB.
 *
 * @param {string} clave
 * @param {unknown} valor
 * @param {IDBFactory} [customIDB]
 */
export async function guardarColeccionIDB(clave, valor, customIDB) {
  if (!clave) return { ok: false };
  const bd = await abrirBaseDatosIDB(customIDB);
  if (!bd) return { ok: false, noDisponible: true };

  return new Promise((resolve) => {
    try {
      const tx = bd.transaction(STORE_COLECCIONES, 'readwrite');
      tx.objectStore(STORE_COLECCIONES).put({
        clave,
        valor,
        actualizadoEn: new Date().toISOString(),
      });
      tx.oncomplete = () => resolve({ ok: true });
      tx.onerror = () =>
        resolve({ ok: false, esCuota: esErrorCuotaIDB(tx.error) });
    } catch (error) {
      resolve({ ok: false, esCuota: esErrorCuotaIDB(error) });
    }
  });
}

/**
 * Obtiene una colección estructurada desde IndexedDB.
 *
 * @param {string} clave
 * @param {IDBFactory} [customIDB]
 */
export async function obtenerColeccionIDB(clave, customIDB) {
  if (!clave) return null;
  const bd = await abrirBaseDatosIDB(customIDB);
  if (!bd) return null;

  return new Promise((resolve) => {
    try {
      const tx = bd.transaction(STORE_COLECCIONES, 'readonly');
      const req = tx.objectStore(STORE_COLECCIONES).get(clave);
      req.onsuccess = () =>
        resolve(req.result && 'valor' in req.result ? req.result.valor : null);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

/**
 * Elimina una colección estructurada de IndexedDB.
 *
 * @param {string} clave
 * @param {IDBFactory} [customIDB]
 */
export async function eliminarColeccionIDB(clave, customIDB) {
  if (!clave) return { ok: false };
  const bd = await abrirBaseDatosIDB(customIDB);
  if (!bd) return { ok: false, noDisponible: true };

  return new Promise((resolve) => {
    try {
      const tx = bd.transaction(STORE_COLECCIONES, 'readwrite');
      tx.objectStore(STORE_COLECCIONES).delete(clave);
      tx.oncomplete = () => resolve({ ok: true });
      tx.onerror = () => resolve({ ok: false });
    } catch {
      resolve({ ok: false });
    }
  });
}

/**
 * Devuelve estadísticas de uso de IndexedDB para mostrar en la interfaz.
 *
 * @param {IDBFactory} [customIDB]
 */
export async function obtenerResumenAlmacenIDB(customIDB) {
  const disponible = estaDisponibleIDB(customIDB);
  if (!disponible) {
    return {
      disponible: false,
      totalImagenes: 0,
      bytesImagenes: 0,
    };
  }

  const bd = await abrirBaseDatosIDB(customIDB);
  if (!bd) {
    return {
      disponible: false,
      totalImagenes: 0,
      bytesImagenes: 0,
    };
  }

  return new Promise((resolve) => {
    try {
      const tx = bd.transaction(STORE_IMAGENES, 'readonly');
      const req = tx.objectStore(STORE_IMAGENES).getAll();
      req.onsuccess = () => {
        const registros = Array.isArray(req.result) ? req.result : [];
        let bytesImagenes = 0;
        for (const item of registros) {
          bytesImagenes += Number(item?.bytes) || calcularBytesDataUrl(item?.dataUrl);
        }
        resolve({
          disponible: true,
          totalImagenes: registros.length,
          bytesImagenes,
        });
      };
      req.onerror = () =>
        resolve({ disponible: true, totalImagenes: 0, bytesImagenes: 0 });
    } catch {
      resolve({ disponible: false, totalImagenes: 0, bytesImagenes: 0 });
    }
  });
}
