import { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Download,
  MoreVertical,
  PlusSquare,
  Share,
  Smartphone,
  X,
} from 'lucide-react';
import { NAVEGADORES_PWA } from '../utils/pwaEnv';

const PASOS_CHROME_ESTANDAR = [
  {
    numero: 1,
    titulo: 'Abre el menú de Chrome',
    detalle: 'Pulsa el botón de los tres puntos (⋮) arriba a la derecha.',
    Icono: MoreVertical,
  },
  {
    numero: 2,
    titulo: 'Elige "Instalar aplicación"',
    detalle:
      'En algunos Android aparece como "Añadir a pantalla de inicio".',
    Icono: PlusSquare,
  },
  {
    numero: 3,
    titulo: 'Confirma en "Instalar"',
    detalle:
      'NutriScan aparecerá como una app más y abrirá en pantalla completa.',
    Icono: Download,
  },
];

const PASOS_CHROME_IOS = [
  {
    numero: 1,
    titulo: 'Pulsa Compartir en Chrome',
    detalle: 'Toca el icono de compartir junto a la barra de direcciones.',
    Icono: Share,
  },
  {
    numero: 2,
    titulo: 'Elige "Añadir a pantalla de inicio"',
    detalle: 'Desliza hacia abajo en la hoja de acciones de iOS.',
    Icono: PlusSquare,
  },
  {
    numero: 3,
    titulo: 'Toca "Añadir"',
    detalle: 'Tendrás acceso directo con soporte de notificaciones PWA.',
    Icono: CheckCircle2,
  },
];

const PASOS_SAFARI = [
  {
    numero: 1,
    titulo: 'Abre el menú Compartir',
    detalle:
      'En iPhone/iPad pulsa el icono Compartir (cuadro con flecha) o el menú de opciones; en Mac ve a Archivo → Añadir al Dock.',
    Icono: Share,
  },
  {
    numero: 2,
    titulo: 'Pulsa "Añadir a pantalla de inicio"',
    detalle:
      'Desliza las opciones si no lo ves al principio y selecciónalo.',
    Icono: PlusSquare,
  },
  {
    numero: 3,
    titulo: 'Confirma tocando "Añadir"',
    detalle:
      'Abre el nuevo icono desde tu pantalla de inicio para iniciar el recorrido.',
    Icono: CheckCircle2,
  },
];

