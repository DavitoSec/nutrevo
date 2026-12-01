import { useEffect, useState } from 'react';
import {
  CalendarDays,
  CheckCircle2,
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
    apartado: 'Hoy · Dashboard diario',
    titulo: 'Controla tu día de un vistazo',
    resumen: 'Todo tu balance de calorías, macros y comidas en una pantalla.',
    Icono: CalendarDays,
    acento: 'bg-marca-50 text-marca-600 ring-marca-200',
    puntoAcento: 'text-marca-600',
    acciones: [
      'Consulta calorías y macros restantes frente a tu meta del día.',
      'Cambia de fecha con Hoy, Ayer o el calendario y filtra por toma (Desayuno, Comida, Cena o Snack).',
      'Toca un plato para ver sus ingredientes y cantidades, editarlo o borrarlo.',
      'Usa Duplicar para repetir cualquier comida de otro día con un toque.',
    ],
  },
  {
    id: 'escanear',
    apartado: 'Escanear · IA, Recetas y BD',
    titulo: 'Registra comidas en segundos',
    resumen: 'Cuatro formas rápidas según lo que vayas a comer.',
    Icono: ScanLine,
    acento: 'bg-violet-50 text-violet-600 ring-violet-200',
    puntoAcento: 'text-violet-600',
    acciones: [
      'Haz una foto o súbela para que la IA calcule ingredientes y márcala como Favorito antes de guardar.',
      'Escanea códigos de barras del supermercado gratis sin gastar saldo de IA.',
      'Activa el Modo Receta para sumar varios ingredientes seguidos en un único plato.',
      'Entra en Manual y abre la Base de datos de alimentos con tamaño medio o gramos exactos.',
    ],
  },
  {
    id: 'hidratacion',
    apartado: 'Hidratación y Progreso',
    titulo: 'Agua por tramos y evolución',
    resumen: 'Hitos repartidos en tu día despierto y seguimiento semanal.',
    Icono: Droplets,
    acento: 'bg-sky-50 text-sky-600 ring-sky-200',
    puntoAcento: 'text-sky-600',
    acciones: [
      'Suma agua en Hoy con los botones de 250 ml, 500 ml, 1 L o tu propio valor.',
      'Sigue los 4 hitos (1/4, 1/2, 3/4 y 4/4) adaptados a tu horario de sueño y actividad.',
      'Activa las notificaciones para recibir avisos amigables si te retrasas en un tramo.',
      'Anota tu peso en Progreso para sincronizar tu perfil y ver tu gráfica semanal y adherencia.',
    ],
  },
  {
    id: 'perfil',
    apartado: 'Perfil y Respaldos',
    titulo: 'Tus metas y datos 100% locales',
    resumen: 'Personaliza objetivos, motor de IA y copias de seguridad.',
    Icono: UserRound,
    acento: 'bg-amber-50 text-amber-600 ring-amber-200',
    puntoAcento: 'text-amber-600',
    acciones: [
      'Ajusta biometría, fuerza, cardio (Pasos ↔ Km), ritmo semanal y horario de sueño.',
      'Elige motor de IA (Gemini 3.8 Flash por defecto, Gratis u Otra) y consulta la ayuda (?).',
      'Exporta e importa respaldos .json completos para no perder datos (nunca incluyen tu API key).',
      'Vuelve a abrir este tutorial cuando quieras desde este mismo apartado.',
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

            <p className="mt-3 text-[11px] font-bold uppercase tracking-[0.14em] text-slate-400">
              {pasoActual.apartado}
            </p>
            <h2
              id="app-tour-title"
              className="mt-1 text-xl font-bold tracking-tight text-slate-900"
            >
              {pasoActual.titulo}
            </h2>
            <p className="mt-1 text-xs leading-5 text-slate-500">
              {pasoActual.resumen}
            </p>
          </div>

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

          <div
            className="mt-5 flex items-center justify-center gap-2"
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
