// Aprueba especialidades de un técnico para pruebas, mientras el panel de administrador no tenga la pantalla.
// Uso: node scripts/aprobar-especialidad.js tecnico@correo.com [CATEGORIA|todas]
//   Sin categoría o con "todas": aprueba todas las categorías (las crea si no existen).
// Solo en desarrollo: en producción la aprobación va por PATCH /api/admin/especialidades/:id con el comprobante.
require('dotenv').config({ quiet: true });
const { getPool, closePool } = require('../src/db/pool');
const { isDevelopment } = require('../src/lib/env');

(async () => {
  if (!isDevelopment()) throw new Error('Este script solo corre en desarrollo (NODE_ENV=development o test).');
  const correo = String(process.argv[2] || '').trim().toLowerCase();
  const cat = String(process.argv[3] || 'todas').trim().toUpperCase();
  if (!correo) {
    console.error('Uso: node scripts/aprobar-especialidad.js tecnico@correo.com [CATEGORIA|todas]');
    process.exit(1);
  }
  const pool = getPool();
  const u = (await pool.query('SELECT id_usuario FROM usuarios WHERE correo = $1 AND id_rol = 2 AND anonimizado = false', [correo])).rows[0];
  if (!u) {
    console.error(`No existe un técnico activo con el correo ${correo}.`);
    process.exitCode = 1;
    return;
  }
  const { rows } = await pool.query(
    `INSERT INTO especialidades_tecnico (id_usuario, nombre, categoria, estado, activa, fecha_revision)
     SELECT $1, c.nombre, c.codigo, 'VERIFICADO', true, NOW() FROM categorias_servicio c WHERE $2 = 'TODAS' OR c.codigo = $2
     ON CONFLICT (id_usuario, nombre) DO UPDATE SET estado = 'VERIFICADO', activa = true, categoria = EXCLUDED.categoria,
       motivo_rechazo = NULL, fecha_revision = NOW()
     RETURNING nombre`,
    [u.id_usuario, cat]
  );
  console.log(rows.length ? `Especialidades aprobadas: ${rows.map((r) => r.nombre).join(', ')}` : `No existe la categoría ${cat}.`);
})()
  .catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  })
  .finally(() => closePool());
