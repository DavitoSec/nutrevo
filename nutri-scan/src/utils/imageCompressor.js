/**
 * Compresión de imágenes en el cliente mediante Canvas API.
 *
 * Reglas de NutriScan:
 * - Lado más largo máximo: 1024 px.
 * - Salida JPEG con calidad 0.8.
 * - Resultado listo para enviarse como Base64 a la IA.
 */

export const CONFIGURACION_COMPRESION = Object.freeze({
  MAX_LADO: 1024,
  CALIDAD: 0.8,
  TIPO_SALIDA: 'image/jpeg',
  TAMANIO_MAXIMO_BYTES: 25 * 1024 * 1024,
});

export class ErrorCompresionImagen extends Error {
  constructor(mensaje, codigo = 'ERROR_COMPRESION') {
    super(mensaje);
    this.name = 'ErrorCompresionImagen';
    this.codigo = codigo;
  }
}

function aNumero(valor, valorPorDefecto = 0) {
  const numero = typeof valor === 'number' ? valor : Number(valor);
  return Number.isFinite(numero) ? numero : valorPorDefecto;
}

function limitar(valor, minimo, maximo) {
  return Math.min(Math.max(valor, minimo), maximo);
}

/**
 * Calcula las dimensiones de salida sin ampliar imágenes pequeñas.
 * Función pura para poder verificarla sin navegador.
 *
 * @param {number} anchoOriginal
 * @param {number} altoOriginal
 * @param {number} maxLado
 * @returns {{ ancho: number, alto: number, escala: number }}
 */
export function calcularDimensiones(anchoOriginal, altoOriginal, maxLado = 1024) {
  const ancho = Math.max(0, aNumero(anchoOriginal));
  const alto = Math.max(0, aNumero(altoOriginal));
  const limite = Math.max(1, aNumero(maxLado, 1024));

  if (ancho <= 0 || alto <= 0) {
    throw new ErrorCompresionImagen(
      'La imagen no tiene dimensiones válidas.',
      'DIMENSIONES_INVALIDAS'
    );
  }

  const escala = Math.min(1, limite / Math.max(ancho, alto));

  return {
    ancho: Math.max(1, Math.round(ancho * escala)),
    alto: Math.max(1, Math.round(alto * escala)),
    escala,
  };
}

/**
 * Estima el tamaño real de un contenido Base64.
 *
 * @param {string} base64
 * @returns {number} bytes aproximados.
 */
export function estimarPesoBase64(base64) {
  const limpio = String(base64 || '').replace(/=+$/, '');
  if (!limpio) return 0;
  return Math.floor((limpio.length * 3) / 4);
}

/**
 * Formatea un tamaño en bytes para mostrarlo en la interfaz.
 *
 * @param {number} bytes
 * @returns {string}
 */
export function formatearTamanio(bytes) {
  const valor = Math.max(0, aNumero(bytes));

  if (valor < 1024) return `${Math.round(valor)} B`;
  if (valor < 1024 * 1024) {
    return `${new Intl.NumberFormat('es-ES', { maximumFractionDigits: 0 }).format(
      valor / 1024
    )} KB`;
  }

  return `${new Intl.NumberFormat('es-ES', { maximumFractionDigits: 1 }).format(
    valor / (1024 * 1024)
  )} MB`;
}

function validarArchivo(archivo) {
  if (typeof Blob === 'undefined' || !(archivo instanceof Blob)) {
    throw new ErrorCompresionImagen(
      'No se recibió un archivo de imagen válido.',
      'ARCHIVO_INVALIDO'
    );
  }

  const tipo = (archivo.type || '').toLowerCase();
  const nombre = archivo.name || '';
  const extensionValida = /\.(jpe?g|png|webp|heic|heif|gif|bmp|avif)$/i.test(nombre);

  if (!tipo.startsWith('image/') && !extensionValida) {
    throw new ErrorCompresionImagen(
      'El archivo seleccionado no es una imagen compatible.',
      'TIPO_NO_COMPATIBLE'
    );
  }

  if (archivo.size > CONFIGURACION_COMPRESION.TAMANIO_MAXIMO_BYTES) {
    throw new ErrorCompresionImagen(
      'La imagen es demasiado grande. Elige una foto de menos de 25 MB.',
      'ARCHIVO_DEMASIADO_GRANDE'
    );
  }
}

