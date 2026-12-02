import { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  CalendarDays,
  CheckCircle2,
  Database,
  Plus,
  Save,
  Sparkles,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import FoodDatabaseModal from './FoodDatabaseModal';
import {
  TOMAS_COMIDA,
  calcularValoresIngrediente,
  crearIdComida,
  normalizarListaIngredientes,
  normalizarToma,
  obtenerTomaPorHora,
  sumarIngredientesPlato,
} from '../utils/mealUtils';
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
  favorito: {
    titulo: 'Registrar favorito',
    subtitulo: 'Ajusta la ración o los valores antes de guardar el plato.',
  },
  codigo_barras: {
    titulo: 'Revisar producto',
    subtitulo: 'Ajusta la ración o completa los valores antes de guardarlo.',
  },
  receta_ingrediente: {
    titulo: 'Añadir a la receta',
    subtitulo: 'Ajusta este ingrediente antes de sumarlo a la receta.',
  },
  receta: {
    titulo: 'Revisar receta',
    subtitulo:
      'Edita el nombre, los ingredientes o la ración antes de guardar.',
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
  errorExterno = '',
  onCerrar,
  onGuardar,
  onGuardarFavorito,
}) {
  const [formulario, setFormulario] = useState({
    nombre: '',
    toma: obtenerTomaPorHora(),
    gramos: '',
    calorias: '',
    proteinas: '',
    carbohidratos: '',
    grasas: '',
    nota: '',
    imagen: null,
  });
  const [valoresBase, setValoresBase] = useState({
    gramos: 0,
    calorias: 0,
    proteinas: 0,
    carbohidratos: 0,
    grasas: 0,
  });
  const [factorActivo, setFactorActivo] = useState(1);
  const [baseBloqueada, setBaseBloqueada] = useState(true);
  const [escalarPorFormulario, setEscalarPorFormulario] = useState(false);
  const [error, setError] = useState('');
  const [marcarFavorito, setMarcarFavorito] = useState(false);
  const [ingredientes, setIngredientes] = useState([]);
  const [ingredientesBase, setIngredientesBase] = useState([]);
  const [contextoBD, setContextoBD] = useState(null);
  const nombreRef = useRef(null);

  useEffect(() => {
    if (!abierto) return undefined;

    const listaIngredientes = normalizarListaIngredientes(
      comidaInicial?.ingredientes || []
    );
    const gramosInicial =
      comidaInicial?.gramos !== undefined &&
      comidaInicial?.gramos !== null &&
      aNumero(comidaInicial.gramos) > 0
        ? String(comidaInicial.gramos)
        : '';

    const inicial = {
      nombre: comidaInicial?.nombre || '',
      toma: normalizarToma(
        comidaInicial?.toma,
        comidaInicial?.creadoEn || new Date()
      ),
      gramos: gramosInicial,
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

    const tieneValoresIniciales = [
      inicial.calorias,
      inicial.proteinas,
      inicial.carbohidratos,
      inicial.grasas,
    ].some((valor) => aNumero(valor) > 0);

    setFormulario(inicial);
    setIngredientes(listaIngredientes);
    setIngredientesBase(listaIngredientes);
    setValoresBase({
      gramos: aNumero(inicial.gramos),
      calorias: aNumero(inicial.calorias),
      proteinas: aNumero(inicial.proteinas),
      carbohidratos: aNumero(inicial.carbohidratos),
      grasas: aNumero(inicial.grasas),
    });
    setFactorActivo(tieneValoresIniciales ? 1 : null);
    setBaseBloqueada(tieneValoresIniciales);
    setEscalarPorFormulario(false);
    setError('');
    setMarcarFavorito(false);
    setContextoBD(null);

    const temporizador = window.setTimeout(() => nombreRef.current?.focus(), 100);
    return () => window.clearTimeout(temporizador);
  }, [abierto, comidaInicial, imagenInicial, notaInicial]);

  useEffect(() => {
    if (!abierto) return undefined;

    const overflowOriginal = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const manejarTecla = (evento) => {
      if (evento.key === 'Escape' && !contextoBD) onCerrar?.();
    };

    window.addEventListener('keydown', manejarTecla);

    return () => {
      document.body.style.overflow = overflowOriginal;
      window.removeEventListener('keydown', manejarTecla);
    };
  }, [abierto, contextoBD, onCerrar]);

  if (!abierto) return null;

  const textos = TEXTOS_MODO[modo] || TEXTOS_MODO.nueva;
  const hayCampoLleno = (valor) => String(valor ?? '').trim() !== '';
  const puedeEscalar =
    ingredientesBase.length > 0 && !escalarPorFormulario
      ? formulario.nombre.trim().length > 0 &&
        (aNumero(formulario.calorias) > 0 || ingredientesBase.length > 0)
      : formulario.nombre.trim().length > 0 &&
        hayCampoLleno(formulario.calorias) &&
        aNumero(formulario.calorias) > 0 &&
        hayCampoLleno(formulario.proteinas) &&
        aNumero(formulario.proteinas) >= 0 &&
        hayCampoLleno(formulario.carbohidratos) &&
        aNumero(formulario.carbohidratos) >= 0 &&
        hayCampoLleno(formulario.grasas) &&
        aNumero(formulario.grasas) >= 0;

  const sincronizarTotalesDesdeIngredientes = (nuevaLista, actualizarBase = true) => {
    const totales = sumarIngredientesPlato(nuevaLista);
    setIngredientes(nuevaLista);

    if (actualizarBase) {
      setIngredientesBase(nuevaLista);
      setValoresBase({
        gramos: aNumero(formulario.gramos),
        calorias: totales.calorias,
        proteinas: totales.proteinas,
        carbohidratos: totales.carbohidratos,
        grasas: totales.grasas,
      });
      setFactorActivo(1);
      setEscalarPorFormulario(false);
    }

    setFormulario((anterior) => ({
      ...anterior,
      calorias: String(totales.calorias),
      proteinas: String(totales.proteinas),
      carbohidratos: String(totales.carbohidratos),
      grasas: String(totales.grasas),
    }));
    setBaseBloqueada(totales.calorias > 0);
    setError('');
  };

  const cambiarGramosIngrediente = (idIngrediente, textoGramos) => {
    const gramos = Math.max(0, aNumero(textoGramos));
    const nuevaLista = ingredientes.map((item) =>
      item.id === idIngrediente ? { ...item, gramos } : item
    );
    setFactorActivo(null);
    sincronizarTotalesDesdeIngredientes(nuevaLista, true);
  };

  const eliminarIngrediente = (idIngrediente) => {
    const nuevaLista = ingredientes.filter((item) => item.id !== idIngrediente);
    sincronizarTotalesDesdeIngredientes(nuevaLista, true);
  };

  const actualizarCampo = (campo, valor) => {
    const siguiente = { ...formulario, [campo]: valor };
    setFormulario(siguiente);

    if (
      ['gramos', 'calorias', 'proteinas', 'carbohidratos', 'grasas'].includes(campo)
    ) {
      setFactorActivo(null);
      setBaseBloqueada(false);
      if (ingredientesBase.length > 0 && campo !== 'gramos') {
        setEscalarPorFormulario(true);
      }
      setValoresBase({
        gramos: aNumero(siguiente.gramos),
        calorias: aNumero(siguiente.calorias),
        proteinas: aNumero(siguiente.proteinas),
        carbohidratos: aNumero(siguiente.carbohidratos),
        grasas: aNumero(siguiente.grasas),
      });
    }

    setError('');
  };

  const aplicarFactor = (factor) => {
    if (!puedeEscalar) return;

    const baseActual = baseBloqueada
      ? valoresBase
      : {
          gramos: aNumero(formulario.gramos),
          calorias: aNumero(formulario.calorias),
          proteinas: aNumero(formulario.proteinas),
          carbohidratos: aNumero(formulario.carbohidratos),
          grasas: aNumero(formulario.grasas),
        };

    if (!baseBloqueada) {
      setValoresBase(baseActual);
    }

    setFactorActivo(factor);
    setBaseBloqueada(true);

    if (ingredientesBase.length > 0 && !escalarPorFormulario) {
      const escalados = ingredientesBase.map((item) => {
        const gramosEscalados = Math.max(
          0,
          redondearUnDecimal((item.gramos || 0) * factor)
        );
        if (item.caloriasDirectas !== undefined) {
          return {
            ...item,
            gramos: gramosEscalados,
            caloriasDirectas: Math.max(
              0,
              Math.round((item.caloriasDirectas || 0) * factor)
            ),
            proteinasDirectas: Math.max(
              0,
              redondearUnDecimal((item.proteinasDirectas || 0) * factor)
            ),
            carbohidratosDirectos: Math.max(
              0,
              redondearUnDecimal((item.carbohidratosDirectos || 0) * factor)
            ),
            grasasDirectas: Math.max(
              0,
              redondearUnDecimal((item.grasasDirectas || 0) * factor)
            ),
          };
        }
        return {
          ...item,
          gramos: gramosEscalados,
        };
      });
      const totales = sumarIngredientesPlato(escalados);
      setIngredientes(escalados);
      setFormulario((anterior) => ({
        ...anterior,
        calorias: String(totales.calorias),
        proteinas: String(totales.proteinas),
        carbohidratos: String(totales.carbohidratos),
        grasas: String(totales.grasas),
      }));
      setError('');
      return;
    }

    setFormulario((anterior) => ({
      ...anterior,
      gramos:
        baseActual.gramos > 0
          ? String(redondearUnDecimal(baseActual.gramos * factor))
          : anterior.gramos,
      calorias: String(Math.round(baseActual.calorias * factor)),
      proteinas: String(redondearUnDecimal(baseActual.proteinas * factor)),
      carbohidratos: String(
        redondearUnDecimal(baseActual.carbohidratos * factor)
      ),
      grasas: String(redondearUnDecimal(baseActual.grasas * factor)),
    }));
    setError('');
  };

  const construirDatosComida = () => {
    const nombre = formulario.nombre.trim();
    const calorias = aNumero(formulario.calorias);
    const proteinas = aNumero(formulario.proteinas);
    const carbohidratos = aNumero(formulario.carbohidratos);
    const grasas = aNumero(formulario.grasas);

    if (!nombre) {
      setError('Escribe un nombre para la comida.');
      return null;
    }

    if (calorias <= 0) {
      setError('Introduce unas calorías mayores que cero.');
      return null;
    }

    if ([calorias, proteinas, carbohidratos, grasas].some((valor) => valor < 0)) {
      setError('Los valores nutricionales no pueden ser negativos.');
      return null;
    }

    const resultado = {
      nombre: nombre.slice(0, 160),
      toma: normalizarToma(formulario.toma, comidaInicial?.creadoEn || new Date()),
      calorias: Math.round(calorias),
      proteinas: redondearUnDecimal(proteinas),
      carbohidratos: redondearUnDecimal(carbohidratos),
      grasas: redondearUnDecimal(grasas),
      imagen: formulario.imagen || null,
      nota: formulario.nota.trim().slice(0, 500),
    };

    const gramosManuales = aNumero(formulario.gramos);
    if (gramosManuales > 0) {
      resultado.gramos = redondearUnDecimal(gramosManuales);
    }

    if (ingredientes.length > 0) {
      // Si el producto tenía un único ingrediente cuyos valores por 100 g venían
      // a cero o fueron editados manualmente en el formulario, los sincronizamos
      // para que editar su peso después en una receta mantenga sus macros reales.
      let ingredientesSincronizados = ingredientes;
      if (ingredientes.length === 1) {
        const unico = ingredientes[0];
        const totalesIng = sumarIngredientesPlato([unico]);
        const difiere =
          Math.abs(totalesIng.calorias - resultado.calorias) > 1 ||
          Math.abs(totalesIng.proteinas - resultado.proteinas) > 0.2 ||
          Math.abs(totalesIng.carbohidratos - resultado.carbohidratos) > 0.2 ||
          Math.abs(totalesIng.grasas - resultado.grasas) > 0.2;

        if (difiere) {
          const g = aNumero(unico.gramos);
          if (g > 0) {
            const factor100 = 100 / g;
            ingredientesSincronizados = [
              {
                ...unico,
                calorias_100g: Math.max(0, Math.round(resultado.calorias * factor100)),
                proteinas_100g: Math.max(
                  0,
                  redondearUnDecimal(resultado.proteinas * factor100)
                ),
                carbohidratos_100g: Math.max(
                  0,
                  redondearUnDecimal(resultado.carbohidratos * factor100)
                ),
                grasas_100g: Math.max(
                  0,
                  redondearUnDecimal(resultado.grasas * factor100)
                ),
                estadoMatch: unico.alimentoId ? unico.estadoMatch : 'manual',
              },
            ];
          } else {
            ingredientesSincronizados = [
              {
                ...unico,
                caloriasDirectas: resultado.calorias,
                proteinasDirectas: resultado.proteinas,
                carbohidratosDirectos: resultado.carbohidratos,
                grasasDirectas: resultado.grasas,
                estadoMatch: 'manual',
              },
            ];
          }
        }
      }
      resultado.ingredientes = ingredientesSincronizados;
    }

    if (comidaInicial?.esReceta || modo === 'receta') {
      resultado.esReceta = true;
    }

    return resultado;
  };

  const guardar = (evento) => {
    evento.preventDefault();

    const datos = construirDatosComida();
    if (!datos) return;

    const resultado = onGuardar?.({
      ...datos,
      id: comidaInicial?.id || crearIdComida(),
      creadoEn: comidaInicial?.creadoEn || new Date().toISOString(),
    });

    if (resultado && resultado.ok === false) return;

    if (marcarFavorito && onGuardarFavorito && modo !== 'receta_ingrediente') {
      onGuardarFavorito(datos);
    }
  };

  const seleccionarDesdeBaseDatos = (alimento, accion) => {
    const nuevoIngrediente = alimento.ingrediente
      ? normalizarListaIngredientes([alimento.ingrediente])[0]
      : null;

    if (contextoBD?.modo === 'reemplazar_ingrediente' && nuevoIngrediente) {
      const nuevaLista = ingredientes.map((item) =>
        item.id === contextoBD.ingredienteId
          ? { ...nuevoIngrediente, id: item.id }
          : item
      );
      sincronizarTotalesDesdeIngredientes(nuevaLista, true);
      setContextoBD(null);
      return;
    }

    if (contextoBD?.modo === 'agregar_ingrediente' && nuevoIngrediente) {
      const nuevaLista = [...ingredientes, nuevoIngrediente];
      if (!formulario.nombre.trim()) {
        setFormulario((anterior) => ({
          ...anterior,
          nombre: alimento.nombre.slice(0, 160),
        }));
      }
      sincronizarTotalesDesdeIngredientes(nuevaLista, true);
      setContextoBD(null);
      return;
    }

    const sumar = accion === 'sumar';
    const nombreActual = formulario.nombre.trim();
    const notaActual = formulario.nota.trim();

    const nuevoNombre =
      sumar && nombreActual
        ? `${nombreActual} + ${alimento.nombre}`.slice(0, 160)
        : alimento.nombre.slice(0, 160);
    const nuevasCalorias = sumar
      ? Math.round(aNumero(formulario.calorias) + alimento.calorias)
      : alimento.calorias;
    const nuevasProteinas = sumar
      ? redondearUnDecimal(aNumero(formulario.proteinas) + alimento.proteinas)
      : alimento.proteinas;
    const nuevosCarbohidratos = sumar
      ? redondearUnDecimal(
          aNumero(formulario.carbohidratos) + alimento.carbohidratos
        )
      : alimento.carbohidratos;
    const nuevasGrasas = sumar
      ? redondearUnDecimal(aNumero(formulario.grasas) + alimento.grasas)
      : alimento.grasas;
    const nuevaNota =
      sumar && notaActual
        ? `${notaActual} · ${alimento.nota}`.slice(0, 500)
        : alimento.nota;

    const nuevaListaIngredientes = nuevoIngrediente
      ? sumar
        ? [...ingredientes, nuevoIngrediente]
        : [nuevoIngrediente]
      : ingredientes;

    setIngredientes(nuevaListaIngredientes);
    setIngredientesBase(nuevaListaIngredientes);
    setFormulario((anterior) => ({
      ...anterior,
      nombre: nuevoNombre,
      calorias: String(nuevasCalorias),
      proteinas: String(nuevasProteinas),
      carbohidratos: String(nuevosCarbohidratos),
      grasas: String(nuevasGrasas),
      nota: nuevaNota,
    }));
    setValoresBase({
      gramos: aNumero(alimento.gramos ?? formulario.gramos),
      calorias: nuevasCalorias,
      proteinas: nuevasProteinas,
      carbohidratos: nuevosCarbohidratos,
      grasas: nuevasGrasas,
    });
    setFactorActivo(1);
    setBaseBloqueada(true);
    setEscalarPorFormulario(false);
    setError('');
    setMarcarFavorito(false);
    setContextoBD(null);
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
              {modo === 'revisar'
                ? 'Estimación de IA'
                : modo === 'codigo_barras'
                  ? 'Open Food Facts'
                  : modo === 'receta'
                    ? 'Receta consolidada'
                    : modo === 'receta_ingrediente'
                      ? 'Ingrediente de receta'
                      : 'Registro de comida'}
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

            {error || errorExterno ? (
              <div
                role="alert"
                className="mb-5 flex items-start gap-2 rounded-2xl bg-rose-50 px-3 py-3 text-sm text-rose-700 ring-1 ring-inset ring-rose-200"
              >
                <AlertTriangle size={18} className="mt-0.5 shrink-0" aria-hidden="true" />
                <span>{error || errorExterno}</span>
              </div>
            ) : null}

            <div className="space-y-4">
              <button
                type="button"
                onClick={() => setContextoBD({ modo: 'general' })}
                className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-2xl border border-marca-200 bg-marca-50/80 px-4 py-2.5 text-sm font-semibold text-marca-800 transition hover:bg-marca-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-marca-500"
              >
                <Database size={18} aria-hidden="true" />
                Abrir base de datos
              </button>

              {ingredientes.length > 0 ? (
                <section className="rounded-3xl border border-slate-200/80 bg-slate-50/80 p-3.5 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="text-sm font-bold text-slate-900">
                        Ingredientes ({ingredientes.length})
                      </h3>
                      <p className="text-[11px] text-slate-500">
                        Calculado en cliente con BEDCA / USDA
                      </p>
                    </div>

                    {(() => {
                      const resumen = sumarIngredientesPlato(ingredientes);
                      return resumen.pendientesRevision > 0 ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-1 text-[10px] font-bold text-amber-800">
                          <AlertTriangle size={12} aria-hidden="true" />
                          {resumen.pendientesRevision} sin coincidencia
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-full bg-marca-100 px-2.5 py-1 text-[10px] font-bold text-marca-800">
                          <CheckCircle2 size={12} aria-hidden="true" />
                          Todo en BD
                        </span>
                      );
                    })()}
                  </div>

                  <ul className="space-y-2">
                    {ingredientes.map((ingrediente) => {
                      const vals = calcularValoresIngrediente(ingrediente);
                      const esManualDirecto =
                        ingrediente.estadoMatch === 'manual';
                      const sinCoincidencia =
                        ingrediente.estadoMatch !== 'coincidencia' &&
                        !esManualDirecto;
                      const mostrarGramosEditables =
                        !esManualDirecto ||
                        ingrediente.gramos > 0 ||
                        ingrediente.calorias_100g > 0;

                      return (
                        <li
                          key={ingrediente.id}
                          className={`rounded-2xl border bg-white p-3 ${
                            sinCoincidencia
                              ? 'border-amber-200 ring-1 ring-amber-100'
                              : 'border-slate-200/80'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0 flex-1">
                              <p className="truncate text-xs font-semibold text-slate-900">
                                {ingrediente.nombre}
                              </p>
                              <div className="mt-1 flex flex-wrap items-center gap-1.5">
                                <span
                                  className={`rounded-md px-1.5 py-0.5 text-[10px] font-bold ${
                                    sinCoincidencia
                                      ? 'bg-amber-100 text-amber-800'
                                      : 'bg-slate-100 text-slate-600'
                                  }`}
                                >
                                  {ingrediente.fuente}
                                </span>
                                {!sinCoincidencia &&
                                ingrediente.nombreCatalogo &&
                                ingrediente.nombreCatalogo !== ingrediente.nombre ? (
                                  <span className="truncate text-[10px] text-slate-400">
                                    → {ingrediente.nombreCatalogo}
                                  </span>
                                ) : null}
                              </div>
                            </div>

                            <button
                              type="button"
                              onClick={() => eliminarIngrediente(ingrediente.id)}
                              aria-label={`Eliminar ${ingrediente.nombre}`}
                              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-rose-600 transition hover:bg-rose-50"
                            >
                              <Trash2 size={15} aria-hidden="true" />
                            </button>
                          </div>

                          <div className="mt-2 flex items-center justify-between gap-2">
                            {mostrarGramosEditables ? (
                              <label className="flex items-center gap-1.5 text-xs text-slate-600">
                                <span className="sr-only">
                                  Gramos de {ingrediente.nombre}
                                </span>
                                <input
                                  type="number"
                                  inputMode="decimal"
                                  min="0"
                                  step="1"
                                  value={ingrediente.gramos}
                                  onChange={(evento) =>
                                    cambiarGramosIngrediente(
                                      ingrediente.id,
                                      evento.target.value
                                    )
                                  }
                                  className="min-h-11 w-20 rounded-xl border border-slate-300 bg-white px-2.5 text-sm font-semibold text-slate-900 focus:border-marca-500 focus:outline-none focus:ring-2 focus:ring-marca-200"
                                />
                                <span className="font-medium text-slate-500">
                                  g
                                </span>
                              </label>
                            ) : (
                              <span className="inline-flex min-h-11 items-center rounded-xl bg-slate-100 px-2.5 text-xs font-medium text-slate-600">
                                Entrada manual
                              </span>
                            )}

                            {sinCoincidencia ? (
                              <button
                                type="button"
                                onClick={() =>
                                  setContextoBD({
                                    modo: 'reemplazar_ingrediente',
                                    ingredienteId: ingrediente.id,
                                    consulta: ingrediente.nombre,
                                  })
                                }
                                className="inline-flex min-h-11 items-center gap-1 rounded-xl bg-amber-100 px-3 text-xs font-semibold text-amber-900 transition hover:bg-amber-200"
                              >
                                <Database size={14} aria-hidden="true" />
                                Buscar en BD
                              </button>
                            ) : (
                              <span className="text-right text-[11px] text-slate-500">
                                <strong className="font-semibold text-slate-800">
                                  {vals.calorias} kcal
                                </strong>{' '}
                                · P {vals.proteinas} · C {vals.carbohidratos} · G{' '}
                                {vals.grasas}
                              </span>
                            )}
                          </div>
                        </li>
                      );
                    })}
                  </ul>

                  <button
                    type="button"
                    onClick={() =>
                      setContextoBD({ modo: 'agregar_ingrediente' })
                    }
                    className="inline-flex min-h-11 w-full items-center justify-center gap-1.5 rounded-2xl border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
                  >
                    <Plus size={16} aria-hidden="true" />
                    Añadir ingrediente desde BD
                  </button>
                </section>
              ) : null}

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
                <p className="etiqueta-campo">Toma</p>
                <div
                  role="group"
                  aria-label="Seleccionar toma del día"
                  className="grid grid-cols-4 gap-1.5"
                >
                  {TOMAS_COMIDA.map((tomaOpcion) => {
                    const activa = formulario.toma === tomaOpcion;

                    return (
                      <button
                        key={tomaOpcion}
                        type="button"
                        onClick={() => actualizarCampo('toma', tomaOpcion)}
                        aria-pressed={activa}
                        className={`min-h-11 rounded-xl border px-1.5 text-xs font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-marca-500 ${
                          activa
                            ? 'border-marca-600 bg-marca-600 text-white'
                            : 'border-slate-300 bg-white text-slate-600 hover:bg-slate-50'
                        }`}
                      >
                        {tomaOpcion}
                      </button>
                    );
                  })}
                </div>
              </div>

              {ingredientes.length === 0 ? (
                <div className="grid grid-cols-2 gap-2">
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
                      onChange={(evento) =>
                        actualizarCampo('calorias', evento.target.value)
                      }
                      placeholder="520"
                      className="campo-base"
                    />
                  </div>
                  <div>
                    <label htmlFor="comida-gramos" className="etiqueta-campo">
                      Peso (g) <span className="font-normal text-slate-400">(opcional)</span>
                    </label>
                    <input
                      id="comida-gramos"
                      type="number"
                      inputMode="decimal"
                      min="0"
                      step="1"
                      value={formulario.gramos}
                      onChange={(evento) =>
                        actualizarCampo('gramos', evento.target.value)
                      }
                      placeholder="200"
                      className="campo-base"
                    />
                  </div>
                </div>
              ) : (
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
                    onChange={(evento) =>
                      actualizarCampo('calorias', evento.target.value)
                    }
                    placeholder="520"
                    className="campo-base"
                  />
                </div>
              )}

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
                  <span className="text-xs text-slate-400">
                    {puedeEscalar
                      ? 'Escala todos los valores'
                      : 'Completa los datos para activar'}
                  </span>
                </div>

                <div className="grid grid-cols-5 gap-2">
                  {FACTORES_RACION.map((factor) => (
                    <button
                      key={factor}
                      type="button"
                      onClick={() => aplicarFactor(factor)}
                      disabled={!puedeEscalar}
                      aria-pressed={factorActivo === factor}
                      className={`min-h-11 rounded-xl border px-1 text-xs font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-marca-500 disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-25 ${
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

              {onGuardarFavorito && modo !== 'receta_ingrediente' ? (
                <button
                  type="button"
                  onClick={() => setMarcarFavorito((anterior) => !anterior)}
                  aria-pressed={marcarFavorito}
                  className={`inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-2xl border px-4 py-2.5 text-sm font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                    marcarFavorito
                      ? 'border-amber-300 bg-amber-50 text-amber-800'
                      : 'border-amber-200 bg-white text-amber-700 hover:bg-amber-50'
                  }`}
                >
                  <Star
                    size={18}
                    className={marcarFavorito ? 'fill-amber-500 text-amber-500' : ''}
                    aria-hidden="true"
                  />
                  {marcarFavorito
                    ? 'Se añadirá a favoritos al guardar'
                    : 'Añadir plato a favoritos'}
                </button>
              ) : null}
            </div>
          </div>

          <footer className="grid grid-cols-2 gap-2 border-t border-slate-200 bg-white px-4 py-3 pb-safe">
            <button type="button" onClick={onCerrar} className="boton-secundario">
              Cancelar
            </button>
            <button type="submit" className="boton-primario">
              <Save size={18} aria-hidden="true" />
              {modo === 'receta_ingrediente'
                ? 'Añadir a la receta'
                : modo === 'receta'
                  ? 'Guardar receta'
                  : 'Guardar comida'}
            </button>
          </footer>
        </form>
      </div>

      <FoodDatabaseModal
        abierto={Boolean(contextoBD)}
        tieneComidaActual={aNumero(formulario.calorias) > 0}
        consultaInicial={contextoBD?.consulta || ''}
        modoSeleccionDirecta={
          contextoBD?.modo === 'agregar_ingrediente' ||
          contextoBD?.modo === 'reemplazar_ingrediente'
        }
        textoAccionDirecta={
          contextoBD?.modo === 'reemplazar_ingrediente'
            ? 'Asignar alimento'
            : 'Añadir ingrediente'
        }
        onCerrar={() => setContextoBD(null)}
        onSeleccionar={seleccionarDesdeBaseDatos}
      />
    </div>
  );
}

export default MealEditorModal;
