import { useEffect, useMemo, useState } from 'react';
import {
  CalendarDays,
  Pencil,
  Plus,
  Search,
  Star,
  Trash2,
  UtensilsCrossed,
  X,
} from 'lucide-react';
import { ordenarFavoritos } from '../utils/mealUtils';
import { etiquetaFecha } from '../utils/dateUtils';

function formatearGramos(valor) {
  const numero = Number(valor);
  if (!Number.isFinite(numero)) return '0';

  return new Intl.NumberFormat('es-ES', {
    maximumFractionDigits: 1,
  }).format(numero);
}

function FavoritesModal({
  abierto,
  favoritos = [],
  fecha = '',
  onCerrar,
  onRegistrarDirecto,
  onAjustarFavorito,
  onEliminarFavorito,
}) {
  const [busqueda, setBusqueda] = useState('');
  const [confirmarEliminarId, setConfirmarEliminarId] = useState(null);

  useEffect(() => {
    if (!abierto) return undefined;

    setBusqueda('');
    setConfirmarEliminarId(null);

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

  const favoritosOrdenados = useMemo(
    () => ordenarFavoritos(favoritos),
    [favoritos]
  );

  const favoritosFiltrados = useMemo(() => {
    const termino = busqueda.trim().toLowerCase();
    if (!termino) return favoritosOrdenados;

    return favoritosOrdenados.filter((item) => {
      const nombre = String(item.nombre || '').toLowerCase();
      const nota = String(item.nota || '').toLowerCase();
      return nombre.includes(termino) || nota.includes(termino);
    });
  }, [busqueda, favoritosOrdenados]);

  if (!abierto) return null;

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
        aria-labelledby="favoritos-titulo"
        className="flex max-h-[90dvh] w-full max-w-[480px] flex-col overflow-hidden rounded-t-3xl bg-white shadow-2xl sm:rounded-3xl"
        onClick={(evento) => evento.stopPropagation()}
      >
        <header className="flex items-start gap-3 border-b border-slate-200 px-5 py-4">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-amber-50 text-amber-500">
            <Star size={22} className="fill-current" aria-hidden="true" />
          </div>

          <div className="min-w-0 flex-1">
            <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-amber-600">
              Acceso rápido
            </p>
            <h2
              id="favoritos-titulo"
              className="mt-0.5 text-lg font-bold tracking-tight text-slate-900"
            >
              Platos favoritos
            </h2>
            <p className="mt-0.5 text-xs leading-5 text-slate-500">
              Registra tus comidas habituales con un toque o ajusta su ración.
            </p>
          </div>

          <button
            type="button"
            onClick={onCerrar}
            aria-label="Cerrar favoritos"
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl text-slate-500 transition hover:bg-slate-100 hover:text-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-marca-500"
          >
            <X size={20} aria-hidden="true" />
          </button>
        </header>

        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4">
          {fecha ? (
            <div className="mb-4 flex items-center gap-2 rounded-2xl bg-slate-50 px-3 py-2.5 text-xs text-slate-600">
              <CalendarDays
                size={16}
                className="shrink-0 text-slate-400"
                aria-hidden="true"
              />
              <span>
                Se registrará en{' '}
                <strong className="font-semibold">{etiquetaFecha(fecha)}</strong>
              </span>
            </div>
          ) : null}

          {favoritosOrdenados.length >= 4 ? (
            <div className="relative mb-4">
              <Search
                size={18}
                className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
                aria-hidden="true"
              />
              <input
                type="search"
                value={busqueda}
                onChange={(evento) => setBusqueda(evento.target.value)}
                placeholder="Buscar plato favorito…"
                aria-label="Buscar plato favorito"
                className="campo-base pl-10"
              />
            </div>
          ) : null}

          {favoritosOrdenados.length === 0 ? (
            <div className="flex flex-col items-center rounded-3xl border border-dashed border-slate-200 bg-slate-50 px-6 py-10 text-center">
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-white text-amber-500 shadow-sm">
                <Star size={26} aria-hidden="true" />
              </div>
              <h3 className="mt-3 text-sm font-semibold text-slate-900">
                Aún no tienes platos favoritos
              </h3>
              <p className="mt-1 max-w-[19rem] text-xs leading-5 text-slate-500">
                Cuando escanees un plato o introduzcas uno manualmente, pulsa{' '}
                <strong className="font-semibold text-slate-700">
                  Añadir plato a favoritos
                </strong>{' '}
                para reutilizarlo aquí sin volver a hacer la foto.
              </p>
            </div>
          ) : favoritosFiltrados.length === 0 ? (
            <p className="py-8 text-center text-sm text-slate-500">
              No hay platos que coincidan con "{busqueda}".
            </p>
          ) : (
            <ul className="space-y-3">
              {favoritosFiltrados.map((favorito) => {
                const confirmando = confirmarEliminarId === favorito.id;
                const totalIngredientes = Array.isArray(favorito.ingredientes)
                  ? favorito.ingredientes.length
                  : 0;
                const esReceta = Boolean(
                  favorito.esReceta || totalIngredientes > 1
                );

                return (
                  <li
                    key={favorito.id}
                    className="rounded-3xl border border-slate-200/80 bg-white p-4 shadow-sm"
                  >
                    <div className="flex gap-3">
                      {favorito.imagen ? (
                        <img
                          src={favorito.imagen}
                          alt={`Foto de ${favorito.nombre}`}
                          className="h-14 w-14 shrink-0 rounded-2xl object-cover"
                        />
                      ) : (
                        <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-amber-50 text-amber-500">
                          <UtensilsCrossed size={22} aria-hidden="true" />
                        </div>
                      )}

                      <div className="min-w-0 flex-1">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <h3 className="truncate text-sm font-semibold text-slate-900">
                              {favorito.nombre}
                            </h3>
                            {esReceta ? (
                              <span className="mt-1 inline-block rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-800 ring-1 ring-inset ring-amber-200">
                                Receta · {totalIngredientes} ing.
                              </span>
                            ) : null}
                          </div>
                          <span className="shrink-0 text-sm font-bold text-slate-900">
                            {Math.round(Number(favorito.calorias) || 0)}{' '}
                            <span className="text-xs font-medium text-slate-400">
                              kcal
                            </span>
                          </span>
                        </div>

                        <p className="mt-1.5 text-xs text-slate-500">
                          P {formatearGramos(favorito.proteinas)} g · C{' '}
                          {formatearGramos(favorito.carbohidratos)} g · G{' '}
                          {formatearGramos(favorito.grasas)} g
                        </p>

                        {favorito.nota ? (
                          <p className="mt-1 line-clamp-2 text-[11px] leading-4 text-slate-400">
                            {favorito.nota}
                          </p>
                        ) : null}
                      </div>
                    </div>

                    <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3">
                      <button
                        type="button"
                        onClick={() => onRegistrarDirecto?.(favorito)}
                        className="inline-flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-2xl bg-marca-600 px-3 text-xs font-semibold text-white transition hover:bg-marca-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-marca-500"
                      >
                        <Plus size={16} aria-hidden="true" />
                        Registrar
                      </button>

                      <button
                        type="button"
                        onClick={() => onAjustarFavorito?.(favorito)}
                        className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-2xl border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-marca-500"
                      >
                        <Pencil size={15} aria-hidden="true" />
                        Ajustar
                      </button>

                      {confirmando ? (
                        <button
                          type="button"
                          onClick={() => {
                            onEliminarFavorito?.(favorito.id);
                            setConfirmarEliminarId(null);
                          }}
                          className="inline-flex min-h-11 items-center justify-center gap-1 rounded-2xl bg-rose-600 px-3 text-xs font-semibold text-white transition hover:bg-rose-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-400"
                        >
                          <Trash2 size={15} aria-hidden="true" />
                          Confirmar
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmarEliminarId(favorito.id)}
                          aria-label={`Eliminar ${favorito.nombre} de favoritos`}
                          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl text-rose-600 transition hover:bg-rose-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-400"
                        >
                          <Trash2 size={17} aria-hidden="true" />
                        </button>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}

export default FavoritesModal;
