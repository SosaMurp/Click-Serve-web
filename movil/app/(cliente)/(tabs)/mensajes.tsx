import React from 'react';
import { StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { AppBar, Button, EmptyState, ListItem, Pill, Screen, SectionHeader, SkeletonList, Surface, Text } from '@/src/design';
import { chatDirectoApi, soporteApi } from '@/src/api/endpoints';
import { useLoader } from '@/src/lib/useLoader';
import { formatRelative } from '@/src/lib/format';
import { ChatsPorServicio, useChatsPorServicio } from '@/src/features/chat/ChatsPorServicio';
import { EstadoConversacion } from '@/src/features/chat/EstadoChat';
import { ticketTone } from '@/src/features/chat/ticket';
import { useRealtime } from '@/src/state/realtime';

// Conversaciones: mensajes directos, un chat por servicio con su último mensaje (RF-112) y soporte (RF-107).
export default function Mensajes() {
  const router = useRouter();
  const tickets = useLoader(() => soporteApi.tickets().then((r) => r.tickets), []);
  const directos = useLoader(() => chatDirectoApi.lista().then((r) => r.conversaciones), []);
  // Un mensaje directo nuevo reordena la bandeja.
  useRealtime(['chat.directo.mensaje', 'chat.directo.visto'], () => directos.reload());
  const chats = useChatsPorServicio();

  return (
    <Screen inTabs refreshing={chats.refreshing} onRefresh={() => { chats.refresh(); directos.reload(); tickets.reload(); }} header={<AppBar title="Mensajes" back={false} />}>
      <SectionHeader title="Mensajes directos" action="Buscar" onAction={() => router.push('/buscar-tecnicos')} />
      {directos.loading ? <SkeletonList rows={1} /> : null}
      {!directos.loading && !(directos.data || []).length ? (
        <Surface><Text variant="body" tone="muted">Escribe a un técnico desde su perfil o la búsqueda, aunque aún no hayas pedido un servicio.</Text></Surface>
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
      <ChatsPorServicio chats={chats.data} loading={chats.loading} rol="cliente" vacio="Cuando un técnico acepte tu solicitud podrás escribirle desde aquí." />

      {/* Sin casos, el único botón para escribir a soporte es el del aviso vacío. */}
      <SectionHeader title="Soporte" action="Nuevo caso" onAction={(tickets.data || []).length ? () => router.push('/soporte/nuevo') : undefined} />
      {tickets.loading ? <SkeletonList rows={1} /> : null}
      {!tickets.loading && !(tickets.data || []).length ? (
        <EmptyState icon="life-buoy" title="Sin casos de soporte" body="¿Algo salió mal? Escríbenos y te atendemos por chat." action={<Button title="Contactar a soporte" icon="message-circle" onPress={() => router.push('/soporte/nuevo')} />} />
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
