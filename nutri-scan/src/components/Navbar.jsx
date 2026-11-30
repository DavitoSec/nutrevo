import { CalendarDays, LineChart, ScanLine, UserRound } from 'lucide-react';

const OPCIONES = [
  { id: 'hoy', etiqueta: 'Hoy', Icono: CalendarDays },
  { id: 'escanear', etiqueta: 'Escanear', Icono: ScanLine },
  { id: 'progreso', etiqueta: 'Progreso', Icono: LineChart },
  { id: 'perfil', etiqueta: 'Perfil', Icono: UserRound },
];

function Navbar({ vista, onCambiarVista }) {
  return (
    <nav
      aria-label="Navegación principal"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-slate-200/80 bg-white/95 backdrop-blur"
    >
      <div className="mx-auto flex w-full max-w-[480px] items-stretch gap-1 px-3 pb-safe pt-2">
        {OPCIONES.map(({ id, etiqueta, Icono }) => {
          const activo = vista === id;

          return (
            <button
              key={id}
              type="button"
              onClick={() => onCambiarVista?.(id)}
              aria-current={activo ? 'page' : undefined}
              className={`flex min-h-14 flex-1 flex-col items-center justify-center gap-1 rounded-2xl px-2 text-[11px] font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-marca-500 focus-visible:ring-offset-2 ${
                activo
                  ? 'bg-marca-600 text-white shadow-sm'
                  : 'text-slate-500 hover:bg-slate-100 hover:text-slate-700'
              }`}
            >
              <Icono size={20} strokeWidth={2.2} aria-hidden="true" />
              <span>{etiqueta}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}

export default Navbar;
