const { getPool } = require('../db/pool');
const { signFileUrl } = require('../lib/files');

// Solicitudes de especialidades que no están en el catálogo (el técnico las propone y el administrador las
// da de alta). Aquí van las piezas que comparten las rutas del técnico y las del administrador.

// "Jardinería" y "jardineria " cuentan como el mismo nombre.
const clave = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();

// Código de la categoría nueva a partir del nombre: "Jardinería y poda" → "JARDINERIA_Y_PODA". Máximo 26
// caracteres: las solicitudes de servicio guardan la categoría en 30 y se deja lugar para _2, _3...
const codigoDe = (nombre) => clave(nombre).toUpperCase().replace(/[^A-Z0-9]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 26).replace(/_+$/, '') || 'ESPECIALIDAD';

// Categoría del catálogo con ese mismo nombre (sin importar acentos ni mayúsculas), si existe.
async function categoriaConNombre(db, nombre) {
  const { rows } = await db.query('SELECT codigo, nombre FROM categorias_servicio');
  return rows.find((c) => clave(c.nombre) === clave(nombre)) || null;
}

// Código libre para la categoría nueva (le agrega _2, _3... si ya existe).
async function codigoLibre(db, nombre) {
  const base = codigoDe(nombre);
  const { rows } = await db.query('SELECT codigo FROM categorias_servicio WHERE codigo = $1 OR codigo LIKE $2', [base, `${base}\\_%`]);
  const usados = new Set(rows.map((r) => r.codigo));
  if (!usados.has(base)) return base;
  for (let n = 2; ; n += 1) if (!usados.has(`${base}_${n}`)) return `${base}_${n}`;
}

const forma = ({ id_archivo_comprobante, ...s }) => ({
  ...s,
  comprobante_url: id_archivo_comprobante ? signFileUrl(id_archivo_comprobante) : null,
});

async function delTecnico(idUsuario) {
  const { rows } = await getPool().query(
    `SELECT id_solicitud_esp, nombre, descripcion, estado, motivo_rechazo, codigo_categoria, fecha_creacion,
            fecha_revision, id_archivo_comprobante
     FROM solicitudes_especialidad WHERE id_usuario = $1
     ORDER BY (estado = 'EN_REVISION') DESC, fecha_creacion DESC LIMIT 20`,
    [idUsuario]
  );
  return rows.map(forma);
}

module.exports = { clave, codigoDe, categoriaConNombre, codigoLibre, forma, delTecnico };
