import { useEffect, useState } from 'react';
import {
  CalendarDays,
  CheckCircle2,
  ChefHat,
  ChevronLeft,
  ChevronRight,
  Droplets,
  Leaf,
  PlusCircle,
  UserRound,
  X,
} from 'lucide-react';

const PASOS_TUTORIAL = [
  {
    id: 'anadir_alimento',
    etiquetaSeccion: '1 · Añadir alimento',
    apartado: 'Escanear · Foto, código o BD',
    titulo: 'Cómo añadir un alimento',
    resumen:
      'Registra cualquier comida en segundos desde Escanear o el botón + Añadir.',
    Icono: PlusCircle,
    acento: 'bg-marca-50 text-marca-700 ring-marca-200',
    badgeNumero: 'bg-marca-600 text-white',
    badgeSeccion: 'bg-marca-100 text-marca-800',
    tipoLista: 'numerado',
    pasos: [
      {
        titulo: 'Elige cómo capturarlo',
        detalle:
          'Haz una foto con IA, escanea un código de barras sin gastar saldo o entra en Manual → Base de datos.',
      },
      {
        titulo: 'Ajusta ración y toma',
        detalle:
          'Revisa los gramos o escala con 0.5x–1.5x y marca Desayuno, Comida, Cena o Snack.',
      },
      {
        titulo: 'Guarda o marca Favorito',
        detalle:
          'Activa Añadir plato a favoritos si lo repites a menudo y pulsa Guardar comida.',
      },
    ],
  },
  {
    id: 'crear_receta',
    etiquetaSeccion: '2 · Crear receta',
    apartado: 'Escanear · Modo Receta',
    titulo: 'Cómo crear una receta compuesta',
    resumen:
      'Une varios ingredientes en un solo plato conservando su desglose.',
    Icono: ChefHat,
    acento: 'bg-violet-50 text-violet-700 ring-violet-200',
    badgeNumero: 'bg-violet-600 text-white',
    badgeSeccion: 'bg-violet-100 text-violet-800',
    tipoLista: 'numerado',
    pasos: [
      {
        titulo: 'Activa el Modo Receta',
        detalle:
          'En Escanear, enciende Modo Receta y ve sumando cada ingrediente (foto IA, código o BD) con Añadir a la receta.',
      },
      {
        titulo: 'Consolida el plato',
        detalle:
          'Pulsa Crear / Revisar receta, edita el nombre propuesto y confirma la toma del día.',
      },
      {
        titulo: 'Inspecciona, favorece o duplica',
        detalle:
          'Toca la receta en Hoy para ver cada ingrediente y sus gramos, guárdala en Favoritos o duplícala otro día.',
      },
    ],
  },
  {
    id: 'hoy',
    etiquetaSeccion: '3 · Hoy',
    apartado: 'Dashboard y tomas',
    titulo: 'Tu resumen diario e historial',
    resumen:
      'Controla calorías y macros restantes, filtra por toma y repite platos.',
    Icono: CalendarDays,
    acento: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
    puntoAcento: 'text-emerald-600',
    badgeSeccion: 'bg-emerald-100 text-emerald-800',
    tipoLista: 'vinetas',
    acciones: [
      'Consulta de un vistazo tus calorías restantes y barras de proteínas, carbohidratos y grasas.',
      'Muévete entre Hoy, Ayer o el calendario y filtra por Desayuno, Comida, Cena o Snack.',
      'Toca cualquier comida para ver sus ingredientes o usa Duplicar para copiarla en un toque.',
    ],
  },
  {
    id: 'hidratacion',
    etiquetaSeccion: '4 · Hidratación y Progreso',
    apartado: 'Agua por tramos y peso',
    titulo: 'Agua diaria y gráfica semanal',
    resumen:
      'Cumple tu meta de líquidos según tu horario y sigue tu evolución.',
    Icono: Droplets,
    acento: 'bg-sky-50 text-sky-700 ring-sky-200',
    puntoAcento: 'text-sky-600',
    badgeSeccion: 'bg-sky-100 text-sky-800',
    tipoLista: 'vinetas',
    acciones: [
      'Suma agua en Hoy con 250 ml, 500 ml, 1 L o un valor propio (y corrige o deshaz al instante).',
      'Reparte el objetivo en 4 hitos (1/4, 1/2, 3/4 y 4/4) según tu sueño y activa avisos desde ⚙.',
      'Registra tu peso en Progreso para sincronizar el perfil y ver tu adherencia semanal.',
    ],
  },
  {
    id: 'perfil',
    etiquetaSeccion: '5 · Perfil y Respaldos',
    apartado: 'Metas, IA y copias .json',
    titulo: 'Tus ajustes y copias seguras',
    resumen:
      'Personaliza objetivos, elige motor de IA y protege tus datos locales.',
    Icono: UserRound,
    acento: 'bg-amber-50 text-amber-700 ring-amber-200',
    puntoAcento: 'text-amber-600',
    badgeSeccion: 'bg-amber-100 text-amber-800',
    tipoLista: 'vinetas',
    acciones: [
      'Configura biometría, fuerza, cardio (Pasos ↔ Km), ritmo semanal y horas de despertar/dormir.',
      'Elige motor de IA (Gemini 3.8 Flash por defecto, Gratis u Otra) y consulta la ayuda (?).',
      'Exporta o importa respaldos .json sin exponer tu API key y reabre este tutorial aquí.',
    ],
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
        className="flex max-h-[92dvh] w-full max-w-[480px] flex-col overflow-hidden rounded-t-3xl bg-white shadow-2xl sm:rounded-3xl"
        onClick={(evento) => evento.stopPropagation()}
      >
        <header className="flex items-center justify-between gap-3 border-b border-slate-100 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-marca-600 text-white">
              <Leaf size={18} aria-hidden="true" />
            </span>
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-marca-600">
                Tutorial de NutriScan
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

        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-5">
          <div className="text-center">
            <div
              className={`mx-auto flex h-14 w-14 items-center justify-center rounded-2xl ring-1 ring-inset ${pasoActual.acento}`}
            >
              <Icono size={26} aria-hidden="true" />
            </div>

            <div className="mt-3 flex flex-wrap items-center justify-center gap-1.5">
              <span
                className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wide ${pasoActual.badgeSeccion}`}
              >
                {pasoActual.etiquetaSeccion}
              </span>
              <span className="text-[11px] font-semibold text-slate-400">
                {pasoActual.apartado}
              </span>
            </div>

            <h2
              id="app-tour-title"
              className="mt-1.5 text-xl font-bold tracking-tight text-slate-900"
            >
              {pasoActual.titulo}
            </h2>
            <p className="mt-1 text-xs leading-5 text-slate-500">
              {pasoActual.resumen}
            </p>
          </div>

          {pasoActual.tipoLista === 'numerado' ? (
            <ol className="mt-4 space-y-2 text-left">
              {pasoActual.pasos.map((item, idx) => (
                <li
                  key={idx}
                  className="flex items-start gap-3 rounded-2xl border border-slate-200/80 bg-slate-50/70 p-3"
                >
                  <span
                    className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-xl text-xs font-bold ${pasoActual.badgeNumero}`}
                  >
                    {idx + 1}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-bold text-slate-900">
                      {item.titulo}
                    </p>
                    <p className="mt-0.5 text-xs leading-5 text-slate-600">
                      {item.detalle}
                    </p>
                  </div>
                </li>
              ))}
            </ol>
          ) : (
            <ul className="mt-4 space-y-2 text-left">
              {pasoActual.acciones.map((accion, idx) => (
                <li
                  key={idx}
                  className="flex items-start gap-2.5 rounded-2xl border border-slate-200/80 bg-slate-50/70 px-3 py-2.5 text-xs leading-5 text-slate-700"
                >
                  <CheckCircle2
                    size={16}
                    className={`mt-0.5 shrink-0 ${pasoActual.puntoAcento}`}
                    aria-hidden="true"
                  />
                  <span>{accion}</span>
                </li>
              ))}
            </ul>
          )}

          <div
            className="mt-5 flex items-center justify-center gap-2"
            aria-label="Progreso del tutorial"
          >
            {PASOS_TUTORIAL.map((paso, idx) => (
              <button
                key={paso.id}
                type="button"
                onClick={() => setIndice(idx)}
                aria-label={`Ir al paso ${idx + 1}: ${paso.etiquetaSeccion}`}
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
