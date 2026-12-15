import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Avatar, color, Icon, SkeletonList, space, Surface, Text } from '../../design';
import { fileUrl } from '../../api/client';
import { chatsApi } from '../../api/endpoints';
import type { ChatServicio } from '../../api/types';
import { useLoader } from '../../lib/useLoader';
import { estadoInfo, type EstadoOrden } from '../../lib/estado';
import { useRealtime } from '../../state/realtime';
import { EstadoConversacion } from './EstadoChat';

// Observación del asesor: un chat por servicio, con el nombre del servicio, con quién y el último mensaje.
// Los servicios activos van primero; si el último mensaje es de la otra persona, se resalta.
export function useChatsPorServicio() {
  const loader = useLoader(() => chatsApi.servicios().then((r) => r.chats), []);
  useRealtime(['chat.mensaje', 'chat.visto', 'solicitud.actualizada'], () => loader.reload());
  return loader;
}

export function ChatsPorServicio({ chats, loading, rol, vacio }: { chats: ChatServicio[] | null; loading: boolean; rol: 'cliente' | 'tecnico'; vacio: string }) {
  const router = useRouter();
  if (loading && !chats) return <SkeletonList rows={2} />;
  if (!chats?.length) return <Surface><Text variant="body" tone="muted">{vacio}</Text></Surface>;
  return (
    <Surface padded={false}>
      {chats.map((c, i) => {
        // Resaltado solo si hay mensajes que todavía no abro (antes bastaba con que el último fuera del otro).
        const nuevo = (c.no_leidos ?? (c.ultimo_es_mio === false ? 1 : 0)) > 0;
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
              <Text variant="subtitle" numberOfLines={1}>{c.servicio_nombre}</Text>
              <Text variant="caption" tone="muted" numberOfLines={1}>{quien} · {estadoInfo(c.estado as EstadoOrden, rol).label} · {c.folio}</Text>
              <Text variant="bodySm" tone={nuevo ? undefined : 'soft'} weight={nuevo ? '700' : undefined} numberOfLines={1}>{ultimo}</Text>
            </View>
            <EstadoConversacion fecha={c.fecha} noLeidos={c.no_leidos} ultimoEsMio={c.ultimo_es_mio} ultimoVisto={c.ultimo_visto} />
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
});
