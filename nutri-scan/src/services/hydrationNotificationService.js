/**
 * Gestión de notificaciones del navegador / PWA para recordatorios de hidratación.
 *
 * Funciona completamente en cliente y ofrece diagnósticos claros en español
 * cuando el permiso está denegado o cuando iOS requiere instalar la PWA primero.
 */

function detectarIOS() {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent || '';
  return (
    /iPad|iPhone|iPod/.test(ua) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
  );
}

function esModoStandalonePWA() {
  if (typeof window === 'undefined') return false;
  return (
    window.matchMedia?.('(display-mode: standalone)')?.matches === true ||
    window.navigator?.standalone === true
  );
}

/**
 * Devuelve el estado actual de soporte y permisos de notificación.
 *
 * @returns {{
 *   soportado: boolean,
 *   permiso: 'granted' | 'denied' | 'default' | 'unsupported',
 *   esIOS: boolean,
 *   requierePWAiOS: boolean,
 *   mensajeEstado: string
 * }}
 */
export function obtenerEstadoNotificaciones() {
  const esIOS = detectarIOS();
  const enPWA = esModoStandalonePWA();
  const soportado =
    typeof window !== 'undefined' && 'Notification' in window;

  if (!soportado) {
    const requierePWAiOS = esIOS && !enPWA;
    return {
      soportado: false,
      permiso: 'unsupported',
      esIOS,
      requierePWAiOS,
      mensajeEstado: requierePWAiOS
        ? 'En iPhone o iPad (iOS), añade primero NutriScan a tu pantalla de inicio (Compartir → Añadir a pantalla de inicio) para activar las notificaciones web. Mientras tanto verás avisos dentro de la app.'
        : 'Este navegador no admite notificaciones del sistema; seguirás viendo los recordatorios dentro de la app.',
    };
  }

  const permiso = window.Notification.permission || 'default';

  if (permiso === 'granted') {
    return {
      soportado: true,
      permiso: 'granted',
      esIOS,
      requierePWAiOS: false,
      mensajeEstado: 'Notificaciones del navegador activadas.',
    };
  }

  if (permiso === 'denied') {
    return {
      soportado: true,
      permiso: 'denied',
      esIOS,
      requierePWAiOS: false,
      mensajeEstado:
        'Las notificaciones están bloqueadas en el navegador. Habilítalas en la configuración de permisos del sitio y vuelve a intentarlo.',
    };
  }

  return {
    soportado: true,
    permiso: 'default',
    esIOS,
    requierePWAiOS: false,
    mensajeEstado:
      'Activa los avisos para recibir una notificación si se cumple un tramo sin haber bebido lo previsto.',
  };
}

/**
 * Solicita permiso de notificaciones al usuario de forma segura.
 *
 * @returns {Promise<{ ok: boolean, permiso: string, mensaje: string }>}
 */
export async function solicitarPermisoNotificaciones() {
  const estadoActual = obtenerEstadoNotificaciones();

  if (!estadoActual.soportado) {
    return {
      ok: false,
      permiso: 'unsupported',
      mensaje: estadoActual.mensajeEstado,
    };
  }

  if (estadoActual.permiso === 'granted') {
    return {
      ok: true,
      permiso: 'granted',
      mensaje: 'Las notificaciones ya están activadas.',
    };
  }

  try {
    const resultado = await window.Notification.requestPermission();
    const estadoNuevo = obtenerEstadoNotificaciones();

    return {
      ok: resultado === 'granted',
      permiso: resultado,
      mensaje:
        resultado === 'granted'
          ? 'Notificaciones activadas correctamente.'
          : estadoNuevo.mensajeEstado,
    };
  } catch (error) {
    console.warn('No se pudo solicitar permiso de notificaciones.', error);
    return {
      ok: false,
      permiso: 'denied',
      mensaje:
        'No se pudo abrir la solicitud de permisos en este navegador. Revisa los ajustes del sitio.',
    };
  }
}

/**
 * Muestra una notificación local mediante el Service Worker (preferido en PWA)
 * o mediante la API Notification directa si no hay registro activo.
 *
 * @param {{ titulo: string, cuerpo: string, etiqueta?: string }} opciones
 * @returns {Promise<{ ok: boolean, via?: string, error?: string }>}
 */
export async function mostrarNotificacionHidratacion({
  titulo,
  cuerpo,
  etiqueta = 'nutriscan-hidratacion',
} = {}) {
  const estado = obtenerEstadoNotificaciones();

  if (!estado.soportado || estado.permiso !== 'granted') {
    return {
      ok: false,
      error: estado.mensajeEstado,
    };
  }

  const tituloFinal = String(titulo || 'Recordatorio de hidratación');
  const cuerpoFinal = String(cuerpo || '');

  try {
    if ('serviceWorker' in navigator) {
      const registro = await navigator.serviceWorker.getRegistration();
      if (registro && typeof registro.showNotification === 'function') {
        await registro.showNotification(tituloFinal, {
          body: cuerpoFinal,
          icon: './icon-192.png',
          badge: './icon-192.png',
          tag: etiqueta,
          renotify: false,
          lang: 'es-ES',
        });
        return { ok: true, via: 'service-worker' };
      }
    }

    const notificacion = new window.Notification(tituloFinal, {
      body: cuerpoFinal,
      icon: './icon-192.png',
      tag: etiqueta,
      lang: 'es-ES',
    });

    notificacion.onclick = () => {
      try {
        window.focus();
        notificacion.close();
      } catch {
        // Ignorado si el navegador bloquea el foco programático.
      }
    };

    return { ok: true, via: 'notification-api' };
  } catch (error) {
    console.warn('No se pudo mostrar la notificación local.', error);
    return {
      ok: false,
      error: 'No se pudo lanzar la notificación del sistema en este momento.',
    };
  }
}
