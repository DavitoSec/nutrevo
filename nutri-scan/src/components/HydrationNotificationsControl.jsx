import { useState } from 'react';
import { Bell, BellOff, BellRing } from 'lucide-react';
import {
  construirTextoNotificacionEjemplo,
} from '../utils/hydrationCalc';
import {
  mostrarNotificacionHidratacion,
  obtenerEstadoNotificaciones,
  solicitarPermisoNotificaciones,
} from '../services/hydrationNotificationService';

function HydrationNotificationsControl({
  notificacionesActivas = false,
  onCambiarEstadoNotificaciones,
  proximoHito = null,
  consumidoMl = 0,
  totalObjetivoMl = 2000,
}) {
  const [estadoNotif, setEstadoNotif] = useState(() =>
    obtenerEstadoNotificaciones()
  );
  const [feedbackNotif, setFeedbackNotif] = useState('');

  const permisoConcedido = estadoNotif.permiso === 'granted';
  const activasEfectivas = Boolean(notificacionesActivas) && permisoConcedido;

  const alternarNotificaciones = async () => {
    setFeedbackNotif('');

    if (activasEfectivas) {
      onCambiarEstadoNotificaciones?.(false);
      setFeedbackNotif('Notificaciones de hidratación desactivadas.');
      return;
    }

    if (permisoConcedido) {
      onCambiarEstadoNotificaciones?.(true);
      setFeedbackNotif('Notificaciones de hidratación activadas.');
      return;
    }

    const resultado = await solicitarPermisoNotificaciones();
    const nuevoEstado = obtenerEstadoNotificaciones();
    setEstadoNotif(nuevoEstado);
    setFeedbackNotif(resultado.mensaje);

    if (resultado.ok) {
      onCambiarEstadoNotificaciones?.(true);
    }
  };

  const probarNotificacion = async () => {
    setFeedbackNotif('');

    const { titulo, cuerpo } = construirTextoNotificacionEjemplo({
      consumidoMl,
      totalObjetivoMl,
      proximoHito,
    });

    const res = await mostrarNotificacionHidratacion({
      titulo,
      cuerpo,
      etiqueta: 'nutriscan-hidratacion-prueba',
    });

    setFeedbackNotif(
      res.ok
        ? 'Aviso de ejemplo enviado.'
        : res.error || 'No se pudo mostrar la notificación en este momento.'
    );
  };

  return (
    <div>
      <div className="flex items-start gap-2">
        {activasEfectivas ? (
          <Bell
            size={16}
            className="mt-0.5 shrink-0 text-emerald-600"
            aria-hidden="true"
          />
        ) : (
          <BellOff
            size={16}
            className="mt-0.5 shrink-0 text-slate-500"
            aria-hidden="true"
          />
        )}
        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-bold text-slate-900">
              Notificaciones de tramos (1/4, 1/2, 3/4, 4/4)
            </p>
            <span
              className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                activasEfectivas
                  ? 'bg-emerald-100 text-emerald-800'
                  : 'bg-slate-200 text-slate-600'
              }`}
            >
              {activasEfectivas ? 'Activas' : 'Desactivadas'}
            </span>
          </div>
          <p className="mt-1 text-[11px] leading-4 text-slate-600">
            {permisoConcedido && !notificacionesActivas
              ? 'El navegador tiene permiso concedido, pero pausaste los avisos en NutriScan.'
              : estadoNotif.mensajeEstado}
          </p>
        </div>
      </div>

      <div className="mt-3 flex flex-wrap gap-2">
        {estadoNotif.soportado ? (
          <button
            type="button"
            onClick={alternarNotificaciones}
            aria-pressed={activasEfectivas}
            className={`inline-flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-2xl px-3 text-xs font-semibold transition ${
              activasEfectivas
                ? 'border border-slate-300 bg-white text-slate-700 hover:bg-slate-100'
                : 'bg-sky-600 text-white hover:bg-sky-700'
            }`}
          >
            {activasEfectivas ? (
              <BellOff size={15} aria-hidden="true" />
            ) : (
              <Bell size={15} aria-hidden="true" />
            )}
            {activasEfectivas
              ? 'Desactivar notificaciones'
              : 'Activar notificaciones'}
          </button>
        ) : null}

        {permisoConcedido ? (
          <button
            type="button"
            onClick={probarNotificacion}
            className="inline-flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-2xl border border-sky-200 bg-white px-3 text-xs font-semibold text-sky-800 transition hover:bg-sky-50"
          >
            <BellRing size={15} aria-hidden="true" />
            Probar notificación
          </button>
        ) : null}
      </div>

      {feedbackNotif ? (
        <p className="mt-2 text-[11px] font-medium text-sky-800">
          {feedbackNotif}
        </p>
      ) : null}
    </div>
  );
}

export default HydrationNotificationsControl;
