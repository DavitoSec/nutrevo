import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  Download,
  Droplets,
  Dumbbell,
  ExternalLink,
  Eye,
  EyeOff,
  HelpCircle,
  KeyRound,
  Loader2,
  Moon,
  RotateCcw,
  Save,
  Scale,
  ShieldCheck,
  SlidersHorizontal,
  Smartphone,
  Sparkles,
  Sun,
  Target,
  Trash2,
  TrendingDown,
  TrendingUp,
  Upload,
  UserRound,
} from 'lucide-react';
import ApiKeyHelpModal from './ApiKeyHelpModal';
import HydrationNotificationsControl from './HydrationNotificationsControl';
import {
  OBJETIVOS,
  SEXOS,
  ajustarMacrosPersonalizados,
  calcularPlanNutricional,
  determinarObjetivoPorPeso,
  limitarRitmoSemanal,
  obtenerRangoRitmo,
  obtenerRitmoInicial,
} from '../utils/nutritionCalc';
import { normalizarPerfil } from '../utils/profileUtils';
import {
  HORA_DESPERTAR_DEFECTO,
  HORA_DORMIR_DEFECTO,
  calcularAguaRecomendada,
  calcularHitosHidratacion,
  formatearAguaLitros,
} from '../utils/hydrationCalc';
import {
  COMPANIAS_OTRA,
  MODELOS_GEMINI,
  MODELOS_PREDETERMINADOS,
  MODELO_GRATIS_PRINCIPAL,
  PROVEEDORES_IA,
  eliminarApiKey,
  guardarApiKey,
  guardarConfiguracionIA,
  obtenerConfiguracionIA,
  obtenerResumenClavesGuardadas,
} from '../services/aiVisionService';
import { estimarCosteFotosIA } from '../utils/aiCostEstimator';
import {
  TOPE_ESTRICTO_IMAGEN_BYTES,
  UMBRAL_AVISO_IMAGEN_BYTES,
  analizarRespaldoAntesDeImportar,
  descargarRespaldo,
  formatearTamanioAlmacenamiento,
  importarRespaldo,
} from '../hooks/useLocalStorage';
import { obtenerResumenAlmacenIDB } from '../services/indexedDbService';

