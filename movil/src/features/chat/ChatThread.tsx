import React, { useEffect, useRef, useState } from 'react';
import { Image, Linking, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { color, font, Icon, IconButton, radius, space, Text } from '../../design';
import { marcarActividad } from '../../state/inactividad';
import { fileUrl } from '../../api/client';
import type { LocalFile } from '../../api/types';
import { formatChatDay, formatClock, sameDay } from '../../lib/format';
import { pickDocument } from '../../lib/media';
import { dialog } from '../../ui/dialog';
import { toast } from '../../ui/toast';
import { Palomitas } from './EstadoChat';

// Estado de un mensaje propio: enviado (una palomita gris) o visto por la otra persona (dos palomitas azules).
// Los que no se pudieron enviar los lleva el propio ChatThread (ver `Pendiente`).
export type EstadoMensaje = 'enviado' | 'visto';

export type ChatItem = {
  id: string | number;
  mine: boolean;
  author?: string;
  text: string | null;
  attachmentUrl?: string | null;
  attachmentType?: string | null;
  attachmentName?: string | null;
  time: string;
  /** Solo en los propios. Sin valor no se dibuja estado (p. ej. el chat de soporte). */
  status?: EstadoMensaje;
  /** Cuándo lo vio la otra persona. */
  seenAt?: string | null;
};

// Mensaje propio que todavía no confirma el servidor: se está enviando o falló (se puede reintentar).
type Pendiente = { key: string; text: string; file: LocalFile | null; time: string; estado: 'enviando' | 'fallido' };

const ETIQUETA: Record<EstadoMensaje | Pendiente['estado'], string> = {
  enviando: 'Enviando',
  fallido: 'No se envió',
  enviado: 'Enviado',
  visto: 'Visto',
};

// RF-108/112: conversación con burbujas, adjuntos (foto o PDF), fechas y estado de cada mensaje, y caja de
// texto fija abajo. `onSend` devuelve true si el servidor guardó el mensaje; si no, queda como "No se envió".
export function ChatThread({ items, onSend, disabled, disabledText, emptyText }: {
  items: ChatItem[];
  onSend: (text: string, file: LocalFile | null) => Promise<boolean>;
  disabled?: boolean;
  disabledText?: string;
  emptyText?: string;
}) {
  const insets = useSafeAreaInsets();
  const scroll = useRef<ScrollView>(null);
  const [text, setText] = useState('');
  const [file, setFile] = useState<LocalFile | null>(null);
  const [pendientes, setPendientes] = useState<Pendiente[]>([]);
  const vistoDe = items.filter((m) => m.mine).slice(-1)[0];

  useEffect(() => {
    const t = setTimeout(() => scroll.current?.scrollToEnd({ animated: true }), 50);
    return () => clearTimeout(t);
  }, [items.length, pendientes.length]);

  async function attach() {
    try {
      const doc = await pickDocument();
      if (doc) setFile(doc);
    } catch {
      toast.error('No se pudo adjuntar el archivo.');
    }
  }

  async function mandar(p: Pendiente) {
    setPendientes((prev) => [...prev.filter((x) => x.key !== p.key), { ...p, estado: 'enviando' }]);
    const ok = await onSend(p.text, p.file);
    setPendientes((prev) => (ok ? prev.filter((x) => x.key !== p.key) : prev.map((x) => (x.key === p.key ? { ...x, estado: 'fallido' } : x))));
  }

  function send() {
    if (!text.trim() && !file) return;
    const p: Pendiente = { key: `p${Date.now()}`, text: text.trim(), file, time: new Date().toISOString(), estado: 'enviando' };
    // La caja se limpia de inmediato: el mensaje queda en la conversación con su estado.
    setText('');
    setFile(null);
    mandar(p);
  }

  async function opcionesFallido(p: Pendiente) {
    const r = await dialog.choose({
      title: 'No se envió el mensaje',
      message: 'Revisa tu conexión. Puedes intentar enviarlo otra vez o borrarlo.',
      options: [{ text: 'Borrar', value: 'borrar', variant: 'danger' }, { text: 'Reintentar', value: 'reintentar' }],
    });
    if (r === 'reintentar') mandar(p);
    else if (r === 'borrar') setPendientes((prev) => prev.filter((x) => x.key !== p.key));
  }

  // Mensajes del servidor y, al final, los que se están enviando o fallaron.
  const filas = [
    ...items.map((m) => ({ tipo: 'item' as const, key: `i${m.id}`, time: m.time, m })),
    ...pendientes.map((p) => ({ tipo: 'pendiente' as const, key: p.key, time: p.time, p })),
  ];

  return (
    <View style={styles.flex}>
      <ScrollView ref={scroll} style={styles.flex} contentContainerStyle={styles.list} keyboardShouldPersistTaps="handled">
        {!filas.length ? <Text variant="bodySm" tone="muted" align="center" style={styles.empty}>{emptyText || 'Aún no hay mensajes.'}</Text> : null}
        {filas.map((f, i) => {
          const nuevoDia = i === 0 || !sameDay(filas[i - 1].time, f.time);
          const separador = nuevoDia ? (
            <View style={styles.dia} accessibilityRole="header">
              <Text variant="caption" tone="soft" style={styles.diaTexto}>{formatChatDay(f.time)}</Text>
            </View>
          ) : null;

          if (f.tipo === 'pendiente') {
            const p = f.p;
            const fallido = p.estado === 'fallido';
            return (
              <View key={f.key}>
                {separador}
                <Pressable
                  disabled={!fallido}
                  onPress={() => opcionesFallido(p)}
                  accessibilityRole={fallido ? 'button' : undefined}
                  accessibilityLabel={fallido ? `Mensaje no enviado: ${p.text || p.file?.name || ''}. Toca para reintentar o borrar.` : undefined}
                  style={[styles.row, styles.rowMine]}
                >
                  <View style={[styles.bubble, styles.mine, fallido && styles.fallido]}>
                    {p.file ? (
                      <View style={styles.file}>
                        <Icon name={p.file.type.startsWith('image/') ? 'image' : 'file-text'} size={18} color={color.brandInk} />
                        <Text variant="label" numberOfLines={1} style={styles.flex}>{p.file.name}</Text>
                      </View>
                    ) : null}
                    {p.text ? <Text variant="body">{p.text}</Text> : null}
                    <View style={styles.meta}>
                      <Text variant="caption" tone={fallido ? 'danger' : 'muted'} style={styles.time}>
                        {fallido ? 'No se envió · Toca para reintentar' : formatClock(p.time)}
                      </Text>
                      <Palomitas estado={p.estado} />
                    </View>
                  </View>
                </Pressable>
              </View>
            );
          }

          const m = f.m;
          const anterior = i > 0 && filas[i - 1].tipo === 'item' ? (filas[i - 1] as { m: ChatItem }).m : null;
          const showAuthor = !m.mine && m.author && (nuevoDia || anterior?.author !== m.author);
          const isImage = m.attachmentType?.startsWith('image/');
          const url = fileUrl(m.attachmentUrl);
          const estado = m.mine ? m.status : undefined;
          // Debajo del último mensaje propio se dice en palabras si ya lo vieron.
          const leyenda = estado && vistoDe?.id === m.id
            ? (estado === 'visto' ? `Visto${m.seenAt ? ` ${sameDay(m.seenAt, new Date()) ? formatClock(m.seenAt) : `${formatChatDay(m.seenAt)}, ${formatClock(m.seenAt)}`}` : ''}` : 'Enviado')
            : null;
          return (
            <View key={f.key}>
              {separador}
              <View style={[styles.row, m.mine ? styles.rowMine : null]}>
                <View style={[styles.bubble, m.mine ? styles.mine : styles.theirs]}
                  accessibilityLabel={estado ? `${m.text || m.attachmentName || 'Archivo'}. ${formatClock(m.time)}. ${ETIQUETA[estado]}.` : undefined}>
                  {showAuthor ? <Text variant="caption" tone="brand" style={styles.author}>{m.author}</Text> : null}
                  {url && isImage ? (
                    <Pressable accessibilityRole="imagebutton" accessibilityLabel="Abrir imagen" onPress={() => Linking.openURL(url)}>
                      <Image source={{ uri: url }} style={styles.image} resizeMode="cover" />
                    </Pressable>
                  ) : null}
                  {url && !isImage ? (
                    <Pressable accessibilityRole="link" onPress={() => Linking.openURL(url)} style={styles.file}>
                      <Icon name="file-text" size={18} color={color.brandInk} />
                      <Text variant="label" tone="brand" numberOfLines={1} style={styles.flex}>{m.attachmentName || 'Documento'}</Text>
                    </Pressable>
                  ) : null}
                  {m.text ? <Text variant="body" selectable>{m.text}</Text> : null}
                  <View style={styles.meta}>
                    <Text variant="caption" tone="muted" style={styles.time}>{formatClock(m.time)}</Text>
                    {estado ? <Palomitas estado={estado} /> : null}
                  </View>
                </View>
              </View>
              {leyenda ? <Text variant="caption" tone="muted" style={styles.leyenda}>{leyenda}</Text> : null}
            </View>
          );
        })}
      </ScrollView>

      {disabled ? (
        <View style={[styles.closed, { paddingBottom: insets.bottom + space.md }]}>
          <Text variant="bodySm" tone="muted" align="center">{disabledText || 'Esta conversación está cerrada.'}</Text>
        </View>
      ) : (
        <View style={[styles.composer, { paddingBottom: insets.bottom + space.sm }]}>
          {file ? (
            <View style={styles.attached}>
              <Icon name={file.type.startsWith('image/') ? 'image' : 'file-text'} size={16} color={color.brandInk} />
              <Text variant="caption" numberOfLines={1} style={styles.flex}>{file.name}</Text>
              <IconButton icon="x" label="Quitar adjunto" size={16} onPress={() => setFile(null)} />
            </View>
          ) : null}
          <View style={styles.inputRow}>
            <IconButton icon="paperclip" label="Adjuntar foto o PDF" onPress={attach} />
            <TextInput
              value={text}
              onChangeText={(t) => { marcarActividad(); setText(t); }}
              placeholder="Escribe un mensaje"
              placeholderTextColor={color.inkMuted}
              style={styles.input}
              multiline
              maxLength={2000}
              accessibilityLabel="Mensaje"
              onSubmitEditing={send}
            />
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Enviar mensaje"
              onPress={send}
              disabled={!text.trim() && !file}
              style={[styles.send, (!text.trim() && !file) && { opacity: 0.45 }]}
            >
              <Icon name="send" size={20} color={color.ink} />
            </Pressable>
          </View>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  list: { padding: space.lg, gap: space.sm, width: '100%', maxWidth: 640, alignSelf: 'center' },
  empty: { marginTop: space.xxl },
  dia: { alignItems: 'center', marginVertical: space.sm },
  diaTexto: { backgroundColor: color.surface, paddingHorizontal: space.md, paddingVertical: 4, borderRadius: radius.full, overflow: 'hidden' },
  row: { flexDirection: 'row' },
  rowMine: { justifyContent: 'flex-end' },
  bubble: { maxWidth: '82%', borderRadius: radius.md, paddingHorizontal: space.md, paddingVertical: space.sm, gap: 4 },
  mine: { backgroundColor: color.brandSoft, borderBottomRightRadius: 6 },
  theirs: { backgroundColor: color.surface, borderBottomLeftRadius: 6 },
  fallido: { borderWidth: 1, borderColor: color.danger },
  author: { marginBottom: 2 },
  image: { width: 200, height: 150, borderRadius: radius.sm, backgroundColor: color.groundAlt },
  file: { flexDirection: 'row', alignItems: 'center', gap: space.sm, backgroundColor: color.surface, borderRadius: radius.sm, padding: space.sm, minWidth: 180 },
  meta: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-end', gap: 4 },
  time: { fontSize: 11 },
  leyenda: { alignSelf: 'flex-end', fontSize: 11, marginTop: 2 },
  closed: { padding: space.md, backgroundColor: color.surface, borderTopWidth: 1, borderTopColor: color.line },
  composer: { backgroundColor: color.surface, borderTopLeftRadius: radius.lg, borderTopRightRadius: radius.lg, paddingHorizontal: space.sm, paddingTop: space.sm },
  attached: { flexDirection: 'row', alignItems: 'center', gap: space.sm, backgroundColor: color.brandSoft, borderRadius: radius.sm, paddingLeft: space.md, marginHorizontal: space.sm, marginBottom: space.xs },
  inputRow: { flexDirection: 'row', alignItems: 'flex-end', gap: space.xs, width: '100%', maxWidth: 640, alignSelf: 'center' },
  input: { flex: 1, minHeight: 48, maxHeight: 120, borderRadius: 24, backgroundColor: color.surfaceSunk, paddingHorizontal: space.lg, paddingTop: 13, paddingBottom: 13, fontSize: 16, fontFamily: font.body, color: color.ink, outlineStyle: 'none' } as object,
  send: { width: 48, height: 48, borderRadius: 24, backgroundColor: color.accent, alignItems: 'center', justifyContent: 'center' },
});
