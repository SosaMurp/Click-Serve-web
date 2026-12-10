import React, { useState } from 'react';
import { Pressable, StyleSheet, View, ViewStyle } from 'react-native';
import { Icon, IconName } from './Icon';
import { Text } from './Text';
import { Surface } from './Surface';
import { color, radius, space } from './tokens';

// Segundo nivel (enfoque CILIM): lo avanzado queda detrás de un botón grande con texto
// ("Más opciones", "Ver detalles") que se abre en el mismo lugar, sin cambiar de pantalla.
// El botón y lo que despliega son una sola tarjeta: al abrir, el contenido aparece dentro de ella,
// debajo de una línea, nunca como otra tarjeta suelta ni directo sobre el fondo. Las Surface de adentro
// se dibujan sin caja propia (regla de Surface: nunca caja dentro de caja).
// `list`: el contenido son filas (ListItem), que ya traen su margen; si no, se le da margen al contenido.
// `open` + `onToggle`: la pantalla controla si está abierto (p. ej. para cerrarlo al terminar un formulario).
type Props = { title: string; icon?: IconName; children: React.ReactNode; style?: ViewStyle; initiallyOpen?: boolean; list?: boolean; open?: boolean; onToggle?: (open: boolean) => void };

export function Collapsible({ title, icon = 'more-horizontal', children, style, initiallyOpen = false, list = false, open: controlado, onToggle }: Props) {
  const [propio, setPropio] = useState(initiallyOpen);
  const open = controlado ?? propio;
  const toggle = () => { const v = !open; if (controlado === undefined) setPropio(v); onToggle?.(v); };
  return (
    <Surface padded={false} card style={style}>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        accessibilityLabel={title}
        onPress={toggle}
        style={({ pressed }) => [styles.head, open && styles.headOpen, pressed && styles.pressed]}
      >
        <Icon name={icon} size={22} color={color.ink} />
        <Text variant="title" style={styles.flex}>{title}</Text>
        <Icon name={open ? 'chevron-up' : 'chevron-down'} size={24} color={color.ink} />
      </Pressable>
      {open ? <View style={[styles.body, list ? styles.bodyList : styles.bodyPadded]}>{children}</View> : null}
    </Surface>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  head: { minHeight: 60, flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: space.lg, borderRadius: radius.xl },
  headOpen: { borderBottomLeftRadius: 0, borderBottomRightRadius: 0 },
  pressed: { backgroundColor: color.surfaceSunk },
  body: { borderTopWidth: 1, borderTopColor: color.line },
  bodyPadded: { paddingHorizontal: space.lg, paddingVertical: space.md, gap: space.md },
  bodyList: { paddingVertical: space.xs },
});
