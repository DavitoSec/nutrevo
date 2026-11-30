import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  BarChart3,
  CalendarDays,
  CheckCircle2,
  Pencil,
  Scale,
  Trash2,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
import {
  calcularAdherenciaSemanal,
  calcularResumenPeso,
  ordenarPesosRecientes,
} from '../utils/progressUtils';
import {
  etiquetaFecha,
  formatearFechaLarga,
  obtenerFechaLocalISO,
} from '../utils/dateUtils';
import { OBJETIVOS } from '../utils/nutritionCalc';

const DECIMAL_ES = new Intl.NumberFormat('es-ES', {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
});
const RITMO_ES = new Intl.NumberFormat('es-ES', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});
const ENTERO_ES = new Intl.NumberFormat('es-ES', {
  maximumFractionDigits: 0,
});

function formatearConSigno(valor, formato = DECIMAL_ES) {
  if (valor === null || valor === undefined || !Number.isFinite(valor)) {
    return '—';
  }
  const prefijo = valor > 0 ? '+' : valor < 0 ? '−' : '';
  return `${prefijo}${formato.format(Math.abs(valor))}`;
}

function GraficaPesoSVG({ registros, pesoObjetivoKg, puntoActivo, onSeleccionarPunto }) {
  const ancho = 360;
  const alto = 190;
  const padIzq = 44;
  const padDer = 14;
  const padSup = 18;
  const padInf = 28;
  const anchoUtil = ancho - padIzq - padDer;
  const altoUtil = alto - padSup - padInf;

  const valoresY = registros.map((r) => r.pesoKg);
  if (pesoObjetivoKg > 0) valoresY.push(pesoObjetivoKg);

  const minRaw = Math.min(...valoresY);
  const maxRaw = Math.max(...valoresY);
  const margen = Math.max(1, (maxRaw - minRaw) * 0.2);
  const yMin = Math.floor((minRaw - margen) * 2) / 2;
  const yMax = Math.ceil((maxRaw + margen) * 2) / 2;
  const rangoY = Math.max(1, yMax - yMin);

  const coordY = (peso) =>
    padSup + altoUtil - ((peso - yMin) / rangoY) * altoUtil;

  const coordX = (indice) => {
    if (registros.length <= 1) return padIzq + anchoUtil / 2;
    return padIzq + (indice / (registros.length - 1)) * anchoUtil;
  };

  const puntos = registros.map((item, indice) => ({
    ...item,
    x: coordX(indice),
    y: coordY(item.pesoKg),
  }));

  const rutaLinea = puntos
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
    .join(' ');

  const rutaArea =
    puntos.length >= 2
      ? `${rutaLinea} L ${puntos[puntos.length - 1].x.toFixed(1)} ${(
          padSup + altoUtil
        ).toFixed(1)} L ${puntos[0].x.toFixed(1)} ${(padSup + altoUtil).toFixed(
          1
        )} Z`
      : '';

  const yObjetivo =
    pesoObjetivoKg > 0 ? coordY(pesoObjetivoKg) : null;

  const marcasY = [yMax, yMin + rangoY / 2, yMin];

  return (
    <svg
      viewBox={`0 0 ${ancho} ${alto}`}
      className="h-48 w-full select-none overflow-visible"
      role="img"
      aria-label="Gráfica de evolución de peso corporal"
    >
      <defs>
        <linearGradient id="gradientePeso" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0%" stopColor="#10b981" stopOpacity="0.24" />
          <stop offset="100%" stopColor="#10b981" stopOpacity="0.02" />
        </linearGradient>
      </defs>

      {marcasY.map((valor, idx) => {
        const y = coordY(valor);
        return (
          <g key={idx}>
            <line
              x1={padIzq}
              x2={ancho - padDer}
              y1={y}
              y2={y}
              stroke="#e2e8f0"
              strokeDasharray="3 3"
              strokeWidth="1"
            />
            <text
              x={padIzq - 6}
              y={y + 3.5}
              textAnchor="end"
              className="fill-slate-400 text-[10px]"
            >
              {DECIMAL_ES.format(valor)}
            </text>
          </g>
        );
      })}

      {yObjetivo !== null ? (
        <g>
          <line
            x1={padIzq}
            x2={ancho - padDer}
            y1={yObjetivo}
            y2={yObjetivo}
            stroke="#0f172a"
            strokeDasharray="5 4"
            strokeWidth="1.4"
            strokeOpacity="0.65"
          />
          <text
            x={ancho - padDer}
            y={Math.max(11, yObjetivo - 5)}
            textAnchor="end"
            className="fill-slate-700 text-[10px] font-semibold"
          >
            Meta: {DECIMAL_ES.format(pesoObjetivoKg)} kg
          </text>
        </g>
      ) : null}

      {rutaArea ? <path d={rutaArea} fill="url(#gradientePeso)" /> : null}

      {puntos.length >= 2 ? (
        <path
          d={rutaLinea}
          fill="none"
          stroke="#059669"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      ) : null}

      {puntos.map((p) => {
        const seleccionado = puntoActivo?.fecha === p.fecha;
        return (
          <g
            key={p.fecha}
            className="cursor-pointer"
            onClick={() => onSeleccionarPunto(p)}
          >
            <circle cx={p.x} cy={p.y} r="14" fill="transparent" />
            <circle
              cx={p.x}
              cy={p.y}
              r={seleccionado ? 6 : 4.2}
              fill={seleccionado ? '#059669' : '#ffffff'}
              stroke="#059669"
              strokeWidth="2.5"
            />
          </g>
        );
      })}

      {puntos.length > 0 ? (
        <>
          <text
            x={puntos[0].x}
            y={alto - 6}
            textAnchor={puntos.length === 1 ? 'middle' : 'start'}
            className="fill-slate-400 text-[10px]"
          >
            {etiquetaFecha(puntos[0].fecha) === 'Hoy' ||
            etiquetaFecha(puntos[0].fecha) === 'Ayer'
              ? etiquetaFecha(puntos[0].fecha)
              : puntos[0].fecha.slice(5).split('-').reverse().join('/')}
          </text>
          {puntos.length > 1 ? (
            <text
              x={puntos[puntos.length - 1].x}
              y={alto - 6}
              textAnchor="end"
              className="fill-slate-400 text-[10px]"
            >
              {etiquetaFecha(puntos[puntos.length - 1].fecha) === 'Hoy' ||
              etiquetaFecha(puntos[puntos.length - 1].fecha) === 'Ayer'
                ? etiquetaFecha(puntos[puntos.length - 1].fecha)
                : puntos[puntos.length - 1].fecha
                    .slice(5)
                    .split('-')
                    .reverse()
                    .join('/')}
            </text>
          ) : null}
        </>
      ) : null}
    </svg>
  );
}

