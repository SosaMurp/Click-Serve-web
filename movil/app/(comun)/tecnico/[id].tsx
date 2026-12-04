import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { goBack } from '@/src/lib/nav';
import {
  AppBar, Avatar, Banner, Button, color, Divider, EmptyState, ListItem, Pill, radius, RatingStars, Screen, SectionHeader, Skeleton, space, Surface, Text,
} from '@/src/design';
import { errorMessage, fileUrl } from '@/src/api/client';
import { chatDirectoApi, solicitudesApi, tecnicoApi } from '@/src/api/endpoints';
import { useLoader } from '@/src/lib/useLoader';
import { formatDate, formatMoney, formatRelative } from '@/src/lib/format';
import { hapticSuccess } from '@/src/lib/media';
import { Gallery } from '@/src/features/orders/Gallery';
import { useSession } from '@/src/state/session';
import { toast } from '@/src/ui/toast';

// RF-20: perfil público del técnico (calificación, reseñas, especialidades, portafolio y certificaciones).
export default function PerfilTecnico() {
  const { id, solicitud } = useLocalSearchParams<{ id: string; solicitud?: string }>();
  const router = useRouter();
  const { user } = useSession();
  const { data: t, loading, error } = useLoader(() => tecnicoApi.perfil(id).then((r) => r.tecnico), [id]);
  const [sending, setSending] = useState(false);
  const canChoose = !!solicitud && user?.rol === 'cliente';
  const [writing, setWriting] = useState(false);

  // Mensaje directo: abre (o reutiliza) la conversación y pasa a ella.
  async function escribir() {
    if (!t) return;
    setWriting(true);
    try {
      const { conversacion } = await chatDirectoApi.abrir(t.id_usuario);
      router.push({ pathname: '/chat-directo/[id]', params: { id: String(conversacion.id_conversacion), nombre: `${t.nombre} ${t.apellido}` } });
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setWriting(false);
    }
  }

  async function choose() {
    if (!solicitud || !t) return;
    setSending(true);
    try {
      const r = await solicitudesApi.proponer(solicitud, t.id_usuario);
      hapticSuccess();
      toast.success(r.mensaje);
      goBack(router);
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setSending(false);
    }
  }

  const rating = t?.calificacion ? Number(t.calificacion) : 0;

  return (
    <Screen
      header={<AppBar title="Perfil del técnico" />}
      footer={t && user?.rol === 'cliente' ? (
        <View style={styles.footer}>
          <Button title="Mensaje" icon="message-circle" variant="tonal" onPress={escribir} loading={writing} disabled={sending} size="lg" style={styles.flex} />
          {canChoose ? <Button variant="accent" title={`Elegir a ${t.nombre}`} icon="check" onPress={choose} loading={sending} disabled={!t.disponible} size="lg" style={styles.flex} /> : null}
        </View>
      ) : undefined}
    >
      {loading ? <Skeleton height={260} /> : null}
      {error && !t ? <Banner tone="error" title="No pudimos cargar el perfil" body={error} /> : null}
      {t ? (
        <>
          <Surface padded={false} style={styles.card}>
            <View style={styles.body}>
              <View style={styles.avatar}><Avatar uri={fileUrl(t.foto_url)} nombre={t.nombre} apellido={t.apellido} size={92} ring /></View>
              <Text variant="headline" align="center">{t.nombre} {t.apellido}</Text>
              <View style={styles.rating}>
                {rating ? <RatingStars value={rating} size={18} /> : null}
                <Text variant="label" tone="soft">{rating ? `${t.calificacion} · ${t.resenas_total} reseña${t.resenas_total === 1 ? '' : 's'}` : 'Sin reseñas aún'}</Text>
              </View>
              <View style={styles.pills}>
                <Pill label={t.disponible ? 'Disponible' : 'Desconectado'} tone={t.disponible ? 'success' : 'neutral'} size="sm" />
                {t.identidad_verificada ? <Pill label="Identidad verificada" tone="success" size="sm" icon="shield" /> : null}
                {t.verificado_sep ? <Pill label="Cédula SEP" tone="brand" size="sm" icon="award" /> : null}
              </View>
              <Text variant="caption" tone="muted">Miembro desde {formatDate(t.miembro_desde)}</Text>
            </View>
            <View style={styles.cifras}>
              <Cifra value={String(t.trabajos)} label="Trabajos" />
              <Cifra value={t.efectividad != null ? `${t.efectividad}%` : '—'} label="Efectividad" linea />
            </View>
          </Surface>

          {t.bio ? (
            <>
              <SectionHeader title="Sobre mí" />
              <Surface><Text variant="body">{t.bio}</Text></Surface>
            </>
          ) : null}

          <SectionHeader title="Especialidades" />
          <View style={styles.chips}>
            {t.especialidades.length
              ? t.especialidades.map((e) => <Pill key={e.codigo} label={e.nombre} tone={['VERIFICADO', 'VERIFICADA', 'APROBADA'].includes(e.estado) ? 'brand' : 'neutral'} icon={['VERIFICADO', 'VERIFICADA', 'APROBADA'].includes(e.estado) ? 'check' : undefined} />)
              : <Text variant="body" tone="muted">Atiende servicios generales.</Text>}
          </View>

          {t.servicios_propios?.length ? (
            <>
              <SectionHeader title={`Servicios de ${t.nombre}`} />
              <Surface padded={false}>
                {t.servicios_propios.map((sv, i) => (
                  <View key={sv.id_servicio}>
                    {i ? <Divider /> : null}
                    <ListItem
                      icon="star"
                      iconTone="accent"
                      title={sv.nombre}
                      subtitle={`${sv.categoria_nombre} · ${formatMoney(sv.precio, { entero: true })}${sv.descripcion ? ` · ${sv.descripcion}` : ''}`}
                      onPress={user?.rol === 'cliente' ? () => router.push({
                        pathname: '/nueva-solicitud',
                        params: {
                          categoria: sv.categoria, tecnico: String(t.id_usuario), tecnico_nombre: t.nombre, automatica: '0',
                          servicio: String(sv.id_servicio), servicio_nombre: sv.nombre, servicio_precio: sv.precio,
                        },
                      }) : undefined}
                    />
                  </View>
                ))}
              </Surface>
              {user?.rol === 'cliente' ? <Text variant="caption" tone="muted">Solo {t.nombre} ofrece estos servicios. Toca uno para pedírselo.</Text> : null}
            </>
          ) : null}

          {t.portafolio.length ? (
            <>
              <SectionHeader title="Trabajos anteriores" />
              <Gallery items={t.portafolio.map((p) => ({ url: p.url, label: p.titulo }))} size={120} />
            </>
          ) : null}

          {t.certificaciones.length ? (
            <>
              <SectionHeader title="Certificaciones" />
              <Surface padded={false}>
                {t.certificaciones.map((c, i) => (
                  <ListItem key={`${c.tipo}${i}`} icon="award" iconTone="success" title={c.descripcion || c.tipo} subtitle={c.numero ? `No. ${c.numero}` : undefined} />
                ))}
              </Surface>
            </>
          ) : null}

          <SectionHeader title="Reseñas" />
          {t.resenas.length ? (
            <Surface>
              {t.resenas.map((r, i) => (
                <View key={i}>
                  {i ? <Divider /> : null}
                  <View style={styles.review}>
                    <View style={styles.reviewHead}>
                      <Text variant="subtitle" style={styles.flex}>{r.cliente}</Text>
                      <Text variant="caption" tone="muted">{formatRelative(r.fecha)}</Text>
                    </View>
                    <RatingStars value={r.puntuacion} size={14} />
                    {r.comentario ? <Text variant="bodySm" tone="soft">{r.comentario}</Text> : null}
                  </View>
                </View>
              ))}
            </Surface>
          ) : <EmptyState icon="message-square" title="Aún sin reseñas" body="Este técnico todavía no recibe calificaciones." />}
        </>
      ) : null}
    </Screen>
  );
}

function Cifra({ value, label, linea }: { value: string; label: string; linea?: boolean }) {
  return (
    <View style={[styles.cifra, linea && styles.cifraLinea]} accessibilityLabel={`${label}: ${value}`}>
      <Text variant="number" tabular>{value}</Text>
      <Text variant="caption" tone="muted">{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  card: { overflow: 'hidden' },
  body: { alignItems: 'center', paddingHorizontal: space.lg, paddingVertical: space.lg, gap: 6 },
  avatar: { marginBottom: space.xs, borderRadius: radius.full },
  cifras: { flexDirection: 'row', borderTopWidth: 1, borderTopColor: color.line },
  cifra: { flex: 1, alignItems: 'center', paddingVertical: space.md, gap: 2 },
  cifraLinea: { borderLeftWidth: 1, borderLeftColor: color.line },
  rating: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  pills: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: space.sm, marginVertical: space.xs },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  review: { paddingVertical: space.sm, gap: 4 },
  reviewHead: { flexDirection: 'row', alignItems: 'center' },
  footer: { flexDirection: 'row', gap: space.sm },
});
