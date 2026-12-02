import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Copy,
  Flame,
  Footprints,
  LineChart,
  MapPin,
  Pencil,
  Plus,
  RotateCcw,
  ScanLine,
  Star,
  Trash2,
  UtensilsCrossed,
} from 'lucide-react';
import MealEditorModal from './MealEditorModal';
import FavoritesModal from './FavoritesModal';
import HydrationTracker from './HydrationTracker';
import {
  TOMAS_COMIDA,
  calcularTotalesComidas,
  crearIdComida,
  normalizarToma,
  ordenarComidasPorHora,
} from '../utils/mealUtils';
import {
  etiquetaFecha,
  formatearFechaLarga,
  formatearHora,
  obtenerFechaLocalISO,
  sumarDias,
} from '../utils/dateUtils';
import { UNIDADES_ACTIVIDAD, kmAPasos, pasosAKm } from '../utils/nutritionCalc';

const ESTILOS_MACRO = {
  proteinas: {
    barra: 'bg-emerald-500',
    fondo: 'bg-emerald-100',
    texto: 'text-emerald-700',
  },
  carbohidratos: {
    barra: 'bg-sky-500',
    fondo: 'bg-sky-100',
    texto: 'text-sky-700',
  },
  grasas: {
    barra: 'bg-amber-500',
    fondo: 'bg-amber-100',
    texto: 'text-amber-700',
  },
};

function formatearGramos(valor) {
  const numero = Number(valor);
  if (!Number.isFinite(numero)) return '0';

  return new Intl.NumberFormat('es-ES', {
    maximumFractionDigits: 1,
  }).format(numero);
}

function BarraMacro({ etiqueta, consumido, meta, tipo }) {
  const objetivo = Math.max(0, Number(meta) || 0);
  const valor = Math.max(0, Number(consumido) || 0);
  const porcentaje = objetivo > 0 ? Math.min(100, (valor / objetivo) * 100) : 0;
  const estilos = ESTILOS_MACRO[tipo] || ESTILOS_MACRO.proteinas;

  return (
    <div>
      <div className="flex items-center justify-between gap-2 text-sm">
        <span className="font-medium text-slate-700">{etiqueta}</span>
        <span className="text-xs text-slate-500">
          <strong className="font-semibold text-slate-700">
            {formatearGramos(valor)}
          </strong>{' '}
          / {formatearGramos(objetivo)} g
        </span>
      </div>

      <div
        role="progressbar"
        aria-label={`${etiqueta}: ${formatearGramos(valor)} de ${formatearGramos(
          objetivo
        )} gramos`}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(porcentaje)}
        className={`mt-1.5 h-2.5 overflow-hidden rounded-full ${estilos.fondo}`}
      >
        <div
          className={`h-full rounded-full ${estilos.barra} transition-all duration-500`}
          style={{ width: `${porcentaje}%` }}
        />
      </div>
    </div>
  );
}