function GraficaAdherenciaSVG({
  dias,
  meta,
  metrica,
  diaActivo,
  onSeleccionarDia,
}) {
  const ancho = 360;
  const alto = 190;
  const padIzq = 44;
  const padDer = 10;
  const padSup = 18;
  const padInf = 30;
  const anchoUtil = ancho - padIzq - padDer;
  const altoUtil = alto - padSup - padInf;

  const valores = dias.map((d) =>
    metrica === 'calorias' ? d.calorias : d.proteinas
  );
  const maxValor = Math.max(meta * 1.15, ...valores, 10);
  const yMax =
    metrica === 'calorias'
      ? Math.ceil(maxValor / 200) * 200
      : Math.ceil(maxValor / 20) * 20;

  const coordY = (val) => padSup + altoUtil - (val / yMax) * altoUtil;
  const yMeta = meta > 0 ? coordY(meta) : null;
  const yMinMargen = meta > 0 ? coordY(meta * 0.9) : null;
  const yMaxMargen = meta > 0 ? coordY(Math.min(yMax, meta * 1.1)) : null;

  const anchoColumna = anchoUtil / Math.max(1, dias.length);
  const anchoBarra = Math.min(26, anchoColumna * 0.54);

  return (
    <svg
      viewBox={`0 0 ${ancho} ${alto}`}
      className="h-48 w-full select-none overflow-visible"
      role="img"
      aria-label={`Gráfica semanal de ${
        metrica === 'calorias' ? 'calorías' : 'proteínas'
      }`}
    >
      {yMinMargen !== null && yMaxMargen !== null ? (
        <rect
          x={padIzq}
          y={yMaxMargen}
          width={anchoUtil}
          height={Math.max(0, yMinMargen - yMaxMargen)}
          fill="#10b981"
          fillOpacity="0.09"
        />
      ) : null}

      {[yMax, yMax / 2, 0].map((val, idx) => {
        const y = coordY(val);
        return (
          <g key={idx}>
            <line
              x1={padIzq}
              x2={ancho - padDer}
              y1={y}
              y2={y}
              stroke="#e2e8f0"
              strokeDasharray="3 3"
              strokeWidth="1"
            />
            <text
              x={padIzq - 6}
              y={y + 3.5}
              textAnchor="end"
              className="fill-slate-400 text-[10px]"
            >
              {ENTERO_ES.format(val)}
            </text>
          </g>
        );
      })}

      {dias.map((dia, idx) => {
        const valor = metrica === 'calorias' ? dia.calorias : dia.proteinas;
        const cumple =
          metrica === 'calorias' ? dia.cumpleCalorias : dia.cumpleProteinas;
        const xCentro = padIzq + anchoColumna * (idx + 0.5);
        const xBarra = xCentro - anchoBarra / 2;
        const yBarra = coordY(valor);
        const alturaBarra = Math.max(0, padSup + altoUtil - yBarra);
        const seleccionado = diaActivo?.fechaISO === dia.fechaISO;

        const color = !dia.tieneRegistros
          ? '#e2e8f0'
          : cumple
            ? '#059669'
            : '#f59e0b';

        return (
          <g
            key={dia.fechaISO}
            className="cursor-pointer"
            onClick={() => onSeleccionarDia(dia)}
          >
            <rect
              x={padIzq + anchoColumna * idx}
              y={padSup}
              width={anchoColumna}
              height={altoUtil + 24}
              fill="transparent"
            />
            {dia.tieneRegistros ? (
              <rect
                x={xBarra}
                y={yBarra}
                width={anchoBarra}
                height={Math.max(3, alturaBarra)}
                rx="6"
                fill={color}
                stroke={seleccionado ? '#0f172a' : 'none'}
                strokeWidth={seleccionado ? '2' : '0'}
              />
            ) : (
              <rect
                x={xBarra}
                y={padSup + altoUtil - 4}
                width={anchoBarra}
                height="4"
                rx="2"
                fill="#e2e8f0"
                stroke={seleccionado ? '#0f172a' : 'none'}
                strokeWidth={seleccionado ? '1.5' : '0'}
              />
            )}

            <text
              x={xCentro}
              y={alto - 12}
              textAnchor="middle"
              className={`text-[10px] ${
                seleccionado ? 'fill-slate-900 font-bold' : 'fill-slate-500'
              }`}
            >
              {dia.diaSemana}
            </text>
            <text
              x={xCentro}
              y={alto - 1}
              textAnchor="middle"
              className="fill-slate-400 text-[9px]"
            >
              {dia.fechaCorta}
            </text>
          </g>
        );
      })}

      {yMeta !== null ? (
        <g>
          <line
            x1={padIzq}
            x2={ancho - padDer}
            y1={yMeta}
            y2={yMeta}
            stroke="#0f172a"
            strokeDasharray="5 4"
            strokeWidth="1.4"
            strokeOpacity="0.7"
          />
          <text
            x={ancho - padDer}
            y={Math.max(11, yMeta - 5)}
            textAnchor="end"
            className="fill-slate-700 text-[10px] font-semibold"
          >
            Meta: {ENTERO_ES.format(meta)}{' '}
            {metrica === 'calorias' ? 'kcal' : 'g'}
          </text>
        </g>
      ) : null}
    </svg>
  );
}

