import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ShieldCheck,
  Target,
  X,
} from 'lucide-react';
import NutrEvoLogo from './components/NutrEvoLogo';
import Navbar from './components/Navbar';
import Dashboard from './components/Dashboard';
import MealScanner from './components/MealScanner';
import ProgressView from './components/ProgressView';
import ProfileSettings from './components/ProfileSettings';
import InstallGuideModal from './components/InstallGuideModal';
import AppTourModal from './components/AppTourModal';
import {
  detectarNavegadorPWA,
  esModoStandalone,
  leerEstadoGuiaInstalacion,
  leerEstadoTutorialPWA,
  marcarGuiaInstalacionVista,
  marcarTutorialPWAVisto,
} from './utils/pwaEnv';
import {
  EVENTO_ERROR_ALMACENAMIENTO,
  migrarAlmacenamientoAIDB,
  useLocalStorage,
} from './hooks/useLocalStorage';
import { normalizarPerfil, PERFIL_PREDETERMINADO } from './utils/profileUtils';
import {
  aligerarRegistroConImagen,
  crearIdComida,
  normalizarComida,
  normalizarFavorito,
  rehidratarRegistroConImagen,
} from './utils/mealUtils';
import {
  eliminarImagenIDB,
  estaDisponibleIDB,
  guardarColeccionIDB,
  guardarImagenIDB,
  obtenerTodasImagenesIDB,
} from './services/indexedDbService';
import {
  guardarRegistroPesoEnLista,
  ordenarPesosCronologico,
} from './utils/progressUtils';
import { fechaDesdeISO, obtenerFechaLocalISO } from './utils/dateUtils';
import { calcularPlanNutricional } from './utils/nutritionCalc';
import {
  normalizarCardioDia,
  normalizarHistorialCardio,
  obtenerClaveDiaCardio,
} from './utils/cardioUtils';
import {
  calcularAguaRecomendada,
  construirTextoNotificacionHito,
  evaluarEstadoHitosHidratacion,
  normalizarDiaHidratacion,
  normalizarHistorialHidratacion,
} from './utils/hydrationCalc';
import { mostrarNotificacionHidratacion } from './services/hydrationNotificationService';

