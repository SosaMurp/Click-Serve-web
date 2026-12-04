import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Avatar, color, Icon, SkeletonList, space, Surface, Text } from '../../design';
import { fileUrl } from '../../api/client';
import { chatsApi } from '../../api/endpoints';
import type { ChatServicio } from '../../api/types';
import { useLoader } from '../../lib/useLoader';
import { formatRelative } from '../../lib/format';
import { estadoInfo, type EstadoOrden } from '../../lib/estado';
import { useRealtime } from '../../state/realtime';

// Observación del asesor: un chat por servicio, con el nombre del servicio, con quién y el último mensaje.
// Los servicios activos van primero; si el último mensaje es de la otra persona, se resalta.
export function useChatsPorServicio() {
  const loader = useLoader(() => chatsApi.servicios().then((r) => r.chats), []);
  useRealtime(['chat.mensaje', 'solicitud.actualizada'], () => loader.reload());
  return loader;
}

export function ChatsPorServicio({ chats, loading, rol, vacio }: { chats: ChatServicio[] | null; loading: boolean; rol: 'cliente' | 'tecnico'; vacio: string }) {
  const router = useRouter();
  if (loading && !chats) return <SkeletonList rows={2} />;
  if (!chats?.length) return <Surface><Text variant="body" tone="muted">{vacio}</Text></Surface>;
  return (
    <Surface padded={false}>
      {chats.map((c, i) => {
        const nuevo = c.ultimo_es_mio === false;
        const quien = `${c.otro.nombre} ${c.otro.apellido || ''}`.trim();
        const ultimo = c.ultimo_mensaje
          ? `${c.ultimo_es_mio ? 'Tú: ' : ''}${c.ultimo_mensaje}`
          : c.chat_abierto ? 'Sin mensajes aún' : 'El chat se abre al pagar el precio base';
        return (
          <Pressable
            key={c.id_solicitud}
            accessibilityRole="button"
            accessibilityLabel={`Chat de ${c.servicio_nombre} con ${quien}. ${ultimo}`}
            onPress={() => router.push({ pathname: '/chat/[id]', params: { id: String(c.id_solicitud) } })}
            style={({ pressed }) => [styles.row, i > 0 && styles.linea, pressed && styles.pressed]}
          >
            <Avatar uri={fileUrl(c.otro.foto_url)} nombre={c.otro.nombre} apellido={c.otro.apellido} size={46} />
            <View style={styles.flex}>
              <View style={styles.top}>
                <Text variant="subtitle" numberOfLines={1} style={styles.flex}>{c.servicio_nombre}</Text>
                {c.fecha ? <Text variant="caption" tone={nuevo ? 'brand' : 'muted'} weight={nuevo ? '700' : undefined}>{formatRelative(c.fecha)}</Text> : null}
              </View>
              <Text variant="caption" tone="muted" numberOfLines={1}>{quien} · {estadoInfo(c.estado as EstadoOrden, rol).label} · {c.folio}</Text>
              <View style={styles.top}>
                <Text variant="bodySm" tone={nuevo ? undefined : 'soft'} weight={nuevo ? '700' : undefined} numberOfLines={1} style={styles.flex}>{ultimo}</Text>
                {nuevo ? <View style={styles.punto} accessibilityLabel="Mensaje nuevo" /> : null}
              </View>
            </View>
            <Icon name="chevron-right" size={20} color={color.inkMuted} />
          </Pressable>
        );
      })}
    </Surface>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.lg },
  linea: { borderTopWidth: 1, borderTopColor: color.line },
  pressed: { backgroundColor: color.surfaceSunk },
  top: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  punto: { width: 10, height: 10, borderRadius: 5, backgroundColor: color.accent },
});
