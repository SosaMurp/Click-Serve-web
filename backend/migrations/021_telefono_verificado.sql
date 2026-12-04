-- Observación del asesor: verificar el número celular. Se confirma con un código por SMS; si la persona
-- cambia su número, vuelve a quedar sin verificar. Sin teléfono verificado no se piden ni aceptan servicios.
ALTER TABLE usuarios ADD COLUMN IF NOT EXISTS telefono_verificado TIMESTAMPTZ;
