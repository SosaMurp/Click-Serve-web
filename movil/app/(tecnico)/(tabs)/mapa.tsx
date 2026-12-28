import React, { useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useRouter } from 'expo-router';
import { AppBar, Button, color, elevation, Icon, radius, Screen, space, Surface, Text, TAB_BAR_SPACE } from '@/src/design';
import type { Solicitud } from '@/src/api/types';
import { formatDistance, formatShortDate } from '@/src/lib/format';
import { LZC_CENTER, quietLocation } from '@/src/lib/media';
import { useAvailability } from '@/src/state/availability';
import { MapView } from '@/src/features/map/MapView';
import { useTrabajos } from '@/src/features/tech/hooks';

// RF-105/106: mapa claro con las solicitudes cercanas (posición aproximada) y carrusel de tarjetas.
// Observación del asesor: las solicitudes en la misma zona van en un solo pin con el número de servicios;
// al tocarlo, el carrusel muestra solo esas. Si otro técnico acepta una, se quita al momento.
const zonaDe = (s: Solicitud) => `${Number(s.latitud_aprox).toFixed(2)},${Number(s.longitud_aprox).toFixed(2)}`;
export default function Mapa() {
  const router = useRouter();
  const { width } = useWindowDimensions();
  const { disponible, cambiando, setDisponible } = useAvailability();
  const lista = useTrabajos('nuevas');
  const [me, setMe] = useState<{ lat: number; lng: number } | null>(null);
  const [selected, setSelected] = useState<number | null>(null);
  const [focusTo, setFocusTo] = useState<{ lat: number; lng: number } | null>(null);
  const carousel = useRef<ScrollView>(null);
  // Alto que cubren las tarjetas y la barra de abajo: el área elegida se centra en lo que queda a la vista.
  const [altoTarjetas, setAltoTarjetas] = useState(0);
  const tapado = TAB_BAR_SPACE + altoTarjetas;
  const [zona, setZona] = useState<string | null>(null);
  const todas = (lista.data?.solicitudes || []).filter((s) => s.latitud_aprox != null && s.longitud_aprox != null);
  const grupos = new Map<string, Solicitud[]>();
  for (const s of todas) grupos.set(zonaDe(s), [...(grupos.get(zonaDe(s)) || []), s]);
  // Si la zona elegida se quedó sin solicitudes (otro técnico las tomó), se vuelve a mostrar todo.
  const zonaActiva = zona && grupos.has(zona) ? zona : null;
  const items = zonaActiva ? grupos.get(zonaActiva)! : todas;
  const cardW = Math.min(width, 640) - space.lg * 2 - 40;

  useEffect(() => {
    quietLocation().then((p) => p && setMe({ lat: p.latitude, lng: p.longitude }));
  }, []);

  const focus = (s: Solicitud, i: number, scroll = true) => {
    setSelected(s.id_solicitud);
    setFocusTo({ lat: Number(s.latitud_aprox), lng: Number(s.longitud_aprox) });
    if (scroll) carousel.current?.scrollTo({ x: i * (cardW + space.md), animated: true });
  };

  return (
    <Screen inTabs scroll={false} padded={false} header={<AppBar title="Solicitudes cerca" back={false} actions={[{ icon: 'refresh-cw', label: 'Actualizar', onPress: lista.refresh }]} />}>
      <View style={styles.flex}>
        <MapView
          center={me || { lat: LZC_CENTER.latitude, lng: LZC_CENTER.longitude }}
          zoom={13}
          style={styles.map}
          fit={todas.length > 0}
          recenterTo={me}
          focusTo={focusTo}
          focusZoom={14}
          bottomInset={tapado}
          controlsBottom={tapado + space.sm}
          markers={[
            ...(me ? [{ id: 'yo', lat: me.lat, lng: me.lng, kind: 'yo' as const }] : []),
            ...[...grupos].map(([key, g]) => ({
              id: key,
              area: true,
              lat: Number(g[0].latitud_aprox),
              lng: Number(g[0].longitud_aprox),
              kind: (zonaActiva === key || g.some((s) => selected === s.id_solicitud || s.propuesta_a_mi) ? 'propuesta' : 'solicitud') as 'propuesta' | 'solicitud',
              label: g.length > 1 ? `${g.length} servicios` : g[0].categoria_nombre,
            })),
          ]}
          onMarkerPress={(key) => {
            const g = grupos.get(key);
            if (!g) return;
            setZona(g.length > 1 ? key : null);
            const enCarrusel = g.length > 1 ? g : todas;
            const i = enCarrusel.findIndex((s) => s.id_solicitud === g[0].id_solicitud);
            focus(g[0], Math.max(i, 0));
          }}
        />

        <View style={styles.overlay} pointerEvents="box-none" onLayout={(e) => setAltoTarjetas(Math.round(e.nativeEvent.layout.height))}>
          {!disponible ? (
            <Surface card style={styles.offline}>
              <Icon name="moon" size={20} color={color.brandInk} />
              <Text variant="subtitle" style={styles.flex}>Estás desconectado</Text>
              <Button title="Conectarme" onPress={() => setDisponible(true)} loading={cambiando} />
            </Surface>
          ) : null}

          {zonaActiva ? (
            <Surface card style={styles.zona}>
              <Icon name="map-pin" size={18} color={color.brandInk} />
              <Text variant="subtitle" style={styles.flex}>{items.length} servicios en esta zona</Text>
              <Button title="Ver todas" variant="text" onPress={() => { setZona(null); carousel.current?.scrollTo({ x: 0, animated: false }); }} />
            </Surface>
          ) : null}
          {items.length ? (
            <ScrollView
              ref={carousel}
              horizontal
              showsHorizontalScrollIndicator={false}
              snapToInterval={cardW + space.md}
              decelerationRate="fast"
              contentContainerStyle={styles.carousel}
              onMomentumScrollEnd={(e) => {
                const i = Math.round(e.nativeEvent.contentOffset.x / (cardW + space.md));
                if (items[i]) focus(items[i], i, false);
              }}
            >
              {items.map((s, i) => (
                <Pressable
                  key={s.id_solicitud}
                  accessibilityRole="button"
                  accessibilityLabel={`${s.categoria_nombre}, ${formatDistance(s.distancia_km)}`}
                  onPress={() => (selected === s.id_solicitud ? router.push({ pathname: '/solicitud/[id]', params: { id: String(s.id_solicitud) } }) : focus(s, i))}
                  style={[styles.card, { width: cardW }, selected === s.id_solicitud && styles.cardOn]}
                >
                  <View style={styles.cardTop}>
                    <View style={styles.catIcon}><Icon name="tool" size={18} color={color.inkOnColor} /></View>
                    <View style={styles.flex}>
                      <Text variant="subtitle" numberOfLines={1}>{s.categoria_nombre}</Text>
                      <Text variant="caption" tone="muted" numberOfLines={1}>{s.zona || 'Zona aproximada'} · {formatDistance(s.distancia_km)}</Text>
                    </View>
                  </View>
                  <Text variant="bodySm" tone="soft" numberOfLines={2}>{s.descripcion}</Text>
                  <View style={styles.cardFoot}>
                    <Text variant="caption" tone="muted">{s.fecha_preferida ? formatShortDate(s.fecha_preferida) : 'Lo antes posible'}</Text>
                    <View style={styles.see}><Text variant="label" tone="brand">Ver</Text><Icon name="arrow-right" size={16} color={color.brandInk} /></View>
                  </View>
                </Pressable>
              ))}
            </ScrollView>
          ) : disponible ? (
            <Surface card style={styles.empty}>
              <Text variant="subtitle">{lista.loading ? 'Buscando solicitudes…' : 'No hay solicitudes cerca'}</Text>
              <Text variant="caption" tone="muted">Las ubicaciones son aproximadas hasta que el cliente paga el precio base.</Text>
            </Surface>
          ) : null}
        </View>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  map: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, height: '100%', borderRadius: 0 },
  // Por encima de la barra de navegación flotante.
  overlay: { position: 'absolute', left: 0, right: 0, bottom: TAB_BAR_SPACE, gap: space.md },
  offline: { flexDirection: 'row', alignItems: 'center', gap: space.md, marginHorizontal: space.lg },
  carousel: { gap: space.md, paddingHorizontal: space.lg },
  card: { backgroundColor: color.surface, borderRadius: radius.lg, padding: space.lg, gap: space.sm, borderWidth: 2, borderColor: 'transparent', ...elevation[2] },
  cardOn: { borderColor: color.accent },
  cardTop: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  catIcon: { width: 40, height: 40, borderRadius: 20, backgroundColor: color.navy, alignItems: 'center', justifyContent: 'center' },
  cardFoot: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  see: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  empty: { marginHorizontal: space.lg, gap: 4 },
  zona: { flexDirection: 'row', alignItems: 'center', gap: space.sm, marginHorizontal: space.lg, paddingVertical: space.xs },
});