function cargarImagen(archivo) {
  return new Promise((resolver, rechazar) => {
    const url = URL.createObjectURL(archivo);
    const imagen = new Image();

    imagen.decoding = 'async';

    imagen.onload = () => {
      URL.revokeObjectURL(url);
      resolver(imagen);
    };

    imagen.onerror = () => {
      URL.revokeObjectURL(url);
      rechazar(
        new ErrorCompresionImagen(
          'No se pudo leer la imagen. Intenta de nuevo con otra foto.',
          'LECTURA_FALLIDA'
        )
      );
    };

    imagen.src = url;
  });
}

/**
 * Comprime una fotografía de comida y la devuelve en JPEG/Base64.
 *
 * @param {File|Blob} archivo
 * @param {{ maxLado?: number, calidad?: number }} opciones
 * @returns {Promise<{
 *   dataUrl: string,
 *   base64: string,
 *   tipoMime: string,
 *   nombreArchivo: string,
 *   ancho: number,
 *   alto: number,
 *   anchoOriginal: number,
 *   altoOriginal: number,
 *   escala: number,
 *   tamanioBytes: number,
 *   tamanioLegible: string
 * }>}
 */
export async function comprimirImagen(archivo, opciones = {}) {
  validarArchivo(archivo);

  if (typeof document === 'undefined') {
    throw new ErrorCompresionImagen(
      'La compresión de imágenes solo está disponible en el navegador.',
      'ENTORNO_NO_DISPONIBLE'
    );
  }

  const maxLado = limitar(
    Math.round(aNumero(opciones.maxLado, CONFIGURACION_COMPRESION.MAX_LADO)),
    128,
    4096
  );
  const calidad = limitar(
    aNumero(opciones.calidad, CONFIGURACION_COMPRESION.CALIDAD),
    0.1,
    1
  );

  const imagen = await cargarImagen(archivo);
  const anchoOriginal = imagen.naturalWidth || imagen.width;
  const altoOriginal = imagen.naturalHeight || imagen.height;
  const dimensiones = calcularDimensiones(anchoOriginal, altoOriginal, maxLado);

  const lienzo = document.createElement('canvas');
  lienzo.width = dimensiones.ancho;
  lienzo.height = dimensiones.alto;

  const contexto = lienzo.getContext('2d');

  if (!contexto) {
    throw new ErrorCompresionImagen(
      'El dispositivo no pudo procesar la imagen.',
      'CANVAS_NO_DISPONIBLE'
    );
  }

  // Fondo blanco para evitar zonas negras al convertir transparencias a JPEG.
  contexto.fillStyle = '#ffffff';
  contexto.fillRect(0, 0, dimensiones.ancho, dimensiones.alto);
  contexto.imageSmoothingEnabled = true;
  contexto.imageSmoothingQuality = 'high';
  contexto.drawImage(imagen, 0, 0, dimensiones.ancho, dimensiones.alto);

  let dataUrl;

  try {
    dataUrl = lienzo.toDataURL(CONFIGURACION_COMPRESION.TIPO_SALIDA, calidad);
  } catch {
    throw new ErrorCompresionImagen(
      'No se pudo convertir la imagen a JPEG.',
      'CONVERSION_FALLIDA'
    );
  }

  const separador = dataUrl.indexOf(',');
  const base64 = separador >= 0 ? dataUrl.slice(separador + 1) : '';

  if (!dataUrl.startsWith('data:image/jpeg') || !base64) {
    throw new ErrorCompresionImagen(
      'La imagen comprimida no tiene un formato válido.',
      'RESULTADO_INVALIDO'
    );
  }

  const nombreOriginal = archivo.name || 'comida';
  const nombreSinExtension = nombreOriginal.replace(/\.[^/.]+$/, '') || 'comida';
  const tamanioBytes = estimarPesoBase64(base64);

  // Libera memoria del lienzo en dispositivos móviles.
  lienzo.width = 0;
  lienzo.height = 0;

  return {
    dataUrl,
    base64,
    tipoMime: CONFIGURACION_COMPRESION.TIPO_SALIDA,
    nombreArchivo: `${nombreSinExtension}.jpg`,
    ancho: dimensiones.ancho,
    alto: dimensiones.alto,
    anchoOriginal,
    altoOriginal,
    escala: dimensiones.escala,
    tamanioBytes,
    tamanioLegible: formatearTamanio(tamanioBytes),
  };
}

