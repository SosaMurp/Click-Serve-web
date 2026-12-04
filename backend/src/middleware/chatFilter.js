const sharp = require('sharp');
const { filtrarTexto } = require('../lib/chatFilter');
const { HttpError } = require('../lib/http');

// Middleware del chat seguro: va después del uploader (multer llena req.body en los envíos con adjunto).
// Reemplaza req.body.mensaje por la versión filtrada y deja el resultado en req.chatFiltro para la respuesta.
function filtroChatSeguro(req, res, next) {
  const raw = req.body?.mensaje;
  if (typeof raw === 'string' && raw) {
    const resultado = filtrarTexto(raw);
    req.body.mensaje = resultado.texto;
    req.chatFiltro = { bloqueado: resultado.bloqueado, motivos: resultado.motivos };
  } else {
    req.chatFiltro = { bloqueado: false, motivos: [] };
  }
  next();
}

// Observación del asesor: las fotos del chat también pueden llevar un teléfono, un correo o una red social
// (una tarjeta, un letrero, una captura). Antes de guardar la foto se lee su texto (OCR local con Tesseract)
// y se pasa por el mismo filtro del chat; si trae datos de contacto, la foto no se envía y cuenta como intento
// de desintermediación. Las imágenes muy pequeñas no se leen (no caben datos legibles).
const LADO_MIN = 64;

async function textoDeImagen(buffer) {
  const { ocrText } = require('../services/ineVerifier');
  return ocrText(buffer);
}

function filtroImagenChat({ contexto }) {
  return async (req, _res, next) => {
    const f = req.file;
    if (!f || !String(f.mimetype || '').startsWith('image/')) return next();
    let texto = '';
    try {
      const meta = await sharp(f.buffer).metadata();
      if ((meta.width || 0) < LADO_MIN || (meta.height || 0) < LADO_MIN) return next();
      texto = await module.exports.textoDeImagen(f.buffer);
    } catch (error) {
      // Si el OCR falla, la foto pasa (el texto del chat sigue filtrado); queda en el registro del servidor.
      console.error('No se pudo revisar el texto de una foto del chat:', error.message);
      return next();
    }
    const r = filtrarTexto(texto);
    if (!r.bloqueado) return next();
    const sanciones = require('../services/sanciones');
    const id = Number(req.params.id) || null;
    const sancion = await sanciones.registrarInfraccion({
      idUsuario: req.user.id_usuario,
      tipo: sanciones.TIPOS.CHAT_CONTACTO,
      idSolicitud: contexto === 'solicitud' ? id : null,
      idConversacion: contexto === 'directo' ? id : null,
      detalle: { motivos: r.motivos, origen: 'imagen' },
    });
    return next(new HttpError(422, 'IMAGE_BLOCKED',
      'No enviamos la foto porque parece tener un teléfono, correo o red social. Comparte solo fotos del trabajo; los datos de contacto van por la app.',
      { motivos: r.motivos, sancion }));
  };
}

module.exports = { filtroChatSeguro, filtroImagenChat, textoDeImagen };
