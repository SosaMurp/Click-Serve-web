-- Observaciones del asesor (diciembre 2026).
-- Ventana de horario del cliente: "disponible de 1:00 pm a 3:00 pm". hora_preferida es el inicio y hora_fin el final.
ALTER TABLE solicitudes_servicio ADD COLUMN IF NOT EXISTS hora_fin TIME;
