import { Suspense, lazy, useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Camera,
  ChefHat,
  ImagePlus,
  KeyRound,
  Loader2,
  PencilLine,
  Plus,
  RefreshCw,
  ScanBarcode,
  ScanLine,
  ShieldCheck,
  Sparkles,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import MealEditorModal from './MealEditorModal';
import FavoritesModal from './FavoritesModal';

const BarcodeScanner = lazy(() => import('./BarcodeScanner'));
import { useLocalStorage } from '../hooks/useLocalStorage';
import {
  comprimirImagen,
  crearMiniaturaDataUrl,
  formatearTamanio,
} from '../utils/imageCompressor';
import {
  PROVEEDORES_IA,
  analizarComida,
  obtenerConfiguracionIA,
  precargarModelosGratisVision,
} from '../services/aiVisionService';
import { etiquetaFecha } from '../utils/dateUtils';
import {
  TOMAS_COMIDA,
  actualizarPesoElementoReceta,
  calcularTotalesComidas,
  consolidarReceta,
  crearIdComida,
  obtenerGramosElementoReceta,
  obtenerTomaPorHora,
} from '../utils/mealUtils';

function ItemRecetaEditable({ elemento, onCambiarPeso, onEditar, onEliminar }) {
  const gramosActuales = obtenerGramosElementoReceta(elemento);
  const [textoPeso, setTextoPeso] = useState(() =>
    gramosActuales !== null ? String(gramosActuales) : ''
  );

  useEffect(() => {
    if (gramosActuales === null) return;
    setTextoPeso((anterior) => {
      const numAnterior = Number(String(anterior).replace(',', '.'));
      if (anterior !== '' && Number.isFinite(numAnterior) && numAnterior === gramosActuales) {
        return anterior;
      }
      return String(gramosActuales);
    });
  }, [gramosActuales]);

  return (
    <li className="rounded-2xl bg-white p-2.5 ring-1 ring-inset ring-slate-200">
      <div className="flex items-start justify-between gap-2">
        <div className="flex min-w-0 flex-1 items-center gap-2.5">
          {elemento.imagen ? (
            <img
              src={elemento.imagen}
              alt={`Miniatura de ${elemento.nombre}`}
              className="h-10 w-10 shrink-0 rounded-xl object-cover"
            />
          ) : null}
          <div className="min-w-0 flex-1">
            <p className="truncate text-xs font-semibold text-slate-900">
              {elemento.nombre}
            </p>
            <p className="text-[11px] text-slate-500">
              <strong className="font-semibold text-slate-700">
                {elemento.calorias} kcal
              </strong>{' '}
              · P {elemento.proteinas} g · C {elemento.carbohidratos} g · G{' '}
              {elemento.grasas} g
            </p>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-0.5">
          <button
            type="button"
            onClick={() => onEditar(elemento)}
            aria-label={`Editar ${elemento.nombre}`}
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-slate-500 transition hover:bg-slate-100 hover:text-slate-700"
          >
            <PencilLine size={15} aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => onEliminar(elemento.id)}
            aria-label={`Quitar ${elemento.nombre} de la receta`}
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-rose-600 transition hover:bg-rose-50"
          >
            <Trash2 size={16} aria-hidden="true" />
          </button>
        </div>
      </div>

      {gramosActuales !== null ? (
        <div className="mt-2 flex items-center justify-between gap-2 border-t border-slate-100 pt-2">
          <label className="flex items-center gap-1.5 text-xs text-slate-600">
            <span className="font-medium text-slate-500">Peso:</span>
            <input
              type="number"
              inputMode="decimal"
              min="0"
              max="5000"
              step="1"
              aria-label={`Peso en gramos de ${elemento.nombre}`}
              value={textoPeso}
              onChange={(evento) => {
                const crudo = evento.target.value;
                setTextoPeso(crudo);
                if (crudo.trim() === '') return;
                const valor = Number(crudo.replace(',', '.'));
                if (Number.isFinite(valor) && valor >= 0) {
                  onCambiarPeso(elemento.id, valor);
                }
              }}
              onBlur={() => {
                if (textoPeso.trim() === '' && gramosActuales !== null) {
                  setTextoPeso(String(gramosActuales));
                }
              }}
              className="min-h-11 w-20 rounded-xl border border-slate-300 bg-slate-50 px-2.5 text-sm font-semibold text-slate-900 focus:border-marca-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-marca-200"
            />
            <span className="font-semibold text-slate-500">g</span>
          </label>
          <span className="text-[11px] text-slate-400">
            Recalcula macros al instante
          </span>
        </div>
      ) : null}
    </li>
  );
}

