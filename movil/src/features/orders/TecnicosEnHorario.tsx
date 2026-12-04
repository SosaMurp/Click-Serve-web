import React, { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Button, Chip, color, elevation, Money, radius, Skeleton, space, Surface, Text } from '../../design';
import { solicitudesApi } from '../../api/endpoints';
import type { TecnicoRecomendado } from '../../api/types';
import { useLoader } from '../../lib/useLoader';
import { LZC_CENTER } from '../../lib/media';
import { MapView } from '../map/MapView';
import { Choice } from './Choice';
import { TechFicha } from './TechFicha';

type Props = {
  categoria: string;
  idServicio: number | null;
  coords: { lat: number; lng: number } | null;
  fecha: string | null;
  hora: string | null;
  horaFin: string | null;
  elegido: TecnicoRecomendado | null;
  onElegir: (t: TecnicoRecomendado | null) => void;
};

// Observación del asesor: antes de lanzar la solicitud, el cliente ve los técnicos cercanos libres en el
// horario que eligió. Un solo flujo: mapa con un pin por técnico y, al tocarlo, su ficha abajo.
// Si no elige a nadie, la app se la envía al más cercano disponible (búsqueda automática).
export function TecnicosEnHorario({ categoria, idServicio, coords, fecha, hora, horaFin, elegido, onElegir }: Props) {
  const router = useRouter();
  const lista = useLoader(
    () => solicitudesApi.disponibles({ categoria, id_servicio: idServicio, latitud: coords?.lat, longitud: coords?.lng, fecha, hora, hora_fin: horaFin }).then((r) => r.tecnicos),
    [categoria, idServicio, coords?.lat, coords?.lng, fecha, hora, horaFin],
  );
  const tecnicos = lista.data || [];

  // Si el técnico elegido ya no está libre en el nuevo horario, se quita la elección.
  useEffect(() => {
    if (elegido && lista.data && !lista.data.some((t) => t.id_usuario === elegido.id_usuario)) onElegir(null);
  }, [lista.data, elegido, onElegir]);

  const center = coords || { lat: LZC_CENTER.latitude, lng: LZC_CENTER.longitude };
  const conPin = tecnicos.filter((t) => t.latitud_aprox != null && t.longitud_aprox != null);

  return (
    <View style={styles.wrap}>
      <Choice
        selected={!elegido}
        icon="navigation"
        title="El más cercano disponible"
        body="Enviamos tu solicitud al técnico libre más cercano; si no acepta a tiempo, pasa al siguiente."
        onPress={() => onElegir(null)}
      />

      <Text variant="subtitle" style={styles.head}>
        {lista.loading && !lista.data ? 'Buscando técnicos libres…' : tecnicos.length ? `${tecnicos.length} técnico${tecnicos.length === 1 ? '' : 's'} libre${tecnicos.length === 1 ? '' : 's'} en tu horario` : 'Ningún técnico libre ahora'}
      </Text>

      {lista.loading && !lista.data ? <Skeleton height={220} /> : null}

      {lista.data && !tecnicos.length ? (
        <Text variant="body" tone="soft">
          No hay técnicos conectados y libres en ese horario. Puedes pedirlo igual: avisaremos a los técnicos de la especialidad en cuanto se conecten.
        </Text>
      ) : null}

      {tecnicos.length ? (
        <>
          <View style={styles.map}>
            <MapView
              center={center}
              zoom={13}
              height={220}
              fit={conPin.length > 0}
              markers={[
                { id: 'cliente', lat: center.lat, lng: center.lng, kind: 'cliente', label: 'Tu domicilio' },
                ...conPin.map((t) => ({
                  id: String(t.id_usuario),
                  lat: Number(t.latitud_aprox),
                  lng: Number(t.longitud_aprox),
                  kind: (elegido?.id_usuario === t.id_usuario ? 'propuesta' : 'tecnico') as 'propuesta' | 'tecnico',
                  label: t.nombre,
                })),
              ]}
              onMarkerPress={(mid) => {
                const t = tecnicos.find((x) => String(x.id_usuario) === mid);
                if (t) onElegir(t);
              }}
            />
          </View>
          <Text variant="caption" tone="muted">Ubicación aproximada. Toca un técnico en el mapa (o su nombre) para ver su información.</Text>
          <View style={styles.chips}>
            {tecnicos.map((t) => (
              <Chip key={t.id_usuario} label={t.nombre} selected={elegido?.id_usuario === t.id_usuario} onPress={() => onElegir(elegido?.id_usuario === t.id_usuario ? null : t)} />
            ))}
          </View>
        </>
      ) : null}

      {elegido ? (
        <Surface style={styles.ficha}>
          <Text variant="overline" tone="accent">Se la enviaremos a</Text>
          <TechFicha {...elegido} />
          <View style={styles.precio}>
            <Text variant="body" tone="soft" style={styles.flex}>Precio base (en custodia)</Text>
            <Money value={elegido.precio_base} size="md" />
          </View>
          {elegido.bio ? <Text variant="bodySm" tone="soft" numberOfLines={2}>{elegido.bio}</Text> : null}
          <View style={styles.actions}>
            <Button title="Ver perfil" variant="outlined" onPress={() => router.push({ pathname: '/tecnico/[id]', params: { id: String(elegido.id_usuario) } })} style={styles.flex} />
            <Button title="Quitar" variant="text" icon="x" onPress={() => onElegir(null)} style={styles.flex} />
          </View>
        </Surface>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  wrap: { gap: space.md },
  head: { marginTop: space.sm },
  map: { borderRadius: radius.lg, overflow: 'hidden', ...elevation[1] },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  ficha: { gap: space.sm, borderWidth: 2, borderColor: color.accent },
  precio: { flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingTop: space.sm, borderTopWidth: 1, borderTopColor: color.line },
  actions: { flexDirection: 'row', gap: space.sm },
});
