import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { color, Icon, radius, Sheet, space, Text } from '../../design';
import { solicitudesApi } from '../../api/endpoints';
import { useLoader } from '../../lib/useLoader';
import { useRealtime } from '../../state/realtime';

// Nivel de confianza del cliente (observación del asesor): cuántos servicios puede tener activos a la vez,
// sus dos reputaciones (la del sistema y la que le dan los técnicos) y qué le falta para el siguiente nivel.
export function NivelCard() {
  const [abierto, setAbierto] = useState(false);
  const { data: n, reload } = useLoader(() => solicitudesApi.nivel().then((r) => r.nivel), []);
  useRealtime('solicitud.actualizada', () => reload());
  if (!n) return null;
  const sig = n.siguiente;
  return (
    <>
    {/* En la cuenta solo se ve un botón con el nivel; el detalle se abre en una hoja para leerlo cómodo. */}
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Tu nivel: Nivel ${n.nivel}, ${n.nombre}. Ver detalles`}
      onPress={() => setAbierto(true)}
      style={({ pressed }) => [styles.boton, pressed && styles.pressed]}
    >
      <View style={styles.badge}><Icon name="award" size={22} color={color.inkOnColor} /></View>
      <View style={styles.flex}>
        <Text variant="caption" tone="muted">Tu nivel</Text>
        <Text variant="subtitle" weight="700">Nivel {n.nivel} · {n.nombre}</Text>
      </View>
      <Text variant="label" tone="accent" weight="700">Ver detalles</Text>
      <Icon name="chevron-right" size={18} color={color.accentInk} />
    </Pressable>

    <Sheet visible={abierto} onClose={() => setAbierto(false)} title={`Nivel ${n.nivel} · ${n.nombre}`}>
    <View style={styles.card}>
      <Text variant="bodySm" tone="soft">
        {n.activos >= n.max_activos
          ? `Tienes ${n.activos} servicio${n.activos === 1 ? '' : 's'} activo${n.activos === 1 ? '' : 's'}; tu nivel permite ${n.max_activos} a la vez. Podrás pedir otro cuando termine${n.activos === 1 ? '' : 'n'}.`
          : `Puedes tener hasta ${n.max_activos} servicio${n.max_activos === 1 ? '' : 's'} activo${n.max_activos === 1 ? '' : 's'} a la vez (tienes ${n.activos}).`}
      </Text>

      <View style={styles.reps}>
        <View style={styles.rep}>
          <Text variant="caption" tone="muted">Reputación del sistema</Text>
          <Text variant="subtitle">★ {n.reputacion_sistema.toFixed(1)}</Text>
          <Text variant="caption" tone="soft">Por cumplir el proceso completo</Text>
        </View>
        <View style={styles.rep}>
          <Text variant="caption" tone="muted">Calificación de técnicos</Text>
          <Text variant="subtitle">{n.calificacion_usuarios != null ? `★ ${n.calificacion_usuarios.toFixed(1)}` : 'Sin reseñas'}</Text>
          <Text variant="caption" tone="soft">{n.resenas} reseña{n.resenas === 1 ? '' : 's'}</Text>
        </View>
      </View>

      <View style={styles.list}>
        {n.beneficios.map((b) => (
          <View key={b} style={styles.item}>
            <Icon name="check" size={16} color={color.success} />
            <Text variant="bodySm" style={styles.flex}>{b}</Text>
          </View>
        ))}
      </View>

      {sig ? (
        <Text variant="bodySm" tone="soft">
          Para el nivel {sig.nombre} ({sig.max_activos} servicios a la vez):
          {sig.faltan_servicios ? ` termina ${sig.faltan_servicios} servicio${sig.faltan_servicios === 1 ? '' : 's'} más,` : ''} mantén tu reputación en {sig.reputacion_minima} o más y una calificación de {sig.calificacion_minima} o más.
        </Text>
      ) : (
        <Text variant="bodySm" tone="soft">Tienes el nivel más alto. Mantén tu reputación para conservar tus beneficios.</Text>
      )}
    </View>
    </Sheet>
    </>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  card: { gap: space.md, paddingBottom: space.md },
  boton: { flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.md, borderRadius: radius.xl, backgroundColor: color.surface, marginBottom: space.lg },
  pressed: { opacity: 0.85 },
  badge: { width: 44, height: 44, borderRadius: 22, backgroundColor: color.accent, alignItems: 'center', justifyContent: 'center' },
  reps: { flexDirection: 'row', gap: space.sm },
  rep: { flex: 1, gap: 2, padding: space.md, borderRadius: radius.md, backgroundColor: color.groundAlt },
  list: { gap: space.xs },
  item: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
});
