-- Estado de los mensajes del chat: cuándo los vio la otra persona (palomitas azules en la app).
-- NULL = enviado y todavía no visto. Lo marca el servidor cuando el destinatario abre la conversación
-- o la tiene abierta al llegar el mensaje.
ALTER TABLE mensajes_chat ADD COLUMN IF NOT EXISTS fecha_leido TIMESTAMPTZ;
ALTER TABLE mensajes_directos ADD COLUMN IF NOT EXISTS fecha_leido TIMESTAMPTZ;

-- Solo los no vistos: así marcar como visto no recorre toda la conversación.
CREATE INDEX IF NOT EXISTS mensajes_chat_no_leidos_idx ON mensajes_chat (id_solicitud) WHERE fecha_leido IS NULL;
CREATE INDEX IF NOT EXISTS mensajes_directos_no_leidos_idx ON mensajes_directos (id_conversacion) WHERE fecha_leido IS NULL;
