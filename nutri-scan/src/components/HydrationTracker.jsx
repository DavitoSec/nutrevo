import { useEffect, useState } from 'react';
import {
  Bell,
  BellOff,
  BellRing,
  CheckCircle2,
  Clock,
  Droplets,
  Info,
  Moon,
  Pencil,
  Plus,
  RotateCcw,
  Settings2,
  Sun,
} from 'lucide-react';
import {
  formatearAguaLitros,
  formatearAguaMl,
} from '../utils/hydrationCalc';
import {
  mostrarNotificacionHidratacion,
  obtenerEstadoNotificaciones,
  solicitarPermisoNotificaciones,
} from '../services/hydrationNotificationService';

const BOTONES_RAPIDOS = [
  { ml: 250, etiqueta: '+250 ml' },
  { ml: 500, etiqueta: '+500 ml' },
  { ml: 1000, etiqueta: '+1 L' },
];

function HydrationTracker({
  perfil,
  hidratacionMeta,
  diaHidratacion,
  estadoHitos,
  alertaHito,
  onDescartarAlerta,
  onSumarAgua,
  onDeshacerAgua,
  onCorregirTotalAgua,
  onGuardarHorarioSueno,
}) {
  const [valorPropio, setValorPropio] = useState('');
  const [unidadPropia, setUnidadPropia] = useState('ml');
  const [errorEntrada, setErrorEntrada] = useState('');

  const [editandoTotal, setEditandoTotal] = useState(false);
  const [totalManualMl, setTotalManualMl] = useState('');

  const [mostrarDesglose, setMostrarDesglose] = useState(false);
  const [mostrarAjustes, setMostrarAjustes] = useState(false);

  const [horaDespertar, setHoraDespertar] = useState(
    perfil?.horaDespertar || '09:00'
  );
  const [horaDormir, setHoraDormir] = useState(perfil?.horaDormir || '00:00');
  const [mensajeHorario, setMensajeHorario] = useState('');

  const [estadoNotif, setEstadoNotif] = useState(() =>
    obtenerEstadoNotificaciones()
  );
  const [feedbackNotif, setFeedbackNotif] = useState('');

  useEffect(() => {
    setHoraDespertar(perfil?.horaDespertar || '09:00');
    setHoraDormir(perfil?.horaDormir || '00:00');
  }, [perfil?.horaDespertar, perfil?.horaDormir]);

  const consumidoMl = Number(diaHidratacion?.consumidoMl) || 0;
  const totalMl = Number(hidratacionMeta?.totalMl) || 2000;
  const registros = Array.isArray(diaHidratacion?.registros)
    ? diaHidratacion.registros
    : [];
  const ultimoRegistro =
    registros.length > 0 ? registros[registros.length - 1] : null;

  const porcentaje =
    totalMl > 0 ? Math.min(100, Math.round((consumidoMl / totalMl) * 100)) : 0;
  const restanteMl = Math.max(0, totalMl - consumidoMl);

  const manejarAnadirPersonalizado = (evento) => {
    evento.preventDefault();
    setErrorEntrada('');

    const numero = Number(String(valorPropio).replace(',', '.'));
    if (!Number.isFinite(numero) || numero <= 0) {
      setErrorEntrada('Introduce una cantidad mayor que cero.');
      return;
    }

    const mlCalculados =
      unidadPropia === 'L' ? Math.round(numero * 1000) : Math.round(numero);

    if (mlCalculados < 10 || mlCalculados > 5000) {
      setErrorEntrada('Introduce entre 10 ml y 5.000 ml (5 L) por registro.');
      return;
    }

    onSumarAgua?.(mlCalculados);
    setValorPropio('');
  };

  const abrirEditorTotal = () => {
    setTotalManualMl(String(consumidoMl));
    setEditandoTotal((anterior) => !anterior);
    setErrorEntrada('');
  };

  const guardarTotalManual = (evento) => {
    evento.preventDefault();
    const numero = Number(String(totalManualMl).replace(',', '.'));
    if (!Number.isFinite(numero) || numero < 0 || numero > 15000) {
      setErrorEntrada('Introduce un total válido entre 0 y 15.000 ml.');
      return;
    }

    onCorregirTotalAgua?.(Math.round(numero));
    setEditandoTotal(false);
    setErrorEntrada('');
  };

  const guardarHorario = (evento) => {
    evento.preventDefault();
    setMensajeHorario('');

    if (horaDespertar === horaDormir) {
      setMensajeHorario(
        'La hora de despertar y la de dormir no pueden coincidir exactamente.'
      );
      return;
    }

    const res = onGuardarHorarioSueno?.({
      horaDespertar,
      horaDormir,
    });

    if (res && res.ok === false) {
      setMensajeHorario(res.error || 'No se pudo guardar el horario.');
      return;
    }

    setMensajeHorario('Horario de sueño e hitos actualizados.');
  };

  const activarNotificaciones = async () => {
    setFeedbackNotif('');
    const resultado = await solicitarPermisoNotificaciones();
    const nuevoEstado = obtenerEstadoNotificaciones();
    setEstadoNotif(nuevoEstado);
    setFeedbackNotif(resultado.mensaje);

    if (resultado.ok) {
      onGuardarHorarioSueno?.({
        horaDespertar,
        horaDormir,
        notificacionesHidratacion: true,
      });
    }
  };

  const probarNotificacion = async () => {
    setFeedbackNotif('');
    const proximo =
      estadoHitos?.hitoEnCursoAtrasado ||
      estadoHitos?.proximoHito ||
      estadoHitos?.hitos?.[0];

    const titulo = proximo
      ? `Prueba · Hito ${proximo.id} (${proximo.hora})`
      : 'Prueba de notificación · NutriScan';
    const cuerpo = proximo
      ? `Objetivo acumulado para este tramo: ${formatearAguaLitros(
          proximo.metaAcumuladaMl
        )}. Llevas ${formatearAguaLitros(consumidoMl)}.`
      : 'Las notificaciones de hidratación funcionan correctamente.';

    const res = await mostrarNotificacionHidratacion({
      titulo,
      cuerpo,
      etiqueta: 'nutriscan-hidratacion-prueba',
    });

    setFeedbackNotif(
      res.ok
        ? 'Notificación de prueba enviada.'
        : res.error || 'No se pudo mostrar la notificación de prueba.'
    );
  };

  const avisoVisual =
    alertaHito ||
    (estadoHitos?.esHoy && estadoHitos?.hitoEnCursoAtrasado
      ? {
          hito: estadoHitos.hitoEnCursoAtrasado,
          texto: `Vas por el tramo ${estadoHitos.hitoEnCursoAtrasado.id} (${estadoHitos.hitoEnCursoAtrasado.hora}): deberías llevar ${formatearAguaLitros(
            estadoHitos.hitoEnCursoAtrasado.metaAcumuladaMl
          )} y te faltan ${formatearAguaMl(
            estadoHitos.hitoEnCursoAtrasado.faltaMl
          )}.`,
        }
      : null);

  return (
    <section className="tarjeta mt-4" aria-label="Hidratación diaria">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-sky-50 text-sky-600">
              <Droplets size={18} aria-hidden="true" />
            </span>
            <div>
              <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-sky-700">
                Hidratación diaria
              </p>
              <h2 className="text-lg font-bold tracking-tight text-slate-900">
                {formatearAguaLitros(consumidoMl)}{' '}
                <span className="text-sm font-medium text-slate-400">
                  / {formatearAguaLitros(totalMl)}
                </span>
              </h2>
            </div>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          <span
            className={`rounded-full px-2.5 py-1 text-xs font-bold ring-1 ring-inset ${
              porcentaje >= 100
                ? 'bg-emerald-50 text-emerald-700 ring-emerald-200'
                : 'bg-sky-50 text-sky-700 ring-sky-200'
            }`}
          >
            {porcentaje}%
          </span>

          <button
            type="button"
            onClick={() => setMostrarAjustes((anterior) => !anterior)}
            aria-expanded={mostrarAjustes}
            aria-label="Configurar horario de sueño y notificaciones de agua"
            className={`flex h-11 w-11 items-center justify-center rounded-2xl border transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 ${
              mostrarAjustes
                ? 'border-sky-500 bg-sky-50 text-sky-700'
                : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
            }`}
          >
            <Settings2 size={18} aria-hidden="true" />
          </button>
        </div>
      </div>

      <div className="mt-3 flex items-center justify-between gap-2 text-xs text-slate-500">
        <span>
          {restanteMl > 0
            ? `Te faltan ${formatearAguaMl(restanteMl)} (${formatearAguaLitros(
                restanteMl
              )}) para hoy`
            : '¡Objetivo diario de hidratación completado!'}
        </span>

        <button
          type="button"
          onClick={() => setMostrarDesglose((anterior) => !anterior)}
          aria-expanded={mostrarDesglose}
          className="inline-flex min-h-11 shrink-0 items-center gap-1 rounded-xl px-2 text-xs font-semibold text-sky-700 hover:bg-sky-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500"
        >
          <Info size={14} aria-hidden="true" />
          {mostrarDesglose ? 'Ocultar cálculo' : 'Cómo se calcula'}
        </button>
      </div>

      <div
        role="progressbar"
        aria-label={`Agua consumida: ${formatearAguaMl(
          consumidoMl
        )} de ${formatearAguaMl(totalMl)}`}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={porcentaje}
        className="mt-1.5 h-3 overflow-hidden rounded-full bg-sky-100"
      >
        <div
          className={`h-full rounded-full transition-all duration-500 ${
            porcentaje >= 100 ? 'bg-emerald-500' : 'bg-sky-500'
          }`}
          style={{ width: `${porcentaje}%` }}
        />
      </div>

      {mostrarDesglose && hidratacionMeta ? (
        <div className="mt-3 rounded-2xl bg-slate-50 p-3 text-xs text-slate-600">
          <p className="font-semibold text-slate-800">
            Desglose del objetivo ({formatearAguaLitros(hidratacionMeta.totalMl)}):
          </p>
          <ul className="mt-1.5 space-y-1">
            <li className="flex justify-between gap-2">
              <span>
                Base corporal ({hidratacionMeta.mlPorKgBase} ml/kg ·{' '}
                {hidratacionMeta.pesoEfectivo} kg efec.)
              </span>
              <strong className="text-slate-900">
                {formatearAguaLitros(hidratacionMeta.baseMl)}
              </strong>
            </li>
            <li className="flex justify-between gap-2">
              <span>
                Entrenamiento de fuerza ({hidratacionMeta.diasFuerza}{' '}
                {hidratacionMeta.diasFuerza === 1 ? 'día/sem' : 'días/sem'})
              </span>
              <strong className="text-slate-900">
                +{formatearAguaLitros(hidratacionMeta.fuerzaMl)}
              </strong>
            </li>
            <li className="flex justify-between gap-2">
              <span>
                Cardio / NEAT ({hidratacionMeta.kmActividad} km/día)
              </span>
              <strong className="text-slate-900">
                +{formatearAguaLitros(hidratacionMeta.cardioMl)}
              </strong>
            </li>
          </ul>
          {hidratacionMeta.composicionAjustada ? (
            <p className="mt-2 rounded-xl bg-white px-2.5 py-1.5 text-[11px] text-slate-500 ring-1 ring-inset ring-slate-200">
              {hidratacionMeta.motivoAjuste}.
            </p>
          ) : null}
        </div>
      ) : null}

      {avisoVisual ? (
        <div
          role="status"
          className="mt-3 rounded-2xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900"
        >
          <div className="flex items-start gap-2">
            <BellRing
              size={16}
              className="mt-0.5 shrink-0 text-amber-600"
              aria-hidden="true"
            />
            <div className="min-w-0 flex-1">
              <p className="font-semibold">Recordatorio de tramo {avisoVisual.hito?.id}</p>
              <p className="mt-0.5 leading-5 text-amber-800">{avisoVisual.texto}</p>
              <div className="mt-2 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => onSumarAgua?.(250)}
                  className="inline-flex min-h-11 items-center gap-1 rounded-xl bg-amber-600 px-3 text-xs font-semibold text-white transition hover:bg-amber-700"
                >
                  <Plus size={14} aria-hidden="true" />
                  Registrar 250 ml ahora
                </button>
                {alertaHito && onDescartarAlerta ? (
                  <button
                    type="button"
                    onClick={onDescartarAlerta}
                    className="inline-flex min-h-11 items-center rounded-xl bg-white px-3 text-xs font-semibold text-amber-800 ring-1 ring-inset ring-amber-200 hover:bg-amber-100"
                  >
                    Cerrar aviso
                  </button>
                ) : null}
              </div>
            </div>
          </div>
        </div>
      ) : null}

      <div className="mt-4 grid grid-cols-3 gap-2">
        {BOTONES_RAPIDOS.map((boton) => (
          <button
            key={boton.ml}
            type="button"
            onClick={() => onSumarAgua?.(boton.ml)}
            className="inline-flex min-h-11 items-center justify-center gap-1 rounded-2xl border border-sky-200 bg-sky-50 px-2 text-sm font-semibold text-sky-800 transition hover:bg-sky-100 active:scale-[0.99] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500"
          >
            <Droplets size={15} className="text-sky-600" aria-hidden="true" />
            {boton.etiqueta}
          </button>
        ))}
      </div>

      <form
        onSubmit={manejarAnadirPersonalizado}
        className="mt-2 flex items-stretch gap-2"
        noValidate
      >
        <div className="flex min-w-0 flex-1 items-center overflow-hidden rounded-2xl border border-slate-300 bg-white focus-within:border-sky-500 focus-within:ring-2 focus-within:ring-sky-200">
          <label htmlFor="agua-personalizada" className="sr-only">
            Cantidad personalizada de agua
          </label>
          <input
            id="agua-personalizada"
            type="number"
            inputMode="decimal"
            min="1"
            step={unidadPropia === 'L' ? '0.1' : '50'}
            value={valorPropio}
            onChange={(evento) => {
              setValorPropio(evento.target.value);
              setErrorEntrada('');
            }}
            placeholder={
              unidadPropia === 'L' ? 'Ej. 0,75 L' : 'Otra cantidad (ej. 330)'
            }
            className="min-h-11 w-full min-w-0 bg-transparent px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none"
          />
          <button
            type="button"
            onClick={() =>
              setUnidadPropia((anterior) => (anterior === 'ml' ? 'L' : 'ml'))
            }
            aria-label={`Cambiar unidad (actual: ${unidadPropia})`}
            className="mr-1.5 inline-flex min-h-9 shrink-0 items-center rounded-xl bg-slate-100 px-2.5 text-xs font-bold text-slate-700 hover:bg-slate-200"
          >
            {unidadPropia}
          </button>
        </div>

        <button
          type="submit"
          className="inline-flex min-h-11 shrink-0 items-center justify-center gap-1 rounded-2xl bg-sky-600 px-4 text-sm font-semibold text-white transition hover:bg-sky-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500"
        >
          <Plus size={16} aria-hidden="true" />
          Añadir
        </button>
      </form>

      <div className="mt-2 flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={onDeshacerAgua}
          disabled={!ultimoRegistro}
          className="inline-flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-2xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
        >
          <RotateCcw size={14} aria-hidden="true" />
          {ultimoRegistro
            ? `Deshacer (${formatearAguaMl(ultimoRegistro.ml)})`
            : 'Deshacer último'}
        </button>

        <button
          type="button"
          onClick={abrirEditorTotal}
          aria-expanded={editandoTotal}
          className="inline-flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-2xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
        >
          <Pencil size={14} aria-hidden="true" />
          Corregir total
        </button>
      </div>

      {editandoTotal ? (
        <form
          onSubmit={guardarTotalManual}
          className="mt-2 flex items-center gap-2 rounded-2xl bg-slate-50 p-2.5"
        >
          <label htmlFor="agua-total-manual" className="text-xs font-medium text-slate-700">
            Total (ml):
          </label>
          <input
            id="agua-total-manual"
            type="number"
            inputMode="numeric"
            min="0"
            max="15000"
            step="50"
            value={totalManualMl}
            onChange={(evento) => setTotalManualMl(evento.target.value)}
            className="min-h-11 w-24 flex-1 rounded-xl border border-slate-300 bg-white px-3 text-sm font-semibold text-slate-900 focus:border-sky-500 focus:outline-none"
          />
          <button
            type="submit"
            className="inline-flex min-h-11 items-center rounded-xl bg-slate-900 px-3.5 text-xs font-semibold text-white hover:bg-slate-800"
          >
            Guardar
          </button>
        </form>
      ) : null}

      {errorEntrada ? (
        <p role="alert" className="mt-2 text-xs font-medium text-rose-600">
          {errorEntrada}
        </p>
      ) : null}

      <div className="mt-4 border-t border-slate-100 pt-3">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="inline-flex items-center gap-1.5 font-semibold text-slate-700">
            <Clock size={14} className="text-sky-600" aria-hidden="true" />
            Hitos del tiempo despierto
          </span>
          <span className="text-[11px] text-slate-500">
            {estadoHitos?.horaDespertar} → {estadoHitos?.horaDormir} (
            {estadoHitos?.duracionFormateada})
          </span>
        </div>

        <div className="mt-2.5 grid grid-cols-2 gap-2">
          {(estadoHitos?.hitos || []).map((hito) => {
            const cumplido = hito.cumplidoAgua;
            const atrasado = hito.atrasado;

            return (
              <div
                key={hito.id}
                className={`rounded-2xl border p-2.5 text-xs ${
                  cumplido
                    ? 'border-emerald-200 bg-emerald-50/70'
                    : atrasado
                      ? 'border-amber-200 bg-amber-50/80'
                      : 'border-slate-200/80 bg-slate-50/70'
                }`}
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="font-bold text-slate-900">{hito.id}</span>
                  <span className="rounded-full bg-white px-2 py-0.5 text-[10px] font-semibold text-slate-600 ring-1 ring-inset ring-slate-200">
                    {hito.hora}
                    {hito.diaSiguiente ? ' +1d' : ''}
                  </span>
                </div>

                <p className="mt-1 text-[11px] font-semibold text-slate-700">
                  Meta: {formatearAguaLitros(hito.metaAcumuladaMl)}
                </p>

                <p
                  className={`mt-0.5 text-[10px] font-medium ${
                    cumplido
                      ? 'text-emerald-700'
                      : atrasado
                        ? 'text-amber-800'
                        : 'text-slate-500'
                  }`}
                >
                  {cumplido ? (
                    <span className="inline-flex items-center gap-1">
                      <CheckCircle2 size={11} aria-hidden="true" />
                      Cumplido
                    </span>
                  ) : atrasado ? (
                    `Faltan ${formatearAguaMl(hito.faltaMl)}`
                  ) : (
                    `Tramo ${hito.porcentaje}%`
                  )}
                </p>
              </div>
            );
          })}
        </div>
      </div>

      {mostrarAjustes ? (
        <div className="mt-4 space-y-4 rounded-2xl border border-slate-200 bg-slate-50 p-3.5">
          <form onSubmit={guardarHorario} className="space-y-3">
            <p className="text-xs font-bold text-slate-900">
              Horario de sueño para dividir el día
            </p>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label
                  htmlFor="hidratacion-despertar"
                  className="mb-1 flex items-center gap-1 text-[11px] font-semibold text-slate-600"
                >
                  <Sun size={13} className="text-amber-500" aria-hidden="true" />
                  Despertar
                </label>
                <input
                  id="hidratacion-despertar"
                  type="time"
                  value={horaDespertar}
                  onChange={(evento) => {
                    setHoraDespertar(evento.target.value);
                    setMensajeHorario('');
                  }}
                  className="campo-base"
                />
              </div>

              <div>
                <label
                  htmlFor="hidratacion-dormir"
                  className="mb-1 flex items-center gap-1 text-[11px] font-semibold text-slate-600"
                >
                  <Moon size={13} className="text-indigo-500" aria-hidden="true" />
                  Dormir
                </label>
                <input
                  id="hidratacion-dormir"
                  type="time"
                  value={horaDormir}
                  onChange={(evento) => {
                    setHoraDormir(evento.target.value);
                    setMensajeHorario('');
                  }}
                  className="campo-base"
                />
              </div>
            </div>

            {mensajeHorario ? (
              <p className="text-xs font-medium text-sky-800">{mensajeHorario}</p>
            ) : null}

            <button
              type="submit"
              className="inline-flex min-h-11 w-full items-center justify-center rounded-2xl bg-slate-900 px-4 text-xs font-semibold text-white transition hover:bg-slate-800"
            >
              Guardar horario
            </button>
          </form>

          <div className="border-t border-slate-200 pt-3">
            <div className="flex items-start gap-2">
              {estadoNotif.permiso === 'granted' ? (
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
                <p className="text-xs font-bold text-slate-900">
                  Notificaciones de tramos (1/4, 1/2, 3/4, 4/4)
                </p>
                <p className="mt-1 text-[11px] leading-4 text-slate-600">
                  {estadoNotif.mensajeEstado}
                </p>
              </div>
            </div>

            <div className="mt-3 flex flex-wrap gap-2">
              {estadoNotif.soportado && estadoNotif.permiso !== 'granted' ? (
                <button
                  type="button"
                  onClick={activarNotificaciones}
                  className="inline-flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-2xl bg-sky-600 px-3 text-xs font-semibold text-white transition hover:bg-sky-700"
                >
                  <Bell size={15} aria-hidden="true" />
                  Activar notificaciones
                </button>
              ) : null}

              {estadoNotif.permiso === 'granted' ? (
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
        </div>
      ) : null}
    </section>
  );
}

export default HydrationTracker;