function MealScanner({
  fecha,
  favoritos = [],
  onGuardarComida,
  onGuardarFavorito,
  onEliminarFavorito,
  onIrAPerfil,
}) {
  const [modoEscaner, setModoEscaner] = useState('ia');
  const [tomaSeleccionada, setTomaSeleccionada] = useState(() =>
    obtenerTomaPorHora()
  );
  const [comprimida, setComprimida] = useState(null);
  const [miniatura, setMiniatura] = useState(null);
  const [nota, setNota] = useState('');
  const [estado, setEstado] = useState('inicial');
  const [mensajeProgreso, setMensajeProgreso] = useState('');
  const [error, setError] = useState('');
  const [editor, setEditor] = useState(null);
  const [favoritosAbiertos, setFavoritosAbiertos] = useState(false);
  const [configIA, setConfigIA] = useState(() => obtenerConfiguracionIA());
  const [recetaItems, setRecetaItems] = useLocalStorage('receta_borrador', []);
  const [recetaActiva, setRecetaActiva] = useState(() =>
    Array.isArray(recetaItems) && recetaItems.length > 0
  );
  const [avisoReceta, setAvisoReceta] = useState('');
  const [resetBarcodeClave, setResetBarcodeClave] = useState(0);

  const itemsRecetaSeguros = Array.isArray(recetaItems) ? recetaItems : [];
  const totalesReceta = calcularTotalesComidas(itemsRecetaSeguros);

  const camaraRef = useRef(null);
  const galeriaRef = useRef(null);
  const solicitudRef = useRef(0);
  const analisisAbortRef = useRef(null);

  const comprimiendo = estado === 'comprimiendo';
  const analizando = estado === 'analizando';
  const ocupado = comprimiendo || analizando;

  useEffect(() => {
    const actualizarConfiguracion = () => {
      const cfg = obtenerConfiguracionIA();
      setConfigIA(cfg);
      if (cfg.proveedor === PROVEEDORES_IA.GRATIS) {
        precargarModelosGratisVision();
      }
    };

    actualizarConfiguracion();
    window.addEventListener('focus', actualizarConfiguracion);

    return () => {
      window.removeEventListener('focus', actualizarConfiguracion);
    };
  }, []);

  useEffect(() => {
    return () => {
      analisisAbortRef.current?.abort();
    };
  }, []);

  const cancelarAnalisis = () => {
    analisisAbortRef.current?.abort();
    analisisAbortRef.current = null;
    setMensajeProgreso('');
    setEstado(comprimida ? 'lista' : 'inicial');
  };

  const reiniciar = () => {
    solicitudRef.current += 1;
    analisisAbortRef.current?.abort();
    analisisAbortRef.current = null;
    setComprimida(null);
    setMiniatura(null);
    setNota('');
    setMensajeProgreso('');
    setError('');
    setEstado('inicial');
  };

  const procesarArchivo = async (evento) => {
    const archivo = evento.target.files?.[0];
    evento.target.value = '';

    if (!archivo) return;

    const solicitud = solicitudRef.current + 1;
    solicitudRef.current = solicitud;
    setEstado('comprimiendo');
    setError('');

    try {
      const resultado = await comprimirImagen(archivo);
      let vistaPrevia = null;

      try {
        vistaPrevia = await crearMiniaturaDataUrl(resultado.dataUrl, {
          maxLado: 320,
          calidad: 0.72,
        });
      } catch {
        // Si la miniatura falla, se usa la imagen comprimida solo si no es
        // demasiado grande para localStorage.
        vistaPrevia =
          resultado.tamanioBytes <= 400 * 1024 ? resultado.dataUrl : null;
      }

      if (solicitudRef.current !== solicitud) return;

      setComprimida(resultado);
      setMiniatura(vistaPrevia);
      setEstado('lista');
    } catch (fallo) {
      if (solicitudRef.current !== solicitud) return;

      setError(
        fallo?.message ||
          'No se pudo preparar la imagen. Prueba con otra fotografía.'
      );
      setEstado(comprimida ? 'lista' : 'inicial');
    }
  };

  const analizar = async () => {
    if (!comprimida || ocupado) return;

    const configuracion = obtenerConfiguracionIA();
    setConfigIA(configuracion);

    if (!configuracion.tieneApiKey) {
      setError(
        'No hay una clave de API configurada. Añádela en Ajustes para analizar fotos con IA o introduce los datos manualmente.'
      );
      return;
    }

    const controlador = new AbortController();
    analisisAbortRef.current = controlador;
    setEstado('analizando');
    setMensajeProgreso('La IA está estimando ingredientes y raciones.');
    setError('');

    const resultado = await analizarComida({
      imagen: comprimida.dataUrl,
      nota,
      proveedor: configuracion.proveedor,
      compania: configuracion.compania,
      modelo: configuracion.modelo,
      senal: controlador.signal,
      onProgreso: (mensaje) => {
        if (analisisAbortRef.current === controlador) {
          setMensajeProgreso(mensaje);
        }
      },
    });

    if (analisisAbortRef.current !== controlador) return;
    analisisAbortRef.current = null;
    setMensajeProgreso('');
    setEstado('lista');

    if (!resultado.ok) {
      if (resultado.codigo === 'CANCELADO') {
        return;
      }
      setError(
        resultado.error ||
          'No se pudo analizar la imagen. Puedes introducir los datos manualmente.'
      );
      return;
    }

    const { datos } = resultado;

    setEditor({
      modo: recetaActiva ? 'receta_ingrediente' : 'revisar',
      confianza: datos.confidence,
      comida: {
        nombre: datos.dish_name,
        toma: tomaSeleccionada,
        calorias: datos.estimated_calories,
        proteinas: datos.protein_g,
        carbohidratos: datos.carbs_g,
        grasas: datos.fat_g,
        ingredientes: datos.ingredients || [],
        nota: datos.notes || nota,
        imagen: miniatura,
      },
    });
  };

  const abrirManual = () => {
    setError('');
    setEditor({
      modo: recetaActiva ? 'receta_ingrediente' : 'nueva',
      comida: { toma: tomaSeleccionada },
      confianza: null,
    });
  };

  const abrirEditorDesdeCodigo = (datosProducto) => {
    setError('');
    setEditor({
      modo: recetaActiva ? 'receta_ingrediente' : 'codigo_barras',
      comida: {
        ...datosProducto,
        toma: tomaSeleccionada,
      },
      confianza: null,
    });
  };

  const agregarElementoAReceta = (comida, idExistente = null) => {
    const nuevoElemento = {
      ...comida,
      id: idExistente || crearIdComida(),
    };
    const exito = setRecetaItems((anterior) => {
      const lista = Array.isArray(anterior) ? anterior : [];
      if (idExistente) {
        return lista.map((item) => (item.id === idExistente ? nuevoElemento : item));
      }
      return [...lista, nuevoElemento];
    });

    if (exito === false) {
      return {
        ok: false,
        error:
          'No hay espacio suficiente en almacenamiento local para añadir el ingrediente.',
      };
    }

    setAvisoReceta(
      idExistente
        ? `"${nuevoElemento.nombre}" actualizado en la receta.`
        : `"${nuevoElemento.nombre}" añadido a la receta en curso.`
    );
    return { ok: true, elemento: nuevoElemento };
  };

  const cambiarPesoElementoReceta = (idElemento, nuevosGramos) => {
    setRecetaItems((anterior) => {
      const lista = Array.isArray(anterior) ? anterior : [];
      return lista.map((item) =>
        item.id === idElemento ? actualizarPesoElementoReceta(item, nuevosGramos) : item
      );
    });
  };

  const editarElementoReceta = (elemento) => {
    setError('');
    setEditor({
      modo: 'receta_ingrediente',
      editarId: elemento.id,
      comida: {
        ...elemento,
        toma: tomaSeleccionada,
      },
      confianza: null,
    });
  };

  const eliminarElementoReceta = (idElemento) => {
    setRecetaItems((anterior) => {
      const lista = Array.isArray(anterior) ? anterior : [];
      return lista.filter((item) => item.id !== idElemento);
    });
  };

  const vaciarReceta = () => {
    setRecetaItems([]);
    setAvisoReceta('');
  };

  const consolidarYAbrirReceta = () => {
    if (itemsRecetaSeguros.length === 0) return;

    const consolidada = consolidarReceta(itemsRecetaSeguros, {
      toma: tomaSeleccionada,
    });

    setEditor({
      modo: 'receta',
      comida: consolidada,
      confianza: null,
    });
  };

  const guardarComida = (comida) => {
    if (editor?.modo === 'receta_ingrediente') {
      const resultado = agregarElementoAReceta(comida, editor?.editarId || null);

      if (!resultado.ok) {
        setEditor((anterior) =>
          anterior
            ? {
                ...anterior,
                error: resultado.error,
              }
            : anterior
        );
        return { ok: false };
      }

      const veniaDeEdicionInterna = Boolean(editor?.editarId);
      setEditor(null);
      reiniciar();
      if (modoEscaner === 'codigo_barras' && !veniaDeEdicionInterna) {
        setResetBarcodeClave((valor) => valor + 1);
      }
      return { ok: true };
    }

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

    if (editor?.modo === 'receta') {
      setRecetaItems([]);
      setRecetaActiva(false);
      setAvisoReceta('');
    }

    setEditor(null);
    reiniciar();
    return resultado || { ok: true };
  };

  return (
    <div className="space-y-4">
      <header>
        <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-marca-600">
          Escáner de comidas
        </p>
        <div className="mt-1 flex items-end justify-between gap-3">
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Analiza tu plato
          </h1>
          <span className="shrink-0 rounded-full bg-white px-3 py-1 text-[11px] font-semibold text-slate-600 ring-1 ring-inset ring-slate-200">
            {etiquetaFecha(fecha)}
          </span>
        </div>
        <p className="mt-2 text-sm leading-6 text-slate-500">
          {modoEscaner === 'codigo_barras'
            ? 'Escanea el código de barras de un envase para consultar su etiqueta nutricional sin consumir saldo de IA.'
            : 'Haz una foto o elige una imagen. La IA estimará las calorías y los macronutrientes; después podrás ajustarlos antes de guardar.'}
        </p>
      </header>

      <div
        role="tablist"
        aria-label="Modo de escáner"
        className="grid grid-cols-2 gap-2 rounded-3xl border border-slate-200/80 bg-white p-1.5 shadow-sm"
      >
        <button
          type="button"
          role="tab"
          aria-selected={modoEscaner === 'ia'}
          onClick={() => setModoEscaner('ia')}
          className={`inline-flex min-h-11 items-center justify-center gap-2 rounded-2xl px-3 text-sm font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-marca-500 ${
            modoEscaner === 'ia'
              ? 'bg-marca-600 text-white shadow-sm'
              : 'text-slate-600 hover:bg-slate-50'
          }`}
        >
          <Camera size={17} aria-hidden="true" />
          Foto con IA
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={modoEscaner === 'codigo_barras'}
          onClick={() => setModoEscaner('codigo_barras')}
          className={`inline-flex min-h-11 items-center justify-center gap-2 rounded-2xl px-3 text-sm font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-marca-500 ${
            modoEscaner === 'codigo_barras'
              ? 'bg-marca-600 text-white shadow-sm'
              : 'text-slate-600 hover:bg-slate-50'
          }`}
        >
          <ScanBarcode size={17} aria-hidden="true" />
          Código de barras
        </button>
      </div>

      <section
        aria-label="Modo Receta para agrupar ingredientes"
        className={`rounded-3xl border p-4 shadow-sm transition ${
          recetaActiva
            ? 'border-marca-300 bg-marca-50/70'
            : 'border-slate-200/80 bg-white'
        }`}
      >
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <ChefHat
                size={18}
                className={recetaActiva ? 'text-marca-700' : 'text-slate-500'}
                aria-hidden="true"
              />
              <h2 className="text-sm font-bold text-slate-900">Modo Receta</h2>
              {itemsRecetaSeguros.length > 0 ? (
                <span className="rounded-full bg-marca-600 px-2 py-0.5 text-[10px] font-bold text-white">
                  {itemsRecetaSeguros.length}
                </span>
              ) : null}
            </div>
            <p className="mt-1 text-xs leading-5 text-slate-500">
              {recetaActiva
                ? modoEscaner === 'codigo_barras'
                  ? 'Escanea varios códigos de barras seguidos; ajusta los gramos de cada producto arriba o justo antes de añadirlo.'
                  : 'Escanea con IA, código de barras o añade alimentos seguidos; al final los agruparás en un solo plato.'
                : 'Actívalo para acumular varios ingredientes antes de guardar una sola comida compuesta.'}
            </p>
          </div>

          <button
            type="button"
            role="switch"
            aria-checked={recetaActiva}
            onClick={() => {
              setRecetaActiva((anterior) => !anterior);
              setAvisoReceta('');
            }}
            className={`inline-flex min-h-11 shrink-0 items-center gap-2 rounded-2xl border px-3.5 text-xs font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-marca-500 ${
              recetaActiva
                ? 'border-marca-600 bg-marca-600 text-white'
                : 'border-slate-300 bg-slate-50 text-slate-700 hover:bg-slate-100'
            }`}
          >
            {recetaActiva ? 'Activo' : 'Activar'}
          </button>
        </div>

        {recetaActiva || itemsRecetaSeguros.length > 0 ? (
          <div className="mt-4 space-y-3 border-t border-slate-200/80 pt-3">
            {avisoReceta ? (
              <p
                role="status"
                className="rounded-2xl bg-white px-3 py-2 text-xs font-medium text-marca-800 ring-1 ring-inset ring-marca-200"
              >
                {avisoReceta}
              </p>
            ) : null}

            {itemsRecetaSeguros.length > 0 ? (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="font-semibold text-slate-700">
                    Receta en curso ({itemsRecetaSeguros.length}{' '}
                    {itemsRecetaSeguros.length === 1
                      ? 'elemento'
                      : 'elementos'}
                    )
                  </span>
                  <span className="font-bold text-slate-900">
                    {totalesReceta.calorias} kcal · P {totalesReceta.proteinas} g
                    · C {totalesReceta.carbohidratos} g · G {totalesReceta.grasas}{' '}
                    g
                  </span>
                </div>

                <ul className="space-y-2">
                  {itemsRecetaSeguros.map((elemento) => (
                    <ItemRecetaEditable
                      key={elemento.id}
                      elemento={elemento}
                      onCambiarPeso={cambiarPesoElementoReceta}
                      onEditar={editarElementoReceta}
                      onEliminar={eliminarElementoReceta}
                    />
                  ))}
                </ul>

                <button
                  type="button"
                  onClick={abrirManual}
                  className="inline-flex min-h-11 w-full items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
                >
                  <Plus size={16} aria-hidden="true" />
                  Añadir ingrediente manual o desde BD
                </button>

                <div className="grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    onClick={vaciarReceta}
                    className="boton-secundario col-span-1 text-xs text-rose-700"
                  >
                    Vaciar
                  </button>
                  <button
                    type="button"
                    onClick={consolidarYAbrirReceta}
                    className="boton-primario col-span-2 text-xs"
                  >
                    <ChefHat size={17} aria-hidden="true" />
                    Crear / Revisar receta ({itemsRecetaSeguros.length})
                  </button>
                </div>
              </>
            ) : (
              <div className="flex flex-col gap-2 rounded-2xl bg-white p-3 ring-1 ring-inset ring-slate-200/80">
                <p className="text-xs leading-5 text-slate-600">
                  {modoEscaner === 'codigo_barras'
                    ? 'Aún no has añadido ingredientes. Escanea tu primer código de barras abajo (puedes añadir varios seguidos) o añade uno manualmente / desde la BD.'
                    : 'Aún no has añadido ingredientes. Usa la cámara con IA, el código de barras o añade un alimento manualmente o desde la base de datos.'}
                </p>
                <button
                  type="button"
                  onClick={abrirManual}
                  className="inline-flex min-h-11 w-full items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-slate-50 px-3 text-xs font-semibold text-slate-700 transition hover:bg-slate-100"
                >
                  <Plus size={16} aria-hidden="true" />
                  Añadir ingrediente manual o desde BD
                </button>
              </div>
            )}
          </div>
        ) : null}
      </section>

      {modoEscaner === 'codigo_barras' ? (
        <Suspense
          fallback={
            <div className="tarjeta flex items-center justify-center gap-3 py-10 text-sm text-slate-600">
              <Loader2 size={20} className="animate-spin text-marca-600" aria-hidden="true" />
              <span>Cargando lector de códigos de barras…</span>
            </div>
          }
        >
          <BarcodeScanner
            recetaActiva={recetaActiva}
            resetEscaneoClave={resetBarcodeClave}
            onAgregarARecetaDirecto={agregarElementoAReceta}
            onAbrirEditorProducto={abrirEditorDesdeCodigo}
            onAbrirManual={abrirManual}
          />
        </Suspense>
      ) : (
        <>
          {!configIA.tieneApiKey ? (
        <section className="flex items-start gap-3 rounded-3xl border border-amber-200 bg-amber-50 p-4">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-amber-700">
            <KeyRound size={20} aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <h2 className="text-sm font-semibold text-amber-900">
              Clave de API pendiente
            </h2>
            <p className="mt-1 text-xs leading-5 text-amber-800">
              Configura tu clave de OpenAI o Gemini para usar el análisis con IA.
              También puedes registrar la comida manualmente.
            </p>
            <button
              type="button"
              onClick={onIrAPerfil}
              className="mt-3 inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-amber-600 px-4 text-sm font-semibold text-white transition hover:bg-amber-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 focus-visible:ring-offset-2"
            >
              <KeyRound size={16} aria-hidden="true" />
              Configurar clave
            </button>
          </div>
        </section>
      ) : null}

      <section className="tarjeta overflow-hidden p-0">
        {comprimida ? (
          <div className="relative bg-slate-900">
            <img
              src={comprimida.dataUrl}
              alt="Fotografía de la comida seleccionada"
              className="h-60 w-full object-cover"
            />

            {analizando ? (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-slate-900/70 px-6 text-center text-white backdrop-blur-sm">
                <Loader2 size={30} className="animate-spin" aria-hidden="true" />
                <div>
                  <p className="text-sm font-semibold">Analizando tu plato…</p>
                  <p className="mt-1 text-xs text-slate-200">
                    {mensajeProgreso || 'La IA está estimando calorías y macros.'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={cancelarAnalisis}
                  className="mt-1 inline-flex min-h-11 items-center justify-center rounded-2xl border border-white/30 bg-white/10 px-4 text-xs font-semibold text-white transition hover:bg-white/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
                >
                  Cancelar análisis
                </button>
              </div>
            ) : null}

            <div className="absolute right-2 top-2 flex gap-1">
              <button
                type="button"
                onClick={() => camaraRef.current?.click()}
                disabled={ocupado}
                aria-label="Cambiar fotografía"
                className="flex h-11 w-11 items-center justify-center rounded-2xl bg-slate-900/70 text-white backdrop-blur transition hover:bg-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white disabled:opacity-50"
              >
                <RefreshCw size={18} aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={reiniciar}
                disabled={ocupado}
                aria-label="Quitar fotografía"
                className="flex h-11 w-11 items-center justify-center rounded-2xl bg-slate-900/70 text-white backdrop-blur transition hover:bg-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white disabled:opacity-50"
              >
                <X size={18} aria-hidden="true" />
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 bg-white px-4 py-2.5 text-[11px] text-slate-500">
              <span>
                {comprimida.ancho} × {comprimida.alto} px
              </span>
              <span aria-hidden="true">·</span>
              <span>{formatearTamanio(comprimida.tamanioBytes)}</span>
              <span aria-hidden="true">·</span>
              <span>JPEG optimizado</span>
            </div>
          </div>
        ) : (
          <div className="px-4 py-6">
            <div className="flex flex-col items-center rounded-2xl border-2 border-dashed border-slate-200 bg-slate-50 px-4 py-6 text-center">
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-white text-marca-600 shadow-sm">
                <ScanLine size={28} aria-hidden="true" />
              </div>
              <h2 className="mt-3 text-sm font-semibold text-slate-900">
                Fotografía tu comida
              </h2>
              <p className="mt-1 max-w-[18rem] text-xs leading-5 text-slate-500">
                Usa la cámara trasera o elige una imagen de la galería. Se
                comprimirá en tu dispositivo antes de enviarse.
              </p>

              <div className="mt-4 grid w-full grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => camaraRef.current?.click()}
                  disabled={comprimiendo}
                  className="boton-primario"
                >
                  <Camera size={18} aria-hidden="true" />
                  Cámara
                </button>
                <button
                  type="button"
                  onClick={() => galeriaRef.current?.click()}
                  disabled={comprimiendo}
                  className="boton-secundario"
                >
                  <ImagePlus size={18} aria-hidden="true" />
                  Galería
                </button>
              </div>
            </div>
          </div>
        )}

        {comprimiendo ? (
          <div
            role="status"
            className="flex items-center gap-3 border-t border-slate-200 bg-marca-50 px-4 py-3 text-sm text-marca-800"
          >
            <Loader2 size={20} className="animate-spin" aria-hidden="true" />
            <span>Preparando la imagen…</span>
          </div>
        ) : null}
      </section>

      <input
        ref={camaraRef}
        type="file"
        accept="image/*"
        capture="environment"
        className="sr-only"
        onChange={procesarArchivo}
      />
      <input
        ref={galeriaRef}
        type="file"
        accept="image/*"
        className="sr-only"
        onChange={procesarArchivo}
      />

      <section className="tarjeta">
        <div className="mb-4">
          <p className="etiqueta-campo">Toma del día</p>
          <div
            role="group"
            aria-label="Seleccionar toma del día"
            className="grid grid-cols-4 gap-1.5"
          >
            {TOMAS_COMIDA.map((tomaOpcion) => {
              const activa = tomaSeleccionada === tomaOpcion;

              return (
                <button
                  key={tomaOpcion}
                  type="button"
                  onClick={() => setTomaSeleccionada(tomaOpcion)}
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

        <label htmlFor="escaner-nota" className="etiqueta-campo">
          Nota para la IA (opcional)
        </label>
        <textarea
          id="escaner-nota"
          value={nota}
          onChange={(evento) => setNota(evento.target.value)}
          maxLength={500}
          rows={3}
          disabled={ocupado}
          placeholder="Ej. 200 g de pechuga de pollo y 150 g de arroz en cocido. Preparado con 15 g de aceite de oliva."
          className="campo-base min-h-24 resize-none py-3"
        />
        <p className="mt-1.5 text-[11px] leading-4 text-slate-400">
          Si indicas pesos, ingredientes o aceites, la IA les dará prioridad
          absoluta.
        </p>

        {error ? (
          <div
            role="alert"
            className="mt-4 flex items-start gap-2 rounded-2xl bg-rose-50 px-3 py-3 text-sm text-rose-700 ring-1 ring-inset ring-rose-200"
          >
            <AlertTriangle size={18} className="mt-0.5 shrink-0" aria-hidden="true" />
            <div className="min-w-0">
              <p>{error}</p>
              {comprimida ? (
                <button
                  type="button"
                  onClick={analizar}
                  disabled={ocupado}
                  className="mt-2 inline-flex min-h-11 items-center gap-1.5 rounded-xl bg-white px-3 text-xs font-semibold text-rose-700 ring-1 ring-inset ring-rose-200 transition hover:bg-rose-100 disabled:opacity-50"
                >
                  <RefreshCw size={15} aria-hidden="true" />
                  Reintentar análisis
                </button>
              ) : null}
            </div>
          </div>
        ) : null}

        <button
          type="button"
          onClick={analizar}
          disabled={!comprimida || ocupado}
          className="boton-primario mt-4"
        >
          {analizando ? (
            <Loader2 size={18} className="animate-spin" aria-hidden="true" />
          ) : (
            <Sparkles size={18} aria-hidden="true" />
          )}
          {analizando ? 'Analizando tu plato…' : 'Analizar con IA'}
        </button>

        <button
          type="button"
          onClick={abrirManual}
          disabled={analizando}
          className="boton-secundario mt-2"
        >
          <PencilLine size={18} aria-hidden="true" />
          Introducir manualmente
        </button>

        <button
          type="button"
          onClick={() => setFavoritosAbiertos(true)}
          disabled={analizando}
          className="mt-2 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-2xl border border-amber-200 bg-amber-50/70 px-5 py-3 text-sm font-semibold text-amber-800 transition hover:bg-amber-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 disabled:cursor-not-allowed disabled:opacity-60"
        >
          <Star size={18} className="fill-amber-500 text-amber-500" aria-hidden="true" />
          Elegir de favoritos ({favoritos.length})
        </button>
      </section>

      <div className="flex items-start gap-2 px-1 text-[11px] leading-4 text-slate-400">
        <ShieldCheck size={16} className="mt-0.5 shrink-0" aria-hidden="true" />
        <p>
          La foto se comprime a un máximo de 1024 px y se envía directamente al
          proveedor de IA con tu clave. Nutrevo no guarda la imagen original.
        </p>
      </div>
        </>
      )}

      <MealEditorModal
        abierto={Boolean(editor)}
        modo={editor?.modo || 'nueva'}
        comidaInicial={editor?.comida || null}
        imagenInicial={
          editor?.modo === 'favorito' ||
          editor?.modo === 'codigo_barras' ||
          editor?.modo === 'receta'
            ? null
            : miniatura
        }
        notaInicial={
          editor?.modo === 'favorito' ||
          editor?.modo === 'codigo_barras' ||
          editor?.modo === 'receta'
            ? ''
            : nota
        }
        confianza={editor?.confianza || null}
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
        onRegistrarDirecto={(favorito) => {
          if (recetaActiva) {
            const nuevoElemento = {
              ...favorito,
              id: crearIdComida(),
              creadoEn: new Date().toISOString(),
            };
            const exito = setRecetaItems((anterior) => {
              const lista = Array.isArray(anterior) ? anterior : [];
              return [...lista, nuevoElemento];
            });
            if (exito !== false) {
              setFavoritosAbiertos(false);
              setAvisoReceta(
                `"${nuevoElemento.nombre}" añadido a la receta en curso.`
              );
            }
            return;
          }

          const resultado = onGuardarComida?.({
            ...favorito,
            id: crearIdComida(),
            creadoEn: new Date().toISOString(),
          });

          if (!resultado || resultado.ok !== false) {
            setFavoritosAbiertos(false);
            reiniciar();
          }
        }}
        onAjustarFavorito={(favorito) => {
          setFavoritosAbiertos(false);
          setEditor({
            modo: recetaActiva ? 'receta_ingrediente' : 'favorito',
            comida: {
              ...favorito,
              id: undefined,
              creadoEn: undefined,
            },
            confianza: null,
          });
        }}
        onEliminarFavorito={onEliminarFavorito}
      />
    </div>
  );
}

export default MealScanner;
