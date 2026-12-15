import React from 'react';
import { StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { AppBar, Button, EmptyState, ListItem, Pill, Screen, SectionHeader, SkeletonList, Surface, Text } from '@/src/design';
import { chatDirectoApi, soporteApi } from '@/src/api/endpoints';
import { useLoader } from '@/src/lib/useLoader';
import { formatRelative } from '@/src/lib/format';
import { useRealtime } from '@/src/state/realtime';
import { ChatsPorServicio, useChatsPorServicio } from '@/src/features/chat/ChatsPorServicio';
import { EstadoConversacion } from '@/src/features/chat/EstadoChat';
import { ticketTone } from '@/src/features/chat/ticket';

// Bandeja del técnico: mensajes directos de clientes (aunque no haya servicio), chats de sus servicios y soporte.
export default function MensajesTecnico() {
  const router = useRouter();
  const directos = useLoader(() => chatDirectoApi.lista().then((r) => r.conversaciones), []);
  const chats = useChatsPorServicio();
  const tickets = useLoader(() => soporteApi.tickets().then((r) => r.tickets), []);

  useRealtime(['chat.directo.mensaje', 'chat.directo.visto'], () => directos.reload());
  const refreshing = directos.refreshing || chats.refreshing;
  const refresh = () => { directos.refresh(); chats.refresh(); tickets.reload(); };

  return (
    <Screen inTabs refreshing={refreshing} onRefresh={refresh} header={<AppBar title="Mensajes" back={false} />}>
      <SectionHeader title="Mensajes de clientes" />
      {directos.loading ? <SkeletonList rows={1} /> : null}
      {!directos.loading && !(directos.data || []).length ? (
        <Surface><Text variant="body" tone="muted">Aquí verás a los clientes que te escriban desde tu perfil, aunque todavía no te hayan pedido un servicio.</Text></Surface>
      ) : null}
      {(directos.data || []).length ? (
        <Surface padded={false}>
          {(directos.data || []).map((c) => (
            <ListItem
              key={c.id_conversacion}
              icon="message-circle"
              iconTone="brand"
              title={`${c.otro.nombre} ${c.otro.apellido}`}
              subtitle={c.ultimo_mensaje ? `${c.ultimo_es_mio ? 'Tú: ' : ''}${c.ultimo_mensaje}` : 'Sin mensajes aún'}
              trailing={<EstadoConversacion fecha={c.fecha} noLeidos={c.no_leidos} ultimoEsMio={c.ultimo_es_mio} ultimoVisto={c.ultimo_visto} />}
              onPress={() => router.push({ pathname: '/chat-directo/[id]', params: { id: String(c.id_conversacion), nombre: `${c.otro.nombre} ${c.otro.apellido}` } })}
            />
          ))}
        </Surface>
      ) : null}

      <SectionHeader title="Chats de tus servicios" />
      <ChatsPorServicio chats={chats.data} loading={chats.loading} rol="tecnico" vacio="Cuando aceptes un trabajo podrás escribirle al cliente desde aquí." />

      {/* Sin casos, el único botón para escribir a soporte es el del aviso vacío. */}
      <SectionHeader title="Soporte" action="Nuevo caso" onAction={(tickets.data || []).length ? () => router.push('/soporte/nuevo') : undefined} />
      {tickets.loading ? <SkeletonList rows={1} /> : null}
      {!tickets.loading && !(tickets.data || []).length ? (
        <EmptyState icon="life-buoy" title="Sin casos de soporte" body="¿Algún problema con un cliente o un pago? Escríbenos y te atendemos por chat." action={<Button title="Contactar a soporte" icon="message-circle" onPress={() => router.push('/soporte/nuevo')} />} />
      ) : null}
      {(tickets.data || []).length ? (
        <Surface padded={false}>
          {(tickets.data || []).map((t) => (
            <ListItem
              key={t.id_ticket}
              icon="life-buoy"
              iconTone={t.prioridad === 'ALTA' ? 'danger' : 'brand'}
              title={t.asunto}
              subtitle={`${t.folio} · ${t.ultimo_mensaje || ''}`}
              trailing={<View style={styles.trailing}><Pill label={ticketTone(t).label} tone={ticketTone(t).tone} size="sm" /><Text variant="caption" tone="muted">{formatRelative(t.fecha_actualizacion)}</Text></View>}
              onPress={() => router.push({ pathname: '/soporte/[id]', params: { id: String(t.id_ticket) } })}
            />
          ))}
        </Surface>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  trailing: { alignItems: 'flex-end', gap: 4 },
});