function App() {
  const [vista, setVista] = useState('hoy');
  const [fecha, setFecha] = useState(() => obtenerFechaLocalISO());
  const [aviso, setAviso] = useState(null);
  const [errorAlmacenamiento, setErrorAlmacenamiento] = useState('');
  const [enStandalone] = useState(() => esModoStandalone());
  const [infoNavegador] = useState(() => detectarNavegadorPWA());
  const [eventoInstalacion, setEventoInstalacion] = useState(null);
  const [guiaInstalacionAbierta, setGuiaInstalacionAbierta] = useState(
    () => !esModoStandalone() && !leerEstadoGuiaInstalacion()
  );
  const [tutorialPWAAbierto, setTutorialPWAAbierto] = useState(
    () => esModoStandalone() && !leerEstadoTutorialPWA()
  );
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
  const [favoritosGuardados, setFavoritosGuardados, , recargarFavoritos] =
    useLocalStorage('favoritos', []);
  const [pesosGuardados, setPesosGuardados, , recargarPesos] = useLocalStorage(
    'pesos',
    []
  );
  const [
    hidratacionGuardada,
    setHidratacionGuardada,
    ,
    recargarHidratacion,
  ] = useLocalStorage('hidratacion', {});
  const [cardioGuardado, setCardioGuardado, , recargarCardio] = useLocalStorage(
    'cardio',
    {}
  );
  const [alertaHitoHidratacion, setAlertaHitoHidratacion] = useState(null);
  const [tickReloj, setTickReloj] = useState(() => Date.now());
  const [imagenesIDB, setImagenesIDB] = useState({});

  const perfil = useMemo(() => normalizarPerfil(perfilGuardado), [perfilGuardado]);

  const hoyISO = obtenerFechaLocalISO(new Date(tickReloj));
  const ultimoHoyRef = useRef(hoyISO);

  useEffect(() => {
    const anteriorHoy = ultimoHoyRef.current;
    if (hoyISO && hoyISO !== anteriorHoy) {
      ultimoHoyRef.current = hoyISO;
      setFecha((fechaActual) => (fechaActual === anteriorHoy ? hoyISO : fechaActual));
    }
  }, [hoyISO]);

  const claveCardioHoy = useMemo(
    () => obtenerClaveDiaCardio({ ahora: new Date(tickReloj) }),
    [tickReloj]
  );

  const claveCardioVista = fecha || claveCardioHoy;

  const cardioHistorial = useMemo(
    () => normalizarHistorialCardio(cardioGuardado),
    [cardioGuardado]
  );

  const cardioDiaVista = useMemo(
    () =>
      normalizarCardioDia(
        cardioHistorial[claveCardioVista] || {},
        perfil.unidadActividad
      ),
    [cardioHistorial, claveCardioVista, perfil.unidadActividad]
  );

  const cardioHoy = useMemo(
    () =>
      normalizarCardioDia(
        cardioHistorial[claveCardioHoy] || {},
        perfil.unidadActividad
      ),
    [cardioHistorial, claveCardioHoy, perfil.unidadActividad]
  );

  const plan = useMemo(
    () =>
      calcularPlanNutricional({
        ...perfil,
        unidadActividad: cardioDiaVista.unidadActividad,
        km: cardioDiaVista.km,
        pasos: cardioDiaVista.pasos,
        fechaInicio: new Date(),
      }),
    [perfil, cardioDiaVista]
  );

  const planHoy = useMemo(
    () =>
      calcularPlanNutricional({
        ...perfil,
        unidadActividad: cardioHoy.unidadActividad,
        km: cardioHoy.km,
        pasos: cardioHoy.pasos,
        fechaInicio: new Date(),
      }),
    [perfil, cardioHoy]
  );

  const comidas = useMemo(
    () =>
      Array.isArray(comidasGuardadas)
        ? comidasGuardadas.map((comida) =>
            rehidratarRegistroConImagen(normalizarComida(comida), imagenesIDB)
          )
        : [],
    [comidasGuardadas, imagenesIDB]
  );

  const favoritos = useMemo(
    () =>
      Array.isArray(favoritosGuardados)
        ? favoritosGuardados.map((favorito) =>
            rehidratarRegistroConImagen(
              normalizarFavorito(favorito),
              imagenesIDB
            )
          )
        : [],
    [favoritosGuardados, imagenesIDB]
  );

  const pesos = useMemo(
    () => ordenarPesosCronologico(pesosGuardados),
    [pesosGuardados]
  );

  const hidratacionMeta = useMemo(
    () =>
      calcularAguaRecomendada({
        ...perfil,
        unidadActividad: cardioDiaVista.unidadActividad,
        km: cardioDiaVista.km,
        pasos: cardioDiaVista.pasos,
      }),
    [perfil, cardioDiaVista]
  );

  const hidratacionMetaHoy = useMemo(
    () =>
      calcularAguaRecomendada({
        ...perfil,
        unidadActividad: cardioHoy.unidadActividad,
        km: cardioHoy.km,
        pasos: cardioHoy.pasos,
      }),
    [perfil, cardioHoy]
  );

  const hidratacionHistorial = useMemo(
    () => normalizarHistorialHidratacion(hidratacionGuardada),
    [hidratacionGuardada]
  );

  const diaHidratacion = useMemo(
    () => normalizarDiaHidratacion(hidratacionHistorial[fecha] || {}),
    [hidratacionHistorial, fecha]
  );

  const diaHidratacionHoy = useMemo(
    () => normalizarDiaHidratacion(hidratacionHistorial[hoyISO] || {}),
    [hidratacionHistorial, hoyISO]
  );

  const estadoHitosVista = useMemo(
    () =>
      evaluarEstadoHitosHidratacion({
        totalMl: hidratacionMeta.totalMl,
        consumidoMl: diaHidratacion.consumidoMl,
        horaDespertar: perfil.horaDespertar,
        horaDormir: perfil.horaDormir,
        ahora: new Date(tickReloj),
        fecha,
        notificados: diaHidratacion.notificados,
      }),
    [
      hidratacionMeta.totalMl,
      diaHidratacion.consumidoMl,
      diaHidratacion.notificados,
      perfil.horaDespertar,
      perfil.horaDormir,
      tickReloj,
      fecha,
    ]
  );

  const estadoHitosHoy = useMemo(
    () =>
      evaluarEstadoHitosHidratacion({
        totalMl: hidratacionMetaHoy.totalMl,
        consumidoMl: diaHidratacionHoy.consumidoMl,
        horaDespertar: perfil.horaDespertar,
        horaDormir: perfil.horaDormir,
        ahora: new Date(tickReloj),
        fecha: hoyISO,
        notificados: diaHidratacionHoy.notificados,
      }),
    [
      hidratacionMetaHoy.totalMl,
      diaHidratacionHoy.consumidoMl,
      diaHidratacionHoy.notificados,
      perfil.horaDespertar,
      perfil.horaDormir,
      tickReloj,
      hoyISO,
    ]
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

  useEffect(() => {
    const manejarErrorAlmacen = (evento) => {
      const detalle = evento?.detail;
      if (detalle?.error) {
        setErrorAlmacenamiento(detalle.error);
      }
    };

    window.addEventListener(EVENTO_ERROR_ALMACENAMIENTO, manejarErrorAlmacen);
    return () =>
      window.removeEventListener(EVENTO_ERROR_ALMACENAMIENTO, manejarErrorAlmacen);
  }, []);

  useEffect(() => {
    const manejarPromptInstalacion = (evento) => {
      evento.preventDefault();
      setEventoInstalacion(evento);
    };

    const manejarInstalada = () => {
      setEventoInstalacion(null);
      marcarGuiaInstalacionVista(true);
      setGuiaInstalacionAbierta(false);
      setAviso({
        tipo: 'exito',
        texto: 'Nutrevo instalada. Ábrela desde tu pantalla de inicio.',
      });
    };

    window.addEventListener('beforeinstallprompt', manejarPromptInstalacion);
    window.addEventListener('appinstalled', manejarInstalada);

    return () => {
      window.removeEventListener(
        'beforeinstallprompt',
        manejarPromptInstalacion
      );
      window.removeEventListener('appinstalled', manejarInstalada);
    };
  }, []);

  // Migra automáticamente imágenes antiguas desde localStorage a IndexedDB al abrir.
  useEffect(() => {
    let cancelado = false;

    migrarAlmacenamientoAIDB().then((res) => {
      if (cancelado || !res?.ok) return;

      setImagenesIDB(res.mapaImagenes || {});
      if (res.comidasActualizadas) recargarComidas();
      if (res.favoritosActualizados) recargarFavoritos();
    });

    return () => {
      cancelado = true;
    };
  }, [recargarComidas, recargarFavoritos]);

  useEffect(() => {
    const actualizarReloj = () => setTickReloj(Date.now());
    const intervalo = window.setInterval(actualizarReloj, 30000);
    const alVolver = () => {
      if (document.visibilityState === 'visible') actualizarReloj();
    };

    window.addEventListener('focus', actualizarReloj);
    document.addEventListener('visibilitychange', alVolver);

    return () => {
      window.clearInterval(intervalo);
      window.removeEventListener('focus', actualizarReloj);
      document.removeEventListener('visibilitychange', alVolver);
    };
  }, []);

  useEffect(() => {
    if (!estadoHitosHoy.hitoANotificar) return;
    if (estadoHitosHoy.hitosAlcanzadosIds.length === 0) return;

    const hito = estadoHitosHoy.hitoANotificar;
    const texto = construirTextoNotificacionHito(hito, {
      consumidoMl: diaHidratacionHoy.consumidoMl,
      totalObjetivoMl: hidratacionMetaHoy.totalMl,
      sexo: perfil.sexo,
    });

    // Registra inmediatamente los hitos alcanzados hoy en localStorage para no
    // repetir notificaciones molestas durante el mismo día.
    setHidratacionGuardada((anterior) => {
      const mapa = normalizarHistorialHidratacion(anterior);
      const actualHoy = normalizarDiaHidratacion(mapa[hoyISO] || {});
      const notificadosActualizados = Array.from(
        new Set([...actualHoy.notificados, ...estadoHitosHoy.hitosAlcanzadosIds])
      );

      return {
        ...mapa,
        [hoyISO]: {
          ...actualHoy,
          notificados: notificadosActualizados,
        },
      };
    });

    setAlertaHitoHidratacion({
      hito,
      titulo: texto.titulo,
      texto: texto.cuerpo,
    });

    if (perfil.notificacionesHidratacion) {
      mostrarNotificacionHidratacion({
        titulo: texto.titulo,
        cuerpo: texto.cuerpo,
        etiqueta: `nutriscan-hidratacion-${hoyISO}-${hito.id}`,
      });
    }
  }, [
    estadoHitosHoy,
    hoyISO,
    diaHidratacionHoy.consumidoMl,
    hidratacionMetaHoy.totalMl,
    perfil.notificacionesHidratacion,
    perfil.sexo,
    setHidratacionGuardada,
  ]);

  const mostrarAviso = (tipo, texto) => setAviso({ tipo, texto });

  const cambiarVista = useCallback((nuevaVista) => {
    // Al tocar la pestaña "Hoy" se vuelve siempre al día actual, incluso si
    // el panel estaba mostrando una fecha histórica.
    if (nuevaVista === 'hoy') setFecha(obtenerFechaLocalISO());

    setVista(nuevaVista);
  }, []);

  const guardarComida = useCallback(
    (comida) => {
      if (!comida) return { ok: false };

      const anterior = comidas.find((item) => item.id === comida.id);
      const esEdicion = Boolean(anterior);
      let comidaFinal = normalizarComida(comida);

      // Si se registra una comida nueva mientras se consulta otro día, se
      // conserva la hora actual pero se asigna la fecha seleccionada.
      if (!esEdicion && fecha !== obtenerFechaLocalISO()) {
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

      let comidaParaGuardar = comidaFinal;
      const idbActiva = estaDisponibleIDB();

      if (idbActiva) {
        if (comidaFinal.imagen) {
          const { registroLigero, entradaImagen } = aligerarRegistroConImagen(
            comidaFinal,
            { prefijo: 'comida' }
          );
          if (entradaImagen) {
            comidaParaGuardar = registroLigero;
            setImagenesIDB((prev) => ({
              ...prev,
              [entradaImagen.id]: entradaImagen.dataUrl,
            }));
            guardarImagenIDB(entradaImagen.id, entradaImagen.dataUrl);
          }
        } else if (anterior?.imagenId) {
          // El usuario retiró la fotografía al editar: limpia el blob en IndexedDB.
          const idAnterior = anterior.imagenId;
          comidaParaGuardar = { ...comidaFinal };
          delete comidaParaGuardar.imagenId;
          setImagenesIDB((prev) => {
            const copia = { ...prev };
            delete copia[idAnterior];
            return copia;
          });
          eliminarImagenIDB(idAnterior);
        }
      }

      let listaActualizada = [];
      const resultado = setComidasGuardadas((anteriores) => {
        const lista = Array.isArray(anteriores)
          ? anteriores.map((item) => normalizarComida(item))
          : [];
        const existente = lista.some((item) => item.id === comidaParaGuardar.id);

        listaActualizada = existente
          ? lista.map((item) =>
              item.id === comidaParaGuardar.id ? comidaParaGuardar : item
            )
          : [...lista, comidaParaGuardar];
        return listaActualizada;
      });

      if (resultado && !resultado.ok) {
        setErrorAlmacenamiento(resultado.error);
        mostrarAviso('error', resultado.error);
        return resultado;
      }

      if (idbActiva) {
        guardarColeccionIDB('nutriscan_comidas', listaActualizada);
      }

      setErrorAlmacenamiento('');
      mostrarAviso(
        'exito',
        esEdicion ? 'Comida actualizada correctamente.' : 'Comida guardada correctamente.'
      );
      setVista('hoy');
      return { ok: true };
    },
    [comidas, fecha, setComidasGuardadas]
  );

  const duplicarComida = useCallback(
    (comidaOriginal, fechaDestino = fecha) => {
      if (!comidaOriginal) return { ok: false };

      const hoyISO = obtenerFechaLocalISO();
      const destinoISO = fechaDestino || fecha || hoyISO;
      const ahora = new Date();
      const fechaBase = fechaDesdeISO(destinoISO) || new Date();

      fechaBase.setHours(
        ahora.getHours(),
        ahora.getMinutes(),
        ahora.getSeconds(),
        0
      );

      const copiaRehidratada = rehidratarRegistroConImagen(
        comidaOriginal,
        imagenesIDB
      );
      let copiaComida = normalizarComida({
        ...copiaRehidratada,
        id: crearIdComida(),
        imagenId: undefined,
        creadoEn: fechaBase.toISOString(),
        ingredientes: Array.isArray(comidaOriginal.ingredientes)
          ? comidaOriginal.ingredientes.map((item) => ({ ...item }))
          : undefined,
      });

      const idbActiva = estaDisponibleIDB();
      if (idbActiva && copiaComida.imagen) {
        const { registroLigero, entradaImagen } = aligerarRegistroConImagen(
          copiaComida,
          { prefijo: 'comida', forzarNuevoId: true }
        );
        if (entradaImagen) {
          copiaComida = registroLigero;
          setImagenesIDB((prev) => ({
            ...prev,
            [entradaImagen.id]: entradaImagen.dataUrl,
          }));
          guardarImagenIDB(entradaImagen.id, entradaImagen.dataUrl);
        }
      }

      let listaActualizada = [];
      const resultado = setComidasGuardadas((anteriores) => {
        const lista = Array.isArray(anteriores)
          ? anteriores.map((item) => normalizarComida(item))
          : [];
        listaActualizada = [...lista, copiaComida];
        return listaActualizada;
      });

      if (resultado && !resultado.ok) {
        setErrorAlmacenamiento(resultado.error);
        mostrarAviso('error', resultado.error);
        return resultado;
      }

      if (idbActiva) {
        guardarColeccionIDB('nutriscan_comidas', listaActualizada);
      }

      setErrorAlmacenamiento('');
      mostrarAviso(
        'exito',
        destinoISO === hoyISO && fecha !== hoyISO
          ? 'Comida duplicada en Hoy.'
          : 'Comida duplicada correctamente.'
      );
      return { ok: true, comida: copiaComida };
    },
    [fecha, imagenesIDB, setComidasGuardadas]
  );

  const eliminarComida = useCallback(
    (id) => {
      const comidaObjetivo = Array.isArray(comidasGuardadas)
        ? comidasGuardadas.find((item) => item?.id === id)
        : null;

      let listaActualizada = [];
      const resultado = setComidasGuardadas((anteriores) => {
        listaActualizada = Array.isArray(anteriores)
          ? anteriores.filter((comida) => comida.id !== id)
          : [];
        return listaActualizada;
      });

      if (resultado && !resultado.ok) {
        setErrorAlmacenamiento(resultado.error);
        mostrarAviso('error', resultado.error);
        return resultado;
      }

      if (estaDisponibleIDB()) {
        guardarColeccionIDB('nutriscan_comidas', listaActualizada);
        if (comidaObjetivo?.imagenId) {
          eliminarImagenIDB(comidaObjetivo.imagenId);
          setImagenesIDB((prev) => {
            const copia = { ...prev };
            delete copia[comidaObjetivo.imagenId];
            return copia;
          });
        }
      }

      setErrorAlmacenamiento('');
      mostrarAviso('exito', 'Comida eliminada.');
      return { ok: true };
    },
    [comidasGuardadas, setComidasGuardadas]
  );

  const guardarPerfil = useCallback(
    (nuevoPerfil) => {
      const resultado = setPerfilGuardado(normalizarPerfil(nuevoPerfil));

      if (resultado && !resultado.ok) {
        setErrorAlmacenamiento(resultado.error);
        mostrarAviso('error', resultado.error);
        return resultado;
      }

      setErrorAlmacenamiento('');
      setPerfilConfigurado(true);
      return { ok: true };
    },
    [setPerfilGuardado]
  );

  const guardarFavorito = useCallback(
    (plato) => {
      if (!plato) return { ok: false };

      const platoConFoto = rehidratarRegistroConImagen(plato, imagenesIDB);
      let nuevoFavorito = normalizarFavorito({
        ...platoConFoto,
        id: undefined,
        imagenId: undefined,
        creadoEn: new Date().toISOString(),
      });

      let fueDuplicado = false;
      let listaActualizada = [];
      let entradaImagenNueva = null;

      const idbActiva = estaDisponibleIDB();

      const resultado = setFavoritosGuardados((anteriores) => {
        const lista = Array.isArray(anteriores)
          ? anteriores.map((item) => normalizarFavorito(item))
          : [];
        const yaExiste = lista.some(
          (item) =>
            item.nombre.trim().toLowerCase() ===
              nuevoFavorito.nombre.trim().toLowerCase() &&
            item.calorias === nuevoFavorito.calorias &&
            item.proteinas === nuevoFavorito.proteinas &&
            item.carbohidratos === nuevoFavorito.carbohidratos &&
            item.grasas === nuevoFavorito.grasas &&
            item.nota.trim().toLowerCase() ===
              nuevoFavorito.nota.trim().toLowerCase()
        );

        if (yaExiste) {
          fueDuplicado = true;
          listaActualizada = lista;
          return lista;
        }

        if (idbActiva && nuevoFavorito.imagen) {
          const aligerado = aligerarRegistroConImagen(nuevoFavorito, {
            prefijo: 'fav',
            forzarNuevoId: true,
          });
          nuevoFavorito = aligerado.registroLigero;
          entradaImagenNueva = aligerado.entradaImagen;
        }

        listaActualizada = [nuevoFavorito, ...lista];
        return listaActualizada;
      });

      if (resultado && !resultado.ok) {
        setErrorAlmacenamiento(resultado.error);
        mostrarAviso('error', resultado.error);
        return resultado;
      }

      if (!fueDuplicado && idbActiva) {
        if (entradaImagenNueva) {
          setImagenesIDB((prev) => ({
            ...prev,
            [entradaImagenNueva.id]: entradaImagenNueva.dataUrl,
          }));
          guardarImagenIDB(entradaImagenNueva.id, entradaImagenNueva.dataUrl);
        }
        guardarColeccionIDB('nutriscan_favoritos', listaActualizada);
      }

      setErrorAlmacenamiento('');
      mostrarAviso('exito', 'Plato añadido a favoritos.');
      return { ok: true, favorito: nuevoFavorito };
    },
    [imagenesIDB, setFavoritosGuardados]
  );

  const eliminarFavorito = useCallback(
    (id) => {
      const favoritoObjetivo = Array.isArray(favoritosGuardados)
        ? favoritosGuardados.find((item) => item?.id === id)
        : null;

      let listaActualizada = [];
      const resultado = setFavoritosGuardados((anteriores) => {
        listaActualizada = Array.isArray(anteriores)
          ? anteriores.filter((favorito) => favorito.id !== id)
          : [];
        return listaActualizada;
      });

      if (resultado && !resultado.ok) {
        setErrorAlmacenamiento(resultado.error);
        mostrarAviso('error', resultado.error);
        return resultado;
      }

      if (estaDisponibleIDB()) {
        guardarColeccionIDB('nutriscan_favoritos', listaActualizada);
        if (favoritoObjetivo?.imagenId) {
          eliminarImagenIDB(favoritoObjetivo.imagenId);
          setImagenesIDB((prev) => {
            const copia = { ...prev };
            delete copia[favoritoObjetivo.imagenId];
            return copia;
          });
        }
      }

      setErrorAlmacenamiento('');
      mostrarAviso('exito', 'Plato eliminado de favoritos.');
      return { ok: true };
    },
    [favoritosGuardados, setFavoritosGuardados]
  );

  const guardarPeso = useCallback(
    (nuevoRegistro) => {
      const { lista, registro, actualizoExistente, esMasReciente } =
        guardarRegistroPesoEnLista(pesosGuardados, nuevoRegistro);

      if (!registro) {
        return { ok: false, error: 'Los datos del pesaje no son válidos.' };
      }

      const resultadoPesos = setPesosGuardados(lista);
      if (resultadoPesos && !resultadoPesos.ok) {
        setErrorAlmacenamiento(resultadoPesos.error);
        mostrarAviso('error', resultadoPesos.error);
        return resultadoPesos;
      }

      let sincronizadoPerfil = false;

      if (esMasReciente) {
        const resultadoPerfil = setPerfilGuardado((anterior) =>
          normalizarPerfil({
            ...normalizarPerfil(anterior),
            pesoKg: registro.pesoKg,
          })
        );

        if (resultadoPerfil && !resultadoPerfil.ok) {
          setErrorAlmacenamiento(resultadoPerfil.error);
          mostrarAviso('error', resultadoPerfil.error);
          return resultadoPerfil;
        }

        setPerfilConfigurado(true);
        sincronizadoPerfil = true;
      }

      setErrorAlmacenamiento('');
      mostrarAviso(
        'exito',
        sincronizadoPerfil
          ? 'Peso guardado y sincronizado con tu perfil.'
          : actualizoExistente
            ? 'Registro de peso actualizado.'
            : 'Registro de peso guardado.'
      );

      return {
        ok: true,
        registro,
        actualizoExistente,
        sincronizadoPerfil,
      };
    },
    [pesosGuardados, setPerfilGuardado, setPesosGuardados]
  );

  const eliminarPeso = useCallback(
    (fechaPeso) => {
      const resultado = setPesosGuardados((anteriores) =>
        ordenarPesosCronologico(anteriores).filter(
          (item) => item.fecha !== fechaPeso
        )
      );

      if (resultado && !resultado.ok) {
        setErrorAlmacenamiento(resultado.error);
        mostrarAviso('error', resultado.error);
        return resultado;
      }

      setErrorAlmacenamiento('');
      mostrarAviso('exito', 'Registro de peso eliminado.');
      return { ok: true };
    },
    [setPesosGuardados]
  );

  const sumarAgua = useCallback(
    (mlCantidad) => {
      const ml = Math.max(0, Math.round(Number(mlCantidad) || 0));
      if (ml <= 0) return { ok: false };

      const ahora = new Date();
      const hora = `${String(ahora.getHours()).padStart(2, '0')}:${String(
        ahora.getMinutes()
      ).padStart(2, '0')}`;

      const resultado = setHidratacionGuardada((anterior) => {
        const mapa = normalizarHistorialHidratacion(anterior);
        const actual = normalizarDiaHidratacion(mapa[fecha] || {});
        const nuevoRegistro = {
          id: `agua_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          ml,
          hora,
          tipo: 'aporte',
        };

        return {
          ...mapa,
          [fecha]: {
            ...actual,
            consumidoMl: actual.consumidoMl + ml,
            registros: [...actual.registros, nuevoRegistro],
          },
        };
      });

      if (resultado && !resultado.ok) {
        setErrorAlmacenamiento(resultado.error);
        mostrarAviso('error', resultado.error);
        return resultado;
      }

      setErrorAlmacenamiento('');
      setAlertaHitoHidratacion(null);
      mostrarAviso(
        'exito',
        `+${ml >= 1000 ? `${(ml / 1000).toFixed(ml % 1000 === 0 ? 1 : 2)} L` : `${ml} ml`} de agua registrados.`
      );
      return { ok: true };
    },
    [fecha, setHidratacionGuardada]
  );

  const deshacerAgua = useCallback(() => {
    let eliminadoMl = 0;

    const resultado = setHidratacionGuardada((anterior) => {
      const mapa = normalizarHistorialHidratacion(anterior);
      const actual = normalizarDiaHidratacion(mapa[fecha] || {});
      if (actual.registros.length === 0) return mapa;

      const ultimo = actual.registros[actual.registros.length - 1];
      eliminadoMl = Number(ultimo.ml) || 0;

      return {
        ...mapa,
        [fecha]: {
          ...actual,
          consumidoMl: Math.max(0, actual.consumidoMl - eliminadoMl),
          registros: actual.registros.slice(0, -1),
        },
      };
    });

    if (resultado && !resultado.ok) {
      setErrorAlmacenamiento(resultado.error);
      mostrarAviso('error', resultado.error);
      return resultado;
    }

    if (eliminadoMl > 0) {
      mostrarAviso('exito', `Se retiró el último aporte (−${eliminadoMl} ml).`);
    }
    return { ok: true };
  }, [fecha, setHidratacionGuardada]);

  const corregirTotalAgua = useCallback(
    (nuevoTotalMl) => {
      const total = Math.max(0, Math.round(Number(nuevoTotalMl) || 0));

      const resultado = setHidratacionGuardada((anterior) => {
        const mapa = normalizarHistorialHidratacion(anterior);
        const actual = normalizarDiaHidratacion(mapa[fecha] || {});

        return {
          ...mapa,
          [fecha]: {
            ...actual,
            consumidoMl: total,
            registros: [],
          },
        };
      });

      if (resultado && !resultado.ok) {
        setErrorAlmacenamiento(resultado.error);
        mostrarAviso('error', resultado.error);
        return resultado;
      }

      setAlertaHitoHidratacion(null);
      mostrarAviso('exito', `Total de agua ajustado a ${total} ml.`);
      return { ok: true };
    },
    [fecha, setHidratacionGuardada]
  );

  const guardarCardioDia = useCallback(
    (datosCardio = {}) => {
      const diaNormalizado = normalizarCardioDia(
        datosCardio,
        perfil.unidadActividad
      );
      let mapaActualizado = {};

      const resultado = setCardioGuardado((anterior) => {
        const mapa = normalizarHistorialCardio(anterior);
        mapaActualizado = {
          ...mapa,
          [claveCardioVista]: diaNormalizado,
        };
        return mapaActualizado;
      });

      if (resultado && !resultado.ok) {
        setErrorAlmacenamiento(resultado.error);
        mostrarAviso('error', resultado.error);
        return resultado;
      }

      if (estaDisponibleIDB()) {
        guardarColeccionIDB('nutriscan_cardio', mapaActualizado);
      }

      if (diaNormalizado.unidadActividad !== perfil.unidadActividad) {
        setPerfilGuardado((anterior) =>
          normalizarPerfil({
            ...normalizarPerfil(anterior),
            unidadActividad: diaNormalizado.unidadActividad,
          })
        );
      }

      setErrorAlmacenamiento('');
      return { ok: true, cardio: diaNormalizado };
    },
    [
      claveCardioVista,
      perfil.unidadActividad,
      setCardioGuardado,
      setPerfilGuardado,
    ]
  );

  const guardarHorarioSueno = useCallback(
    (datosHorario = {}) => {
      const resultado = guardarPerfil({
        ...perfil,
        ...datosHorario,
      });
      if (resultado?.ok) {
        mostrarAviso('exito', 'Horario de hidratación actualizado.');
      }
      return resultado;
    },
    [guardarPerfil, perfil]
  );

  const alImportarRespaldo = useCallback(() => {
    recargarPerfil();
    recargarComidas();
    recargarFavoritos();
    recargarPesos();
    recargarHidratacion();
    recargarCardio();
    setFecha(obtenerFechaLocalISO());

    obtenerTodasImagenesIDB().then((mapa) => {
      setImagenesIDB(mapa || {});
    });

    try {
      setPerfilConfigurado(Boolean(window.localStorage.getItem('nutriscan_perfil')));
    } catch {
      setPerfilConfigurado(false);
    }
  }, [
    recargarPerfil,
    recargarComidas,
    recargarFavoritos,
    recargarPesos,
    recargarHidratacion,
    recargarCardio,
  ]);

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/90 pt-[env(safe-area-inset-top)] backdrop-blur">
        <div className="contenedor-app flex min-h-16 items-center gap-3">
          <NutrEvoLogo className="h-11 w-11 shrink-0 rounded-2xl shadow-sm" />

          <div className="min-w-0">
            <p className="truncate text-lg font-bold tracking-tight text-slate-900">
              Nutrevo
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
        {errorAlmacenamiento ? (
          <section
            role="alert"
            className="mb-4 rounded-3xl border border-rose-200 bg-rose-50 p-4 text-rose-800 shadow-sm"
          >
            <div className="flex items-start gap-3">
              <AlertTriangle size={20} className="mt-0.5 shrink-0 text-rose-600" aria-hidden="true" />
              <div className="min-w-0 flex-1">
                <p className="text-sm font-bold text-rose-900">
                  Almacenamiento local lleno
                </p>
                <p className="mt-1 text-xs leading-5 text-rose-800">
                  {errorAlmacenamiento}
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  {vista !== 'perfil' ? (
                    <button
                      type="button"
                      onClick={() => setVista('perfil')}
                      className="inline-flex min-h-11 items-center justify-center rounded-xl bg-rose-600 px-3.5 text-xs font-semibold text-white transition hover:bg-rose-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500"
                    >
                      Ir a copias de seguridad
                    </button>
                  ) : null}
                  <button
                    type="button"
                    onClick={() => setErrorAlmacenamiento('')}
                    className="inline-flex min-h-11 items-center justify-center gap-1 rounded-xl bg-white px-3 text-xs font-semibold text-rose-700 ring-1 ring-inset ring-rose-200 transition hover:bg-rose-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500"
                  >
                    <X size={15} aria-hidden="true" />
                    Cerrar aviso
                  </button>
                </div>
              </div>
            </div>
          </section>
        ) : null}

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
              perfil={perfil}
              cardioDia={cardioDiaVista}
              onGuardarCardio={guardarCardioDia}
              hidratacionMeta={hidratacionMeta}
              diaHidratacion={diaHidratacion}
              estadoHitos={estadoHitosVista}
              alertaHitoHidratacion={alertaHitoHidratacion}
              onDescartarAlertaHidratacion={() => setAlertaHitoHidratacion(null)}
              onSumarAgua={sumarAgua}
              onDeshacerAgua={deshacerAgua}
              onCorregirTotalAgua={corregirTotalAgua}
              onGuardarHorarioSueno={guardarHorarioSueno}
              comidas={comidasDelDia}
              favoritos={favoritos}
              fecha={fecha}
              onCambiarFecha={setFecha}
              onGuardarComida={guardarComida}
              onDuplicarComida={duplicarComida}
              onEliminarComida={eliminarComida}
              onGuardarFavorito={guardarFavorito}
              onEliminarFavorito={eliminarFavorito}
              onAbrirEscaner={() => setVista('escanear')}
              onAbrirProgreso={() => setVista('progreso')}
            />
          </div>
        ) : null}

        {vista === 'escanear' ? (
          <MealScanner
            fecha={fecha}
            favoritos={favoritos}
            onGuardarComida={guardarComida}
            onGuardarFavorito={guardarFavorito}
            onEliminarFavorito={eliminarFavorito}
            onIrAPerfil={() => setVista('perfil')}
          />
        ) : null}

        {vista === 'progreso' ? (
          <ProgressView
            perfil={perfil}
            plan={planHoy}
            pesos={pesos}
            comidas={comidas}
            onGuardarPeso={guardarPeso}
            onEliminarPeso={eliminarPeso}
          />
        ) : null}

        {vista === 'perfil' ? (
          <ProfileSettings
            perfil={perfil}
            consumidoAguaHoyMl={diaHidratacionHoy.consumidoMl}
            enStandalone={enStandalone}
            onGuardarPerfil={guardarPerfil}
            onRespaldoImportado={alImportarRespaldo}
            onAbrirGuiaInstalacion={() => {
              if (!enStandalone) setGuiaInstalacionAbierta(true);
            }}
            onAbrirTutorialApp={() => setTutorialPWAAbierto(true)}
          />
        ) : null}
      </main>

      <Navbar vista={vista} onCambiarVista={cambiarVista} />

      <InstallGuideModal
        abierto={!enStandalone && guiaInstalacionAbierta && !tutorialPWAAbierto}
        infoNavegador={infoNavegador}
        eventoInstalacion={eventoInstalacion}
        onInstalarDirecto={async () => {
          if (!eventoInstalacion) return;
          try {
            await eventoInstalacion.prompt();
            const eleccion = await eventoInstalacion.userChoice;
            if (eleccion?.outcome === 'accepted') {
              marcarGuiaInstalacionVista(true);
              setGuiaInstalacionAbierta(false);
              setEventoInstalacion(null);
              mostrarAviso(
                'exito',
                'Instalación completada. Ábrela desde tu pantalla de inicio.'
              );
            }
          } catch {
            // El usuario canceló o el navegador no completó el prompt nativo.
          }
        }}
        onYaLaInstale={() => {
          marcarGuiaInstalacionVista(true);
          setGuiaInstalacionAbierta(false);
          mostrarAviso(
            'exito',
            'Perfecto. Cuando abras el icono instalado verás el recorrido breve.'
          );
        }}
        onMasTarde={() => setGuiaInstalacionAbierta(false)}
        onOmitirDefinitivamente={() => {
          marcarGuiaInstalacionVista(true);
          setGuiaInstalacionAbierta(false);
        }}
      />

      <AppTourModal
        abierto={tutorialPWAAbierto}
        onCompletar={() => {
          marcarTutorialPWAVisto(true);
          setTutorialPWAAbierto(false);
        }}
        onSaltar={() => {
          marcarTutorialPWAVisto(true);
          setTutorialPWAAbierto(false);
        }}
      />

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
