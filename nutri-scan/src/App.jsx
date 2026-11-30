import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Leaf,
  ShieldCheck,
  Target,
} from 'lucide-react';
import Navbar from './components/Navbar';
import Dashboard from './components/Dashboard';
import MealScanner from './components/MealScanner';
import ProfileSettings from './components/ProfileSettings';
import { useLocalStorage } from './hooks/useLocalStorage';
import { normalizarPerfil, PERFIL_PREDETERMINADO } from './utils/profileUtils';
import { normalizarComida } from './utils/mealUtils';
import { fechaDesdeISO, obtenerFechaLocalISO } from './utils/dateUtils';
import { calcularPlanNutricional } from './utils/nutritionCalc';

function App() {
  const [vista, setVista] = useState('hoy');
  const [fecha, setFecha] = useState(() => obtenerFechaLocalISO());
  const [aviso, setAviso] = useState(null);
  const [perfilConfigurado, setPerfilConfigurado] = useState(() => {
    try {
      return Boolean(window.localStorage.getItem('nutriscan_perfil'));
    } catch {
      return false;
    }
  });

  const [perfilGuardado, setPerfilGuardado, , recargarPerfil] = useLocalStorage(
    'perfil',
    PERFIL_PREDETERMINADO
  );
  const [comidasGuardadas, setComidasGuardadas, , recargarComidas] =
    useLocalStorage('comidas', []);

  const perfil = useMemo(() => normalizarPerfil(perfilGuardado), [perfilGuardado]);

  const plan = useMemo(
    () =>
      calcularPlanNutricional({
        ...perfil,
        fechaInicio: new Date(),
      }),
    [perfil]
  );

  const comidas = useMemo(
    () =>
      Array.isArray(comidasGuardadas)
        ? comidasGuardadas.map((comida) => normalizarComida(comida))
        : [],
    [comidasGuardadas]
  );

  const comidasDelDia = useMemo(
    () =>
      comidas.filter(
        (comida) => obtenerFechaLocalISO(new Date(comida.creadoEn)) === fecha
      ),
    [comidas, fecha]
  );

  useEffect(() => {
    if (!aviso) return undefined;

    const temporizador = window.setTimeout(() => setAviso(null), 3500);
    return () => window.clearTimeout(temporizador);
  }, [aviso]);

  // Cada pestaña empieza desde arriba para no heredar el desplazamiento de la
  // vista anterior.
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [vista]);

  const mostrarAviso = (tipo, texto) => setAviso({ tipo, texto });

  const cambiarVista = useCallback((nuevaVista) => {
    // Al tocar la pestaña "Hoy" se vuelve siempre al día actual, incluso si
    // el panel estaba mostrando una fecha histórica.
    if (nuevaVista === 'hoy') setFecha(obtenerFechaLocalISO());

    setVista(nuevaVista);
  }, []);

  const guardarComida = useCallback(
    (comida) => {
      if (!comida) return;

      const esEdicion = comidas.some((item) => item.id === comida.id);

      setComidasGuardadas((anteriores) => {
        const lista = Array.isArray(anteriores)
          ? anteriores.map((item) => normalizarComida(item))
          : [];
        const existente = lista.some((item) => item.id === comida.id);
        let comidaFinal = normalizarComida(comida);

        // Si se registra una comida nueva mientras se consulta otro día, se
        // conserva la hora actual pero se asigna la fecha seleccionada.
        if (!existente && fecha !== obtenerFechaLocalISO()) {
          const diaSeleccionado = fechaDesdeISO(fecha);
          const ahora = new Date();

          if (diaSeleccionado) {
            diaSeleccionado.setHours(
              ahora.getHours(),
              ahora.getMinutes(),
              ahora.getSeconds(),
              0
            );
            comidaFinal = {
              ...comidaFinal,
              creadoEn: diaSeleccionado.toISOString(),
            };
          }
        }

        if (existente) {
          return lista.map((item) =>
            item.id === comidaFinal.id ? comidaFinal : item
          );
        }

        return [...lista, comidaFinal];
      });

      mostrarAviso(
        'exito',
        esEdicion ? 'Comida actualizada correctamente.' : 'Comida guardada correctamente.'
      );
      setVista('hoy');
    },
    [comidas, fecha, setComidasGuardadas]
  );

  const eliminarComida = useCallback(
    (id) => {
      setComidasGuardadas((anteriores) =>
        Array.isArray(anteriores)
          ? anteriores.filter((comida) => comida.id !== id)
          : []
      );
      mostrarAviso('exito', 'Comida eliminada.');
    },
    [setComidasGuardadas]
  );

  const guardarPerfil = useCallback(
    (nuevoPerfil) => {
      setPerfilGuardado(normalizarPerfil(nuevoPerfil));
      setPerfilConfigurado(true);
    },
    [setPerfilGuardado]
  );

  const alImportarRespaldo = useCallback(() => {
    recargarPerfil();
    recargarComidas();
    setFecha(obtenerFechaLocalISO());

    try {
      setPerfilConfigurado(Boolean(window.localStorage.getItem('nutriscan_perfil')));
    } catch {
      setPerfilConfigurado(false);
    }
  }, [recargarPerfil, recargarComidas]);

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/90 pt-[env(safe-area-inset-top)] backdrop-blur">
        <div className="contenedor-app flex min-h-16 items-center gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-marca-600 text-white shadow-sm">
            <Leaf size={22} strokeWidth={2.2} aria-hidden="true" />
          </div>

          <div className="min-w-0">
            <p className="truncate text-lg font-bold tracking-tight text-slate-900">
              NutriScan
            </p>
            <p className="truncate text-xs text-slate-500">Calorías y macros con IA</p>
          </div>

          <span className="ml-auto inline-flex shrink-0 items-center gap-1 rounded-full bg-marca-50 px-2.5 py-1 text-[10px] font-semibold text-marca-700 ring-1 ring-inset ring-marca-200">
            <ShieldCheck size={13} aria-hidden="true" />
            Local
          </span>
        </div>
      </header>

      <main className="contenedor-app pb-32 pt-5">
        {vista === 'hoy' ? (
          <div className="space-y-4">
            {!perfilConfigurado ? (
              <section className="overflow-hidden rounded-3xl bg-slate-900 p-5 text-white shadow-tarjeta">
                <div className="flex items-start gap-3">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-white/10 text-marca-300">
                    <Target size={22} aria-hidden="true" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-marca-300">
                      Primer paso
                    </p>
                    <h2 className="mt-1 text-lg font-bold tracking-tight">
                      Configura tu perfil
                    </h2>
                    <p className="mt-1 text-xs leading-5 text-slate-300">
                      Añade tus datos biométricos, tu peso objetivo y tu actividad
                      diaria para calcular metas reales.
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setVista('perfil')}
                  className="mt-4 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-2xl bg-white px-4 text-sm font-semibold text-slate-900 transition hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-slate-900"
                >
                  <Target size={17} aria-hidden="true" />
                  Configurar mi perfil
                </button>
              </section>
            ) : null}

            <Dashboard
              plan={plan}
              comidas={comidasDelDia}
              fecha={fecha}
              onCambiarFecha={setFecha}
              onGuardarComida={guardarComida}
              onEliminarComida={eliminarComida}
              onAbrirEscaner={() => setVista('escanear')}
            />
          </div>
        ) : null}

        {vista === 'escanear' ? (
          <MealScanner
            fecha={fecha}
            onGuardarComida={guardarComida}
            onIrAPerfil={() => setVista('perfil')}
          />
        ) : null}

        {vista === 'perfil' ? (
          <ProfileSettings
            perfil={perfil}
            onGuardarPerfil={guardarPerfil}
            onRespaldoImportado={alImportarRespaldo}
          />
        ) : null}
      </main>

      <Navbar vista={vista} onCambiarVista={cambiarVista} />

      {aviso ? (
        <div
          aria-live="polite"
          className="pointer-events-none fixed inset-x-0 z-[60] flex justify-center px-4"
          style={{ bottom: 'calc(env(safe-area-inset-bottom, 0px) + 5.5rem)' }}
        >
          <div
            className={`flex w-full max-w-[480px] items-start gap-2 rounded-2xl px-4 py-3 text-sm font-medium shadow-lg ring-1 ring-inset ${
              aviso.tipo === 'error'
                ? 'bg-rose-600 text-white ring-rose-500'
                : 'bg-slate-900 text-white ring-slate-700'
            }`}
          >
            {aviso.tipo === 'error' ? (
              <AlertTriangle size={18} className="mt-0.5 shrink-0" aria-hidden="true" />
            ) : (
              <CheckCircle2 size={18} className="mt-0.5 shrink-0" aria-hidden="true" />
            )}
            <span>{aviso.texto}</span>
          </div>
        </div>
      ) : null}
    </div>
  );
}

export default App;
