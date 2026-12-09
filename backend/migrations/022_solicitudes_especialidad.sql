-- Solicitud de una especialidad que no está en el catálogo: el técnico la propone (nombre, descripción y
-- comprobante) y un administrador la revisa. Al aprobarla se da de alta como categoría nueva del catálogo y
-- queda aprobada (VERIFICADO) para ese técnico, que ya puede recibir solicitudes de esa área.
CREATE TABLE IF NOT EXISTS solicitudes_especialidad (
  id_solicitud_esp SERIAL PRIMARY KEY,
  id_usuario INTEGER NOT NULL REFERENCES usuarios(id_usuario) ON DELETE CASCADE,
  nombre VARCHAR(100) NOT NULL,
  descripcion VARCHAR(500),
  id_archivo_comprobante BIGINT REFERENCES archivos(id_archivo) ON DELETE SET NULL,
  estado VARCHAR(20) NOT NULL DEFAULT 'EN_REVISION' CHECK (estado IN ('EN_REVISION', 'APROBADA', 'RECHAZADA')),
  motivo_rechazo VARCHAR(300),
  codigo_categoria VARCHAR(40),
  id_admin_revisor INTEGER REFERENCES usuarios(id_usuario) ON DELETE SET NULL,
  fecha_creacion TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  fecha_revision TIMESTAMPTZ
);

-- Un técnico no puede tener dos solicitudes en revisión con el mismo nombre.
CREATE UNIQUE INDEX IF NOT EXISTS solicitudes_especialidad_pendiente_uq
  ON solicitudes_especialidad (id_usuario, LOWER(nombre)) WHERE estado = 'EN_REVISION';
CREATE INDEX IF NOT EXISTS solicitudes_especialidad_estado_idx ON solicitudes_especialidad (estado, fecha_creacion);