function InstallGuideModal({
  abierto,
  infoNavegador,
  eventoInstalacion = null,
  onInstalarDirecto,
  onYaLaInstale,
  onMasTarde,
  onOmitirDefinitivamente,
}) {
  const detectado = infoNavegador?.navegador || NAVEGADORES_PWA.OTRO;
  const esSafariInicial = detectado === NAVEGADORES_PWA.SAFARI;
  const [pestana, setPestana] = useState(
    esSafariInicial ? NAVEGADORES_PWA.SAFARI : NAVEGADORES_PWA.CHROME
  );
  const [instalando, setInstalando] = useState(false);

  useEffect(() => {
    if (!abierto) return undefined;

    setPestana(
      detectado === NAVEGADORES_PWA.SAFARI
        ? NAVEGADORES_PWA.SAFARI
        : NAVEGADORES_PWA.CHROME
    );

    const overflowOriginal = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const manejarTecla = (evento) => {
      if (evento.key === 'Escape') onMasTarde?.();
    };

    window.addEventListener('keydown', manejarTecla);
    return () => {
      document.body.style.overflow = overflowOriginal;
      window.removeEventListener('keydown', manejarTecla);
    };
  }, [abierto, detectado, onMasTarde]);

  if (!abierto) return null;

  const esChrome = pestana === NAVEGADORES_PWA.CHROME;
  const pasos = esChrome
    ? infoNavegador?.esIOS
      ? PASOS_CHROME_IOS
      : PASOS_CHROME_ESTANDAR
    : PASOS_SAFARI;

  const imagenGuia = esChrome
    ? './ayuda/instalacion/chrome-instalar.svg'
    : './ayuda/instalacion/safari-instalar.svg';

  const dispararInstalacion = async () => {
    if (!eventoInstalacion || instalando) return;
    setInstalando(true);
    try {
      await onInstalarDirecto?.();
    } finally {
      setInstalando(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/60 p-0 backdrop-blur-sm sm:items-center sm:p-4"
      onClick={(evento) => {
        if (evento.target === evento.currentTarget) onMasTarde?.();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="install-guide-title"
        className="flex max-h-[92dvh] w-full max-w-[480px] flex-col overflow-hidden rounded-t-3xl bg-white shadow-2xl sm:rounded-3xl"
        onClick={(evento) => evento.stopPropagation()}
      >
        <header className="flex items-start gap-3 border-b border-slate-200 px-5 py-4">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-marca-50 text-marca-600">
            <Smartphone size={22} aria-hidden="true" />
          </div>

          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-marca-600">
                Instala NutriScan
              </p>
              <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600">
                Navegador: {infoNavegador?.etiqueta || 'Web'}
              </span>
            </div>
            <h2
              id="install-guide-title"
              className="mt-0.5 text-lg font-bold tracking-tight text-slate-900"
            >
              Úsala como app en tu dispositivo
            </h2>
            <p className="mt-0.5 text-xs leading-5 text-slate-500">
              Acceso instantáneo sin barras del navegador y lista para
              notificaciones de hidratación.
            </p>
          </div>

          <button
            type="button"
            onClick={onMasTarde}
            aria-label="Cerrar guía de instalación"
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl text-slate-500 transition hover:bg-slate-100 hover:text-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-marca-500"
          >
            <X size={20} aria-hidden="true" />
          </button>
        </header>

        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-5 py-4">
          <div
            role="tablist"
            aria-label="Navegador para instalar"
            className="grid grid-cols-2 gap-2 rounded-2xl bg-slate-100 p-1"
          >
            {[
              { id: NAVEGADORES_PWA.CHROME, etiqueta: 'Google Chrome' },
              { id: NAVEGADORES_PWA.SAFARI, etiqueta: 'Safari (iOS / Mac)' },
            ].map((opcion) => {
              const activa = pestana === opcion.id;
              return (
                <button
                  key={opcion.id}
                  type="button"
                  role="tab"
                  aria-selected={activa}
                  onClick={() => setPestana(opcion.id)}
                  className={`min-h-11 rounded-xl px-3 text-xs font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-marca-500 ${
                    activa
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {opcion.etiqueta}
                </button>
              );
            })}
          </div>

          {detectado === NAVEGADORES_PWA.OTRO ? (
            <p className="rounded-2xl bg-slate-50 px-3 py-2 text-[11px] leading-4 text-slate-600">
              Estás usando otro navegador. Puedes seguir los pasos equivalentes
              de Chrome o abrir NutriScan en Chrome o Safari para instalarla.
            </p>
          ) : null}

          {esChrome && eventoInstalacion ? (
            <button
              type="button"
              onClick={dispararInstalacion}
              disabled={instalando}
              className="boton-primario"
            >
              <Download size={18} aria-hidden="true" />
              {instalando
                ? 'Abriendo instalador…'
                : 'Instalar NutriScan ahora'}
            </button>
          ) : null}

          <figure className="overflow-hidden rounded-2xl border border-slate-200 bg-slate-50">
            <img
              src={imagenGuia}
              alt={
                esChrome
                  ? 'Esquema visual de instalación de NutriScan en Google Chrome'
                  : 'Esquema visual de instalación de NutriScan en Safari'
              }
              className="block w-full"
            />
          </figure>

          <ol className="space-y-2.5">
            {pasos.map(({ numero, titulo, detalle, Icono }) => (
              <li
                key={numero}
                className="flex items-start gap-3 rounded-2xl border border-slate-200/80 bg-white p-3"
              >
                <span
                  className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-xs font-bold text-white ${
                    esChrome ? 'bg-marca-600' : 'bg-sky-600'
                  }`}
                >
                  {numero}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="flex items-center gap-1.5 text-sm font-semibold text-slate-900">
                    <Icono
                      size={15}
                      className={esChrome ? 'text-marca-600' : 'text-sky-600'}
                      aria-hidden="true"
                    />
                    {titulo}
                  </p>
                  <p className="mt-0.5 text-xs leading-5 text-slate-500">
                    {detalle}
                  </p>
                </div>
              </li>
            ))}
          </ol>
        </div>

        <footer className="border-t border-slate-200 bg-white px-5 py-3 pb-safe">
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={onMasTarde}
              className="boton-secundario"
            >
              Más tarde
            </button>
            <button
              type="button"
              onClick={onYaLaInstale}
              className="boton-primario"
            >
              <CheckCircle2 size={17} aria-hidden="true" />
              Ya la instalé
            </button>
          </div>

          {onOmitirDefinitivamente ? (
            <button
              type="button"
              onClick={onOmitirDefinitivamente}
              className="mt-1 inline-flex min-h-11 w-full items-center justify-center rounded-xl text-xs font-medium text-slate-500 transition hover:bg-slate-50 hover:text-slate-700"
            >
              No volver a mostrar esta guía aquí
            </button>
          ) : null}
        </footer>
      </div>
    </div>
  );
}

export default InstallGuideModal;