const NUMERO_ES = new Intl.NumberFormat('es-ES', { maximumFractionDigits: 0 });
const DECIMAL_ES = new Intl.NumberFormat('es-ES', { maximumFractionDigits: 1 });
const RITMO_ES = new Intl.NumberFormat('es-ES', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

const OPCIONES_OBJETIVO = [
  {
    id: OBJETIVOS.DEFICIT,
    etiqueta: 'Déficit',
    descripcion: 'Perder grasa',
    Icono: TrendingDown,
  },
  {
    id: OBJETIVOS.MANTENIMIENTO,
    etiqueta: 'Mantener',
    descripcion: 'Conservar peso',
    Icono: Scale,
  },
  {
    id: OBJETIVOS.SUPERAVIT,
    etiqueta: 'Superávit',
    descripcion: 'Ganar músculo',
    Icono: TrendingUp,
  },
];

const ESTILOS_ESTADO_RITMO = {
  recomendado: 'bg-marca-50 text-marca-700 ring-marca-200',
  conservador: 'bg-sky-50 text-sky-700 ring-sky-200',
  agresivo: 'bg-rose-50 text-rose-700 ring-rose-200',
  mantenimiento: 'bg-slate-100 text-slate-600 ring-slate-200',
};

function aNumero(valor, valorPorDefecto = 0) {
  const numero = Number(String(valor ?? '').replace(',', '.'));
  return Number.isFinite(numero) ? numero : valorPorDefecto;
}

function perfilAFormulario(perfil) {
  return {
    sexo: perfil.sexo,
    edad: String(perfil.edad),
    pesoKg: String(perfil.pesoKg),
    pesoObjetivoKg: String(perfil.pesoObjetivoKg),
    alturaCm: String(perfil.alturaCm),
    porcentajeGrasa:
      perfil.porcentajeGrasa !== '' && perfil.porcentajeGrasa !== undefined
        ? String(perfil.porcentajeGrasa)
        : '',
    diasEntrenamiento: String(perfil.diasEntrenamiento),
    ritmoSemanalKg: perfil.ritmoSemanalKg,
    horaDespertar: perfil.horaDespertar || HORA_DESPERTAR_DEFECTO,
    horaDormir: perfil.horaDormir || HORA_DORMIR_DEFECTO,
    macrosPersonalizados: perfil.macrosPersonalizados || null,
  };
}

function formatearKcal(valor) {
  return NUMERO_ES.format(Math.round(aNumero(valor)));
}

function formatearGramos(valor) {
  return DECIMAL_ES.format(aNumero(valor));
}

function formatearRitmo(valor) {
  return RITMO_ES.format(aNumero(valor));
}

function ErrorCampo({ mensaje }) {
  if (!mensaje) return null;

  return (
    <p role="alert" className="mt-1 text-[11px] leading-4 text-rose-600">
      {mensaje}
    </p>
  );
}

function ProfileSettings({
  perfil,
  consumidoAguaHoyMl = 0,
  enStandalone = false,
  onGuardarPerfil,
  onRespaldoImportado,
  onAbrirGuiaInstalacion,
  onAbrirTutorialApp,
}) {
  const [formulario, setFormulario] = useState(() => perfilAFormulario(perfil));
  const [errores, setErrores] = useState({});
  const [mensajePerfil, setMensajePerfil] = useState('');
  const [errorGuardadoPerfil, setErrorGuardadoPerfil] = useState('');
  const [avisoMacrosAbierto, setAvisoMacrosAbierto] = useState(false);
  const [editorMacrosAbierto, setEditorMacrosAbierto] = useState(() =>
    Boolean(perfil.macrosPersonalizados)
  );
  const [avisoLimiteMacros, setAvisoLimiteMacros] = useState('');
  const [mensajeMacros, setMensajeMacros] = useState('');

  const [configIA, setConfigIA] = useState(() => obtenerConfiguracionIA());
  const [resumenClaves, setResumenClaves] = useState(() =>
    obtenerResumenClavesGuardadas()
  );
  const [proveedor, setProveedor] = useState(configIA.proveedor);
  const [compania, setCompania] = useState(configIA.compania || 'gpt');
  const [modelo, setModelo] = useState(configIA.modelo);
  const [apiKey, setApiKey] = useState('');
  const [mostrarClave, setMostrarClave] = useState(false);
  const [mensajeIA, setMensajeIA] = useState(null);
  const [ayudaIA, setAyudaIA] = useState(null);

  const [archivoRespaldo, setArchivoRespaldo] = useState(null);
  const [analisisRespaldo, setAnalisisRespaldo] = useState(null);
  const [omitirImagenesPesadas, setOmitirImagenesPesadas] = useState(false);
  const [mensajeRespaldo, setMensajeRespaldo] = useState(null);
  const [importando, setImportando] = useState(false);
  const [exportando, setExportando] = useState(false);
  const [resumenIDB, setResumenIDB] = useState(null);
  const archivoRespaldoRef = useRef(null);

  useEffect(() => {
    let cancelado = false;
    obtenerResumenAlmacenIDB().then((res) => {
      if (!cancelado) setResumenIDB(res);
    });
    return () => {
      cancelado = true;
    };
  }, []);

  useEffect(() => {
    setFormulario(perfilAFormulario(perfil));
    setErrores({});
    setEditorMacrosAbierto(Boolean(perfil.macrosPersonalizados));
    setAvisoLimiteMacros('');
  }, [perfil]);

  useEffect(() => {
    if (!avisoMacrosAbierto) return undefined;

    const manejarTecla = (evento) => {
      if (evento.key === 'Escape') setAvisoMacrosAbierto(false);
    };

    window.addEventListener('keydown', manejarTecla);
    return () => window.removeEventListener('keydown', manejarTecla);
  }, [avisoMacrosAbierto]);

  const edad = aNumero(formulario.edad);
  const pesoActual = aNumero(formulario.pesoKg);
  const pesoObjetivo = aNumero(formulario.pesoObjetivoKg);
  const altura = aNumero(formulario.alturaCm);
  const diasEntrenamiento = aNumero(formulario.diasEntrenamiento);

  const objetivoActual =
    pesoActual > 0 && pesoObjetivo > 0
      ? determinarObjetivoPorPeso(pesoActual, pesoObjetivo)
      : OBJETIVOS.MANTENIMIENTO;
  const rangoRitmo = obtenerRangoRitmo(objetivoActual);
  const ritmoSemanal =
    objetivoActual === OBJETIVOS.MANTENIMIENTO
      ? 0
      : limitarRitmoSemanal(
          formulario.ritmoSemanalKg > 0
            ? formulario.ritmoSemanalKg
            : obtenerRitmoInicial(objetivoActual),
          objetivoActual
        );

  const plan = useMemo(
    () =>
      calcularPlanNutricional({
        sexo: formulario.sexo,
        edad,
        pesoKg: pesoActual,
        pesoObjetivoKg: pesoObjetivo || pesoActual,
        alturaCm: altura,
        diasEntrenamiento,
        km: 0,
        pasos: 0,
        ritmoSemanalKg: ritmoSemanal,
        macrosPersonalizados: formulario.macrosPersonalizados,
        fechaInicio: new Date(),
      }),
    [
      formulario.sexo,
      formulario.macrosPersonalizados,
      edad,
      pesoActual,
      pesoObjetivo,
      altura,
      diasEntrenamiento,
      ritmoSemanal,
    ]
  );

  const planHidratacion = useMemo(
    () =>
      calcularAguaRecomendada({
        pesoKg: pesoActual,
        alturaCm: altura,
        sexo: formulario.sexo,
        porcentajeGrasa: formulario.porcentajeGrasa,
        diasEntrenamiento,
        km: 0,
        pasos: 0,
      }),
    [
      pesoActual,
      altura,
      formulario.sexo,
      formulario.porcentajeGrasa,
      diasEntrenamiento,
    ]
  );

  const hitosHidratacion = useMemo(
    () =>
      calcularHitosHidratacion({
        totalMl: planHidratacion.totalMl,
        horaDespertar: formulario.horaDespertar,
        horaDormir: formulario.horaDormir,
      }),
    [
      planHidratacion.totalMl,
      formulario.horaDespertar,
      formulario.horaDormir,
    ]
  );

  const estimacionCosteIA = useMemo(
    () => estimarCosteFotosIA({ proveedor, compania, modelo }),
    [proveedor, compania, modelo]
  );

  const porcentajeRango = (valor) =>
    rangoRitmo.maximo > rangoRitmo.minimo
      ? ((valor - rangoRitmo.minimo) /
          (rangoRitmo.maximo - rangoRitmo.minimo)) *
        100
      : 0;
  const inicioRecomendado = Math.min(
    100,
    Math.max(0, porcentajeRango(rangoRitmo.recomendadoMinimo))
  );
  const finRecomendado = Math.min(
    100,
    Math.max(0, porcentajeRango(rangoRitmo.recomendadoMaximo))
  );
  const gradienteRitmo = `linear-gradient(to right, #f59e0b 0%, #f59e0b ${inicioRecomendado}%, #10b981 ${inicioRecomendado}%, #10b981 ${finRecomendado}%, #f59e0b ${finRecomendado}%, #f59e0b 100%)`;
  const claseEstadoRitmo =
    ESTILOS_ESTADO_RITMO[plan.estadoRitmo.estado] ||
    ESTILOS_ESTADO_RITMO.mantenimiento;

  const actualizarCampo = (campo, valor) => {
    setFormulario((anterior) => ({ ...anterior, [campo]: valor }));
    setMensajePerfil('');
    setErrorGuardadoPerfil('');

    setErrores((anteriores) => {
      if (!anteriores[campo]) return anteriores;
      const copia = { ...anteriores };
      delete copia[campo];
      return copia;
    });
  };

  const cambiarObjetivo = (nuevoObjetivo) => {
    const peso = aNumero(formulario.pesoKg);

    if (peso <= 0) {
      setErrores((anteriores) => ({
        ...anteriores,
        pesoKg: 'Introduce tu peso actual para calcular el objetivo.',
      }));
      return;
    }

    let nuevoPesoObjetivo = aNumero(formulario.pesoObjetivoKg, peso);

    if (nuevoObjetivo === OBJETIVOS.MANTENIMIENTO) {
      nuevoPesoObjetivo = peso;
    } else if (nuevoObjetivo === OBJETIVOS.DEFICIT) {
      if (peso <= 30) {
        setErrores((anteriores) => ({
          ...anteriores,
          pesoObjetivoKg:
            'Tu peso actual no permite un objetivo menor dentro del rango admitido.',
        }));
        return;
      }

      if (nuevoPesoObjetivo >= peso) {
        nuevoPesoObjetivo = Math.max(30, Math.round((peso - 5) * 10) / 10);
      }
    } else {
      if (peso >= 300) {
        setErrores((anteriores) => ({
          ...anteriores,
          pesoObjetivoKg:
            'Tu peso actual no permite un objetivo mayor dentro del rango admitido.',
        }));
        return;
      }

      if (nuevoPesoObjetivo <= peso) {
        nuevoPesoObjetivo = Math.min(300, Math.round((peso + 5) * 10) / 10);
      }
    }

    setFormulario((anterior) => ({
      ...anterior,
      pesoObjetivoKg: String(nuevoPesoObjetivo),
      ritmoSemanalKg:
        nuevoObjetivo === OBJETIVOS.MANTENIMIENTO
          ? 0
          : obtenerRitmoInicial(nuevoObjetivo),
    }));
    setMensajePerfil('');
    setErrores((anteriores) => {
      const copia = { ...anteriores };
      delete copia.pesoObjetivoKg;
      return copia;
    });
  };

  const validarFormulario = () => {
    const nuevosErrores = {};

    if (aNumero(formulario.edad) < 14 || aNumero(formulario.edad) > 100) {
      nuevosErrores.edad = 'Introduce una edad entre 14 y 100 años.';
    }

    if (pesoActual < 30 || pesoActual > 300) {
      nuevosErrores.pesoKg = 'Introduce un peso entre 30 y 300 kg.';
    }

    if (pesoObjetivo < 30 || pesoObjetivo > 300) {
      nuevosErrores.pesoObjetivoKg =
        'Introduce un peso objetivo entre 30 y 300 kg.';
    }

    if (altura < 100 || altura > 250) {
      nuevosErrores.alturaCm = 'Introduce una altura entre 100 y 250 cm.';
    }

    if (String(formulario.porcentajeGrasa || '').trim() !== '') {
      const grasa = aNumero(formulario.porcentajeGrasa, -1);
      if (grasa < 4 || grasa > 65) {
        nuevosErrores.porcentajeGrasa =
          'Introduce un % de grasa válido entre 4 y 65 (o déjalo vacío).';
      }
    }

    if (
      formulario.horaDespertar &&
      formulario.horaDormir &&
      formulario.horaDespertar === formulario.horaDormir
    ) {
      nuevosErrores.horarioSueno =
        'La hora de despertar y la de dormir deben ser distintas.';
    }

    if (diasEntrenamiento < 0 || diasEntrenamiento > 7) {
      nuevosErrores.diasEntrenamiento = 'Elige entre 0 y 7 días de fuerza.';
    }

    setErrores(nuevosErrores);
    return nuevosErrores;
  };

  const construirPerfilFinal = (override = {}) =>
    normalizarPerfil({
      sexo: formulario.sexo,
      edad,
      pesoKg: pesoActual,
      pesoObjetivoKg: pesoObjetivo,
      alturaCm: altura,
      porcentajeGrasa:
        String(formulario.porcentajeGrasa || '').trim() === ''
          ? ''
          : aNumero(formulario.porcentajeGrasa),
      diasEntrenamiento,
      unidadActividad: perfil.unidadActividad,
      km: 0,
      pasos: 0,
      ritmoSemanalKg: ritmoSemanal,
      horaDespertar: formulario.horaDespertar,
      horaDormir: formulario.horaDormir,
      notificacionesHidratacion: Boolean(perfil.notificacionesHidratacion),
      macrosPersonalizados:
        override.macrosPersonalizados !== undefined
          ? override.macrosPersonalizados
          : formulario.macrosPersonalizados,
    });

  const confirmarEdicionManualMacros = () => {
    setAvisoMacrosAbierto(false);
    setMensajeMacros('');
    setAvisoLimiteMacros('');

    const inicial = ajustarMacrosPersonalizados({
      pesoKg: pesoActual || 75,
      caloriasObjetivo: plan.caloriasObjetivo,
      macroEditado: 'proteinas',
      valorGramos: (plan.macrosPersonalizados || plan.macrosRecomendados)?.proteinas_g ?? plan.macros.proteinas_g,
      actuales: plan.macrosRecomendados || plan.macros,
    });

    setFormulario((anterior) => ({
      ...anterior,
      macrosPersonalizados: anterior.macrosPersonalizados || {
        activo: true,
        proteinas_g: inicial.macros.proteinas_g,
        carbohidratos_g: inicial.macros.carbohidratos_g,
        grasas_g: inicial.macros.grasas_g,
      },
    }));
    setEditorMacrosAbierto(true);
  };

  const moverSliderMacro = (macroEditado, valorTexto) => {
    const valorNumerico = Math.round(aNumero(valorTexto));
    const ajuste = ajustarMacrosPersonalizados({
      pesoKg: pesoActual || 75,
      caloriasObjetivo: plan.caloriasObjetivo,
      macroEditado,
      valorGramos: valorNumerico,
      actuales: plan.macros,
    });

    const rango = ajuste.limites?.[macroEditado];
    let aviso = ajuste.avisoLimite || '';
    if (!aviso && rango) {
      if (valorNumerico <= rango.min) {
        aviso = `Has alcanzado el mínimo fisiológico de seguridad (${rango.min} g).`;
      } else if (valorNumerico >= rango.max) {
        aviso = `Has alcanzado el límite máximo de seguridad (${rango.max} g).`;
      }
    }

    setAvisoLimiteMacros(aviso);
    setMensajeMacros('');
    setMensajePerfil('');
    setFormulario((anterior) => ({
      ...anterior,
      macrosPersonalizados: {
        activo: true,
        proteinas_g: ajuste.macros.proteinas_g,
        carbohidratos_g: ajuste.macros.carbohidratos_g,
        grasas_g: ajuste.macros.grasas_g,
      },
    }));
  };

  const restaurarMacrosRecomendados = () => {
    setFormulario((anterior) => ({
      ...anterior,
      macrosPersonalizados: null,
    }));
    setEditorMacrosAbierto(false);
    setAvisoLimiteMacros('');
    setMensajePerfil('');

    const erroresValidacion = validarFormulario();
    if (Object.keys(erroresValidacion).length === 0) {
      const resultado = onGuardarPerfil?.(
        construirPerfilFinal({ macrosPersonalizados: null })
      );
      if (resultado && resultado.ok === false) {
        setErrorGuardadoPerfil(
          resultado.error || 'No se pudo guardar el perfil en el almacenamiento local.'
        );
        return;
      }
      setErrorGuardadoPerfil('');
    }

    setMensajeMacros('Valores recomendados restaurados.');
  };

  const guardarMacrosManuales = () => {
    setMensajeMacros('');
    const erroresValidacion = validarFormulario();
    if (Object.keys(erroresValidacion).length > 0) {
      setMensajePerfil('');
      setErrorGuardadoPerfil('');
      return;
    }

    const resultado = onGuardarPerfil?.(construirPerfilFinal());
    if (resultado && resultado.ok === false) {
      setErrorGuardadoPerfil(
        resultado.error || 'No se pudo guardar el perfil en el almacenamiento local.'
      );
      return;
    }

    setErrorGuardadoPerfil('');
    setMensajeMacros('Reparto manual de macros guardado.');
  };

  const guardarPerfil = (evento) => {
    evento.preventDefault();

    const erroresValidacion = validarFormulario();
    if (Object.keys(erroresValidacion).length > 0) {
      setMensajePerfil('');
      setErrorGuardadoPerfil('');
      return;
    }

    const perfilFinal = construirPerfilFinal();
    const resultado = onGuardarPerfil?.(perfilFinal);

    if (resultado && resultado.ok === false) {
      setMensajePerfil('');
      setErrorGuardadoPerfil(
        resultado.error || 'No se pudo guardar el perfil en el almacenamiento local.'
      );
      return;
    }

    setErrorGuardadoPerfil('');
    setMensajeMacros('');
    setMensajePerfil('Perfil guardado. Tus metas diarias ya están actualizadas.');
  };

  const guardarAjustesIA = () => {
    setMensajeIA(null);
    const clave = apiKey.trim();
    const estadoProveedorActual = obtenerConfiguracionIA({
      proveedor,
      compania,
    });

    if (clave) {
      if (proveedor === PROVEEDORES_IA.GRATIS) {
        if (clave.startsWith('AIza')) {
          setMensajeIA({
            tipo: 'error',
            texto:
              'Esa clave es de Google Gemini (AIza...). En la opción Gratis debes pegar una clave gratuita de OpenRouter (sk-or-v1-...).',
          });
          return;
        }
        if (clave.startsWith('sk-') && !clave.startsWith('sk-or-')) {
          setMensajeIA({
            tipo: 'error',
            texto:
              'En la opción Gratis debes usar una clave de OpenRouter (empieza por sk-or-v1-...), no de otro proveedor.',
          });
          return;
        }
      } else if (
        proveedor === PROVEEDORES_IA.GEMINI &&
        clave.startsWith('sk-or-')
      ) {
        setMensajeIA({
          tipo: 'error',
          texto:
            'Has pegado una clave de OpenRouter (sk-or-...). Cambia a la pestaña Gratis o introduce tu clave de Gemini (AIza...).',
        });
        return;
      }

      const resultadoClave = guardarApiKey(clave, { proveedor, compania });
      if (!resultadoClave.ok) {
        setMensajeIA({ tipo: 'error', texto: resultadoClave.error });
        return;
      }
    } else if (!estadoProveedorActual.tieneApiKey) {
      setMensajeIA({
        tipo: 'error',
        texto:
          proveedor === PROVEEDORES_IA.GRATIS
            ? 'Introduce una clave gratuita de OpenRouter (sk-or-v1-...) antes de guardar la opción Gratis.'
            : 'Introduce una clave de API para este proveedor antes de guardar.',
      });
      return;
    }

    const resultado = guardarConfiguracionIA({ proveedor, compania, modelo });
    if (!resultado.ok) {
      setMensajeIA({ tipo: 'error', texto: resultado.error });
      return;
    }

    const nuevaConfiguracion = obtenerConfiguracionIA({
      proveedor,
      compania,
    });
    setConfigIA(nuevaConfiguracion);
    setResumenClaves(obtenerResumenClavesGuardadas());
    setProveedor(nuevaConfiguracion.proveedor);
    setCompania(nuevaConfiguracion.compania || 'gpt');
    setModelo(nuevaConfiguracion.modelo);
    setApiKey('');
    setMostrarClave(false);
    setMensajeIA({
      tipo: 'ok',
      texto: 'Configuración de IA guardada en este dispositivo.',
    });
  };

  const quitarClaveIA = () => {
    const eliminada = eliminarApiKey({ proveedor, compania });
    const nuevaConfiguracion = obtenerConfiguracionIA({
      proveedor,
      compania,
    });
    setConfigIA(nuevaConfiguracion);
    setResumenClaves(obtenerResumenClavesGuardadas());

    setMensajeIA(
      eliminada
        ? { tipo: 'ok', texto: 'Clave eliminada para este proveedor.' }
        : { tipo: 'error', texto: 'No se pudo eliminar la clave local.' }
    );
  };

  const cambiarProveedor = (nuevoProveedor) => {
    setProveedor(nuevoProveedor);
    if (nuevoProveedor === PROVEEDORES_IA.OTRA) {
      const info = COMPANIAS_OTRA[compania] || COMPANIAS_OTRA.gpt;
      setModelo(info.modelos[0]);
    } else {
      setModelo(MODELOS_PREDETERMINADOS[nuevoProveedor]);
    }
    setConfigIA(
      obtenerConfiguracionIA({
        proveedor: nuevoProveedor,
        compania,
      })
    );
    setApiKey('');
    setMostrarClave(false);
    setMensajeIA(null);
  };

  const cambiarCompania = (nuevaCompania) => {
    setCompania(nuevaCompania);
    const info = COMPANIAS_OTRA[nuevaCompania] || COMPANIAS_OTRA.gpt;
    setModelo(info.modelos[0]);
    setConfigIA(
      obtenerConfiguracionIA({
        proveedor: PROVEEDORES_IA.OTRA,
        compania: nuevaCompania,
      })
    );
    setApiKey('');
    setMostrarClave(false);
    setMensajeIA(null);
  };

  const exportarRespaldo = async () => {
    if (exportando) return;
    setExportando(true);
    setMensajeRespaldo(null);

    try {
      const resultado = await descargarRespaldo();

      setMensajeRespaldo(
        resultado.ok
          ? { tipo: 'ok', texto: resultado.mensaje }
          : { tipo: 'error', texto: resultado.error }
      );
    } finally {
      setExportando(false);
    }
  };

  const seleccionarArchivoRespaldo = async (evento) => {
    const archivo = evento.target.files?.[0];
    evento.target.value = '';

    if (!archivo) return;

    setMensajeRespaldo(null);
    setAnalisisRespaldo(null);

    const analisis = await analizarRespaldoAntesDeImportar(archivo);

    if (!analisis.ok) {
      setArchivoRespaldo(null);
      setOmitirImagenesPesadas(false);
      setMensajeRespaldo({ tipo: 'error', texto: analisis.error });
      return;
    }

    setArchivoRespaldo(archivo);
    setAnalisisRespaldo(analisis);
    setOmitirImagenesPesadas(Boolean(analisis.imagenes?.superaTopeEstricto));
  };

  const importarArchivoRespaldo = async (reemplazar) => {
    if (!archivoRespaldo || importando) return;

    setImportando(true);
    setMensajeRespaldo(null);

    const resultado = await importarRespaldo(archivoRespaldo, {
      reemplazar,
      omitirImagenesPesadas,
    });

    setImportando(false);

    if (!resultado.ok) {
      setMensajeRespaldo({ tipo: 'error', texto: resultado.error });
      return;
    }

    setMensajeRespaldo({
      tipo: 'ok',
      texto: `${resultado.mensaje}${
        resultado.advertencia ? ` ${resultado.advertencia}` : ''
      }`,
    });
    setArchivoRespaldo(null);
    setAnalisisRespaldo(null);
    setOmitirImagenesPesadas(false);

    // El respaldo puede incluir el proveedor y el modelo de IA: se refrescan
    // para que esta pantalla muestre la configuración importada.
    const configuracionImportada = obtenerConfiguracionIA();
    setConfigIA(configuracionImportada);
    setResumenClaves(obtenerResumenClavesGuardadas());
    setProveedor(configuracionImportada.proveedor);
    setCompania(configuracionImportada.compania || 'gpt');
    setModelo(configuracionImportada.modelo);
    setApiKey('');
    setMostrarClave(false);

    obtenerResumenAlmacenIDB().then((res) => setResumenIDB(res));

    onRespaldoImportado?.();
  };

  return (
    <div className="space-y-5">
      <header>
        <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-marca-600">
          Tu perfil
        </p>
        <div className="mt-1 flex items-center gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-marca-50 text-marca-600">
            <UserRound size={22} aria-hidden="true" />
          </div>
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              Perfil y ajustes
            </h1>
            <p className="text-xs text-slate-500">
              Tus datos se guardan solo en este dispositivo.
            </p>
          </div>
        </div>
      </header>
      <form onSubmit={guardarPerfil} className="space-y-4" noValidate>
        <section className="tarjeta">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-600">
              <UserRound size={20} aria-hidden="true" />
            </div>
            <div>
              <h2 className="text-lg font-bold tracking-tight text-slate-900">
                Datos biométricos
              </h2>
              <p className="mt-0.5 text-xs leading-5 text-slate-500">
                Se usan para calcular tu TMB y tus metas de macros.
              </p>
            </div>
          </div>

          <div className="mt-4 space-y-4">
            <div>
              <p className="etiqueta-campo">Sexo biológico</p>
              <div
                role="group"
                aria-label="Sexo biológico"
                className="grid grid-cols-2 gap-2"
              >
                {[
                  { id: SEXOS.HOMBRE, etiqueta: 'Hombre' },
                  { id: SEXOS.MUJER, etiqueta: 'Mujer' },
                ].map((opcion) => {
                  const activo = formulario.sexo === opcion.id;

                  return (
                    <button
                      key={opcion.id}
                      type="button"
                      onClick={() => actualizarCampo('sexo', opcion.id)}
                      aria-pressed={activo}
                      className={`min-h-11 rounded-2xl border px-4 text-sm font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-marca-500 ${
                        activo
                          ? 'border-marca-600 bg-marca-600 text-white'
                          : 'border-slate-300 bg-white text-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      {opcion.etiqueta}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="perfil-edad" className="etiqueta-campo">
                  Edad (años)
                </label>
                <input
                  id="perfil-edad"
                  type="number"
                  inputMode="numeric"
                  min="14"
                  max="100"
                  step="1"
                  value={formulario.edad}
                  onChange={(evento) =>
                    actualizarCampo('edad', evento.target.value)
                  }
                  className="campo-base"
                />
                <ErrorCampo mensaje={errores.edad} />
              </div>

              <div>
                <label htmlFor="perfil-altura" className="etiqueta-campo">
                  Altura (cm)
                </label>
                <input
                  id="perfil-altura"
                  type="number"
                  inputMode="decimal"
                  min="100"
                  max="250"
                  step="1"
                  value={formulario.alturaCm}
                  onChange={(evento) =>
                    actualizarCampo('alturaCm', evento.target.value)
                  }
                  className="campo-base"
                />
                <ErrorCampo mensaje={errores.alturaCm} />
              </div>

              <div>
                <label htmlFor="perfil-peso" className="etiqueta-campo">
                  Peso actual (kg)
                </label>
                <input
                  id="perfil-peso"
                  type="number"
                  inputMode="decimal"
                  min="30"
                  max="300"
                  step="0.1"
                  value={formulario.pesoKg}
                  onChange={(evento) =>
                    actualizarCampo('pesoKg', evento.target.value)
                  }
                  className="campo-base"
                />
                <ErrorCampo mensaje={errores.pesoKg} />
              </div>

              <div>
                <label htmlFor="perfil-peso-objetivo" className="etiqueta-campo">
                  Peso objetivo (kg)
                </label>
                <input
                  id="perfil-peso-objetivo"
                  type="number"
                  inputMode="decimal"
                  min="30"
                  max="300"
                  step="0.1"
                  value={formulario.pesoObjetivoKg}
                  onChange={(evento) =>
                    actualizarCampo('pesoObjetivoKg', evento.target.value)
                  }
                  className="campo-base"
                />
                <ErrorCampo mensaje={errores.pesoObjetivoKg} />
              </div>
            </div>

            <div>
              <label htmlFor="perfil-grasa" className="etiqueta-campo">
                % de grasa corporal (opcional)
              </label>
              <input
                id="perfil-grasa"
                type="number"
                inputMode="decimal"
                min="4"
                max="65"
                step="0.5"
                value={formulario.porcentajeGrasa}
                onChange={(evento) =>
                  actualizarCampo('porcentajeGrasa', evento.target.value)
                }
                placeholder="Ej. 18 (ajusta el cálculo de hidratación)"
                className="campo-base"
              />
              <ErrorCampo mensaje={errores.porcentajeGrasa} />
            </div>

            <p className="rounded-2xl bg-slate-50 px-3 py-2.5 text-[11px] leading-4 text-slate-500">
              El objetivo se sincroniza automáticamente: si tu peso objetivo es
              menor se activa el déficit; si es mayor, el superávit; si coincide,
              el mantenimiento.
            </p>
          </div>
        </section>

        <section className="tarjeta">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-marca-50 text-marca-600">
              <Target size={20} aria-hidden="true" />
            </div>
            <div>
              <h2 className="text-lg font-bold tracking-tight text-slate-900">
                Objetivo y ritmo
              </h2>
              <p className="mt-0.5 text-xs leading-5 text-slate-500">
                Elige hacia dónde quieres ir y a qué velocidad.
              </p>
            </div>
          </div>

          <div className="mt-4 grid grid-cols-3 gap-2">
            {OPCIONES_OBJETIVO.map(({ id, etiqueta, descripcion, Icono }) => {
              const activo = plan.objetivo === id;

              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => cambiarObjetivo(id)}
                  aria-pressed={activo}
                  className={`flex min-h-20 flex-col items-center justify-center gap-1 rounded-2xl border px-1 py-2 text-center transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-marca-500 ${
                    activo
                      ? 'border-marca-600 bg-marca-600 text-white shadow-sm'
                      : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  <Icono size={20} aria-hidden="true" />
                  <span className="text-xs font-semibold leading-4">{etiqueta}</span>
                  <span
                    className={`text-[10px] leading-3 ${
                      activo ? 'text-marca-100' : 'text-slate-400'
                    }`}
                  >
                    {descripcion}
                  </span>
                </button>
              );
            })}
          </div>

          {objetivoActual === OBJETIVOS.MANTENIMIENTO ? (
            <div className="mt-4 rounded-2xl bg-slate-50 p-4">
              <div className="flex items-center gap-2 text-sm font-semibold text-slate-700">
                <Scale size={18} className="text-slate-500" aria-hidden="true" />
                Mantenimiento
              </div>
              <p className="mt-1 text-xs leading-5 text-slate-500">
                Tu peso actual coincide con tu peso objetivo. No se aplica ningún
                ajuste calórico diario.
              </p>
            </div>
          ) : (
            <div className="mt-5">
              <div className="flex items-end justify-between gap-2">
                <label
                  htmlFor="ritmo-semanal"
                  className="text-sm font-medium text-slate-700"
                >
                  Ritmo semanal
                </label>
                <span className="rounded-full bg-slate-900 px-3 py-1 text-xs font-semibold text-white">
                  {formatearRitmo(ritmoSemanal)} kg/sem
                </span>
              </div>

              <div className="relative mt-1">
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-0 top-1/2 h-2 -translate-y-1/2 rounded-full"
                  style={{ background: gradienteRitmo }}
                />
                <input
                  id="ritmo-semanal"
                  type="range"
                  min={rangoRitmo.minimo}
                  max={rangoRitmo.maximo}
                  step={rangoRitmo.paso}
                  value={ritmoSemanal}
                  onChange={(evento) => {
                    setFormulario((anterior) => ({
                      ...anterior,
                      ritmoSemanalKg: Number(evento.target.value),
                    }));
                    setMensajePerfil('');
                  }}
                  aria-valuetext={`${formatearRitmo(ritmoSemanal)} kilogramos por semana`}
                  className="slider-ritmo relative z-10 w-full"
                />
              </div>

              <div className="flex justify-between text-[11px] text-slate-400">
                <span>{formatearRitmo(rangoRitmo.minimo)} kg/sem</span>
                <span>{formatearRitmo(rangoRitmo.maximo)} kg/sem</span>
              </div>

              <div className="mt-2 flex items-center gap-2 text-[11px] text-slate-500">
                <span
                  className="h-2 w-5 shrink-0 rounded-full bg-marca-500"
                  aria-hidden="true"
                />
                Zona recomendada: {formatearRitmo(rangoRitmo.recomendadoMinimo)}–
                {formatearRitmo(rangoRitmo.recomendadoMaximo)} kg/sem
              </div>

              <div
                className={`mt-3 flex items-start gap-2 rounded-2xl px-3 py-2.5 text-xs font-medium ring-1 ring-inset ${claseEstadoRitmo}`}
              >
                {plan.estadoRitmo.recomendado ? (
                  <CheckCircle2 size={16} className="mt-0.5 shrink-0" aria-hidden="true" />
                ) : (
                  <AlertTriangle size={16} className="mt-0.5 shrink-0" aria-hidden="true" />
                )}
                <span>{plan.estadoRitmo.etiqueta}</span>
              </div>

              <div className="mt-3 flex items-start gap-2 rounded-2xl bg-slate-50 px-3 py-3 text-xs leading-5 text-slate-600">
                <CalendarClock
                  size={16}
                  className="mt-0.5 shrink-0 text-slate-400"
                  aria-hidden="true"
                />
                <p>{plan.estimacion.mensaje}</p>
              </div>
            </div>
          )}

          <div className="mt-4 grid grid-cols-2 gap-2">
            <div className="rounded-2xl bg-marca-50 p-3">
              <p className="text-[10px] font-bold uppercase tracking-wide text-marca-700">
                Calorías objetivo
              </p>
              <p className="mt-1 text-lg font-bold leading-none text-marca-900">
                {formatearKcal(plan.caloriasObjetivo)}{' '}
                <span className="text-xs font-medium">kcal</span>
              </p>
            </div>

            <div className="rounded-2xl bg-slate-50 p-3">
              <p className="text-[10px] font-bold uppercase tracking-wide text-slate-500">
                Gasto total (TDEE)
              </p>
              <p className="mt-1 text-lg font-bold leading-none text-slate-900">
                {formatearKcal(plan.tdee)}{' '}
                <span className="text-xs font-medium">kcal</span>
              </p>
            </div>

            <div className="rounded-2xl bg-slate-50 p-3">
              <p className="text-[10px] font-bold uppercase tracking-wide text-slate-500">
                TMB
              </p>
              <p className="mt-1 text-sm font-bold text-slate-900">
                {formatearKcal(plan.tmb)} kcal
              </p>
            </div>

            <div className="rounded-2xl bg-slate-50 p-3">
              <p className="text-[10px] font-bold uppercase tracking-wide text-slate-500">
                Ajuste diario
              </p>
              <p className="mt-1 text-sm font-bold text-slate-900">
                {plan.objetivo === OBJETIVOS.DEFICIT
                  ? `−${formatearKcal(plan.ajusteCaloricoDiario)}`
                  : plan.objetivo === OBJETIVOS.SUPERAVIT
                    ? `+${formatearKcal(plan.ajusteCaloricoDiario)}`
                    : '0'}{' '}
                kcal
              </p>
            </div>
          </div>
        </section>
        <section className="tarjeta">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-600">
              <Dumbbell size={20} aria-hidden="true" />
            </div>
            <div>
              <h2 className="text-lg font-bold tracking-tight text-slate-900">
                Entrenamiento de fuerza
              </h2>
              <p className="mt-0.5 text-xs leading-5 text-slate-500">
                Días por semana dedicados a pesas o resistencia.
              </p>
            </div>
          </div>

          <div className="mt-4 grid grid-cols-4 gap-2">
            {Array.from({ length: 8 }, (_, dia) => {
              const activo = Number(formulario.diasEntrenamiento) === dia;

              return (
                <button
                  key={dia}
                  type="button"
                  onClick={() =>
                    actualizarCampo('diasEntrenamiento', String(dia))
                  }
                  aria-pressed={activo}
                  aria-label={`${dia} ${dia === 1 ? 'día' : 'días'} de fuerza`}
                  className={`flex min-h-11 flex-col items-center justify-center rounded-xl border text-sm font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-marca-500 ${
                    activo
                      ? 'border-marca-600 bg-marca-600 text-white'
                      : 'border-slate-300 bg-white text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  {dia}
                  <span
                    className={`text-[9px] font-medium leading-3 ${
                      activo ? 'text-marca-100' : 'text-slate-400'
                    }`}
                  >
                    {dia === 1 ? 'día' : 'días'}
                  </span>
                </button>
              );
            })}
          </div>

          <p className="mt-2 text-[11px] text-slate-400">
            Factor de actividad aplicado: {plan.factorFuerza.toFixed(2)}
          </p>
          <ErrorCampo mensaje={errores.diasEntrenamiento} />
        </section>

        <section className="tarjeta">
          <div className="flex items-start justify-between gap-3">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-lg font-bold tracking-tight text-slate-900">
                  Macronutrientes base
                </h2>
                {plan.macros.es_personalizado ? (
                  <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-[10px] font-bold text-amber-800">
                    Manual
                  </span>
                ) : (
                  <span className="rounded-full bg-marca-50 px-2.5 py-0.5 text-[10px] font-bold text-marca-700 ring-1 ring-inset ring-marca-200">
                    Recomendado
                  </span>
                )}
              </div>
              <p className="mt-0.5 text-xs leading-5 text-slate-500">
                Meta base sin cardio; al registrar pasos o km en Hoy se sumarán
                automáticamente.
              </p>
            </div>
            <span className="shrink-0 rounded-full bg-slate-100 px-3 py-1 text-[11px] font-semibold text-slate-600">
              {formatearKcal(plan.caloriasObjetivo)} kcal
            </span>
          </div>

          <dl className="mt-4 space-y-3">
            {[
              {
                etiqueta: 'Proteínas',
                valor: plan.macros.proteinas_g,
                kcal: plan.macros.calorias_proteinas,
                pct: plan.macros.porcentaje_proteinas,
                color: 'bg-emerald-500',
                nota: plan.macros.es_personalizado
                  ? `${formatearGramos(plan.macros.proteina_por_kg)} g/kg · ${plan.macros.porcentaje_proteinas} %`
                  : `${formatearGramos(plan.macros.proteina_por_kg)} g/kg (${
                      Number(formulario.diasEntrenamiento) === 0
                        ? 'sedentario'
                        : plan.etiquetaObjetivo.toLowerCase()
                    }) · ${plan.macros.porcentaje_proteinas} %`,
              },
              {
                etiqueta: 'Carbohidratos',
                valor: plan.macros.carbohidratos_g,
                kcal: plan.macros.calorias_carbohidratos,
                pct: plan.macros.porcentaje_carbohidratos,
                color: 'bg-sky-500',
                nota: plan.macros.es_personalizado
                  ? `${formatearGramos(plan.macros.carbo_por_kg_real)} g/kg · ${plan.macros.porcentaje_carbohidratos} %`
                  : `Calorías restantes · ${plan.macros.porcentaje_carbohidratos} %`,
              },
              {
                etiqueta: 'Grasas',
                valor: plan.macros.grasas_g,
                kcal: plan.macros.calorias_grasas,
                pct: plan.macros.porcentaje_grasas,
                color: 'bg-amber-500',
                nota: `${plan.macros.etiqueta_ajuste_grasas} (${formatearGramos(
                  plan.macros.grasa_por_kg_real
                )} g/kg) · ${plan.macros.porcentaje_grasas} %`,
              },
            ].map(({ etiqueta, valor, kcal, color, nota }) => (
              <div
                key={etiqueta}
                className="flex items-center justify-between gap-3 rounded-2xl bg-slate-50 px-3 py-2.5"
              >
                <dt className="flex items-center gap-2 text-sm text-slate-700">
                  <span className={`h-2.5 w-2.5 rounded-full ${color}`} aria-hidden="true" />
                  {etiqueta}
                </dt>
                <dd className="text-right">
                  <span className="text-sm font-bold text-slate-900">
                    {formatearGramos(valor)} g{' '}
                    <span className="text-[11px] font-medium text-slate-500">
                      ({formatearKcal(kcal)} kcal)
                    </span>
                  </span>
                  <span className="block text-[10px] text-slate-400">{nota}</span>
                </dd>
              </div>
            ))}
          </dl>

          {mensajeMacros ? (
            <div
              role="status"
              className="mt-3 flex items-start gap-2 rounded-2xl bg-marca-50 px-3 py-2.5 text-xs font-medium text-marca-800 ring-1 ring-inset ring-marca-200"
            >
              <CheckCircle2 size={16} className="mt-0.5 shrink-0" aria-hidden="true" />
              <span>{mensajeMacros}</span>
            </div>
          ) : null}

          {!editorMacrosAbierto ? (
            <div className="mt-4 flex flex-col gap-2">
              <button
                type="button"
                onClick={() => {
                  setMensajeMacros('');
                  setAvisoMacrosAbierto(true);
                }}
                className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-2xl border border-slate-300 bg-white px-4 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-marca-500"
              >
                <SlidersHorizontal size={16} aria-hidden="true" />
                Ajustar macros manualmente
              </button>

              {plan.macros.es_personalizado ? (
                <button
                  type="button"
                  onClick={restaurarMacrosRecomendados}
                  className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-2xl border border-marca-200 bg-marca-50 px-4 text-xs font-semibold text-marca-800 transition hover:bg-marca-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-marca-500"
                >
                  <RotateCcw size={15} aria-hidden="true" />
                  Restaurar valores recomendados
                </button>
              ) : null}
            </div>
          ) : (
            <div className="mt-4 space-y-4 rounded-2xl border border-slate-200 bg-slate-50/70 p-3.5">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-bold text-slate-800">
                  Ajuste manual con límites fisiológicos
                </p>
                <span className="text-[11px] font-semibold text-slate-500">
                  Total: {formatearKcal(plan.macros.calorias_totales)} kcal
                </span>
              </div>

              {[
                {
                  clave: 'proteinas',
                  etiqueta: 'Proteínas',
                  valor: plan.macros.proteinas_g,
                  kcal: plan.macros.calorias_proteinas,
                  pct: plan.macros.porcentaje_proteinas,
                  porKg: plan.macros.proteina_por_kg,
                  rango: plan.limitesMacros.proteinas,
                  acento: 'accent-emerald-600',
                  notaLimites: `Seguridad: ${plan.limitesMacros.proteinas.min}–${plan.limitesMacros.proteinas.max} g (0,8–2,6 g/kg)`,
                },
                {
                  clave: 'carbohidratos',
                  etiqueta: 'Carbohidratos',
                  valor: plan.macros.carbohidratos_g,
                  kcal: plan.macros.calorias_carbohidratos,
                  pct: plan.macros.porcentaje_carbohidratos,
                  porKg: plan.macros.carbo_por_kg_real,
                  rango: plan.limitesMacros.carbohidratos,
                  acento: 'accent-sky-600',
                  notaLimites: `Seguridad: ${plan.limitesMacros.carbohidratos.min}–${plan.limitesMacros.carbohidratos.max} g`,
                },
                {
                  clave: 'grasas',
                  etiqueta: 'Grasas',
                  valor: plan.macros.grasas_g,
                  kcal: plan.macros.calorias_grasas,
                  pct: plan.macros.porcentaje_grasas,
                  porKg: plan.macros.grasa_por_kg_real,
                  rango: plan.limitesMacros.grasas,
                  acento: 'accent-amber-600',
                  notaLimites: `Seguridad: ${plan.limitesMacros.grasas.min}–${plan.limitesMacros.grasas.max} g (mín. 0,55 g/kg o 15 % · máx. 1,5 g/kg o 40 %)`,
                },
              ].map((item) => (
                <div key={item.clave} className="space-y-1">
                  <div className="flex items-baseline justify-between gap-2 text-xs">
                    <label
                      htmlFor={`slider-macro-${item.clave}`}
                      className="font-semibold text-slate-800"
                    >
                      {item.etiqueta}
                    </label>
                    <span className="font-bold text-slate-900">
                      {item.valor} g{' '}
                      <span className="font-medium text-slate-500">
                        · {formatearKcal(item.kcal)} kcal ({item.pct} %) ·{' '}
                        {formatearGramos(item.porKg)} g/kg
                      </span>
                    </span>
                  </div>

                  <input
                    id={`slider-macro-${item.clave}`}
                    type="range"
                    min={item.rango.min}
                    max={item.rango.max}
                    step="1"
                    value={Math.min(item.rango.max, Math.max(item.rango.min, item.valor))}
                    onChange={(evento) =>
                      moverSliderMacro(item.clave, evento.target.value)
                    }
                    className={`h-11 w-full cursor-pointer ${item.acento}`}
                  />

                  <p className="text-[10px] leading-4 text-slate-400">
                    {item.notaLimites}
                  </p>
                </div>
              ))}

              {avisoLimiteMacros ? (
                <div
                  role="status"
                  className="flex items-start gap-2 rounded-2xl border border-amber-200 bg-amber-50 px-3 py-2.5 text-xs leading-5 text-amber-900"
                >
                  <AlertTriangle
                    size={16}
                    className="mt-0.5 shrink-0 text-amber-600"
                    aria-hidden="true"
                  />
                  <span>{avisoLimiteMacros}</span>
                </div>
              ) : null}

              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={guardarMacrosManuales}
                  className="boton-primario text-xs"
                >
                  <Save size={16} aria-hidden="true" />
                  Guardar reparto manual
                </button>
                <button
                  type="button"
                  onClick={restaurarMacrosRecomendados}
                  className="boton-secundario text-xs"
                >
                  <RotateCcw size={15} aria-hidden="true" />
                  Restaurar valores recomendados
                </button>
              </div>
            </div>
          )}
        </section>

        <section className="tarjeta">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-sky-50 text-sky-600">
              <Droplets size={20} aria-hidden="true" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-lg font-bold tracking-tight text-slate-900">
                  Hidratación y descanso
                </h2>
                <span className="shrink-0 rounded-full bg-sky-50 px-3 py-1 text-xs font-bold text-sky-800 ring-1 ring-inset ring-sky-200">
                  {formatearAguaLitros(planHidratacion.totalMl)}/día
                </span>
              </div>
              <p className="mt-0.5 text-xs leading-5 text-slate-500">
                Base {formatearAguaLitros(planHidratacion.baseMl)} + Fuerza{' '}
                {formatearAguaLitros(planHidratacion.fuerzaMl)} (el cardio de Hoy
                suma agua extra).
              </p>
            </div>
          </div>

          <div className="mt-4 grid grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="perfil-despertar"
                className="etiqueta-campo flex items-center gap-1"
              >
                <Sun size={14} className="text-amber-500" aria-hidden="true" />
                Hora de despertar
              </label>
              <input
                id="perfil-despertar"
                type="time"
                value={formulario.horaDespertar}
                onChange={(evento) => {
                  actualizarCampo('horaDespertar', evento.target.value);
                  setErrores((ant) => {
                    if (!ant.horarioSueno) return ant;
                    const copia = { ...ant };
                    delete copia.horarioSueno;
                    return copia;
                  });
                }}
                className="campo-base"
              />
            </div>

            <div>
              <label
                htmlFor="perfil-dormir"
                className="etiqueta-campo flex items-center gap-1"
              >
                <Moon size={14} className="text-indigo-500" aria-hidden="true" />
                Hora de dormir
              </label>
              <input
                id="perfil-dormir"
                type="time"
                value={formulario.horaDormir}
                onChange={(evento) => {
                  actualizarCampo('horaDormir', evento.target.value);
                  setErrores((ant) => {
                    if (!ant.horarioSueno) return ant;
                    const copia = { ...ant };
                    delete copia.horarioSueno;
                    return copia;
                  });
                }}
                className="campo-base"
              />
            </div>
          </div>
          <ErrorCampo mensaje={errores.horarioSueno} />

          <div className="mt-3 rounded-2xl bg-slate-50 p-3 text-xs text-slate-600">
            <p className="font-semibold text-slate-800">
              Ventana despierto: {hitosHidratacion.duracionFormateada}
            </p>
            <div className="mt-2 grid grid-cols-4 gap-1.5 text-center">
              {hitosHidratacion.hitos.map((hito) => (
                <div
                  key={hito.id}
                  className="rounded-xl bg-white px-1.5 py-2 ring-1 ring-inset ring-slate-200"
                >
                  <p className="text-[10px] font-bold text-sky-700">{hito.id}</p>
                  <p className="text-[11px] font-semibold text-slate-900">
                    {hito.hora}
                  </p>
                  <p className="text-[10px] text-slate-500">
                    {formatearAguaLitros(hito.metaAcumuladaMl)}
                  </p>
                </div>
              ))}
            </div>
          </div>

          <div className="mt-3 rounded-2xl border border-slate-200/80 bg-slate-50 p-3">
            <HydrationNotificationsControl
              notificacionesActivas={Boolean(perfil.notificacionesHidratacion)}
              onCambiarEstadoNotificaciones={(activas) =>
                onGuardarPerfil?.({
                  ...perfil,
                  notificacionesHidratacion: Boolean(activas),
                })
              }
              proximoHito={hitosHidratacion.hitos?.[0] || null}
              consumidoMl={consumidoAguaHoyMl}
              totalObjetivoMl={planHidratacion.totalMl}
            />
          </div>
        </section>
        {Object.keys(errores).length > 0 ? (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-2xl bg-rose-50 px-3 py-3 text-sm text-rose-700 ring-1 ring-inset ring-rose-200"
          >
            <AlertTriangle size={18} className="mt-0.5 shrink-0" aria-hidden="true" />
            <span>Revisa los campos marcados en rojo antes de guardar.</span>
          </div>
        ) : null}

        {errorGuardadoPerfil ? (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-2xl bg-rose-50 px-3 py-3 text-sm text-rose-700 ring-1 ring-inset ring-rose-200"
          >
            <AlertTriangle size={18} className="mt-0.5 shrink-0" aria-hidden="true" />
            <span>{errorGuardadoPerfil}</span>
          </div>
        ) : null}

        {mensajePerfil ? (
          <div
            role="status"
            className="flex items-start gap-2 rounded-2xl bg-marca-50 px-3 py-3 text-sm text-marca-700 ring-1 ring-inset ring-marca-200"
          >
            <CheckCircle2 size={18} className="mt-0.5 shrink-0" aria-hidden="true" />
            <span>{mensajePerfil}</span>
          </div>
        ) : null}

        <button type="submit" className="boton-primario">
          <Save size={18} aria-hidden="true" />
          Guardar cambios del perfil
        </button>
      </form>
      <section className="tarjeta">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-violet-50 text-violet-600">
            <Sparkles size={20} aria-hidden="true" />
          </div>
          <div>
            <h2 className="text-lg font-bold tracking-tight text-slate-900">
              Inteligencia artificial
            </h2>
            <p className="mt-0.5 text-xs leading-5 text-slate-500">
              Elige el proveedor para identificar los ingredientes de tus fotos.
            </p>
          </div>
        </div>

        <div className="mt-4">
          <p className="etiqueta-campo">Opción de IA</p>
          <div className="grid grid-cols-3 gap-2">
            {[
              {
                id: PROVEEDORES_IA.GEMINI,
                etiqueta: 'Gemini',
                subetiqueta: resumenClaves.gemini ? 'Clave ✓' : 'Recomendada',
              },
              {
                id: PROVEEDORES_IA.GRATIS,
                etiqueta: 'Gratis',
                subetiqueta: resumenClaves.gratis
                  ? 'Clave ✓'
                  : 'OpenRouter Free',
              },
              {
                id: PROVEEDORES_IA.OTRA,
                etiqueta: 'Otra',
                subetiqueta: resumenClaves.algunaOtra
                  ? 'Clave ✓'
                  : 'GPT, Claude…',
              },
            ].map((opcion) => {
              const activo = proveedor === opcion.id;

              return (
                <button
                  key={opcion.id}
                  type="button"
                  onClick={() => cambiarProveedor(opcion.id)}
                  aria-pressed={activo}
                  className={`flex min-h-14 flex-col items-center justify-center rounded-2xl border px-1.5 py-2 text-center transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-marca-500 ${
                    activo
                      ? 'border-violet-600 bg-violet-600 text-white shadow-sm'
                      : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <span className="text-xs font-bold leading-4">
                    {opcion.etiqueta}
                  </span>
                  <span
                    className={`mt-0.5 text-[10px] leading-3 ${
                      activo ? 'text-violet-100' : 'text-slate-400'
                    }`}
                  >
                    {opcion.subetiqueta}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {proveedor === PROVEEDORES_IA.GEMINI ? (
          <div className="mt-4 space-y-3">
            <div>
              <label htmlFor="ia-modelo-gemini" className="etiqueta-campo">
                Modelo de Gemini
              </label>
              <select
                id="ia-modelo-gemini"
                value={modelo}
                onChange={(evento) => {
                  setModelo(evento.target.value);
                  setMensajeIA(null);
                }}
                className="campo-base bg-white"
              >
                {MODELOS_GEMINI.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.etiqueta}
                  </option>
                ))}
              </select>
            </div>

            <button
              type="button"
              onClick={() => setAyudaIA('gemini')}
              title="Cómo conseguir una API key válida"
              className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-2xl border border-violet-200 bg-violet-50/70 px-3 text-xs font-semibold text-violet-800 transition hover:bg-violet-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500"
            >
              <HelpCircle size={16} aria-hidden="true" />
              Cómo conseguir una API key válida
            </button>
          </div>
        ) : proveedor === PROVEEDORES_IA.GRATIS ? (
          <div className="mt-4 space-y-3">
            <div className="rounded-2xl border border-indigo-200 bg-indigo-50/60 p-3.5 text-xs leading-5 text-indigo-950">
              <p className="font-bold">
                Modelo gratuito: {MODELO_GRATIS_PRINCIPAL.etiqueta}
              </p>
              <p className="mt-1 text-indigo-900">
                Se conecta mediante {MODELO_GRATIS_PRINCIPAL.servicio} (
                <code className="rounded bg-white/80 px-1 py-0.5 text-[11px]">
                  {MODELO_GRATIS_PRINCIPAL.id}
                </code>
                ) y selecciona automáticamente un modelo gratuito compatible con
                visión. Necesitas una clave propia gratuita de OpenRouter (sin
                tarjeta, empieza por <code>sk-or-v1-</code>).
              </p>
            </div>

            <button
              type="button"
              onClick={() => setAyudaIA('gratis')}
              title="Cómo conseguir una API key válida"
              className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-2xl border border-indigo-200 bg-indigo-50/70 px-3 text-xs font-semibold text-indigo-800 transition hover:bg-indigo-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
            >
              <HelpCircle size={16} aria-hidden="true" />
              Cómo conseguir una API key válida
            </button>
          </div>
        ) : (
          <div className="mt-4 space-y-3">
            <div>
              <label htmlFor="ia-compania" className="etiqueta-campo">
                Compañía
              </label>
              <select
                id="ia-compania"
                value={compania}
                onChange={(evento) => cambiarCompania(evento.target.value)}
                className="campo-base bg-white"
              >
                {Object.values(COMPANIAS_OTRA).map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.etiqueta}
                    {resumenClaves.otra?.[item.id] ? ' (Clave ✓)' : ''}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="ia-modelo-otra" className="etiqueta-campo">
                Modelo
              </label>
              <select
                id="ia-modelo-otra"
                value={
                  (COMPANIAS_OTRA[compania]?.modelos || []).includes(modelo)
                    ? modelo
                    : '__personalizado__'
                }
                onChange={(evento) => {
                  const valor = evento.target.value;
                  if (valor === '__personalizado__') return;
                  setModelo(valor);
                  setMensajeIA(null);
                }}
                className="campo-base bg-white"
              >
                {(COMPANIAS_OTRA[compania]?.modelos || []).map((idModelo) => (
                  <option key={idModelo} value={idModelo}>
                    {idModelo}
                  </option>
                ))}
                {!(COMPANIAS_OTRA[compania]?.modelos || []).includes(modelo) ? (
                  <option value="__personalizado__">
                    Personalizado ({modelo})
                  </option>
                ) : null}
              </select>
            </div>
          </div>
        )}

        <div
          aria-live="polite"
          className={`mt-4 rounded-2xl border px-3.5 py-3 text-xs ${
            estimacionCosteIA.esGratis
              ? 'border-emerald-200 bg-emerald-50/70 text-emerald-950'
              : 'border-slate-200 bg-slate-50 text-slate-700'
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-bold text-slate-900">
              {estimacionCosteIA.textoPrincipal}
            </span>
            {!estimacionCosteIA.esGratis ? (
              <span className="rounded-full bg-white px-2.5 py-0.5 text-[11px] font-semibold text-slate-600 ring-1 ring-inset ring-slate-200">
                {estimacionCosteIA.etiquetaUsd}
              </span>
            ) : (
              <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-[10px] font-bold text-emerald-800">
                Sin coste por uso
              </span>
            )}
          </div>
          <p className="mt-1 text-[11px] leading-4 text-slate-500">
            Estimación orientativa según tarifa de referencia del modelo y
            consumo medio por foto (1024 px, JPEG 0.8 + prompt JSON); no es
            facturación oficial en tiempo real.
          </p>
        </div>

        <div className="mt-4">
          <label htmlFor="ia-clave" className="etiqueta-campo">
            Clave de API
          </label>
          <div className="relative">
            <input
              id="ia-clave"
              type={mostrarClave ? 'text' : 'password'}
              value={apiKey}
              onChange={(evento) => {
                setApiKey(evento.target.value);
                setMensajeIA(null);
              }}
              placeholder={
                configIA.tieneApiKey
                  ? 'Clave configurada (déjala vacía para conservarla)'
                  : 'Pega tu clave personal aquí'
              }
              autoComplete="off"
              spellCheck={false}
              className="campo-base pr-14"
            />
            <button
              type="button"
              onClick={() => setMostrarClave((visible) => !visible)}
              aria-label={mostrarClave ? 'Ocultar clave de API' : 'Mostrar clave de API'}
              className="absolute inset-y-0 right-0 flex w-11 items-center justify-center rounded-r-2xl text-slate-400 transition hover:text-slate-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-marca-500"
            >
              {mostrarClave ? (
                <EyeOff size={18} aria-hidden="true" />
              ) : (
                <Eye size={18} aria-hidden="true" />
              )}
            </button>
          </div>

          <div className="mt-2 flex items-start gap-2 text-xs leading-5">
            {configIA.origenClave === 'entorno' ? (
              <>
                <CheckCircle2
                  size={15}
                  className="mt-0.5 shrink-0 text-marca-600"
                  aria-hidden="true"
                />
                <span className="text-marca-700">
                  Usando VITE_API_KEY del entorno. Esta clave tiene prioridad
                  sobre la clave local.
                </span>
              </>
            ) : configIA.origenClave === 'local' ? (
              <>
                <CheckCircle2
                  size={15}
                  className="mt-0.5 shrink-0 text-marca-600"
                  aria-hidden="true"
                />
                <span className="text-marca-700">
                  {proveedor === PROVEEDORES_IA.GEMINI
                    ? 'Clave de Gemini guardada en este dispositivo.'
                    : proveedor === PROVEEDORES_IA.GRATIS
                      ? 'Clave de Gratis (OpenRouter) guardada en este dispositivo.'
                      : `Clave de ${
                          COMPANIAS_OTRA[compania]?.etiqueta || 'esta compañía'
                        } guardada en este dispositivo.`}
                </span>
              </>
            ) : (
              <>
                <KeyRound
                  size={15}
                  className="mt-0.5 shrink-0 text-amber-600"
                  aria-hidden="true"
                />
                <span className="text-amber-700">
                  Sin clave configurada para esta opción. El escáner con IA no la
                  usará hasta que guardes una.
                </span>
              </>
            )}
          </div>

          <p className="mt-2 text-[11px] leading-4 text-slate-400">
            La clave se guarda en localStorage, nunca se incluye en los respaldos
            y no se muestra en la interfaz una vez guardada.
          </p>
        </div>

        {mensajeIA ? (
          <div
            role={mensajeIA.tipo === 'error' ? 'alert' : 'status'}
            className={`mt-4 flex items-start gap-2 rounded-2xl px-3 py-3 text-sm ring-1 ring-inset ${
              mensajeIA.tipo === 'error'
                ? 'bg-rose-50 text-rose-700 ring-rose-200'
                : 'bg-marca-50 text-marca-700 ring-marca-200'
            }`}
          >
            {mensajeIA.tipo === 'error' ? (
              <AlertTriangle size={18} className="mt-0.5 shrink-0" aria-hidden="true" />
            ) : (
              <CheckCircle2 size={18} className="mt-0.5 shrink-0" aria-hidden="true" />
            )}
            <span>{mensajeIA.texto}</span>
          </div>
        ) : null}

        <div className="mt-4 grid grid-cols-2 gap-2">
          <button type="button" onClick={guardarAjustesIA} className="boton-primario">
            <Save size={18} aria-hidden="true" />
            Guardar IA
          </button>
          <button
            type="button"
            onClick={quitarClaveIA}
            disabled={configIA.origenClave !== 'local'}
            className="boton-secundario"
          >
            <Trash2 size={18} aria-hidden="true" />
            Quitar clave
          </button>
        </div>
      </section>
      <section className="tarjeta">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-600">
            <ShieldCheck size={20} aria-hidden="true" />
          </div>
          <div>
            <h2 className="text-lg font-bold tracking-tight text-slate-900">
              Copias de seguridad
            </h2>
            <p className="mt-0.5 text-xs leading-5 text-slate-500">
              Exporta o recupera tu perfil y tus comidas en formato .json.
            </p>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={exportarRespaldo}
            disabled={exportando}
            className="boton-primario"
          >
            {exportando ? (
              <Loader2 size={18} className="animate-spin" aria-hidden="true" />
            ) : (
              <Download size={18} aria-hidden="true" />
            )}
            {exportando ? 'Exportando…' : 'Exportar'}
          </button>
          <button
            type="button"
            onClick={() => archivoRespaldoRef.current?.click()}
            disabled={importando}
            className="boton-secundario"
          >
            <Upload size={18} aria-hidden="true" />
            Importar
          </button>
        </div>

        {resumenIDB?.disponible ? (
          <p className="mt-3 rounded-2xl bg-slate-50 px-3 py-2 text-[11px] leading-4 text-slate-600">
            Almacén de fotos (IndexedDB):{' '}
            <strong>
              {resumenIDB.totalImagenes}{' '}
              {resumenIDB.totalImagenes === 1 ? 'foto' : 'fotos'}
            </strong>{' '}
            ({formatearTamanioAlmacenamiento(resumenIDB.bytesImagenes)})
            guardadas localmente fuera de <code>localStorage</code>.
          </p>
        ) : null}

        <input
          ref={archivoRespaldoRef}
          type="file"
          accept=".json,application/json"
          className="sr-only"
          onChange={seleccionarArchivoRespaldo}
        />

        {archivoRespaldo && analisisRespaldo ? (
          <div className="mt-4 rounded-2xl border border-slate-200 bg-slate-50 p-4">
            <p className="text-sm font-semibold text-slate-900">
              Archivo seleccionado
            </p>
            <p className="mt-1 break-all text-xs text-slate-500">
              {archivoRespaldo.name}
            </p>

            <p className="mt-2 rounded-xl bg-white px-3 py-2 text-[11px] text-slate-600 ring-1 ring-inset ring-slate-200/80">
              Comidas: <strong>{analisisRespaldo.resumen.totalComidas}</strong> ·
              Favoritos: <strong>{analisisRespaldo.resumen.totalFavoritos}</strong> ·
              Pesajes: <strong>{analisisRespaldo.resumen.totalPesos}</strong> ·
              Perfil:{' '}
              <strong>
                {analisisRespaldo.resumen.tienePerfil ? 'Sí' : 'No'}
              </strong>
            </p>

            {analisisRespaldo.imagenes.superaTopeEstricto ||
            analisisRespaldo.imagenes.superaUmbralAviso ? (
              <div
                role="alert"
                className={`mt-3 rounded-2xl p-3 text-xs leading-5 ring-1 ring-inset ${
                  analisisRespaldo.imagenes.superaTopeEstricto
                    ? 'bg-rose-50 text-rose-800 ring-rose-200'
                    : 'bg-amber-50 text-amber-900 ring-amber-200'
                }`}
              >
                <div className="flex items-start gap-2">
                  <AlertTriangle size={16} className="mt-0.5 shrink-0" aria-hidden="true" />
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold">
                      {analisisRespaldo.imagenes.superaTopeEstricto
                        ? 'Imágenes demasiado grandes detectadas'
                        : 'Respaldo con imágenes pesadas'}
                    </p>
                    <p className="mt-1">
                      Impacto estimado:{' '}
                      <strong>
                        {formatearTamanioAlmacenamiento(
                          analisisRespaldo.imagenes.impactoEstimadoBytes
                        )}
                      </strong>
                      {analisisRespaldo.imagenes.maxImagenBytes > 0
                        ? ` (imagen máx.: ${formatearTamanioAlmacenamiento(
                            analisisRespaldo.imagenes.maxImagenBytes
                          )}, ${analisisRespaldo.imagenes.imagenesConAviso} ≥ ${formatearTamanioAlmacenamiento(
                            UMBRAL_AVISO_IMAGEN_BYTES
                          )})`
                        : ''}
                      .
                      {analisisRespaldo.imagenes.superaTopeEstricto
                        ? ` Supera el límite de seguridad (${formatearTamanioAlmacenamiento(
                            TOPE_ESTRICTO_IMAGEN_BYTES
                          )} por foto). Debes omitir las imágenes pesadas para no saturar localStorage.`
                        : ' Puedes conservarlas o omitir las fotos pesadas para ahorrar espacio.'}
                    </p>

                    <label className="mt-2.5 flex min-h-11 cursor-pointer items-center gap-2 rounded-xl bg-white/80 px-3 py-2 text-xs font-semibold text-slate-800 ring-1 ring-inset ring-slate-200">
                      <input
                        type="checkbox"
                        checked={omitirImagenesPesadas}
                        disabled={analisisRespaldo.imagenes.superaTopeEstricto}
                        onChange={(evento) =>
                          setOmitirImagenesPesadas(evento.target.checked)
                        }
                        className="h-4 w-4 accent-marca-600"
                      />
                      <span>
                        Omitir imágenes pesadas (≥{' '}
                        {formatearTamanioAlmacenamiento(
                          UMBRAL_AVISO_IMAGEN_BYTES
                        )}
                        )
                      </span>
                    </label>
                  </div>
                </div>
              </div>
            ) : null}

            <p className="mt-3 text-xs leading-5 text-slate-600">
              ¿Quieres conservar los datos actuales o reemplazarlos por los del
              respaldo?
            </p>

            <div className="mt-3 grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => importarArchivoRespaldo(false)}
                disabled={importando}
                className="boton-secundario"
              >
                {importando ? (
                  <Loader2 size={17} className="animate-spin" aria-hidden="true" />
                ) : null}
                Fusionar
              </button>
              <button
                type="button"
                onClick={() => importarArchivoRespaldo(true)}
                disabled={importando}
                className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-2xl bg-rose-600 px-4 py-3 text-sm font-semibold text-white transition hover:bg-rose-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-400 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {importando ? (
                  <Loader2 size={17} className="animate-spin" aria-hidden="true" />
                ) : (
                  <Trash2 size={17} aria-hidden="true" />
                )}
                Reemplazar
              </button>
            </div>

            <button
              type="button"
              onClick={() => {
                setArchivoRespaldo(null);
                setAnalisisRespaldo(null);
                setOmitirImagenesPesadas(false);
                setMensajeRespaldo(null);
              }}
              disabled={importando}
              className="mt-2 min-h-11 w-full rounded-2xl px-3 text-xs font-semibold text-slate-500 transition hover:bg-slate-100 hover:text-slate-700 disabled:opacity-50"
            >
              Cancelar importación
            </button>
          </div>
        ) : null}

        {mensajeRespaldo ? (
          <div
            role={mensajeRespaldo.tipo === 'error' ? 'alert' : 'status'}
            className={`mt-4 flex items-start gap-2 rounded-2xl px-3 py-3 text-sm ring-1 ring-inset ${
              mensajeRespaldo.tipo === 'error'
                ? 'bg-rose-50 text-rose-700 ring-rose-200'
                : 'bg-marca-50 text-marca-700 ring-marca-200'
            }`}
          >
            {mensajeRespaldo.tipo === 'error' ? (
              <AlertTriangle size={18} className="mt-0.5 shrink-0" aria-hidden="true" />
            ) : (
              <CheckCircle2 size={18} className="mt-0.5 shrink-0" aria-hidden="true" />
            )}
            <span>{mensajeRespaldo.texto}</span>
          </div>
        ) : null}

        <p className="mt-3 text-[11px] leading-4 text-slate-400">
          La clave de API no se incluye en los respaldos. Al reemplazar, se
          eliminan los datos actuales que no estén en el archivo.
        </p>
      </section>

      <section className="tarjeta">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-600">
            {enStandalone ? (
              <HelpCircle size={20} aria-hidden="true" />
            ) : (
              <Smartphone size={20} aria-hidden="true" />
            )}
          </div>
          <div>
            <h2 className="text-lg font-bold tracking-tight text-slate-900">
              {enStandalone
                ? 'Tutorial de Nutrevo'
                : 'Tutorial y guía de instalación'}
            </h2>
            <p className="mt-0.5 text-xs leading-5 text-slate-500">
              {enStandalone
                ? 'Repasa cómo funciona cada apartado de la app cuando lo necesites.'
                : 'Repasa cómo funciona cada apartado o consulta cómo instalar la app en Chrome o Safari.'}
            </p>
          </div>
        </div>

        <div
          className={`mt-4 grid grid-cols-1 gap-2 ${
            enStandalone ? '' : 'sm:grid-cols-2'
          }`}
        >
          <button
            type="button"
            onClick={() => onAbrirTutorialApp?.()}
            className="boton-secundario px-3 text-xs"
          >
            <HelpCircle size={16} aria-hidden="true" />
            Ver tutorial de la app
          </button>

          {!enStandalone ? (
            <button
              type="button"
              onClick={() => onAbrirGuiaInstalacion?.()}
              className="boton-secundario px-3 text-xs"
            >
              <Smartphone size={16} aria-hidden="true" />
              Guía de instalación PWA
            </button>
          ) : null}
        </div>
      </section>

      <p className="px-2 text-center text-[11px] leading-5 text-slate-400">
        Nutrevo guarda todo en tu navegador. Exporta una copia antes de limpiar
        los datos del sitio o cambiar de dispositivo.
      </p>

      <footer className="px-2 pb-2 text-center">
        <p className="text-xs font-medium text-slate-500">
          Hecha por <strong className="font-semibold text-slate-700">Diego Villa</strong>{' '}
          <span className="text-slate-400">aka DavitoSec</span>
        </p>
        <a
          href="https://github.com/DavitoSec"
          target="_blank"
          rel="noopener noreferrer"
          className="mt-1 inline-flex min-h-11 items-center justify-center gap-1.5 rounded-2xl px-4 text-xs font-semibold text-marca-700 transition hover:bg-marca-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-marca-500"
        >
          <ExternalLink size={14} aria-hidden="true" />
          GitHub · @DavitoSec
        </a>
      </footer>

      <ApiKeyHelpModal
        abierto={Boolean(ayudaIA)}
        enfoque={ayudaIA || 'gemini'}
        onCerrar={() => setAyudaIA(null)}
      />

      {avisoMacrosAbierto ? (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/50 p-0 backdrop-blur-sm sm:items-center sm:p-4"
          onClick={(evento) => {
            if (evento.target === evento.currentTarget) {
              setAvisoMacrosAbierto(false);
            }
          }}
        >
          <div
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="aviso-macros-titulo"
            className="w-full max-w-[480px] rounded-t-3xl bg-white p-5 pb-safe shadow-2xl sm:rounded-3xl"
            onClick={(evento) => evento.stopPropagation()}
          >
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-amber-50 text-amber-600">
              <AlertTriangle size={22} aria-hidden="true" />
            </div>

            <h2
              id="aviso-macros-titulo"
              className="mt-3 text-lg font-bold tracking-tight text-slate-900"
            >
              ¿Ajustar macronutrientes manualmente?
            </h2>

            <p className="mt-2 text-sm leading-6 text-slate-600">
              Los valores actuales son los recomendados para tu perfil y objetivo.
              Modificarlos manualmente puede alejarte de un reparto equilibrado.
            </p>

            <p className="mt-2 rounded-2xl bg-slate-50 px-3 py-2.5 text-xs leading-5 text-slate-500">
              Si continúas, podrás ajustar los tres macronutrientes mediante barras
              deslizantes dentro de límites fisiológicos seguros para evitar
              extremos perjudiciales.
            </p>

            <div className="mt-5 grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setAvisoMacrosAbierto(false)}
                className="boton-secundario"
              >
                Atrás
              </button>
              <button
                type="button"
                onClick={confirmarEdicionManualMacros}
                className="boton-primario"
              >
                Continuar
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}

export default ProfileSettings;
