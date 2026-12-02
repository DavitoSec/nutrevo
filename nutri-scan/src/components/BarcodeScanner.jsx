import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Camera,
  Check,
  ChefHat,
  Loader2,
  PencilLine,
  Plus,
  RefreshCw,
  ScanBarcode,
  Search,
  VideoOff,
} from 'lucide-react';
import {
  BarcodeFormat,
  BrowserCodeReader,
  BrowserMultiFormatOneDReader,
} from '@zxing/browser';
import {
  consultarProductoPorCodigo,
  limpiarCodigoBarras,
} from '../services/openFoodFactsService';
import { calcularNutrientesPorGramos } from '../utils/mealUtils';

const FORMATOS_SOPORTADOS = [
  BarcodeFormat.EAN_13,
  BarcodeFormat.EAN_8,
  BarcodeFormat.UPC_A,
  BarcodeFormat.UPC_E,
];

const ATAJOS_GRAMOS_BASE = [30, 50, 100, 150, 200];

function formatearNumero(valor) {
  const numero = Number(valor);
  if (!Number.isFinite(numero)) return '0';

  return new Intl.NumberFormat('es-ES', {
    maximumFractionDigits: 1,
  }).format(numero);
}

function traducirErrorCamara(error) {
  const nombre = error?.name || '';

  if (nombre === 'NotAllowedError' || nombre === 'PermissionDeniedError') {
    return 'Permiso de cámara denegado. Actívalo en los ajustes del navegador o escribe el código manualmente.';
  }

  if (nombre === 'NotFoundError' || nombre === 'DevicesNotFoundError') {
    return 'No se detectó ninguna cámara disponible en este dispositivo. Puedes escribir el código manualmente.';
  }

  if (nombre === 'NotReadableError' || nombre === 'TrackStartError') {
    return 'La cámara está siendo utilizada por otra aplicación. Ciérrala y vuelve a intentarlo.';
  }

  if (nombre === 'OverconstrainedError') {
    return 'No se pudo iniciar la cámara trasera con la configuración solicitada. Prueba de nuevo o escribe el código manualmente.';
  }

  return 'No se pudo iniciar la cámara para escanear. Puedes escribir el código de barras manualmente.';
}

function esErrorLecturaPorFotograma(error) {
  const nombre = error?.name || '';
  return (
    nombre === 'NotFoundException' ||
    nombre === 'ChecksumException' ||
    nombre === 'FormatException'
  );
}

