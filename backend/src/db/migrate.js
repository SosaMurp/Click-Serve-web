const fs = require('fs');
const path = require('path');
const { getPool } = require('./pool');

const ROOT = path.join(__dirname, '..', '..');

// Orden de arranque de una base vacía. Cada paso se registra en schema_migraciones y se aplica una vez.
// clickyserve_db.sql solo corre si la base no tiene la tabla usuarios (bases existentes ya lo tienen).
const STEPS = [
  { id: '000_base', file: 'clickyserve_db.sql', onlyIfMissing: 'usuarios' },
  { id: '001_columnas_runtime', file: 'migrations/001_columnas_runtime.sql' },
  { id: '001b_normalizacion_3nf', file: 'clickyserve_3nf_schema.sql' },
  { id: '002_requisitos_moviles', file: 'migrations/002_requisitos_moviles.sql' },
  { id: '003_cobro_en_proceso', file: 'migrations/003_cobro_en_proceso.sql' },
  { id: '004_verificaciones_ine', file: 'migrations/004_verificaciones_ine.sql' },
  { id: '005_panel_admin', file: 'migrations/005_panel_admin.sql' },
  { id: '006_liquidacion_conflictos', file: 'migrations/006_liquidacion_conflictos.sql' },
  { id: '007_tablas_heredadas', file: 'migrations/007_tablas_heredadas.sql' },
  { id: '008_codigos_con_hash', file: 'migrations/008_codigos_con_hash.sql' },
  { id: '009_reconciliar_esquema_heredado', file: 'migrations/009_reconciliar_esquema_heredado.sql' },
  { id: '007_cedula_sep', file: 'migrations/007_cedula_sep.sql' },
  { id: '008_chat_directo', file: 'migrations/008_chat_directo.sql' },
  { id: '009_chat_seguro', file: 'migrations/009_chat_seguro.sql' },
  { id: '010_pago_custodia', file: 'migrations/010_pago_custodia.sql' },
  { id: '011_asignacion_proximidad', file: 'migrations/011_asignacion_proximidad.sql' },
  { id: '012_sanciones', file: 'migrations/012_sanciones.sql' },
  { id: '013_precio_base', file: 'migrations/013_precio_base.sql' },
  { id: '014_cargo_cancelacion', file: 'migrations/014_cargo_cancelacion.sql' },
  { id: '015_stripe', file: 'migrations/015_stripe.sql' },
  { id: '016_catalogo_servicios', file: 'migrations/016_catalogo_servicios.sql' },
  { id: '017_motivo_rechazo', file: 'migrations/017_motivo_rechazo.sql' },
  { id: '010_contrasena_temporal', file: 'migrations/010_contrasena_temporal.sql' },
  { id: '018_inactividad_sesion', file: 'migrations/018_inactividad_sesion.sql' },
  { id: '019_observaciones_asesor', file: 'migrations/019_observaciones_asesor.sql' },
  { id: '020_especialidades_comprobante', file: 'migrations/020_especialidades_comprobante.sql' },
  { id: '021_telefono_verificado', file: 'migrations/021_telefono_verificado.sql' },
  { id: '022_solicitudes_especialidad', file: 'migrations/022_solicitudes_especialidad.sql' },
  { id: '023_mensajes_visto', file: 'migrations/023_mensajes_visto.sql' },
];

async function migrate(pool = getPool(), { silent = false } = {}) {
  const client = await pool.connect();
  try {
    // Candado de sesión: dos instancias arrancando a la vez no aplican la misma migración dos veces.
    await client.query('SELECT pg_advisory_lock(727001)');
    await client.query(
      'CREATE TABLE IF NOT EXISTS schema_migraciones (id VARCHAR(80) PRIMARY KEY, aplicada TIMESTAMPTZ NOT NULL DEFAULT NOW())'
    );
    const applied = new Set((await client.query('SELECT id FROM schema_migraciones')).rows.map((r) => r.id));

    for (const step of STEPS) {
      if (applied.has(step.id)) continue;

      if (step.onlyIfMissing) {
        const exists = await client.query('SELECT to_regclass($1) AS t', [`public.${step.onlyIfMissing}`]);
        if (exists.rows[0].t) {
          await client.query('INSERT INTO schema_migraciones (id) VALUES ($1)', [step.id]);
          continue;
        }
      }

      const sql = fs.readFileSync(path.join(ROOT, step.file), 'utf8');
      await client.query('BEGIN');
      try {
        await client.query(sql);
        await client.query('INSERT INTO schema_migraciones (id) VALUES ($1)', [step.id]);
        await client.query('COMMIT');
      } catch (error) {
        await client.query('ROLLBACK');
        error.message = `Migración ${step.id} falló: ${error.message}`;
        throw error;
      }
      if (!silent) console.log(`Migración aplicada: ${step.id}`);
    }
  } finally {
    await client.query('SELECT pg_advisory_unlock(727001)').catch(() => {});
    client.release();
  }
}

module.exports = { migrate };
