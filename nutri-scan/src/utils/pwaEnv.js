/**
 * Utilidades puras de detección de navegador, modo PWA instalado (standalone)
 * y persistencia segura de las guías de bienvenida en localStorage.
 *
 * No depende de React. Acepta parámetros opcionales para facilitar pruebas
 * unitarias deterministas sin navegador.
 */

import { esErrorCuotaAlmacenamiento } from '../hooks/useLocalStorage.js';

export const CLAVE_GUIA_INSTALACION_VISTA = 'nutriscan_guia_instalacion_vista';
export const CLAVE_TUTORIAL_PWA_VISTO = 'nutriscan_tutorial_pwa_visto';

export const NAVEGADORES_PWA = Object.freeze({
  CHROME: 'chrome',
  SAFARI: 'safari',
  OTRO: 'otro',
});

function leerAlmacenSeguro(clave, valorPorDefecto = false) {
  if (typeof window === 'undefined' || !window.localStorage) {
    return valorPorDefecto;
  }

  try {
    const bruto = window.localStorage.getItem(clave);
    if (bruto === null) return valorPorDefecto;

    try {
      return Boolean(JSON.parse(bruto));
    } catch {
      return bruto === 'true' || bruto === '1';
    }
  } catch (error) {
    console.warn(`No se pudo leer ${clave} de localStorage.`, error);
    return valorPorDefecto;
  }
}

function escribirAlmacenSeguro(clave, valor) {
  if (typeof window === 'undefined' || !window.localStorage) {
    return { ok: false, error: 'El almacenamiento local no está disponible.' };
  }

  try {
    window.localStorage.setItem(clave, JSON.stringify(Boolean(valor)));
    return { ok: true, valor: Boolean(valor) };
  } catch (error) {
    console.warn(`No se pudo guardar ${clave} en localStorage.`, error);
    return {
      ok: false,
      esCuota: esErrorCuotaAlmacenamiento(error),
      error:
        'No se pudo guardar el estado de la guía en el almacenamiento local.',
    };
  }
}

/**
 * Indica si NutriScan se está ejecutando ya instalada (modo standalone PWA).
 *
 * @param {{ matchMedia?: Function, navigator?: object }} entorno
 * @returns {boolean}
 */
export function esModoStandalone(entorno = {}) {
  const nav =
    entorno.navigator !== undefined
      ? entorno.navigator
      : typeof navigator !== 'undefined'
        ? navigator
        : null;

  const matchMediaFn =
    entorno.matchMedia !== undefined
      ? entorno.matchMedia
      : typeof window !== 'undefined' && typeof window.matchMedia === 'function'
        ? window.matchMedia.bind(window)
        : null;

  if (nav && nav.standalone === true) return true;

  if (matchMediaFn) {
    try {
      if (matchMediaFn('(display-mode: standalone)')?.matches === true) {
        return true;
      }
      if (matchMediaFn('(display-mode: fullscreen)')?.matches === true) {
        return true;
      }
    } catch {
      // Ignorado en entornos sin soporte completo de matchMedia.
    }
  }

  return false;
}

/**
 * Detecta el navegador del dispositivo diferenciando Safari, Chrome y otros
 * navegadores sin falsos positivos (CriOS, FxiOS, EdgiOS, Edge, Opera, etc.).
 *
 * @param {{
 *   userAgent?: string,
 *   platform?: string,
 *   maxTouchPoints?: number
 * }} entorno
 * @returns {{
 *   navegador: 'chrome' | 'safari' | 'otro',
 *   esIOS: boolean,
 *   esAndroid: boolean,
 *   esMovil: boolean,
 *   etiqueta: string
 * }}
 */
export function detectarNavegadorPWA(entorno = {}) {
  const ua = String(
    entorno.userAgent !== undefined
      ? entorno.userAgent
      : typeof navigator !== 'undefined'
        ? navigator.userAgent || ''
        : ''
  );
  const platform = String(
    entorno.platform !== undefined
      ? entorno.platform
      : typeof navigator !== 'undefined'
        ? navigator.platform || ''
        : ''
  );
  const maxTouchPoints = Number(
    entorno.maxTouchPoints !== undefined
      ? entorno.maxTouchPoints
      : typeof navigator !== 'undefined'
        ? navigator.maxTouchPoints || 0
        : 0
  );

  const esIOS =
    /iPad|iPhone|iPod/.test(ua) ||
    (platform === 'MacIntel' && maxTouchPoints > 1);
  const esAndroid = /Android/i.test(ua);
  const esMovil = esIOS || esAndroid || /Mobile/i.test(ua);

  const esChromeIOS = /CriOS/i.test(ua);
  const esOtrosEnIOS = /FxiOS|EdgiOS|OPiOS|DuckDuckGo/i.test(ua);
  const esDerivadoChromium =
    /Edg\/|EdgA\/|OPR\/|OPT\/|SamsungBrowser|DuckDuckGo|Vivaldi|YaBrowser/i.test(
      ua
    );
  const esFirefox = /Firefox\//i.test(ua);

  // Chrome real (desktop, Android o iOS CriOS) o Chromium puro.
  if (
    esChromeIOS ||
    ((/Chrome\//i.test(ua) || /Chromium\//i.test(ua)) &&
      !esDerivadoChromium &&
      !esFirefox &&
      !esOtrosEnIOS)
  ) {
    return {
      navegador: NAVEGADORES_PWA.CHROME,
      esIOS,
      esAndroid,
      esMovil,
      etiqueta: 'Google Chrome',
    };
  }

  // Safari real (iOS, iPadOS o macOS): contiene Safari/ y NO es otro motor/navegador.
  if (
    /Safari\//i.test(ua) &&
    !/Chrome|Chromium|CriOS|FxiOS|EdgiOS|OPiOS|Edg|OPR|Firefox|Android|SamsungBrowser/i.test(
      ua
    )
  ) {
    return {
      navegador: NAVEGADORES_PWA.SAFARI,
      esIOS,
      esAndroid,
      esMovil,
      etiqueta: 'Safari',
    };
  }

  return {
    navegador: NAVEGADORES_PWA.OTRO,
    esIOS,
    esAndroid,
    esMovil,
    etiqueta: esDerivadoChromium ? 'Navegador compatible' : 'Otro navegador',
  };
}

export function leerEstadoGuiaInstalacion() {
  return leerAlmacenSeguro(CLAVE_GUIA_INSTALACION_VISTA, false);
}

export function marcarGuiaInstalacionVista(vista = true) {
  return escribirAlmacenSeguro(CLAVE_GUIA_INSTALACION_VISTA, vista);
}

export function leerEstadoTutorialPWA() {
  return leerAlmacenSeguro(CLAVE_TUTORIAL_PWA_VISTO, false);
}

export function marcarTutorialPWAVisto(visto = true) {
  return escribirAlmacenSeguro(CLAVE_TUTORIAL_PWA_VISTO, visto);
}