function cargarImagenDesdeDataUrl(dataUrl) {
  return new Promise((resolver, rechazar) => {
    const imagen = new Image();

    imagen.decoding = 'async';
    imagen.onload = () => resolver(imagen);
    imagen.onerror = () =>
      rechazar(
        new ErrorCompresionImagen(
          'No se pudo generar la miniatura de la imagen.',
          'MINIATURA_FALLIDA'
        )
      );
    imagen.src = dataUrl;
  });
}

/**
 * Genera una miniatura JPEG para guardar en localStorage sin ocupar demasiado.
 * No se usa para enviar a la IA: el análisis utiliza la imagen comprimida de
 * mayor resolución.
 *
 * @param {string} dataUrl
 * @param {{ maxLado?: number, calidad?: number }} opciones
 * @returns {Promise<string>} Data URL JPEG de la miniatura.
 */
export async function crearMiniaturaDataUrl(dataUrl, opciones = {}) {
  const texto = String(dataUrl || '');

  if (!texto.startsWith('data:image/')) {
    throw new ErrorCompresionImagen(
      'La imagen no es válida para generar una miniatura.',
      'MINIATURA_INVALIDA'
    );
  }

  if (typeof document === 'undefined') {
    throw new ErrorCompresionImagen(
      'La generación de miniaturas solo está disponible en el navegador.',
      'ENTORNO_NO_DISPONIBLE'
    );
  }

  const maxLado = limitar(Math.round(aNumero(opciones.maxLado, 320)), 64, 1024);
  const calidad = limitar(aNumero(opciones.calidad, 0.72), 0.1, 1);
  const imagen = await cargarImagenDesdeDataUrl(texto);
  const dimensiones = calcularDimensiones(
    imagen.naturalWidth || imagen.width,
    imagen.naturalHeight || imagen.height,
    maxLado
  );

  const lienzo = document.createElement('canvas');
  lienzo.width = dimensiones.ancho;
  lienzo.height = dimensiones.alto;

  const contexto = lienzo.getContext('2d');

  if (!contexto) {
    throw new ErrorCompresionImagen(
      'El dispositivo no pudo generar la miniatura.',
      'CANVAS_NO_DISPONIBLE'
    );
  }

  contexto.fillStyle = '#ffffff';
  contexto.fillRect(0, 0, dimensiones.ancho, dimensiones.alto);
  contexto.imageSmoothingEnabled = true;
  contexto.imageSmoothingQuality = 'high';
  contexto.drawImage(imagen, 0, 0, dimensiones.ancho, dimensiones.alto);

  const miniatura = lienzo.toDataURL('image/jpeg', calidad);
  lienzo.width = 0;
  lienzo.height = 0;

  if (!miniatura.startsWith('data:image/jpeg')) {
    throw new ErrorCompresionImagen(
      'La miniatura generada no tiene un formato válido.',
      'MINIATURA_INVALIDA'
    );
  }

  return miniatura;
}

export default comprimirImagen;
