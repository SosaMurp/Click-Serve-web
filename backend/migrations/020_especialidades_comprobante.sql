-- Observación del asesor: el técnico no activa especialidades por su cuenta. Cada especialidad lleva un
-- comprobante (título, certificado o diplomado) que un administrador revisa; solo con la especialidad
-- VERIFICADO recibe solicitudes de esa categoría.
ALTER TABLE especialidades_tecnico ADD COLUMN IF NOT EXISTS id_archivo_comprobante BIGINT REFERENCES archivos(id_archivo) ON DELETE SET NULL;
ALTER TABLE especialidades_tecnico ADD COLUMN IF NOT EXISTS motivo_rechazo VARCHAR(300);
ALTER TABLE especialidades_tecnico ADD COLUMN IF NOT EXISTS fecha_revision TIMESTAMPTZ;
ALTER TABLE especialidades_tecnico ADD COLUMN IF NOT EXISTS id_admin_revisor INTEGER REFERENCES usuarios(id_usuario) ON DELETE SET NULL;

-- Estados: EN_REVISION (esperando al administrador), VERIFICADO (aprobada) y RECHAZADA (con motivo).
-- Una especialidad en revisión sin comprobante no se puede aprobar: el técnico debe subirlo.
UPDATE especialidades_tecnico SET estado = 'EN_REVISION' WHERE estado NOT IN ('EN_REVISION', 'VERIFICADO', 'RECHAZADA');

CREATE INDEX IF NOT EXISTS especialidades_en_revision_idx ON especialidades_tecnico (fecha_creacion) WHERE estado = 'EN_REVISION';

-- Servicios personalizados: un técnico puede crear servicios propios dentro de sus especialidades aprobadas.
-- Solo aparecen en su perfil y solo se le pueden pedir a él; no se suman al catálogo de los demás.
ALTER TABLE servicios_catalogo ADD COLUMN IF NOT EXISTS id_tecnico INTEGER REFERENCES usuarios(id_usuario) ON DELETE CASCADE;
CREATE INDEX IF NOT EXISTS servicios_catalogo_tecnico_idx ON servicios_catalogo (id_tecnico) WHERE id_tecnico IS NOT NULL;
-- El nombre solo es único dentro del catálogo general (o dentro de los servicios de un mismo técnico):
-- dos técnicos pueden tener un servicio propio con el mismo nombre.
ALTER TABLE servicios_catalogo DROP CONSTRAINT IF EXISTS servicios_categoria_nombre_uq;
CREATE UNIQUE INDEX IF NOT EXISTS servicios_catalogo_general_uq ON servicios_catalogo (categoria, nombre) WHERE id_tecnico IS NULL;
CREATE UNIQUE INDEX IF NOT EXISTS servicios_catalogo_propio_uq ON servicios_catalogo (id_tecnico, categoria, nombre) WHERE id_tecnico IS NOT NULL;
