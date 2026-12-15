import React from 'react';
import { StyleSheet, View } from 'react-native';
import { color, Icon, Text } from '../../design';
import { formatRelative } from '../../lib/format';

export type EstadoPalomitas = 'enviando' | 'fallido' | 'enviado' | 'visto';

// Palomitas de un mensaje propio: reloj mientras se envía, una gris al llegar al servidor, dos azules cuando
// la otra persona lo vio y un aviso rojo si no se pudo enviar.
export function Palomitas({ estado }: { estado: EstadoPalomitas }) {
  if (estado === 'enviando') return <Icon name="clock" size={12} color={color.inkMuted} />;
  if (estado === 'fallido') return <Icon name="alert-circle" size={13} color={color.danger} />;
  const tinta = estado === 'visto' ? color.seen : color.inkMuted;
  return (
    <View style={estado === 'visto' ? styles.doble : styles.simple}>
      <Icon name="check" size={14} color={tinta} />
      {estado === 'visto' ? <View style={styles.segunda}><Icon name="check" size={14} color={tinta} /></View> : null}
    </View>
  );
}

// Lado derecho de una conversación en la bandeja: cuándo fue el último mensaje y, debajo, cuántos no he visto
// o, si el último es mío, si ya lo vieron.
export function EstadoConversacion({ fecha, noLeidos = 0, ultimoEsMio, ultimoVisto }: { fecha: string | null; noLeidos?: number; ultimoEsMio?: boolean | null; ultimoVisto?: boolean | null }) {
  return (
    <View style={styles.lado}>
      {fecha ? <Text variant="caption" tone={noLeidos ? 'brand' : 'muted'} weight={noLeidos ? '700' : undefined}>{formatRelative(fecha)}</Text> : null}
      {noLeidos > 0 ? (
        <View style={styles.insignia} accessibilityLabel={`${noLeidos} ${noLeidos === 1 ? 'mensaje nuevo' : 'mensajes nuevos'}`}>
          <Text variant="caption" weight="700" style={styles.insigniaTexto}>{noLeidos > 99 ? '99+' : noLeidos}</Text>
        </View>
      ) : ultimoEsMio ? (
        <View accessibilityLabel={ultimoVisto ? 'Visto' : 'Enviado'}><Palomitas estado={ultimoVisto ? 'visto' : 'enviado'} /></View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  simple: { width: 14, height: 14 },
  doble: { width: 19, height: 14 },
  segunda: { position: 'absolute', left: 5, top: 0 },
  lado: { alignItems: 'flex-end', gap: 4, minWidth: 44 },
  insignia: { minWidth: 20, height: 20, borderRadius: 10, paddingHorizontal: 6, backgroundColor: color.accent, alignItems: 'center', justifyContent: 'center' },
  insigniaTexto: { color: color.ink, fontSize: 11, lineHeight: 14 },
});
