import { useEffect, useState } from 'react';
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Droplets,
  Leaf,
  ScanLine,
  UserRound,
  X,
} from 'lucide-react';

const PASOS_TUTORIAL = [
  {
    id: 'hoy',
    apartado: 'Hoy · Resumen diario',
    titulo: 'Calorías y comidas en un vistazo',
    descripcion:
      'Consulta cuánto te queda para hoy, filtra por toma y duplica o revisa los ingredientes de cualquier plato en segundos.',
    Icono: CalendarDays,
    acento: 'bg-marca-50 text-marca-600 ring-marca-200',
  },
  {
    id: 'escanear',
    apartado: 'Escanear · IA y Recetas',
    titulo: 'Foto, código de barras o recetas',
    descripcion:
      'Analiza platos con IA, escanea envases sin gastar saldo o activa el Modo Receta para juntar varios ingredientes en un solo plato.',
    Icono: ScanLine,
    acento: 'bg-violet-50 text-violet-600 ring-violet-200',
  },
  {
    id: 'hidratacion',
    apartado: 'Hidratación y Progreso',
    titulo: 'Agua por tramos y evolución',
    descripcion:
      'Registra agua con un toque según tus 4 tramos del día despierto y sigue tu gráfica semanal de peso y adherencia.',
    Icono: Droplets,
    acento: 'bg-sky-50 text-sky-600 ring-sky-200',
  },
  {
    id: 'perfil',
    apartado: 'Perfil · Ajustes y Respaldos',
    titulo: 'Tus metas y datos 100% locales',
    descripcion:
      'Configura tus objetivos, horario de sueño, modelo de IA y exporta copias de seguridad JSON cuando lo necesites.',
    Icono: UserRound,
    acento: 'bg-amber-50 text-amber-600 ring-amber-200',
  },
];

function AppTourModal({ abierto, onCompletar, onSaltar }) {
  const [indice, setIndice] = useState(0);

  useEffect(() => {
    if (!abierto) return undefined;

    setIndice(0);
    const overflowOriginal = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const manejarTecla = (evento) => {
      if (evento.key === 'Escape') onSaltar?.();
    };

    window.addEventListener('keydown', manejarTecla);
    return () => {
      document.body.style.overflow = overflowOriginal;
      window.removeEventListener('keydown', manejarTecla);
    };
  }, [abierto, onSaltar]);

  if (!abierto) return null;

  const pasoActual = PASOS_TUTORIAL[indice] || PASOS_TUTORIAL[0];
  const { Icono } = pasoActual;
  const esPrimero = indice === 0;
  const esUltimo = indice === PASOS_TUTORIAL.length - 1;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/60 p-0 backdrop-blur-sm sm:items-center sm:p-4"
      onClick={(evento) => {
        if (evento.target === evento.currentTarget) onSaltar?.();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="app-tour-title"
        className="w-full max-w-[480px] overflow-hidden rounded-t-3xl bg-white shadow-2xl sm:rounded-3xl"
        onClick={(evento) => evento.stopPropagation()}
      >
        <header className="flex items-center justify-between gap-3 border-b border-slate-100 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-marca-600 text-white">
              <Leaf size={18} aria-hidden="true" />
            </span>
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-marca-600">
                Bienvenido a NutriScan
              </p>
              <p className="text-xs font-medium text-slate-500">
                Paso {indice + 1} de {PASOS_TUTORIAL.length}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onSaltar}
            className="inline-flex min-h-11 items-center gap-1 rounded-2xl px-3 text-xs font-semibold text-slate-500 transition hover:bg-slate-100 hover:text-slate-700"
          >
            Saltar
            <X size={16} aria-hidden="true" />
          </button>
        </header>

        <div className="px-5 py-6 text-center">
          <div
            className={`mx-auto flex h-16 w-16 items-center justify-center rounded-3xl ring-1 ring-inset ${pasoActual.acento}`}
          >
            <Icono size={30} aria-hidden="true" />
          </div>

          <p className="mt-4 text-[11px] font-bold uppercase tracking-[0.14em] text-slate-400">
            {pasoActual.apartado}
          </p>
          <h2
            id="app-tour-title"
            className="mt-1 text-xl font-bold tracking-tight text-slate-900"
          >
            {pasoActual.titulo}
          </h2>
          <p className="mx-auto mt-2 max-w-[22rem] text-sm leading-6 text-slate-600">
            {pasoActual.descripcion}
          </p>

          <div
            className="mt-6 flex items-center justify-center gap-2"
            aria-label="Progreso del tutorial"
          >
            {PASOS_TUTORIAL.map((paso, idx) => (
              <button
                key={paso.id}
                type="button"
                onClick={() => setIndice(idx)}
                aria-label={`Ir al paso ${idx + 1}: ${paso.apartado}`}
                className={`h-2.5 rounded-full transition-all ${
                  idx === indice
                    ? 'w-7 bg-marca-600'
                    : 'w-2.5 bg-slate-200 hover:bg-slate-300'
                }`}
              />
            ))}
          </div>
        </div>

        <footer className="grid grid-cols-2 gap-2 border-t border-slate-100 bg-slate-50/60 px-5 py-4 pb-safe">
          <button
            type="button"
            onClick={() => setIndice((anterior) => Math.max(0, anterior - 1))}
            disabled={esPrimero}
            className="boton-secundario disabled:cursor-not-allowed disabled:opacity-40"
          >
            <ChevronLeft size={17} aria-hidden="true" />
            Anterior
          </button>

          {esUltimo ? (
            <button
              type="button"
              onClick={onCompletar}
              className="boton-primario"
            >
              Empezar
            </button>
          ) : (
            <button
              type="button"
              onClick={() =>
                setIndice((anterior) =>
                  Math.min(PASOS_TUTORIAL.length - 1, anterior + 1)
                )
              }
              className="boton-primario"
            >
              Siguiente
              <ChevronRight size={17} aria-hidden="true" />
            </button>
          )}
        </footer>
      </div>
    </div>
  );
}

export default AppTourModal;