function ProgressView({
  perfil,
  plan,
  pesos = [],
  comidas = [],
  onGuardarPeso,
  onEliminarPeso,
}) {
  const hoyISO = obtenerFechaLocalISO();
  const pesosRecientes = useMemo(() => ordenarPesosRecientes(pesos), [pesos]);
  const ultimoPeso = pesosRecientes[0]?.pesoKg ?? perfil?.pesoKg ?? 75;

  const [pestana, setPestana] = useState('peso');
  const [ventanaPeso, setVentanaPeso] = useState('todo');
  const [metricaAdherencia, setMetricaAdherencia] = useState('calorias');

  const [pesoTexto, setPesoTexto] = useState(() => String(ultimoPeso));
  const [fechaPeso, setFechaPeso] = useState(hoyISO);
  const [notaPeso, setNotaPeso] = useState('');
  const [errorForm, setErrorForm] = useState('');
  const [mensajeGuardado, setMensajeGuardado] = useState('');

  const [puntoActivo, setPuntoActivo] = useState(null);
  const [diaActivo, setDiaActivo] = useState(null);
  const [pesoAEliminar, setPesoAEliminar] = useState(null);

  const inputPesoRef = useRef(null);

  const registroMismoDia = useMemo(
    () => pesosRecientes.find((item) => item.fecha === fechaPeso) || null,
    [pesosRecientes, fechaPeso]
  );

  const resumenPeso = useMemo(
    () =>
      calcularResumenPeso(pesos, plan, {
        diasVentana: ventanaPeso === '7d' ? 7 : null,
        fechaReferencia: hoyISO,
      }),
    [pesos, plan, ventanaPeso, hoyISO]
  );

  const adherencia = useMemo(
    () => calcularAdherenciaSemanal(comidas, plan, hoyISO),
    [comidas, plan, hoyISO]
  );

  useEffect(() => {
    if (resumenPeso.registros.length > 0) {
      setPuntoActivo(
        resumenPeso.registros[resumenPeso.registros.length - 1]
      );
    } else {
      setPuntoActivo(null);
    }
  }, [resumenPeso.registros]);

  useEffect(() => {
    if (adherencia.dias.length > 0) {
      setDiaActivo(adherencia.dias[adherencia.dias.length - 1]);
    }
  }, [adherencia.dias]);

  const manejarGuardarPeso = (evento) => {
    evento.preventDefault();
    setErrorForm('');
    setMensajeGuardado('');

    const numero = Number(String(pesoTexto).replace(',', '.'));
    if (!Number.isFinite(numero) || numero < 30 || numero > 300) {
      setErrorForm('Introduce un peso válido entre 30 y 300 kg.');
      return;
    }

    if (!fechaPeso || fechaPeso > hoyISO) {
      setErrorForm('Selecciona una fecha válida hasta el día de hoy.');
      return;
    }

    const resultado = onGuardarPeso?.({
      fecha: fechaPeso,
      pesoKg: Math.round(numero * 10) / 10,
      nota: notaPeso.trim(),
      actualizadoEn: new Date().toISOString(),
    });

    if (resultado && resultado.ok === false) {
      setErrorForm(
        resultado.error ||
          'No se pudo guardar el peso en el almacenamiento local.'
      );
      return;
    }

    setNotaPeso('');
    setMensajeGuardado(
      resultado?.sincronizadoPerfil
        ? `Peso guardado (${DECIMAL_ES.format(
            Math.round(numero * 10) / 10
          )} kg) y sincronizado con tu perfil. Tus calorías y macros se han recalculado.`
        : resultado?.actualizoExistente
          ? 'Registro de peso actualizado correctamente.'
          : 'Registro de peso guardado en el historial.'
    );
  };

  const cargarParaEditar = (item) => {
    setFechaPeso(item.fecha);
    setPesoTexto(String(item.pesoKg));
    setNotaPeso(item.nota || '');
    setErrorForm('');
    setMensajeGuardado('');
    window.scrollTo({ top: 0, behavior: 'smooth' });
    window.setTimeout(() => inputPesoRef.current?.focus(), 250);
  };

  const confirmarEliminacion = () => {
    if (pesoAEliminar) {
      onEliminarPeso?.(pesoAEliminar.fecha);
    }
    setPesoAEliminar(null);
  };

  return (
    <div className="space-y-4">
      <header>
        <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-marca-600">
          Seguimiento y progreso
        </p>
        <div className="mt-1 flex items-end justify-between gap-3">
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Tu evolución
          </h1>
          <span className="shrink-0 rounded-full bg-white px-3 py-1 text-[11px] font-semibold text-slate-600 ring-1 ring-inset ring-slate-200">
            Peso actual: {DECIMAL_ES.format(perfil?.pesoKg || 0)} kg
          </span>
        </div>
      </header>

      <section className="tarjeta">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-marca-50 text-marca-600">
            <Scale size={20} aria-hidden="true" />
          </div>
          <div>
            <h2 className="text-lg font-bold tracking-tight text-slate-900">
              Registrar peso
            </h2>
            <p className="mt-0.5 text-xs leading-5 text-slate-500">
              Si registras la fecha más reciente, se actualizará tu perfil
              automáticamente.
            </p>
          </div>
        </div>

        <form onSubmit={manejarGuardarPeso} className="mt-4 space-y-3" noValidate>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="registro-peso-kg" className="etiqueta-campo">
                Peso (kg)
              </label>
              <input
                ref={inputPesoRef}
                id="registro-peso-kg"
                type="number"
                inputMode="decimal"
                step="0.1"
                min="30"
                max="300"
                value={pesoTexto}
                onChange={(evento) => {
                  setPesoTexto(evento.target.value);
                  setErrorForm('');
                  setMensajeGuardado('');
                }}
                placeholder="93.6"
                className="campo-base"
              />
            </div>

            <div>
              <label htmlFor="registro-peso-fecha" className="etiqueta-campo">
                Fecha
              </label>
              <input
                id="registro-peso-fecha"
                type="date"
                max={hoyISO}
                value={fechaPeso}
                onChange={(evento) => {
                  const val = evento.target.value;
                  if (val) setFechaPeso(val > hoyISO ? hoyISO : val);
                  setErrorForm('');
                  setMensajeGuardado('');
                }}
                className="campo-base px-3"
              />
            </div>
          </div>

          <div>
            <label htmlFor="registro-peso-nota" className="etiqueta-campo">
              Nota breve (opcional)
            </label>
            <input
              id="registro-peso-nota"
              type="text"
              maxLength={160}
              value={notaPeso}
              onChange={(evento) => setNotaPeso(evento.target.value)}
              placeholder="Ej. En ayunas después de entrenar"
              className="campo-base"
              autoComplete="off"
            />
          </div>

          {registroMismoDia ? (
            <p className="rounded-2xl bg-slate-50 px-3 py-2 text-[11px] text-slate-600">
              Ya existe un registro para {etiquetaFecha(fechaPeso).toLowerCase()} (
              <strong>{DECIMAL_ES.format(registroMismoDia.pesoKg)} kg</strong>): al
              guardar se actualizará ese día.
            </p>
          ) : null}

          {errorForm ? (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-2xl bg-rose-50 px-3 py-3 text-sm text-rose-700 ring-1 ring-inset ring-rose-200"
            >
              <AlertTriangle size={18} className="mt-0.5 shrink-0" aria-hidden="true" />
              <span>{errorForm}</span>
            </div>
          ) : null}

          {mensajeGuardado ? (
            <div
              role="status"
              className="flex items-start gap-2 rounded-2xl bg-marca-50 px-3 py-3 text-sm text-marca-700 ring-1 ring-inset ring-marca-200"
            >
              <CheckCircle2 size={18} className="mt-0.5 shrink-0" aria-hidden="true" />
              <span>{mensajeGuardado}</span>
            </div>
          ) : null}

          <button type="submit" className="boton-primario">
            <Scale size={18} aria-hidden="true" />
            {registroMismoDia ? 'Actualizar peso de este día' : 'Guardar peso'}
          </button>
        </form>
      </section>

      <div
        role="tablist"
        aria-label="Tipo de gráfica"
        className="grid grid-cols-2 gap-2 rounded-3xl border border-slate-200/80 bg-white p-1.5 shadow-sm"
      >
        <button
          type="button"
          role="tab"
          aria-selected={pestana === 'peso'}
          onClick={() => setPestana('peso')}
          className={`inline-flex min-h-11 items-center justify-center gap-2 rounded-2xl px-3 text-sm font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-marca-500 ${
            pestana === 'peso'
              ? 'bg-marca-600 text-white shadow-sm'
              : 'text-slate-600 hover:bg-slate-50'
          }`}
        >
          <TrendingDown size={17} aria-hidden="true" />
          Peso
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={pestana === 'adherencia'}
          onClick={() => setPestana('adherencia')}
          className={`inline-flex min-h-11 items-center justify-center gap-2 rounded-2xl px-3 text-sm font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-marca-500 ${
            pestana === 'adherencia'
              ? 'bg-marca-600 text-white shadow-sm'
              : 'text-slate-600 hover:bg-slate-50'
          }`}
        >
          <BarChart3 size={17} aria-hidden="true" />
          Calorías y Proteína
        </button>
      </div>

      {pestana === 'peso' ? (
        <div className="space-y-4">
          <section className="tarjeta">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-lg font-bold tracking-tight text-slate-900">
                  Evolución de peso
                </h2>
                <p className="text-xs text-slate-500">
                  Meta configurada: {DECIMAL_ES.format(resumenPeso.pesoObjetivoKg)} kg
                </p>
              </div>

              <div className="flex gap-1 rounded-2xl bg-slate-100 p-1">
                {[
                  { id: '7d', label: '7 días' },
                  { id: 'todo', label: 'Historial' },
                ].map((opcion) => (
                  <button
                    key={opcion.id}
                    type="button"
                    onClick={() => setVentanaPeso(opcion.id)}
                    aria-pressed={ventanaPeso === opcion.id}
                    className={`min-h-11 rounded-xl px-3 text-xs font-semibold transition ${
                      ventanaPeso === opcion.id
                        ? 'bg-white text-slate-900 shadow-sm'
                        : 'text-slate-500 hover:text-slate-700'
                    }`}
                  >
                    {opcion.label}
                  </button>
                ))}
              </div>
            </div>

            {resumenPeso.registros.length === 0 ? (
              <div className="mt-4 flex flex-col items-center rounded-3xl border border-dashed border-slate-200 bg-slate-50 px-5 py-8 text-center">
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white text-marca-600 shadow-sm">
                  <Scale size={24} aria-hidden="true" />
                </div>
                <h3 className="mt-3 text-sm font-semibold text-slate-900">
                  Sin pesajes en este periodo
                </h3>
                <p className="mt-1 max-w-[18rem] text-xs leading-5 text-slate-500">
                  Registra tu primer peso arriba para visualizar tu curva de
                  evolución y comparar tu ritmo real frente al objetivo.
                </p>
              </div>
            ) : (
              <div className="mt-4">
                <GraficaPesoSVG
                  registros={resumenPeso.registros}
                  pesoObjetivoKg={resumenPeso.pesoObjetivoKg}
                  puntoActivo={puntoActivo}
                  onSeleccionarPunto={setPuntoActivo}
                />

                {puntoActivo ? (
                  <div className="mt-2 flex items-center justify-between gap-2 rounded-2xl bg-slate-50 px-3 py-2 text-xs text-slate-600">
                    <span className="truncate font-medium">
                      {formatearFechaLarga(puntoActivo.fecha)}
                      {puntoActivo.nota ? ` · ${puntoActivo.nota}` : ''}
                    </span>
                    <strong className="shrink-0 text-slate-900">
                      {DECIMAL_ES.format(puntoActivo.pesoKg)} kg
                    </strong>
                  </div>
                ) : null}

                {resumenPeso.registros.length === 1 ? (
                  <p className="mt-2 text-xs leading-5 text-slate-500">
                    Tienes 1 pesaje registrado. Añade otro en un día distinto para
                    calcular tu variación acumulada y el ritmo semanal real.
                  </p>
                ) : null}
              </div>
            )}

            <div className="mt-4 grid grid-cols-2 gap-2">
              <div className="rounded-2xl bg-slate-50 p-3">
                <p className="text-[10px] font-bold uppercase tracking-wide text-slate-500">
                  Variación acumulada
                </p>
                <p className="mt-1 text-lg font-bold text-slate-900">
                  {resumenPeso.variacionAcumulada !== null
                    ? `${formatearConSigno(resumenPeso.variacionAcumulada)} kg`
                    : '—'}
                </p>
                <p className="mt-0.5 text-[11px] text-slate-400">
                  {resumenPeso.diasTranscurridos > 0
                    ? `En ${resumenPeso.diasTranscurridos} ${
                        resumenPeso.diasTranscurridos === 1 ? 'día' : 'días'
                      }`
                    : 'Necesitas 2 pesajes'}
                </p>
              </div>

              <div className="rounded-2xl bg-marca-50 p-3">
                <p className="text-[10px] font-bold uppercase tracking-wide text-marca-700">
                  Ritmo real vs meta
                </p>
                <p className="mt-1 text-lg font-bold text-marca-900">
                  {resumenPeso.ritmoSemanalReal !== null
                    ? `${formatearConSigno(
                        resumenPeso.ritmoSemanalReal,
                        RITMO_ES
                      )} kg/sem`
                    : '—'}
                </p>
                <p className="mt-0.5 text-[11px] text-marca-700">
                  Objetivo:{' '}
                  {plan?.objetivo === OBJETIVOS.MANTENIMIENTO
                    ? '0,00 kg/sem'
                    : `${formatearConSigno(
                        resumenPeso.ritmoObjetivoConSigno,
                        RITMO_ES
                      )} kg/sem`}
                </p>
              </div>
            </div>
          </section>

          <section className="tarjeta">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-lg font-bold tracking-tight text-slate-900">
                Historial de pesajes
              </h2>
              <span className="text-xs font-medium text-slate-400">
                {pesosRecientes.length}{' '}
                {pesosRecientes.length === 1 ? 'registro' : 'registros'}
              </span>
            </div>

            {pesosRecientes.length === 0 ? (
              <p className="mt-3 text-xs leading-5 text-slate-500">
                Todavía no hay registros guardados.
              </p>
            ) : (
              <ul className="mt-3 divide-y divide-slate-100">
                {pesosRecientes.map((item) => (
                  <li
                    key={item.fecha}
                    className="flex items-center justify-between gap-3 py-3 first:pt-1 last:pb-1"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-bold text-slate-900">
                          {DECIMAL_ES.format(item.pesoKg)} kg
                        </span>
                        <span className="text-xs text-slate-500">
                          · {etiquetaFecha(item.fecha)}
                        </span>
                      </div>
                      {item.nota ? (
                        <p className="mt-0.5 truncate text-xs text-slate-400">
                          {item.nota}
                        </p>
                      ) : null}
                    </div>

                    <div className="flex shrink-0 items-center gap-1">
                      <button
                        type="button"
                        onClick={() => cargarParaEditar(item)}
                        aria-label={`Editar pesaje del ${item.fecha}`}
                        className="flex h-11 w-11 items-center justify-center rounded-xl text-slate-500 transition hover:bg-slate-100 hover:text-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-marca-500"
                      >
                        <Pencil size={16} aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setPesoAEliminar(item)}
                        aria-label={`Eliminar pesaje del ${item.fecha}`}
                        className="flex h-11 w-11 items-center justify-center rounded-xl text-rose-600 transition hover:bg-rose-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-400"
                      >
                        <Trash2 size={16} aria-hidden="true" />
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      ) : (
        <section className="tarjeta space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-lg font-bold tracking-tight text-slate-900">
                Adherencia (últimos 7 días)
              </h2>
              <p className="text-xs text-slate-500">
                Banda verde: objetivo diario ±10%.
              </p>
            </div>

            <div className="flex gap-1 rounded-2xl bg-slate-100 p-1">
              {[
                { id: 'calorias', label: 'Calorías' },
                { id: 'proteinas', label: 'Proteína' },
              ].map((opcion) => (
                <button
                  key={opcion.id}
                  type="button"
                  onClick={() => setMetricaAdherencia(opcion.id)}
                  aria-pressed={metricaAdherencia === opcion.id}
                  className={`min-h-11 rounded-xl px-3 text-xs font-semibold transition ${
                    metricaAdherencia === opcion.id
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-500 hover:text-slate-700'
                  }`}
                >
                  {opcion.label}
                </button>
              ))}
            </div>
          </div>

          {adherencia.totalDiasRegistrados === 0 ? (
            <div className="flex flex-col items-center rounded-3xl border border-dashed border-slate-200 bg-slate-50 px-5 py-8 text-center">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white text-marca-600 shadow-sm">
                <CalendarDays size={24} aria-hidden="true" />
              </div>
              <h3 className="mt-3 text-sm font-semibold text-slate-900">
                Sin comidas en los últimos 7 días
              </h3>
              <p className="mt-1 max-w-[18rem] text-xs leading-5 text-slate-500">
                Registra tus comidas desde <strong>Hoy</strong> o{' '}
                <strong>Escanear</strong> para comparar tus calorías y proteínas
                con tu objetivo semanal.
              </p>
            </div>
          ) : (
            <div>
              <GraficaAdherenciaSVG
                dias={adherencia.dias}
                meta={
                  metricaAdherencia === 'calorias'
                    ? adherencia.caloriasMeta
                    : adherencia.proteinasMeta
                }
                metrica={metricaAdherencia}
                diaActivo={diaActivo}
                onSeleccionarDia={setDiaActivo}
              />

              {diaActivo ? (
                <div className="mt-2 rounded-2xl bg-slate-50 px-3 py-2.5 text-xs text-slate-600">
                  <div className="flex items-center justify-between gap-2 font-semibold text-slate-800">
                    <span>
                      {diaActivo.diaSemana} {diaActivo.fechaCorta}
                    </span>
                    <span>
                      {diaActivo.tieneRegistros
                        ? `${ENTERO_ES.format(diaActivo.calorias)} kcal · ${DECIMAL_ES.format(
                            diaActivo.proteinas
                          )} g prot.`
                        : 'Sin comidas registradas'}
                    </span>
                  </div>
                  {diaActivo.tieneRegistros ? (
                    <p className="mt-1 text-[11px] text-slate-500">
                      Calorías:{' '}
                      {diaActivo.cumpleCalorias
                        ? 'dentro del ±10%'
                        : 'fuera del margen ±10%'}{' '}
                      · Proteína:{' '}
                      {diaActivo.cumpleProteinas
                        ? 'dentro del ±10%'
                        : 'fuera del margen ±10%'}
                    </p>
                  ) : null}
                </div>
              ) : null}
            </div>
          )}

          <div className="grid grid-cols-2 gap-2">
            <div className="rounded-2xl bg-slate-50 p-3">
              <p className="text-[10px] font-bold uppercase tracking-wide text-slate-500">
                Promedio calorías
              </p>
              <p className="mt-1 text-lg font-bold text-slate-900">
                {adherencia.totalDiasRegistrados > 0
                  ? `${ENTERO_ES.format(adherencia.promedioCalorias)} kcal`
                  : '—'}
              </p>
              <p className="mt-0.5 text-[11px] text-slate-500">
                Cumplido (±10%):{' '}
                <strong className="text-slate-700">
                  {adherencia.diasCumplidosCalorias}/7 días
                </strong>
              </p>
            </div>

            <div className="rounded-2xl bg-emerald-50 p-3">
              <p className="text-[10px] font-bold uppercase tracking-wide text-emerald-700">
                Promedio proteína
              </p>
              <p className="mt-1 text-lg font-bold text-emerald-900">
                {adherencia.totalDiasRegistrados > 0
                  ? `${DECIMAL_ES.format(adherencia.promedioProteinas)} g`
                  : '—'}
              </p>
              <p className="mt-0.5 text-[11px] text-emerald-700">
                Cumplido (±10%):{' '}
                <strong className="text-emerald-900">
                  {adherencia.diasCumplidosProteinas}/7 días
                </strong>
              </p>
            </div>
          </div>

          <p className="text-[11px] text-slate-400">
            Los promedios se calculan sobre los {adherencia.totalDiasRegistrados}{' '}
            {adherencia.totalDiasRegistrados === 1 ? 'día con registros' : 'días con registros'}{' '}
            de los últimos 7 días.
          </p>
        </section>
      )}

      {pesoAEliminar ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm"
          onClick={(evento) => {
            if (evento.target === evento.currentTarget) setPesoAEliminar(null);
          }}
        >
          <div
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="eliminar-peso-titulo"
            className="w-full max-w-sm rounded-3xl bg-white p-5 shadow-2xl"
            onClick={(evento) => evento.stopPropagation()}
          >
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-rose-50 text-rose-600">
              <AlertTriangle size={22} aria-hidden="true" />
            </div>
            <h2
              id="eliminar-peso-titulo"
              className="mt-3 text-lg font-bold tracking-tight text-slate-900"
            >
              Eliminar registro de peso
            </h2>
            <p className="mt-1 text-sm leading-6 text-slate-600">
              ¿Seguro que quieres eliminar el pesaje de{' '}
              <strong>{DECIMAL_ES.format(pesoAEliminar.pesoKg)} kg</strong> del{' '}
              {etiquetaFecha(pesoAEliminar.fecha).toLowerCase()}?
            </p>
            <div className="mt-5 grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setPesoAEliminar(null)}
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
    </div>
  );
}

export default ProgressView;
