import { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  CalendarDays,
  Save,
  Sparkles,
  X,
} from 'lucide-react';
import { crearIdComida } from '../utils/mealUtils';
import { etiquetaFecha } from '../utils/dateUtils';

const FACTORES_RACION = [0.5, 0.75, 1, 1.25, 1.5];

const TEXTOS_MODO = {
  nueva: {
    titulo: 'Nueva comida',
    subtitulo: 'Introduce los datos de la comida manualmente.',
  },
  editar: {
    titulo: 'Editar comida',
    subtitulo: 'Actualiza los valores y guarda los cambios.',
  },
  revisar: {
    titulo: 'Revisar comida',
    subtitulo: 'Ajusta la estimación de la IA antes de guardarla.',
  },
};

const ETIQUETAS_CONFIANZA = {
  high: 'Confianza alta',
  medium: 'Confianza media',
  low: 'Confianza baja',
};

function aNumero(valor) {
  const numero = Number(String(valor ?? '').replace(',', '.'));
  return Number.isFinite(numero) ? numero : 0;
}

function redondearUnDecimal(valor) {
  return Math.round(valor * 10) / 10;
}

function MealEditorModal({
  abierto,
  modo = 'nueva',
  comidaInicial = null,
  imagenInicial = null,
  notaInicial = '',
  confianza = null,
  fecha = '',
  onCerrar,
  onGuardar,
}) {
  const [formulario, setFormulario] = useState({
    nombre: '',
    calorias: '',
    proteinas: '',
    carbohidratos: '',
    grasas: '',
    nota: '',
    imagen: null,
  });
  const [valoresBase, setValoresBase] = useState({
    calorias: 0,
    proteinas: 0,
    carbohidratos: 0,
    grasas: 0,
  });
  const [factorActivo, setFactorActivo] = useState(1);
  const [baseBloqueada, setBaseBloqueada] = useState(true);
  const [error, setError] = useState('');
  const nombreRef = useRef(null);

  useEffect(() => {
    if (!abierto) return undefined;

    const inicial = {
      nombre: comidaInicial?.nombre || '',
      calorias:
        comidaInicial?.calorias !== undefined && comidaInicial?.calorias !== null
          ? String(comidaInicial.calorias)
          : '',
      proteinas:
        comidaInicial?.proteinas !== undefined && comidaInicial?.proteinas !== null
          ? String(comidaInicial.proteinas)
          : '',
      carbohidratos:
        comidaInicial?.carbohidratos !== undefined &&
        comidaInicial?.carbohidratos !== null
          ? String(comidaInicial.carbohidratos)
          : '',
      grasas:
        comidaInicial?.grasas !== undefined && comidaInicial?.grasas !== null
          ? String(comidaInicial.grasas)
          : '',
      nota: comidaInicial?.nota || notaInicial || '',
      imagen: comidaInicial?.imagen || imagenInicial || null,
    };

    setFormulario(inicial);
    setValoresBase({
      calorias: aNumero(inicial.calorias),
      proteinas: aNumero(inicial.proteinas),
      carbohidratos: aNumero(inicial.carbohidratos),
      grasas: aNumero(inicial.grasas),
    });
    setFactorActivo(1);
    setBaseBloqueada(
      [inicial.calorias, inicial.proteinas, inicial.carbohidratos, inicial.grasas].some(
        (valor) => aNumero(valor) > 0
      )
    );
    setError('');

    const temporizador = window.setTimeout(() => nombreRef.current?.focus(), 100);
    return () => window.clearTimeout(temporizador);
  }, [abierto, comidaInicial, imagenInicial, notaInicial]);

  useEffect(() => {
    if (!abierto) return undefined;

    const overflowOriginal = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const manejarTecla = (evento) => {
      if (evento.key === 'Escape') onCerrar?.();
    };

    window.addEventListener('keydown', manejarTecla);

    return () => {
      document.body.style.overflow = overflowOriginal;
      window.removeEventListener('keydown', manejarTecla);
    };
  }, [abierto, onCerrar]);

  if (!abierto) return null;

  const textos = TEXTOS_MODO[modo] || TEXTOS_MODO.nueva;
  const puedeEscalar =
    valoresBase.calorias > 0 ||
    valoresBase.proteinas > 0 ||
    valoresBase.carbohidratos > 0 ||
    valoresBase.grasas > 0;

  const actualizarCampo = (campo, valor) => {
    const siguiente = { ...formulario, [campo]: valor };
    setFormulario(siguiente);

    if (['calorias', 'proteinas', 'carbohidratos', 'grasas'].includes(campo)) {
      setFactorActivo(null);

      // En una comida manual, los valores escritos pasan a ser la base de la
      // escala hasta que se pulse un factor de ración.
      if (!baseBloqueada) {
        setValoresBase({
          calorias: aNumero(siguiente.calorias),
          proteinas: aNumero(siguiente.proteinas),
          carbohidratos: aNumero(siguiente.carbohidratos),
          grasas: aNumero(siguiente.grasas),
        });
      }
    }

    setError('');
  };

  const aplicarFactor = (factor) => {
    setFactorActivo(factor);
    setBaseBloqueada(true);
    setFormulario((anterior) => ({
      ...anterior,
      calorias: String(Math.round(valoresBase.calorias * factor)),
      proteinas: String(redondearUnDecimal(valoresBase.proteinas * factor)),
      carbohidratos: String(
        redondearUnDecimal(valoresBase.carbohidratos * factor)
      ),
      grasas: String(redondearUnDecimal(valoresBase.grasas * factor)),
    }));
    setError('');
  };

  const guardar = (evento) => {
    evento.preventDefault();

    const nombre = formulario.nombre.trim();
    const calorias = aNumero(formulario.calorias);
    const proteinas = aNumero(formulario.proteinas);
    const carbohidratos = aNumero(formulario.carbohidratos);
    const grasas = aNumero(formulario.grasas);

    if (!nombre) {
      setError('Escribe un nombre para la comida.');
      return;
    }

    if (calorias <= 0) {
      setError('Introduce unas calorías mayores que cero.');
      return;
    }

    if ([calorias, proteinas, carbohidratos, grasas].some((valor) => valor < 0)) {
      setError('Los valores nutricionales no pueden ser negativos.');
      return;
    }

    onGuardar?.({
      id: comidaInicial?.id || crearIdComida(),
      nombre: nombre.slice(0, 160),
      calorias: Math.round(calorias),
      proteinas: redondearUnDecimal(proteinas),
      carbohidratos: redondearUnDecimal(carbohidratos),
      grasas: redondearUnDecimal(grasas),
      imagen: formulario.imagen || null,
      nota: formulario.nota.trim().slice(0, 500),
      creadoEn: comidaInicial?.creadoEn || new Date().toISOString(),
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/50 p-0 backdrop-blur-sm sm:items-center sm:p-4"
      onClick={(evento) => {
        if (evento.target === evento.currentTarget) onCerrar?.();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="meal-editor-title"
        className="flex max-h-[92dvh] w-full max-w-[480px] flex-col overflow-hidden rounded-t-3xl bg-white shadow-2xl sm:rounded-3xl"
        onClick={(evento) => evento.stopPropagation()}
      >
        <header className="flex items-start gap-3 border-b border-slate-200 px-5 py-4">
          <div className="min-w-0 flex-1">
            <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-marca-600">
              {modo === 'revisar' ? 'Estimación de IA' : 'Registro de comida'}
            </p>
            <h2
              id="meal-editor-title"
              className="mt-1 text-lg font-bold tracking-tight text-slate-900"
            >
              {textos.titulo}
            </h2>
            <p className="mt-1 text-xs leading-5 text-slate-500">
              {textos.subtitulo}
            </p>
          </div>

          <button
            type="button"
            onClick={onCerrar}
            aria-label="Cerrar"
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl text-slate-500 transition hover:bg-slate-100 hover:text-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-marca-500"
          >
            <X size={20} aria-hidden="true" />
          </button>
        </header>

        <form onSubmit={guardar} className="flex min-h-0 flex-1 flex-col">
          <div className="min-h-0 flex-1 overflow-y-auto px-5 py-5">
            {fecha ? (
              <div className="mb-4 flex items-center gap-2 rounded-2xl bg-slate-50 px-3 py-2.5 text-xs text-slate-600">
                <CalendarDays size={16} className="shrink-0 text-slate-400" aria-hidden="true" />
                <span>
                  Se guardará en <strong className="font-semibold">{etiquetaFecha(fecha)}</strong>
                </span>
              </div>
            ) : null}

            {formulario.imagen ? (
              <div className="relative mb-5 overflow-hidden rounded-2xl bg-slate-100">
                <img
                  src={formulario.imagen}
                  alt="Vista previa de la comida"
                  className="h-44 w-full object-cover"
                />
                <button
                  type="button"
                  onClick={() => actualizarCampo('imagen', null)}
                  aria-label="Quitar foto de la comida"
                  className="absolute right-2 top-2 flex h-11 w-11 items-center justify-center rounded-2xl bg-slate-900/70 text-white backdrop-blur transition hover:bg-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
                >
                  <X size={18} aria-hidden="true" />
                </button>
              </div>
            ) : null}

            {confianza && ETIQUETAS_CONFIANZA[confianza] ? (
              <div className="mb-5 flex items-center gap-2 rounded-2xl bg-marca-50 px-3 py-2.5 text-xs font-medium text-marca-700 ring-1 ring-inset ring-marca-200">
                <Sparkles size={16} className="shrink-0" aria-hidden="true" />
                <span>{ETIQUETAS_CONFIANZA[confianza]}</span>
              </div>
            ) : null}

            {error ? (
              <div
                role="alert"
                className="mb-5 flex items-start gap-2 rounded-2xl bg-rose-50 px-3 py-3 text-sm text-rose-700 ring-1 ring-inset ring-rose-200"
              >
                <AlertTriangle size={18} className="mt-0.5 shrink-0" aria-hidden="true" />
                <span>{error}</span>
              </div>
            ) : null}

            <div className="space-y-4">
              <div>
                <label htmlFor="comida-nombre" className="etiqueta-campo">
                  Nombre de la comida
                </label>
                <input
                  ref={nombreRef}
                  id="comida-nombre"
                  type="text"
                  value={formulario.nombre}
                  onChange={(evento) => actualizarCampo('nombre', evento.target.value)}
                  maxLength={160}
                  placeholder="Ej. Pechuga con arroz y brócoli"
                  className="campo-base"
                  autoComplete="off"
                />
              </div>

              <div>
                <label htmlFor="comida-calorias" className="etiqueta-campo">
                  Calorías (kcal)
                </label>
                <input
                  id="comida-calorias"
                  type="number"
                  inputMode="decimal"
                  min="0"
                  step="1"
                  value={formulario.calorias}
                  onChange={(evento) => actualizarCampo('calorias', evento.target.value)}
                  placeholder="520"
                  className="campo-base"
                />
              </div>

              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label htmlFor="comida-proteinas" className="etiqueta-campo">
                    Proteínas
                  </label>
                  <input
                    id="comida-proteinas"
                    type="number"
                    inputMode="decimal"
                    min="0"
                    step="0.1"
                    value={formulario.proteinas}
                    onChange={(evento) =>
                      actualizarCampo('proteinas', evento.target.value)
                    }
                    placeholder="48"
                    className="campo-base px-3"
                  />
                </div>

                <div>
                  <label htmlFor="comida-carbohidratos" className="etiqueta-campo">
                    Carbos
                  </label>
                  <input
                    id="comida-carbohidratos"
                    type="number"
                    inputMode="decimal"
                    min="0"
                    step="0.1"
                    value={formulario.carbohidratos}
                    onChange={(evento) =>
                      actualizarCampo('carbohidratos', evento.target.value)
                    }
                    placeholder="55"
                    className="campo-base px-3"
                  />
                </div>

                <div>
                  <label htmlFor="comida-grasas" className="etiqueta-campo">
                    Grasas
                  </label>
                  <input
                    id="comida-grasas"
                    type="number"
                    inputMode="decimal"
                    min="0"
                    step="0.1"
                    value={formulario.grasas}
                    onChange={(evento) => actualizarCampo('grasas', evento.target.value)}
                    placeholder="12"
                    className="campo-base px-3"
                  />
                </div>
              </div>

              <div>
                <div className="mb-2 flex items-center justify-between gap-2">
                  <span className="text-sm font-medium text-slate-700">
                    Ajustar ración
                  </span>
                  <span className="text-xs text-slate-400">Escala todos los valores</span>
                </div>

                <div className="grid grid-cols-5 gap-2">
                  {FACTORES_RACION.map((factor) => (
                    <button
                      key={factor}
                      type="button"
                      onClick={() => aplicarFactor(factor)}
                      disabled={!puedeEscalar}
                      aria-pressed={factorActivo === factor}
                      className={`min-h-11 rounded-xl border px-1 text-xs font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-marca-500 disabled:cursor-not-allowed disabled:opacity-40 ${
                        factorActivo === factor
                          ? 'border-marca-600 bg-marca-600 text-white'
                          : 'border-slate-300 bg-white text-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      {factor}x
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label htmlFor="comida-nota" className="etiqueta-campo">
                  Nota (opcional)
                </label>
                <textarea
                  id="comida-nota"
                  value={formulario.nota}
                  onChange={(evento) => actualizarCampo('nota', evento.target.value)}
                  maxLength={500}
                  rows={3}
                  placeholder="Ej. Preparado con 15 g de aceite de oliva"
                  className="campo-base min-h-24 resize-none py-3"
                />
              </div>
            </div>
          </div>

          <footer className="grid grid-cols-2 gap-2 border-t border-slate-200 bg-white px-4 py-3 pb-safe">
            <button type="button" onClick={onCerrar} className="boton-secundario">
              Cancelar
            </button>
            <button type="submit" className="boton-primario">
              <Save size={18} aria-hidden="true" />
              Guardar comida
            </button>
          </footer>
        </form>
      </div>
    </div>
  );
}

export default MealEditorModal;
