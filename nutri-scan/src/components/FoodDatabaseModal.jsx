import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Check,
  Database,
  Plus,
  Scale,
  Search,
  X,
} from 'lucide-react';
import {
  ALIMENTOS_BASE,
  CATEGORIAS_ALIMENTOS,
  buscarAlimentos,
} from '../data/foodDatabase';
import { calcularNutrientesPorGramos } from '../utils/mealUtils';

const MULTIPLICADORES_TAMANO = [
  { factor: 0.5, etiqueta: '0.5x', descripcion: 'Muy pequeño' },
  { factor: 0.75, etiqueta: '0.75x', descripcion: 'Pequeño' },
  { factor: 1, etiqueta: '1x', descripcion: 'Mediano' },
  { factor: 1.25, etiqueta: '1.25x', descripcion: 'Grande' },
  { factor: 1.5, etiqueta: '1.5x', descripcion: 'Muy grande' },
  { factor: 2, etiqueta: '2x', descripcion: 'Doble' },
];

function formatearNumero(valor) {
  const numero = Number(valor);
  if (!Number.isFinite(numero)) return '0';

  return new Intl.NumberFormat('es-ES', {
    maximumFractionDigits: 1,
  }).format(numero);
}

function FoodDatabaseModal({
  abierto,
  tieneComidaActual = false,
  consultaInicial = '',
  modoSeleccionDirecta = false,
  textoAccionDirecta = 'Añadir ingrediente',
  onCerrar,
  onSeleccionar,
}) {
  const [consulta, setConsulta] = useState('');
  const [categoria, setCategoria] = useState('todas');
  const [alimentoActivo, setAlimentoActivo] = useState(null);
  const [modoCantidad, setModoCantidad] = useState('tamano');
  const [multiplicador, setMultiplicador] = useState(1);
  const [gramosTexto, setGramosTexto] = useState('100');
  const buscadorRef = useRef(null);

  useEffect(() => {
    if (!abierto) return undefined;

    setConsulta(consultaInicial || '');
    setCategoria('todas');
    setAlimentoActivo(null);
    setModoCantidad('tamano');
    setMultiplicador(1);
    setGramosTexto('100');

    const temporizador = window.setTimeout(
      () => buscadorRef.current?.focus(),
      100
    );

    const manejarTecla = (evento) => {
      if (evento.key === 'Escape') {
        evento.stopPropagation();
        onCerrar?.();
      }
    };

    window.addEventListener('keydown', manejarTecla, true);

    return () => {
      window.clearTimeout(temporizador);
      window.removeEventListener('keydown', manejarTecla, true);
    };
  }, [abierto, consultaInicial, onCerrar]);

  const resultados = useMemo(
    () => buscarAlimentos(consulta, categoria),
    [consulta, categoria]
  );

  if (!abierto) return null;

  const elegirAlimento = (alimento) => {
    setAlimentoActivo(alimento);
    setModoCantidad('tamano');
    setMultiplicador(1);
    setGramosTexto(String(alimento.pesoMedioG));
  };

  const gramosCalculados = alimentoActivo
    ? modoCantidad === 'gramos'
      ? Math.max(0, Number(String(gramosTexto).replace(',', '.')) || 0)
      : Math.round(alimentoActivo.pesoMedioG * multiplicador * 10) / 10
    : 0;

  const nutrientes = alimentoActivo
    ? calcularNutrientesPorGramos(alimentoActivo, gramosCalculados)
    : { gramos: 0, calorias: 0, proteinas: 0, carbohidratos: 0, grasas: 0 };

  const aplicarAlimento = (accion) => {
    if (!alimentoActivo || nutrientes.gramos <= 0) return;

    const etiquetaPeso = `${formatearNumero(nutrientes.gramos)} g`;
    const nombreConPeso = `${alimentoActivo.nombre} (${etiquetaPeso})`;
    const notaReferencia =
      modoCantidad === 'tamano'
        ? `${alimentoActivo.unidadLabel} × ${multiplicador} (${etiquetaPeso})`
        : `${etiquetaPeso} exactos`;

    onSeleccionar?.(
      {
        nombre: nombreConPeso,
        calorias: nutrientes.calorias,
        proteinas: nutrientes.proteinas,
        carbohidratos: nutrientes.carbohidratos,
        grasas: nutrientes.grasas,
        nota: notaReferencia,
        ingrediente: {
          alimentoId: alimentoActivo.id,
          nombre: alimentoActivo.nombre,
          nombreCatalogo: alimentoActivo.nombre,
          fuente: alimentoActivo.fuente || 'BEDCA',
          gramos: nutrientes.gramos,
          calorias_100g: alimentoActivo.calorias_100g ?? alimentoActivo.calorias100g,
          proteinas_100g: alimentoActivo.proteinas_100g ?? alimentoActivo.proteinas100g,
          carbohidratos_100g:
            alimentoActivo.carbohidratos_100g ?? alimentoActivo.carbohidratos100g,
          grasas_100g: alimentoActivo.grasas_100g ?? alimentoActivo.grasas100g,
          estadoMatch: 'coincidencia',
          notas: notaReferencia,
        },
      },
      accion
    );
  };

  return (
    <div
      className="fixed inset-0 z-[55] flex items-end justify-center bg-slate-900/55 p-0 backdrop-blur-sm sm:items-center sm:p-4"
      onClick={(evento) => {
        if (evento.target === evento.currentTarget) onCerrar?.();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="base-datos-titulo"
        className="flex max-h-[92dvh] w-full max-w-[480px] flex-col overflow-hidden rounded-t-3xl bg-white shadow-2xl sm:rounded-3xl"
        onClick={(evento) => evento.stopPropagation()}
      >
        <header className="flex items-start gap-3 border-b border-slate-200 px-5 py-4">
          {alimentoActivo ? (
            <button
              type="button"
              onClick={() => setAlimentoActivo(null)}
              aria-label="Volver al buscador de alimentos"
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-slate-100 text-slate-700 transition hover:bg-slate-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-marca-500"
            >
              <ArrowLeft size={20} aria-hidden="true" />
            </button>
          ) : (
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-marca-50 text-marca-600">
              <Database size={21} aria-hidden="true" />
            </div>
          )}

          <div className="min-w-0 flex-1">
            <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-marca-600">
              Base de datos ({ALIMENTOS_BASE.length} alimentos)
            </p>
            <h2
              id="base-datos-titulo"
              className="mt-0.5 truncate text-lg font-bold tracking-tight text-slate-900"
            >
              {alimentoActivo ? alimentoActivo.nombre : 'Buscar alimento'}
            </h2>
            <p className="mt-0.5 text-xs leading-5 text-slate-500">
              {alimentoActivo
                ? `Referencia por 100 g: ${alimentoActivo.calorias100g} kcal`
                : 'Elige tamaño medio con multiplicador o gramaje exacto.'}
            </p>
          </div>

          <button
            type="button"
            onClick={onCerrar}
            aria-label="Cerrar base de datos"
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl text-slate-500 transition hover:bg-slate-100 hover:text-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-marca-500"
          >
            <X size={20} aria-hidden="true" />
          </button>
        </header>

        {!alimentoActivo ? (
          <div className="flex min-h-0 flex-1 flex-col">
            <div className="border-b border-slate-100 px-5 pb-3 pt-4">
              <div className="relative">
                <Search
                  size={18}
                  className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
                  aria-hidden="true"
                />
                <input
                  ref={buscadorRef}
                  type="search"
                  value={consulta}
                  onChange={(evento) => setConsulta(evento.target.value)}
                  placeholder="Ej. banana, aguacate, pollo, huevo…"
                  aria-label="Buscar alimento en la base de datos"
                  className="campo-base pl-10"
                />
              </div>

              <div className="scrollbar-oculta mt-3 flex gap-2 overflow-x-auto pb-1">
                {CATEGORIAS_ALIMENTOS.map((cat) => {
                  const activa = categoria === cat.id;

                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => setCategoria(cat.id)}
                      aria-pressed={activa}
                      className={`min-h-11 shrink-0 rounded-2xl border px-3.5 text-xs font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-marca-500 ${
                        activa
                          ? 'border-marca-600 bg-marca-600 text-white'
                          : 'border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100'
                      }`}
                    >
                      {cat.etiqueta}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4">
              {resultados.length === 0 ? (
                <div className="rounded-3xl border border-dashed border-slate-200 bg-slate-50 px-5 py-8 text-center">
                  <p className="text-sm font-semibold text-slate-800">
                    No encontramos "{consulta}"
                  </p>
                  <p className="mt-1 text-xs leading-5 text-slate-500">
                    Prueba con otro nombre (sin marca) o cierra esta ventana para
                    introducir los valores manualmente.
                  </p>
                </div>
              ) : (
                <ul className="space-y-2.5">
                  {resultados.map((alimento) => {
                    const porUnidad = calcularNutrientesPorGramos(
                      alimento,
                      alimento.pesoMedioG
                    );

                    return (
                      <li key={alimento.id}>
                        <button
                          type="button"
                          onClick={() => elegirAlimento(alimento)}
                          className="flex min-h-14 w-full items-center justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white px-4 py-3 text-left transition hover:border-marca-300 hover:bg-marca-50/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-marca-500"
                        >
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-2">
                              <p className="truncate text-sm font-semibold text-slate-900">
                                {alimento.nombre}
                              </p>
                              {alimento.fuente ? (
                                <span className="shrink-0 rounded-md bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold text-slate-500">
                                  {alimento.fuente}
                                </span>
                              ) : null}
                            </div>
                            <p className="mt-0.5 text-xs text-slate-500">
                              {alimento.unidadLabel} ({alimento.pesoMedioG} g) ·{' '}
                              <span className="font-medium text-slate-700">
                                {porUnidad.calorias} kcal
                              </span>
                            </p>
                            <p className="mt-1 text-[11px] text-slate-400">
                              100 g: {alimento.calorias100g} kcal · P{' '}
                              {formatearNumero(alimento.proteinas100g)}g · C{' '}
                              {formatearNumero(alimento.carbohidratos100g)}g · G{' '}
                              {formatearNumero(alimento.grasas100g)}g
                            </p>
                          </div>

                          <span className="inline-flex h-9 shrink-0 items-center rounded-xl bg-slate-100 px-2.5 text-xs font-semibold text-slate-700">
                            Elegir
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          </div>
        ) : (
          <div className="flex min-h-0 flex-1 flex-col">
            <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-5 py-5">
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setModoCantidad('tamano');
                  }}
                  aria-pressed={modoCantidad === 'tamano'}
                  className={`inline-flex min-h-11 items-center justify-center gap-1.5 rounded-2xl border px-3 text-xs font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-marca-500 ${
                    modoCantidad === 'tamano'
                      ? 'border-marca-600 bg-marca-600 text-white'
                      : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <Scale size={16} aria-hidden="true" />
                  Por tamaño
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setGramosTexto(String(gramosCalculados || alimentoActivo.pesoMedioG));
                    setModoCantidad('gramos');
                  }}
                  aria-pressed={modoCantidad === 'gramos'}
                  className={`inline-flex min-h-11 items-center justify-center gap-1.5 rounded-2xl border px-3 text-xs font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-marca-500 ${
                    modoCantidad === 'gramos'
                      ? 'border-marca-600 bg-marca-600 text-white'
                      : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  Gramaje exacto (g)
                </button>
              </div>

              {modoCantidad === 'tamano' ? (
                <div>
                  <div className="mb-2 flex items-center justify-between gap-2">
                    <span className="text-sm font-medium text-slate-700">
                      Tamaño respecto a la media
                    </span>
                    <span className="text-xs font-semibold text-marca-700">
                      {alimentoActivo.unidadLabel} ({alimentoActivo.pesoMedioG} g)
                    </span>
                  </div>

                  <div className="grid grid-cols-3 gap-2">
                    {MULTIPLICADORES_TAMANO.map(({ factor, etiqueta, descripcion }) => {
                      const activo = multiplicador === factor;
                      const gramosOpcion = Math.round(alimentoActivo.pesoMedioG * factor);

                      return (
                        <button
                          key={factor}
                          type="button"
                          onClick={() => setMultiplicador(factor)}
                          aria-pressed={activo}
                          className={`flex min-h-14 flex-col items-center justify-center rounded-2xl border px-2 py-2 text-center transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-marca-500 ${
                            activo
                              ? 'border-marca-600 bg-marca-600 text-white shadow-sm'
                              : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                          }`}
                        >
                          <span className="text-sm font-bold leading-4">
                            {etiqueta}
                          </span>
                          <span
                            className={`mt-0.5 text-[10px] leading-3 ${
                              activo ? 'text-marca-100' : 'text-slate-500'
                            }`}
                          >
                            {descripcion} · {gramosOpcion} g
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              ) : (
                <div>
                  <label htmlFor="alimento-gramos" className="etiqueta-campo">
                    Peso exacto (gramos o ml)
                  </label>
                  <input
                    id="alimento-gramos"
                    type="number"
                    inputMode="decimal"
                    min="1"
                    max="5000"
                    step="1"
                    value={gramosTexto}
                    onChange={(evento) => setGramosTexto(evento.target.value)}
                    placeholder={String(alimentoActivo.pesoMedioG)}
                    className="campo-base"
                  />
                  <p className="mt-1.5 text-[11px] text-slate-400">
                    Como referencia, {alimentoActivo.unidadLabel} equivale a unos{' '}
                    {alimentoActivo.pesoMedioG} g.
                  </p>
                </div>
              )}

              <section className="rounded-3xl bg-slate-50 p-4 ring-1 ring-inset ring-slate-200/80">
                <div className="flex items-baseline justify-between gap-2">
                  <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                    Total para {formatearNumero(nutrientes.gramos)} g
                  </span>
                  <span className="text-2xl font-bold text-slate-900">
                    {nutrientes.calorias}{' '}
                    <span className="text-xs font-medium text-slate-500">kcal</span>
                  </span>
                </div>

                <div className="mt-3 grid grid-cols-3 gap-2 text-center">
                  <div className="rounded-2xl bg-white p-2.5 ring-1 ring-inset ring-slate-200/70">
                    <p className="text-[10px] font-bold uppercase text-emerald-700">
                      Proteínas
                    </p>
                    <p className="mt-0.5 text-sm font-bold text-slate-900">
                      {formatearNumero(nutrientes.proteinas)} g
                    </p>
                  </div>
                  <div className="rounded-2xl bg-white p-2.5 ring-1 ring-inset ring-slate-200/70">
                    <p className="text-[10px] font-bold uppercase text-sky-700">
                      Carbos
                    </p>
                    <p className="mt-0.5 text-sm font-bold text-slate-900">
                      {formatearNumero(nutrientes.carbohidratos)} g
                    </p>
                  </div>
                  <div className="rounded-2xl bg-white p-2.5 ring-1 ring-inset ring-slate-200/70">
                    <p className="text-[10px] font-bold uppercase text-amber-700">
                      Grasas
                    </p>
                    <p className="mt-0.5 text-sm font-bold text-slate-900">
                      {formatearNumero(nutrientes.grasas)} g
                    </p>
                  </div>
                </div>
              </section>
            </div>

            <footer className="border-t border-slate-200 bg-white px-4 py-3 pb-safe">
              {modoSeleccionDirecta ? (
                <button
                  type="button"
                  onClick={() => aplicarAlimento('ingrediente')}
                  disabled={nutrientes.gramos <= 0}
                  className="boton-primario"
                >
                  <Check size={18} aria-hidden="true" />
                  {textoAccionDirecta}
                </button>
              ) : tieneComidaActual ? (
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => aplicarAlimento('reemplazar')}
                    disabled={nutrientes.gramos <= 0}
                    className="boton-secundario"
                  >
                    Reemplazar
                  </button>
                  <button
                    type="button"
                    onClick={() => aplicarAlimento('sumar')}
                    disabled={nutrientes.gramos <= 0}
                    className="boton-primario"
                  >
                    <Plus size={18} aria-hidden="true" />
                    Sumar al plato
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => aplicarAlimento('reemplazar')}
                  disabled={nutrientes.gramos <= 0}
                  className="boton-primario"
                >
                  <Check size={18} aria-hidden="true" />
                  Seleccionar alimento
                </button>
              )}
            </footer>
          </div>
        )}
      </div>
    </div>
  );
}

export default FoodDatabaseModal;