function Dashboard({
  plan,
  perfil,
  cardioDia,
  onGuardarCardio,
  hidratacionMeta,
  diaHidratacion,
  estadoHitos,
  alertaHitoHidratacion,
  onDescartarAlertaHidratacion,
  onSumarAgua,
  onDeshacerAgua,
  onCorregirTotalAgua,
  onGuardarHorarioSueno,
  comidas = [],
  favoritos = [],
  fecha,
  onCambiarFecha,
  onGuardarComida,
  onDuplicarComida,
  onEliminarComida,
  onGuardarFavorito,
  onEliminarFavorito,
  onAbrirEscaner,
  onAbrirProgreso,
}) {
  const [editor, setEditor] = useState(null);
  const [comidaAEliminar, setComidaAEliminar] = useState(null);
  const [comidaADuplicar, setComidaADuplicar] = useState(null);
  const [favoritosAbiertos, setFavoritosAbiertos] = useState(false);
  const [filtroToma, setFiltroToma] = useState('Todas');

  const cardioActual = cardioDia || {
    unidadActividad: perfil?.unidadActividad || UNIDADES_ACTIVIDAD.KM,
    km: 0,
    pasos: 0,
  };
  const unidadCardio =
    cardioActual.unidadActividad === UNIDADES_ACTIVIDAD.PASOS
      ? UNIDADES_ACTIVIDAD.PASOS
      : UNIDADES_ACTIVIDAD.KM;
  const valorNumericoCardio =
    unidadCardio === UNIDADES_ACTIVIDAD.PASOS
      ? Math.round(Number(cardioActual.pasos) || 0)
      : Number(cardioActual.km) || 0;

  const [textoCardio, setTextoCardio] = useState(() =>
    valorNumericoCardio > 0 ? String(valorNumericoCardio) : ''
  );

  useEffect(() => {
    setTextoCardio((anterior) => {
      const limpio = anterior.trim();
      if (limpio === '' && valorNumericoCardio === 0) return '';
      const numAnterior = Number(limpio.replace(',', '.'));
      if (
        limpio !== '' &&
        Number.isFinite(numAnterior) &&
        numAnterior === valorNumericoCardio
      ) {
        return anterior;
      }
      return valorNumericoCardio > 0 ? String(valorNumericoCardio) : '';
    });
  }, [fecha, unidadCardio, valorNumericoCardio]);

  const actualizarCardioDiario = (nuevoTexto) => {
    setTextoCardio(nuevoTexto);
    const limpio = String(nuevoTexto).trim();

    if (limpio === '') {
      onGuardarCardio?.({
        unidadActividad: unidadCardio,
        km: 0,
        pasos: 0,
      });
      return;
    }

    const valor = Math.max(0, Number(limpio.replace(',', '.')) || 0);
    if (unidadCardio === UNIDADES_ACTIVIDAD.PASOS) {
      const pasos = Math.min(200000, Math.round(valor));
      onGuardarCardio?.({
        unidadActividad: UNIDADES_ACTIVIDAD.PASOS,
        pasos,
        km: Math.round(pasosAKm(pasos) * 100) / 100,
      });
    } else {
      const km = Math.min(150, valor);
      onGuardarCardio?.({
        unidadActividad: UNIDADES_ACTIVIDAD.KM,
        km,
        pasos: kmAPasos(km),
      });
    }
  };

  const cambiarUnidadCardio = (nuevaUnidad) => {
    if (nuevaUnidad === unidadCardio) return;

    onGuardarCardio?.({
      ...cardioActual,
      unidadActividad: nuevaUnidad,
    });
  };

  const hoyISO = obtenerFechaLocalISO();
  const ayerISO = obtenerFechaLocalISO(sumarDias(new Date(), -1));
  const planSeguro = plan || {};
  const macrosMeta = planSeguro.macros || {
    proteinas_g: 0,
    carbohidratos_g: 0,
    grasas_g: 0,
  };

  const comidasDelDia = Array.isArray(comidas) ? comidas : [];
  const comidasOrdenadas = ordenarComidasPorHora(comidasDelDia);
  const comidasFiltradas =
    filtroToma === 'Todas'
      ? comidasOrdenadas
      : comidasOrdenadas.filter(
          (comida) => normalizarToma(comida.toma, comida.creadoEn) === filtroToma
        );
  const totales = calcularTotalesComidas(comidasDelDia);

  const objetivoCalorico = Math.max(0, Number(planSeguro.caloriasObjetivo) || 0);
  const porcentajeCalorias =
    objetivoCalorico > 0 ? (totales.calorias / objetivoCalorico) * 100 : 0;
  const porcentajeVisual = Math.min(100, Math.max(0, porcentajeCalorias));
  const restantes = objetivoCalorico - totales.calorias;
  const colorAnillo =
    porcentajeCalorias > 110
      ? '#e11d48'
      : porcentajeCalorias > 100
        ? '#d97706'
        : '#059669';
  const circunferencia = 2 * Math.PI * 52;
  const desplazamiento = circunferencia * (1 - porcentajeVisual / 100);
  const etiquetaDia = etiquetaFecha(fecha);
  const esDiaRelativo = etiquetaDia === 'Hoy' || etiquetaDia === 'Ayer';
  const fechaLarga = formatearFechaLarga(fecha);

  const irADia = (delta) => {
    const nuevaFecha = sumarDias(fecha, delta);
    if (nuevaFecha) onCambiarFecha?.(obtenerFechaLocalISO(nuevaFecha));
  };

  const guardarComida = (comida) => {
    const resultado = onGuardarComida?.(comida);

    if (resultado && resultado.ok === false) {
      setEditor((anterior) =>
        anterior
          ? {
              ...anterior,
              error:
                resultado.error ||
                'No se pudo guardar la comida en el almacenamiento local.',
            }
          : anterior
      );
      return resultado;
    }

    setEditor(null);
    return resultado || { ok: true };
  };

  const manejarDuplicar = (comida) => {
    if (fecha === hoyISO) {
      onDuplicarComida?.(comida, hoyISO);
      return;
    }

    setComidaADuplicar(comida);
  };

  const confirmarEliminacion = () => {
    if (comidaAEliminar) onEliminarComida?.(comidaAEliminar.id);
    setComidaAEliminar(null);
  };

  const registrarFavoritoDirecto = (favorito) => {
    const resultado = onGuardarComida?.({
      ...favorito,
      id: crearIdComida(),
      creadoEn: new Date().toISOString(),
    });

    if (!resultado || resultado.ok !== false) {
      setFavoritosAbiertos(false);
    }
  };

  const ajustarFavorito = (favorito) => {
    setFavoritosAbiertos(false);
    setEditor({
      modo: 'favorito',
      comida: {
        ...favorito,
        id: undefined,
        creadoEn: undefined,
      },
    });
  };

  return (
    <>
      <div className="flex items-end justify-between gap-3">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-marca-600">
            Resumen diario
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900">
            Tu día
          </h1>
        </div>

        <div className="flex items-center gap-2">
          {onAbrirProgreso ? (
            <button
              type="button"
              onClick={onAbrirProgreso}
              className="flex min-h-11 items-center gap-1.5 rounded-2xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-marca-500"
            >
              <LineChart size={16} aria-hidden="true" />
              Progreso
            </button>
          ) : null}

          <button
            type="button"
            onClick={onAbrirEscaner}
            className="flex min-h-11 items-center gap-1.5 rounded-2xl bg-marca-600 px-3.5 text-sm font-semibold text-white shadow-sm transition hover:bg-marca-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-marca-500 focus-visible:ring-offset-2"
          >
            <Plus size={18} aria-hidden="true" />
            Añadir
          </button>
        </div>
      </div>

      <section className="tarjeta mt-4 p-4" aria-label="Selección de fecha">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onCambiarFecha?.(hoyISO)}
            aria-pressed={fecha === hoyISO}
            className={`min-h-11 rounded-2xl px-4 text-sm font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-marca-500 ${
              fecha === hoyISO
                ? 'bg-marca-600 text-white'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            Hoy
          </button>

          <button
            type="button"
            onClick={() => onCambiarFecha?.(ayerISO)}
            aria-pressed={fecha === ayerISO}
            className={`min-h-11 rounded-2xl px-4 text-sm font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-marca-500 ${
              fecha === ayerISO
                ? 'bg-marca-600 text-white'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            Ayer
          </button>

          <label className="ml-auto flex min-h-11 items-center gap-2 rounded-2xl border border-slate-300 bg-white px-3 text-sm text-slate-600 focus-within:border-marca-500 focus-within:ring-2 focus-within:ring-marca-200">
            <CalendarDays size={18} className="shrink-0" aria-hidden="true" />
            <span className="sr-only">Seleccionar fecha</span>
            <input
              type="date"
              value={fecha}
              max={hoyISO}
              onChange={(evento) => {
                const valor = evento.target.value;
                if (!valor) return;
                onCambiarFecha?.(valor > hoyISO ? hoyISO : valor);
              }}
              className="min-h-11 w-[8.6rem] bg-transparent text-sm text-slate-700 outline-none"
            />
          </label>
        </div>

        <div className="mt-3 flex items-center justify-between gap-3 border-t border-slate-100 pt-3">
          <div className="min-w-0">
            <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-slate-400">
              {esDiaRelativo ? etiquetaDia : 'Fecha seleccionada'}
            </p>
            <p className="truncate text-sm font-medium text-slate-700">
              {fechaLarga}
            </p>
          </div>

          <div className="flex shrink-0 gap-1">
            <button
              type="button"
              onClick={() => irADia(-1)}
              aria-label="Día anterior"
              className="flex h-11 w-11 items-center justify-center rounded-2xl text-slate-500 transition hover:bg-slate-100 hover:text-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-marca-500"
            >
              <ChevronLeft size={20} aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => irADia(1)}
              disabled={fecha >= hoyISO}
              aria-label="Día siguiente"
              className="flex h-11 w-11 items-center justify-center rounded-2xl text-slate-500 transition hover:bg-slate-100 hover:text-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-marca-500 disabled:cursor-not-allowed disabled:opacity-30"
            >
              <ChevronRight size={20} aria-hidden="true" />
            </button>
          </div>
        </div>
      </section>

      <section className="tarjeta mt-4">
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-slate-400">
              Calorías
            </p>
            <h2 className="mt-1 text-lg font-bold tracking-tight text-slate-900">
              Progreso diario
            </h2>
          </div>

          <span className="rounded-full bg-marca-50 px-3 py-1 text-[11px] font-semibold text-marca-700 ring-1 ring-inset ring-marca-200">
            {planSeguro.etiquetaObjetivo || 'Objetivo'}
          </span>
        </div>

        <div className="mt-4 flex items-center gap-4">
          <div
            className="relative h-32 w-32 shrink-0"
            role="img"
            aria-label={`${totales.calorias} de ${objetivoCalorico} kcal consumidas`}
          >
            <svg viewBox="0 0 120 120" className="h-32 w-32 -rotate-90" aria-hidden="true">
              <circle
                cx="60"
                cy="60"
                r="52"
                fill="none"
                stroke="#e2e8f0"
                strokeWidth="10"
              />
              <circle
                cx="60"
                cy="60"
                r="52"
                fill="none"
                stroke={colorAnillo}
                strokeWidth="10"
                strokeLinecap="round"
                strokeDasharray={circunferencia}
                strokeDashoffset={desplazamiento}
                className="transition-all duration-500"
              />
            </svg>

            <div className="absolute inset-0 flex flex-col items-center justify-center px-2 text-center">
              <span className="text-2xl font-bold leading-none text-slate-900">
                {totales.calorias}
              </span>
              <span className="mt-1 text-[11px] leading-4 text-slate-500">
                de {objetivoCalorico} kcal
              </span>
            </div>
          </div>

          <div className="min-w-0 flex-1">
            <p
              className={`text-sm font-semibold ${
                restantes >= 0 ? 'text-marca-700' : 'text-rose-600'
              }`}
            >
              {restantes >= 0
                ? `Te quedan ${restantes} kcal`
                : `Excedido por ${Math.abs(restantes)} kcal`}
            </p>
            <p className="mt-1 text-xs leading-5 text-slate-500">
              {Math.round(porcentajeCalorias)}% del objetivo diario.
            </p>

            <dl className="mt-3 space-y-1 text-xs text-slate-500">
              <div className="flex items-center justify-between gap-2">
                <dt>Gasto total (TDEE)</dt>
                <dd className="font-semibold text-slate-700">
                  {Math.round(Number(planSeguro.tdee) || 0)} kcal
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt>Cardio / NEAT</dt>
                <dd className="font-semibold text-slate-700">
                  +{Math.round(Number(planSeguro.kcalCardio) || 0)} kcal
                </dd>
              </div>
            </dl>
          </div>
        </div>

        <button type="button" onClick={onAbrirEscaner} className="boton-primario mt-4">
          <ScanLine size={18} aria-hidden="true" />
          Escanear comida
        </button>
        <div className="mt-2 grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => setEditor({ modo: 'nueva', comida: null })}
            className="boton-secundario px-3"
          >
            <Plus size={17} aria-hidden="true" />
            Manual
          </button>
          <button
            type="button"
            onClick={() => setFavoritosAbiertos(true)}
            className="inline-flex min-h-11 w-full items-center justify-center gap-1.5 rounded-2xl border border-amber-200 bg-amber-50/70 px-3 py-3 text-sm font-semibold text-amber-800 transition hover:bg-amber-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
          >
            <Star size={17} className="fill-amber-500 text-amber-500" aria-hidden="true" />
            Favoritos ({favoritos.length})
          </button>
        </div>
      </section>

      <section className="tarjeta mt-4" aria-label="Cardio y NEAT del día">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-sky-50 text-sky-600">
              <Footprints size={20} aria-hidden="true" />
            </div>
            <div>
              <h2 className="text-lg font-bold tracking-tight text-slate-900">
                Cardio / NEAT de {fecha === hoyISO ? 'hoy' : etiquetaDia.toLowerCase()}
              </h2>
              <p className="mt-0.5 text-xs leading-5 text-slate-500">
                {fecha === hoyISO
                  ? `Se reinicia cada día a las ${perfil?.horaDormir || '00:00'} (hora de dormir).`
                  : 'Actividad registrada para el día seleccionado.'}
              </p>
            </div>
          </div>

          <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-sky-50 px-3 py-1 text-xs font-bold text-sky-800 ring-1 ring-inset ring-sky-200">
            <Flame size={13} aria-hidden="true" />+
            {Math.round(Number(planSeguro.kcalCardio) || 0)} kcal
          </span>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-2">
          {[
            {
              id: UNIDADES_ACTIVIDAD.PASOS,
              etiqueta: 'Pasos',
              Icono: Footprints,
            },
            {
              id: UNIDADES_ACTIVIDAD.KM,
              etiqueta: 'Kilómetros',
              Icono: MapPin,
            },
          ].map(({ id, etiqueta, Icono }) => {
            const activo = unidadCardio === id;

            return (
              <button
                key={id}
                type="button"
                onClick={() => cambiarUnidadCardio(id)}
                aria-pressed={activo}
                className={`inline-flex min-h-11 items-center justify-center gap-1.5 rounded-2xl border px-3 text-sm font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-marca-500 ${
                  activo
                    ? 'border-sky-600 bg-sky-600 text-white'
                    : 'border-slate-300 bg-white text-slate-600 hover:bg-slate-50'
                }`}
              >
                <Icono size={17} aria-hidden="true" />
                {etiqueta}
              </button>
            );
          })}
        </div>

        <div className="mt-3">
          <label htmlFor="hoy-cardio-input" className="etiqueta-campo">
            {unidadCardio === UNIDADES_ACTIVIDAD.KM
              ? 'Kilómetros realizados'
              : 'Pasos realizados'}
          </label>
          <div className="flex gap-2">
            <input
              id="hoy-cardio-input"
              type="number"
              inputMode="decimal"
              min="0"
              max={unidadCardio === UNIDADES_ACTIVIDAD.KM ? '150' : '200000'}
              step={unidadCardio === UNIDADES_ACTIVIDAD.KM ? '0.1' : '100'}
              placeholder="0"
              value={textoCardio}
              onChange={(evento) => actualizarCardioDiario(evento.target.value)}
              className="campo-base flex-1"
            />
            {valorNumericoCardio > 0 ? (
              <button
                type="button"
                onClick={() => actualizarCardioDiario('')}
                aria-label="Reiniciar cardio del día a cero"
                className="inline-flex min-h-11 shrink-0 items-center justify-center gap-1 rounded-2xl border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-600 transition hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-marca-500"
              >
                <RotateCcw size={15} aria-hidden="true" />
                0
              </button>
            ) : null}
          </div>
        </div>

        <div className="mt-3 grid grid-cols-2 gap-2">
          <div className="rounded-2xl bg-slate-50 px-3 py-2.5">
            <p className="text-[10px] font-bold uppercase tracking-wide text-slate-500">
              Equivalencia
            </p>
            <p className="mt-1 text-xs font-semibold text-slate-700">
              ≈{' '}
              {unidadCardio === UNIDADES_ACTIVIDAD.KM
                ? `${new Intl.NumberFormat('es-ES', { maximumFractionDigits: 0 }).format(
                    cardioActual.pasos
                  )} pasos`
                : `${formatearGramos(cardioActual.km)} km`}
            </p>
          </div>

          <div className="rounded-2xl bg-slate-50 px-3 py-2.5">
            <p className="text-[10px] font-bold uppercase tracking-wide text-slate-500">
              Meta diaria
            </p>
            <p className="mt-1 text-xs font-semibold text-slate-700">
              {objetivoCalorico} kcal objetivo
            </p>
          </div>
        </div>
      </section>

      <section className="tarjeta mt-4">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-lg font-bold tracking-tight text-slate-900">
            Macronutrientes
          </h2>
          <span className="text-[11px] font-medium text-slate-400">
            Consumido / meta
          </span>
        </div>

        <div className="mt-4 space-y-4">
          <BarraMacro
            etiqueta="Proteínas"
            consumido={totales.proteinas}
            meta={macrosMeta.proteinas_g}
            tipo="proteinas"
          />
          <BarraMacro
            etiqueta="Carbohidratos"
            consumido={totales.carbohidratos}
            meta={macrosMeta.carbohidratos_g}
            tipo="carbohidratos"
          />
          <BarraMacro
            etiqueta="Grasas"
            consumido={totales.grasas}
            meta={macrosMeta.grasas_g}
            tipo="grasas"
          />
        </div>
      </section>

      {hidratacionMeta ? (
        <HydrationTracker
          perfil={perfil}
          hidratacionMeta={hidratacionMeta}
          diaHidratacion={diaHidratacion}
          estadoHitos={estadoHitos}
          alertaHito={alertaHitoHidratacion}
          onDescartarAlerta={onDescartarAlertaHidratacion}
          onSumarAgua={onSumarAgua}
          onDeshacerAgua={onDeshacerAgua}
          onCorregirTotalAgua={onCorregirTotalAgua}
          onGuardarHorarioSueno={onGuardarHorarioSueno}
        />
      ) : null}

      <section className="mt-5">
        <div className="flex items-center justify-between gap-3 px-1">
          <div>
            <h2 className="text-lg font-bold tracking-tight text-slate-900">
              Comidas del día
            </h2>
            <p className="text-xs text-slate-500">
              {comidasOrdenadas.length === 0
                ? 'Todavía no hay registros'
                : `${comidasOrdenadas.length} ${
                    comidasOrdenadas.length === 1 ? 'comida registrada' : 'comidas registradas'
                  }`}
            </p>
          </div>

          {comidasOrdenadas.length > 0 ? (
            <button
              type="button"
              onClick={onAbrirEscaner}
              className="flex min-h-11 items-center gap-1 rounded-2xl bg-white px-3 text-sm font-semibold text-marca-700 ring-1 ring-inset ring-slate-200 transition hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-marca-500"
            >
              <Plus size={18} aria-hidden="true" />
              Añadir
            </button>
          ) : null}
        </div>

        {comidasOrdenadas.length > 0 ? (
          <div
            role="group"
            aria-label="Filtrar comidas por toma"
            className="scrollbar-oculta mt-3 flex gap-2 overflow-x-auto pb-1"
          >
            {['Todas', ...TOMAS_COMIDA].map((opcion) => {
              const activo = filtroToma === opcion;
              const cantidad =
                opcion === 'Todas'
                  ? comidasOrdenadas.length
                  : comidasOrdenadas.filter(
                      (item) =>
                        normalizarToma(item.toma, item.creadoEn) === opcion
                    ).length;

              return (
                <button
                  key={opcion}
                  type="button"
                  onClick={() => setFiltroToma(opcion)}
                  aria-pressed={activo}
                  className={`min-h-11 shrink-0 rounded-2xl border px-3.5 text-xs font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-marca-500 ${
                    activo
                      ? 'border-marca-600 bg-marca-600 text-white'
                      : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  {opcion} ({cantidad})
                </button>
              );
            })}
          </div>
        ) : null}

        {comidasOrdenadas.length === 0 ? (
          <div className="tarjeta mt-3 flex flex-col items-center px-6 py-8 text-center">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-100 text-slate-400">
              <UtensilsCrossed size={26} aria-hidden="true" />
            </div>
            <h3 className="mt-3 text-sm font-semibold text-slate-900">
              Sin comidas registradas
            </h3>
            <p className="mt-1 max-w-[18rem] text-xs leading-5 text-slate-500">
              Escanea un plato con la cámara o introduce los valores manualmente
              para empezar el día.
            </p>
            <button type="button" onClick={onAbrirEscaner} className="boton-primario mt-4">
              <ScanLine size={18} aria-hidden="true" />
              Escanear comida
            </button>
            <button
              type="button"
              onClick={() => setEditor({ modo: 'nueva', comida: null })}
              className="boton-secundario mt-2"
            >
              <Plus size={18} aria-hidden="true" />
              Introducir manualmente
            </button>
            <button
              type="button"
              onClick={() => setFavoritosAbiertos(true)}
              className="mt-2 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-2xl border border-amber-200 bg-amber-50/70 px-5 py-3 text-sm font-semibold text-amber-800 transition hover:bg-amber-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
            >
              <Star size={17} className="fill-amber-500 text-amber-500" aria-hidden="true" />
              Elegir de favoritos ({favoritos.length})
            </button>
          </div>
        ) : comidasFiltradas.length === 0 ? (
          <div className="tarjeta mt-3 flex flex-col items-center px-6 py-7 text-center">
            <p className="text-sm font-semibold text-slate-800">
              Sin registros en {filtroToma}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              No hay comidas etiquetadas como {filtroToma.toLowerCase()} en este día.
            </p>
            <button
              type="button"
              onClick={() => setFiltroToma('Todas')}
              className="boton-secundario mt-3"
            >
              Ver todas las tomas
            </button>
          </div>
        ) : (
          <ul className="mt-3 space-y-3">
            {comidasFiltradas.map((comida) => {
              const totalIngredientes = Array.isArray(comida.ingredientes)
                ? comida.ingredientes.length
                : 0;
              const esReceta = Boolean(comida.esReceta || totalIngredientes > 1);

              return (
              <li key={comida.id} className="tarjeta p-4">
                <button
                  type="button"
                  onClick={() => setEditor({ modo: 'editar', comida })}
                  aria-label={`Ver detalle y editar ${comida.nombre}`}
                  className="flex w-full gap-3 rounded-2xl text-left transition hover:bg-slate-50/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-marca-500"
                >
                  {comida.imagen ? (
                    <img
                      src={comida.imagen}
                      alt={`Foto de ${comida.nombre}`}
                      className="h-16 w-16 shrink-0 rounded-2xl object-cover"
                    />
                  ) : (
                    <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-slate-100 text-slate-400">
                      <UtensilsCrossed size={24} aria-hidden="true" />
                    </div>
                  )}

                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <h3 className="truncate text-sm font-semibold text-slate-900">
                          {comida.nombre}
                        </h3>
                        <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-slate-400">
                          <span>{formatearHora(comida.creadoEn)}</span>
                          <span className="rounded-full bg-marca-50 px-2 py-0.5 text-[10px] font-semibold text-marca-700 ring-1 ring-inset ring-marca-200">
                            {normalizarToma(comida.toma, comida.creadoEn)}
                          </span>
                          {esReceta ? (
                            <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-800 ring-1 ring-inset ring-amber-200">
                              Receta · {totalIngredientes} ing.
                            </span>
                          ) : null}
                        </div>
                      </div>

                      <span className="shrink-0 text-sm font-bold text-slate-900">
                        {Math.round(Number(comida.calorias) || 0)}{' '}
                        <span className="text-xs font-medium text-slate-400">kcal</span>
                      </span>
                    </div>

                    <p className="mt-2 text-xs text-slate-500">
                      P {formatearGramos(comida.proteinas)} g · C{' '}
                      {formatearGramos(comida.carbohidratos)} g · G{' '}
                      {formatearGramos(comida.grasas)} g
                    </p>

                    {totalIngredientes > 0 ? (
                      <p className="mt-1 truncate text-[11px] font-medium text-marca-700">
                        {comida.ingredientes
                          .slice(0, 3)
                          .map((ing) =>
                            ing.gramos > 0
                              ? `${ing.nombre} (${ing.gramos} g)`
                              : ing.nombre
                          )
                          .join(', ')}
                        {totalIngredientes > 3
                          ? ` +${totalIngredientes - 3} más`
                          : ''}
                      </p>
                    ) : null}

                    {comida.nota ? (
                      <p className="mt-1 line-clamp-2 text-[11px] leading-4 text-slate-400">
                        {comida.nota}
                      </p>
                    ) : null}
                  </div>
                </button>

                <div className="mt-3 flex flex-wrap items-center justify-end gap-1 border-t border-slate-100 pt-2">
                  <button
                    type="button"
                    onClick={() => manejarDuplicar(comida)}
                    className="flex min-h-11 items-center gap-1.5 rounded-xl px-3 text-xs font-semibold text-marca-700 transition hover:bg-marca-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-marca-500"
                  >
                    <Copy size={16} aria-hidden="true" />
                    Duplicar
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditor({ modo: 'editar', comida })}
                    className="flex min-h-11 items-center gap-1.5 rounded-xl px-3 text-xs font-semibold text-slate-600 transition hover:bg-slate-100 hover:text-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-marca-500"
                  >
                    <Pencil size={16} aria-hidden="true" />
                    {totalIngredientes > 0 ? 'Ver / Editar' : 'Editar'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setComidaAEliminar(comida)}
                    className="flex min-h-11 items-center gap-1.5 rounded-xl px-3 text-xs font-semibold text-rose-600 transition hover:bg-rose-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-400"
                  >
                    <Trash2 size={16} aria-hidden="true" />
                    Eliminar
                  </button>
                </div>
              </li>
              );
            })}
          </ul>
        )}
      </section>

      <MealEditorModal
        abierto={Boolean(editor)}
        modo={editor?.modo || 'nueva'}
        comidaInicial={editor?.comida || null}
        fecha={fecha}
        errorExterno={editor?.error || ''}
        onCerrar={() => setEditor(null)}
        onGuardar={guardarComida}
        onGuardarFavorito={onGuardarFavorito}
      />

      <FavoritesModal
        abierto={favoritosAbiertos}
        favoritos={favoritos}
        fecha={fecha}
        onCerrar={() => setFavoritosAbiertos(false)}
        onRegistrarDirecto={registrarFavoritoDirecto}
        onAjustarFavorito={ajustarFavorito}
        onEliminarFavorito={onEliminarFavorito}
      />

      {comidaADuplicar ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm"
          onClick={(evento) => {
            if (evento.target === evento.currentTarget) setComidaADuplicar(null);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="duplicar-comida-titulo"
            className="w-full max-w-sm rounded-3xl bg-white p-5 shadow-2xl"
            onClick={(evento) => evento.stopPropagation()}
          >
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-marca-50 text-marca-600">
              <Copy size={22} aria-hidden="true" />
            </div>
            <h2
              id="duplicar-comida-titulo"
              className="mt-3 text-lg font-bold tracking-tight text-slate-900"
            >
              Duplicar comida
            </h2>
            <p className="mt-1 text-sm leading-6 text-slate-600">
              Elige en qué día quieres registrar una copia de{' '}
              <strong>{comidaADuplicar.nombre}</strong>.
            </p>
            <div className="mt-4 space-y-2">
              <button
                type="button"
                onClick={() => {
                  onDuplicarComida?.(comidaADuplicar, hoyISO);
                  setComidaADuplicar(null);
                }}
                className="boton-primario"
              >
                <Copy size={17} aria-hidden="true" />
                Duplicar en Hoy
              </button>
              <button
                type="button"
                onClick={() => {
                  onDuplicarComida?.(comidaADuplicar, fecha);
                  setComidaADuplicar(null);
                }}
                className="boton-secundario"
              >
                Duplicar en {etiquetaDia}
              </button>
              <button
                type="button"
                onClick={() => setComidaADuplicar(null)}
                className="min-h-11 w-full rounded-2xl px-3 text-xs font-semibold text-slate-500 transition hover:bg-slate-100 hover:text-slate-700"
              >
                Cancelar
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {comidaAEliminar ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm"
          onClick={(evento) => {
            if (evento.target === evento.currentTarget) setComidaAEliminar(null);
          }}
        >
          <div
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="eliminar-comida-titulo"
            className="w-full max-w-sm rounded-3xl bg-white p-5 shadow-2xl"
            onClick={(evento) => evento.stopPropagation()}
          >
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-rose-50 text-rose-600">
              <AlertTriangle size={22} aria-hidden="true" />
            </div>
            <h2
              id="eliminar-comida-titulo"
              className="mt-3 text-lg font-bold tracking-tight text-slate-900"
            >
              Eliminar comida
            </h2>
            <p className="mt-1 text-sm leading-6 text-slate-600">
              ¿Seguro que quieres eliminar <strong>{comidaAEliminar.nombre}</strong>?
              Esta acción no se puede deshacer.
            </p>
            <div className="mt-5 grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setComidaAEliminar(null)}
                className="boton-secundario"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={confirmarEliminacion}
                className="inline-flex min-h-11 items-center justify-center gap-2 rounded-2xl bg-rose-600 px-4 text-sm font-semibold text-white transition hover:bg-rose-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-400 focus-visible:ring-offset-2"
              >
                <Trash2 size={18} aria-hidden="true" />
                Eliminar
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}

export default Dashboard;
