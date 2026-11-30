import { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Camera,
  ImagePlus,
  KeyRound,
  Loader2,
  PencilLine,
  RefreshCw,
  ScanLine,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react';
import MealEditorModal from './MealEditorModal';
import {
  comprimirImagen,
  crearMiniaturaDataUrl,
  formatearTamanio,
} from '../utils/imageCompressor';
import { analizarComida, obtenerConfiguracionIA } from '../services/aiVisionService';
import { etiquetaFecha } from '../utils/dateUtils';

function MealScanner({ fecha, onGuardarComida, onIrAPerfil }) {
  const [comprimida, setComprimida] = useState(null);
  const [miniatura, setMiniatura] = useState(null);
  const [nota, setNota] = useState('');
  const [estado, setEstado] = useState('inicial');
  const [error, setError] = useState('');
  const [editor, setEditor] = useState(null);
  const [configIA, setConfigIA] = useState(() => obtenerConfiguracionIA());

  const camaraRef = useRef(null);
  const galeriaRef = useRef(null);
  const solicitudRef = useRef(0);

  const comprimiendo = estado === 'comprimiendo';
  const analizando = estado === 'analizando';
  const ocupado = comprimiendo || analizando;

  useEffect(() => {
    const actualizarConfiguracion = () => setConfigIA(obtenerConfiguracionIA());

    actualizarConfiguracion();
    window.addEventListener('focus', actualizarConfiguracion);

    return () => window.removeEventListener('focus', actualizarConfiguracion);
  }, []);

  const reiniciar = () => {
    solicitudRef.current += 1;
    setComprimida(null);
    setMiniatura(null);
    setNota('');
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

    setEstado('analizando');
    setError('');

    const resultado = await analizarComida({
      imagen: comprimida.dataUrl,
      nota,
      proveedor: configuracion.proveedor,
      modelo: configuracion.modelo,
    });

    setEstado('lista');

    if (!resultado.ok) {
      setError(
        resultado.error ||
          'No se pudo analizar la imagen. Puedes introducir los datos manualmente.'
      );
      return;
    }

    const { datos } = resultado;

    setEditor({
      modo: 'revisar',
      confianza: datos.confidence,
      comida: {
        nombre: datos.dish_name,
        calorias: datos.estimated_calories,
        proteinas: datos.protein_g,
        carbohidratos: datos.carbs_g,
        grasas: datos.fat_g,
        nota: datos.notes || nota,
        imagen: miniatura,
      },
    });
  };

  const abrirManual = () => {
    setError('');
    setEditor({ modo: 'nueva', comida: null, confianza: null });
  };

  const guardarComida = (comida) => {
    onGuardarComida?.(comida);
    setEditor(null);
    reiniciar();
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
          Haz una foto o elige una imagen. La IA estimará las calorías y los
          macronutrientes; después podrás ajustarlos antes de guardar.
        </p>
      </header>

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
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-slate-900/65 px-6 text-center text-white backdrop-blur-sm">
                <Loader2 size={30} className="animate-spin" aria-hidden="true" />
                <div>
                  <p className="text-sm font-semibold">Analizando tu plato…</p>
                  <p className="mt-1 text-xs text-slate-200">
                    La IA está estimando calorías y macros.
                  </p>
                </div>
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
      </section>

      <div className="flex items-start gap-2 px-1 text-[11px] leading-4 text-slate-400">
        <ShieldCheck size={16} className="mt-0.5 shrink-0" aria-hidden="true" />
        <p>
          La foto se comprime a un máximo de 1024 px y se envía directamente al
          proveedor de IA con tu clave. NutriScan no guarda la imagen original.
        </p>
      </div>

      <MealEditorModal
        abierto={Boolean(editor)}
        modo={editor?.modo || 'nueva'}
        comidaInicial={editor?.comida || null}
        imagenInicial={miniatura}
        notaInicial={nota}
        confianza={editor?.confianza || null}
        fecha={fecha}
        onCerrar={() => setEditor(null)}
        onGuardar={guardarComida}
      />
    </div>
  );
}

export default MealScanner;
