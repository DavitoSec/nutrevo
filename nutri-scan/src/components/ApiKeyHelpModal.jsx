import { useEffect } from 'react';
import {
  CheckCircle2,
  ExternalLink,
  HelpCircle,
  Image as ImageIcon,
  ShieldCheck,
  X,
} from 'lucide-react';

function ApiKeyHelpModal({ abierto, enfoque = 'gemini', onCerrar }) {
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

  const esGratis = enfoque === 'gratis';

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/55 p-0 backdrop-blur-sm sm:items-center sm:p-4"
      onClick={(evento) => {
        if (evento.target === evento.currentTarget) onCerrar?.();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="ayuda-apikey-titulo"
        className="flex max-h-[92dvh] w-full max-w-[480px] flex-col overflow-hidden rounded-t-3xl bg-white shadow-2xl sm:rounded-3xl"
        onClick={(evento) => evento.stopPropagation()}
      >
        <header className="flex items-start gap-3 border-b border-slate-200 px-5 py-4">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-violet-50 text-violet-600">
            <HelpCircle size={22} aria-hidden="true" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-violet-600">
              Guía rápida
            </p>
            <h2
              id="ayuda-apikey-titulo"
              className="mt-0.5 text-lg font-bold tracking-tight text-slate-900"
            >
              Cómo conseguir una API key válida
            </h2>
            <p className="mt-0.5 text-xs leading-5 text-slate-500">
              {esGratis
                ? 'Pasos para activar el enrutador gratuito con visión de OpenRouter.'
                : 'Pasos para obtener tu clave de Google Gemini.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onCerrar}
            aria-label="Cerrar guía de API key"
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl text-slate-500 transition hover:bg-slate-100 hover:text-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-marca-500"
          >
            <X size={20} aria-hidden="true" />
          </button>
        </header>

        <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-5 py-5">
          <section className="rounded-3xl border border-emerald-200 bg-emerald-50/50 p-4">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-slate-900">
                1. Gemini (recomendada · gemini-3.8-flash)
              </h3>
              <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-800">
                Recomendada
              </span>
            </div>

            <ol className="mt-3 list-decimal space-y-1.5 pl-4 text-xs leading-5 text-slate-700">
              <li>
                Abre <strong>Google AI Studio</strong> e inicia sesión con tu cuenta de Google.
              </li>
              <li>
                En el menú izquierdo, entra en <strong>Get API key</strong> y pulsa{' '}
                <strong>Create API key</strong>.
              </li>
              <li>
                Selecciona un proyecto (o créalo allí mismo) y copia la clave que empieza por{' '}
                <code className="rounded bg-white px-1 py-0.5 text-[11px]">AIza...</code>.
              </li>
              <li>
                Pégala en NutriScan con la opción <strong>Gemini (recomendada)</strong> y pulsa{' '}
                <strong>Guardar IA</strong>.
              </li>
            </ol>

            <p className="mt-3 rounded-2xl border border-amber-200 bg-amber-50/90 px-3 py-2 text-[11px] leading-5 text-amber-900">
              <strong>Nota importante:</strong> para usar la API de Gemini sin
              restricciones necesitas añadir crédito en{' '}
              <strong>Google AI Studio / Google Cloud Billing</strong> (importe
              mínimo <strong>5 €</strong>).
            </p>

            <a
              href="https://aistudio.google.com/apikey"
              target="_blank"
              rel="noopener noreferrer"
              className="mt-3 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-2xl bg-emerald-600 px-4 text-xs font-semibold text-white transition hover:bg-emerald-700"
            >
              <ExternalLink size={15} aria-hidden="true" />
              Abrir Google AI Studio
            </a>

            <figure className="mt-3 overflow-hidden rounded-2xl border border-emerald-200 bg-white">
              <img
                src="./ayuda/guia-gemini-aistudio.svg"
                alt="Esquema visual de los pasos para crear una clave en Google AI Studio"
                className="w-full"
              />
              <figcaption className="flex items-center gap-1.5 border-t border-slate-100 px-3 py-2 text-[11px] text-slate-500">
                <ImageIcon size={13} className="shrink-0" aria-hidden="true" />
                <span>Esquema guía</span>
              </figcaption>
            </figure>
          </section>

          <section className="rounded-3xl border border-indigo-200 bg-indigo-50/40 p-4">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-slate-900">
                2. Gratis (OpenRouter Free con visión)
              </h3>
              <span className="rounded-full bg-indigo-100 px-2 py-0.5 text-[10px] font-bold text-indigo-800">
                Sin tarjeta
              </span>
            </div>

            <ol className="mt-3 list-decimal space-y-1.5 pl-4 text-xs leading-5 text-slate-700">
              <li>
                Regístrate gratis en <strong>OpenRouter</strong> (no exige tarjeta para modelos{' '}
                <code>:free</code> ni para el enrutador <code>openrouter/free</code>).
              </li>
              <li>
                Ve a <strong>Settings → Keys</strong> y pulsa <strong>Create Key</strong>.
              </li>
              <li>
                Copia tu clave{' '}
                <code className="rounded bg-white px-1 py-0.5 text-[11px]">sk-or-v1-...</code> y
                pégala en NutriScan bajo la opción <strong>Gratis</strong>.
              </li>
            </ol>

            <a
              href="https://openrouter.ai/settings/keys"
              target="_blank"
              rel="noopener noreferrer"
              className="mt-3 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-2xl bg-indigo-600 px-4 text-xs font-semibold text-white transition hover:bg-indigo-700"
            >
              <ExternalLink size={15} aria-hidden="true" />
              Abrir OpenRouter Keys
            </a>

            <figure className="mt-3 overflow-hidden rounded-2xl border border-indigo-200 bg-white">
              <img
                src="./ayuda/guia-gratis-deepseek.svg"
                alt="Esquema visual para obtener una clave gratuita en OpenRouter"
                className="w-full"
              />
              <figcaption className="flex items-center gap-1.5 border-t border-slate-100 px-3 py-2 text-[11px] text-slate-500">
                <ImageIcon size={13} className="shrink-0" aria-hidden="true" />
                <span>
                  OpenRouter selecciona automáticamente un modelo gratuito compatible con imágenes según disponibilidad.
                </span>
              </figcaption>
            </figure>
          </section>

          <div className="flex items-start gap-2 rounded-2xl bg-slate-50 px-3.5 py-3 text-xs leading-5 text-slate-600">
            <ShieldCheck size={17} className="mt-0.5 shrink-0 text-marca-600" aria-hidden="true" />
            <p>
              <CheckCircle2 size={13} className="mr-1 inline text-marca-600" aria-hidden="true" />
              Tu clave se guarda únicamente en el <code>localStorage</code> de este dispositivo y
              nunca se exporta en los respaldos <code>.json</code>.
            </p>
          </div>
        </div>

        <footer className="border-t border-slate-200 bg-white px-4 py-3 pb-safe">
          <button type="button" onClick={onCerrar} className="boton-primario">
            Entendido
          </button>
        </footer>
      </div>
    </div>
  );
}

export default ApiKeyHelpModal;