function BarcodeScanner({
  recetaActiva = false,
  resetEscaneoClave = 0,
  onAgregarARecetaDirecto,
  onAbrirEditorProducto,
  onAbrirManual,
}) {
  const [estadoCamara, setEstadoCamara] = useState('inactiva');
  const [errorCamara, setErrorCamara] = useState('');
  const [codigoInput, setCodigoInput] = useState('');
  const [consultando, setConsultando] = useState(false);
  const [errorConsulta, setErrorConsulta] = useState('');
  const [producto, setProducto] = useState(null);
  const [gramosTexto, setGramosTexto] = useState('100');

  const videoRef = useRef(null);
  const controlesRef = useRef(null);
  const sesionCamaraRef = useRef(0);
  const consultaAbortRef = useRef(null);
  const montadoRef = useRef(true);
  const resetPrevioRef = useRef(resetEscaneoClave);

  const detenerCamara = useCallback(() => {
    sesionCamaraRef.current += 1;

    try {
      controlesRef.current?.stop();
    } catch {
      // Ignora errores si los controles ya estaban detenidos.
    }
    controlesRef.current = null;

    if (videoRef.current) {
      try {
        BrowserCodeReader.cleanVideoSource(videoRef.current);
      } catch {
        // Ignora errores de limpieza de vídeo.
      }
    }

    try {
      BrowserCodeReader.releaseAllStreams();
    } catch {
      // Ignora errores al liberar streams globales.
    }
  }, []);

  const buscarCodigo = useCallback(
    async (codigoBruto) => {
      const codigoLimpio = limpiarCodigoBarras(codigoBruto);

      if (codigoLimpio) {
        setCodigoInput(codigoLimpio);
      }

      consultaAbortRef.current?.abort();
      const controlador = new AbortController();
      consultaAbortRef.current = controlador;

      setConsultando(true);
      setErrorConsulta('');
      setProducto(null);

      const resultado = await consultarProductoPorCodigo(
        codigoLimpio || codigoBruto,
        { senal: controlador.signal }
      );

      if (!montadoRef.current || controlador.signal.aborted) return;

      setConsultando(false);

      if (!resultado.ok) {
        setErrorConsulta(
          resultado.error ||
            'No se pudo consultar el producto. Puedes introducir los datos manualmente.'
        );
        return;
      }

      setProducto(resultado.producto);
      setGramosTexto(String(resultado.producto.porcionSugeridaG || 100));
    },
    []
  );

  const iniciarCamara = useCallback(async () => {
    detenerCamara();
    setErrorCamara('');
    setErrorConsulta('');

    if (
      typeof navigator === 'undefined' ||
      !navigator.mediaDevices ||
      typeof navigator.mediaDevices.getUserMedia !== 'function'
    ) {
      setEstadoCamara('error');
      setErrorCamara(
        'La cámara en vivo requiere conexión segura (HTTPS) o un navegador compatible. Introduce el código manualmente abajo.'
      );
      return;
    }

    if (!videoRef.current) return;

    const sesion = sesionCamaraRef.current + 1;
    sesionCamaraRef.current = sesion;
    setEstadoCamara('solicitando');

    try {
      const lector = new BrowserMultiFormatOneDReader();
      lector.possibleFormats = FORMATOS_SOPORTADOS;

      const restricciones = {
        audio: false,
        video: {
          facingMode: { ideal: 'environment' },
          width: { ideal: 1280 },
          height: { ideal: 720 },
        },
      };

      const controles = await lector.decodeFromConstraints(
        restricciones,
        videoRef.current,
        (resultado, error) => {
          if (!montadoRef.current || sesionCamaraRef.current !== sesion) return;

          if (resultado) {
            const texto = limpiarCodigoBarras(resultado.getText());
            if (!texto) return;

            detenerCamara();
            setEstadoCamara('inactiva');
            buscarCodigo(texto);
            return;
          }

          if (error && !esErrorLecturaPorFotograma(error)) {
            console.warn('Error al leer código de barras:', error);
          }
        }
      );

      if (!montadoRef.current || sesionCamaraRef.current !== sesion) {
        controles?.stop();
        return;
      }

      controlesRef.current = controles;
      setEstadoCamara('escaneando');
    } catch (error) {
      if (!montadoRef.current || sesionCamaraRef.current !== sesion) return;

      detenerCamara();
      setEstadoCamara('error');
      setErrorCamara(traducirErrorCamara(error));
    }
  }, [buscarCodigo, detenerCamara]);

  useEffect(() => {
    montadoRef.current = true;
    iniciarCamara();

    return () => {
      montadoRef.current = false;
      consultaAbortRef.current?.abort();
      detenerCamara();
    };
  }, [detenerCamara, iniciarCamara]);

  const manejarBusquedaManual = (evento) => {
    evento.preventDefault();
    if (consultando) return;

    detenerCamara();
    setEstadoCamara('inactiva');
    buscarCodigo(codigoInput);
  };

  const reiniciarEscaneo = useCallback(() => {
    setProducto(null);
    setErrorConsulta('');
    setCodigoInput('');
    iniciarCamara();
  }, [iniciarCamara]);

  useEffect(() => {
    if (resetPrevioRef.current === resetEscaneoClave) return;
    resetPrevioRef.current = resetEscaneoClave;
    reiniciarEscaneo();
  }, [resetEscaneoClave, reiniciarEscaneo]);

  const atajosGramos = useMemo(() => {
    if (!producto) return ATAJOS_GRAMOS_BASE;

    const sugerido = Math.round(Number(producto.porcionSugeridaG) || 100);
    const conjunto = new Set([sugerido, ...ATAJOS_GRAMOS_BASE]);

    return Array.from(conjunto)
      .filter((valor) => valor > 0)
      .sort((a, b) => a - b);
  }, [producto]);

  const gramosConsumidos = Math.max(
    0,
    Number(String(gramosTexto).replace(',', '.')) || 0
  );

  const nutrientesCalculados = useMemo(
    () =>
      producto
        ? calcularNutrientesPorGramos(producto, gramosConsumidos)
        : { gramos: 0, calorias: 0, proteinas: 0, carbohidratos: 0, grasas: 0 },
    [producto, gramosConsumidos]
  );

  const construirDatosProducto = () => {
    if (!producto || nutrientesCalculados.gramos <= 0) return null;

    const etiquetaGramos = `${formatearNumero(nutrientesCalculados.gramos)} g`;
    const partesNota = [`Código ${producto.codigo}`, etiquetaGramos];
    if (producto.tamanoPorcionTexto) {
      partesNota.push(`Porción envase: ${producto.tamanoPorcionTexto}`);
    }

    return {
      nombre: `${producto.nombre} (${etiquetaGramos})`.slice(0, 160),
      gramos: nutrientesCalculados.gramos,
      calorias: nutrientesCalculados.calorias,
      proteinas: nutrientesCalculados.proteinas,
      carbohidratos: nutrientesCalculados.carbohidratos,
      grasas: nutrientesCalculados.grasas,
      ingredientes: [
        {
          alimentoId: producto.codigo,
          nombre: producto.nombre,
          nombreCatalogo: producto.nombre,
          fuente: 'Open Food Facts',
          gramos: nutrientesCalculados.gramos,
          calorias_100g: producto.calorias100g,
          proteinas_100g: producto.proteinas100g,
          carbohidratos_100g: producto.carbohidratos100g,
          grasas_100g: producto.grasas100g,
          estadoMatch: 'coincidencia',
          notas: producto.tamanoPorcionTexto || '',
        },
      ],
      nota: partesNota.join(' · ').slice(0, 500),
      imagen: null,
    };
  };

  const confirmarParaEditor = () => {
    const datos = construirDatosProducto();
    if (!datos) return;
    onAbrirEditorProducto?.(datos);
  };

  const anadirARecetaYContinuar = () => {
    const datos = construirDatosProducto();
    if (!datos) return;

    const resultado = onAgregarARecetaDirecto?.(datos);
    if (resultado && resultado.ok === false) return;

    reiniciarEscaneo();
  };

  return (
    <div className="space-y-4">
      {!producto ? (
        <section className="tarjeta overflow-hidden p-0">
          <div className="relative aspect-[4/3] w-full bg-slate-900">
            <video
              ref={videoRef}
              playsInline
              muted
              autoPlay
              className={`h-full w-full object-cover ${
                estadoCamara === 'escaneando' || estadoCamara === 'solicitando'
                  ? 'opacity-100'
                  : 'opacity-0'
              }`}
            />

            {estadoCamara === 'escaneando' ? (
              <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center px-6">
                <div className="h-28 w-full max-w-[260px] rounded-2xl border-2 border-marca-400 bg-slate-900/10 shadow-[0_0_0_9999px_rgba(15,23,42,0.35)]" />
                <span className="mt-3 rounded-full bg-slate-900/80 px-3 py-1 text-xs font-medium text-white backdrop-blur">
                  Apunta al código de barras (EAN / UPC)
                </span>
              </div>
            ) : null}

            {estadoCamara === 'solicitando' ? (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-slate-900/75 px-6 text-center text-white">
                <Loader2 size={30} className="animate-spin" aria-hidden="true" />
                <p className="text-sm font-semibold">Solicitando acceso a la cámara…</p>
              </div>
            ) : null}

            {consultando ? (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-slate-900/80 px-6 text-center text-white backdrop-blur-sm">
                <Loader2 size={30} className="animate-spin" aria-hidden="true" />
                <div>
                  <p className="text-sm font-semibold">Consultando producto…</p>
                  <p className="mt-1 text-xs text-slate-200">
                    Buscando información nutricional en Open Food Facts.
                  </p>
                </div>
              </div>
            ) : null}

            {(estadoCamara === 'inactiva' || estadoCamara === 'error') &&
            !consultando ? (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-slate-100 px-6 text-center">
                <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-white text-slate-500 shadow-sm">
                  {estadoCamara === 'error' ? (
                    <VideoOff size={26} aria-hidden="true" />
                  ) : (
                    <ScanBarcode size={26} aria-hidden="true" />
                  )}
                </div>
                <p className="max-w-[18rem] text-xs leading-5 text-slate-600">
                  {errorCamara ||
                    'Cámara en pausa. Actívala para leer un código o introdúcelo abajo.'}
                </p>
                <button
                  type="button"
                  onClick={iniciarCamara}
                  className="inline-flex min-h-11 items-center justify-center gap-2 rounded-2xl bg-marca-600 px-4 text-sm font-semibold text-white transition hover:bg-marca-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-marca-500"
                >
                  <Camera size={18} aria-hidden="true" />
                  {estadoCamara === 'error' ? 'Reintentar cámara' : 'Activar cámara'}
                </button>
              </div>
            ) : null}
          </div>

          {estadoCamara === 'escaneando' && !consultando ? (
            <div className="flex items-center justify-between gap-2 border-t border-slate-200 bg-white px-4 py-2.5">
              <span className="text-xs font-medium text-slate-600">
                Escáner activo (sin consumo de IA)
              </span>
              <button
                type="button"
                onClick={() => {
                  detenerCamara();
                  setEstadoCamara('inactiva');
                }}
                className="inline-flex min-h-11 items-center rounded-xl px-3 text-xs font-semibold text-slate-600 transition hover:bg-slate-100"
              >
                Pausar cámara
              </button>
            </div>
          ) : null}
        </section>
      ) : null}

      {!producto ? (
        <section className="tarjeta">
          <form onSubmit={manejarBusquedaManual} className="space-y-3" noValidate>
            <div>
              <label htmlFor="codigo-barras-manual" className="etiqueta-campo">
                Introducir código de barras manualmente
              </label>
              <div className="flex gap-2">
                <input
                  id="codigo-barras-manual"
                  type="text"
                  inputMode="numeric"
                  value={codigoInput}
                  onChange={(evento) => {
                    setCodigoInput(evento.target.value);
                    setErrorConsulta('');
                  }}
                  disabled={consultando}
                  placeholder="Ej. 8410076472113"
                  className="campo-base flex-1"
                  autoComplete="off"
                />
                <button
                  type="submit"
                  disabled={consultando || !codigoInput.trim()}
                  className="inline-flex min-h-11 shrink-0 items-center justify-center gap-1.5 rounded-2xl bg-marca-600 px-4 text-sm font-semibold text-white transition hover:bg-marca-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-marca-500 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {consultando ? (
                    <Loader2 size={18} className="animate-spin" aria-hidden="true" />
                  ) : (
                    <Search size={18} aria-hidden="true" />
                  )}
                  Buscar
                </button>
              </div>
              <p className="mt-1.5 text-[11px] text-slate-400">
                Compatible con códigos EAN-13, EAN-8, UPC-A y UPC-E.
              </p>
            </div>

            {errorConsulta ? (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-2xl bg-rose-50 px-3 py-3 text-sm text-rose-700 ring-1 ring-inset ring-rose-200"
              >
                <AlertTriangle size={18} className="mt-0.5 shrink-0" aria-hidden="true" />
                <div className="min-w-0 flex-1">
                  <p>{errorConsulta}</p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => buscarCodigo(codigoInput)}
                      disabled={consultando || !codigoInput.trim()}
                      className="inline-flex min-h-11 items-center gap-1.5 rounded-xl bg-white px-3 text-xs font-semibold text-rose-700 ring-1 ring-inset ring-rose-200 transition hover:bg-rose-100 disabled:opacity-50"
                    >
                      <RefreshCw size={15} aria-hidden="true" />
                      Reintentar
                    </button>
                    <button
                      type="button"
                      onClick={onAbrirManual}
                      className="inline-flex min-h-11 items-center gap-1.5 rounded-xl bg-white px-3 text-xs font-semibold text-slate-700 ring-1 ring-inset ring-slate-200 transition hover:bg-slate-50"
                    >
                      <PencilLine size={15} aria-hidden="true" />
                      Introducir a mano
                    </button>
                  </div>
                </div>
              </div>
            ) : null}
          </form>
        </section>
      ) : (
        <section className="tarjeta space-y-4">
          {recetaActiva ? (
            <div className="flex items-center gap-2 rounded-2xl border border-marca-200 bg-marca-50/80 px-3 py-2 text-xs font-medium text-marca-800">
              <ChefHat size={16} className="shrink-0 text-marca-700" aria-hidden="true" />
              <span>
                <strong>Modo Receta activo:</strong> ajusta los gramos y añádelo para seguir escaneando códigos.
              </span>
            </div>
          ) : null}

          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-marca-600">
                Open Food Facts · {producto.codigo}
              </p>
              <h2 className="mt-1 text-lg font-bold tracking-tight text-slate-900">
                {producto.nombre}
              </h2>
              {producto.cantidadEnvase || producto.tamanoPorcionTexto ? (
                <p className="mt-0.5 text-xs text-slate-500">
                  {[producto.cantidadEnvase, producto.tamanoPorcionTexto]
                    .filter(Boolean)
                    .join(' · ')}
                </p>
              ) : null}
            </div>

            <button
              type="button"
              onClick={reiniciarEscaneo}
              className="inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-2xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-600 transition hover:bg-slate-50"
            >
              <RefreshCw size={15} aria-hidden="true" />
              Otro
            </button>
          </div>

          <div className="rounded-2xl bg-slate-50 px-3 py-2.5 text-xs text-slate-600">
            Valores por 100 g: <strong className="text-slate-800">{producto.calorias100g} kcal</strong> · P{' '}
            {formatearNumero(producto.proteinas100g)} g · C{' '}
            {formatearNumero(producto.carbohidratos100g)} g · G{' '}
            {formatearNumero(producto.grasas100g)} g
          </div>

          {producto.sinDatosNutricionales ? (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-2xl border border-amber-200 bg-amber-50 px-3 py-3 text-xs leading-5 text-amber-900"
            >
              <AlertTriangle size={18} className="mt-0.5 shrink-0 text-amber-600" aria-hidden="true" />
              <span>
                Open Food Facts no tiene información nutricional registrada para este producto. Pulsa{' '}
                <strong>
                  {recetaActiva
                    ? 'Completar datos y añadir a receta'
                    : 'Revisar y ajustar plato'}
                </strong>{' '}
                para completar calorías y macros manualmente.
              </span>
            </div>
          ) : producto.datosIncompletos ? (
            <div
              role="status"
              className="flex items-start gap-2 rounded-2xl border border-amber-200 bg-amber-50 px-3 py-3 text-xs leading-5 text-amber-900"
            >
              <AlertTriangle size={18} className="mt-0.5 shrink-0 text-amber-600" aria-hidden="true" />
              <span>
                Faltan algunos datos en Open Food Facts ({producto.camposFaltantes.join(', ')}). Podrás editarlos antes de guardar.
              </span>
            </div>
          ) : null}

          <div>
            <label htmlFor="codigo-gramos" className="etiqueta-campo">
              Gramos o ml consumidos
            </label>
            <input
              id="codigo-gramos"
              type="number"
              inputMode="decimal"
              min="1"
              max="5000"
              step="1"
              value={gramosTexto}
              onChange={(evento) => setGramosTexto(evento.target.value)}
              className="campo-base"
            />

            <div className="mt-2 flex flex-wrap gap-2">
              {atajosGramos.map((gramo) => {
                const activo = Math.round(gramosConsumidos) === gramo;

                return (
                  <button
                    key={gramo}
                    type="button"
                    onClick={() => setGramosTexto(String(gramo))}
                    aria-pressed={activo}
                    className={`min-h-11 rounded-xl border px-3 text-xs font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-marca-500 ${
                      activo
                        ? 'border-marca-600 bg-marca-600 text-white'
                        : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    {gramo} g
                  </button>
                );
              })}
            </div>
          </div>

          <div className="rounded-3xl bg-slate-50 p-4 ring-1 ring-inset ring-slate-200/80">
            <div className="flex items-baseline justify-between gap-2">
              <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Estimación para {formatearNumero(nutrientesCalculados.gramos)} g
              </span>
              <span className="text-2xl font-bold text-slate-900">
                {nutrientesCalculados.calorias}{' '}
                <span className="text-xs font-medium text-slate-500">kcal</span>
              </span>
            </div>

            <div className="mt-3 grid grid-cols-3 gap-2 text-center">
              <div className="rounded-2xl bg-white p-2.5 ring-1 ring-inset ring-slate-200/70">
                <p className="text-[10px] font-bold uppercase text-emerald-700">
                  Proteínas
                </p>
                <p className="mt-0.5 text-sm font-bold text-slate-900">
                  {formatearNumero(nutrientesCalculados.proteinas)} g
                </p>
              </div>
              <div className="rounded-2xl bg-white p-2.5 ring-1 ring-inset ring-slate-200/70">
                <p className="text-[10px] font-bold uppercase text-sky-700">
                  Carbos
                </p>
                <p className="mt-0.5 text-sm font-bold text-slate-900">
                  {formatearNumero(nutrientesCalculados.carbohidratos)} g
                </p>
              </div>
              <div className="rounded-2xl bg-white p-2.5 ring-1 ring-inset ring-slate-200/70">
                <p className="text-[10px] font-bold uppercase text-amber-700">
                  Grasas
                </p>
                <p className="mt-0.5 text-sm font-bold text-slate-900">
                  {formatearNumero(nutrientesCalculados.grasas)} g
                </p>
              </div>
            </div>
          </div>

          {recetaActiva && !producto.sinDatosNutricionales ? (
            <div className="space-y-2">
              <button
                type="button"
                onClick={anadirARecetaYContinuar}
                disabled={nutrientesCalculados.gramos <= 0}
                className="boton-primario"
              >
                <Plus size={18} aria-hidden="true" />
                Añadir a la receta y escanear otro
              </button>

              <button
                type="button"
                onClick={confirmarParaEditor}
                disabled={nutrientesCalculados.gramos <= 0}
                className="boton-secundario"
              >
                <PencilLine size={18} aria-hidden="true" />
                Editar detalles antes de añadir
              </button>

              <button
                type="button"
                onClick={reiniciarEscaneo}
                className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-2xl px-4 text-xs font-semibold text-slate-500 transition hover:bg-slate-100 hover:text-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-marca-500"
              >
                <ScanBarcode size={16} aria-hidden="true" />
                Escanear otro código sin añadir
              </button>
            </div>
          ) : (
            <>
              <button
                type="button"
                onClick={confirmarParaEditor}
                disabled={nutrientesCalculados.gramos <= 0}
                className="boton-primario"
              >
                <Check size={18} aria-hidden="true" />
                {recetaActiva
                  ? 'Completar datos y añadir a receta'
                  : 'Revisar y ajustar plato'}
              </button>

              <button
                type="button"
                onClick={reiniciarEscaneo}
                className="boton-secundario"
              >
                <ScanBarcode size={18} aria-hidden="true" />
                Escanear otro código
              </button>
            </>
          )}
        </section>
      )}
    </div>
  );
}

export default BarcodeScanner;
