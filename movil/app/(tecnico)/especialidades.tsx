import React, { useCallback, useState } from 'react';
import { StyleSheet, Switch, View } from 'react-native';
import { useRouter } from 'expo-router';
import { AppBar, Banner, Button, Chip, ListItem, color, IconButton, IconName, Pill, Screen, SectionHeader, SkeletonList, space, Surface, Text, Icon, radius, Divider } from '@/src/design';
import { errorMessage } from '@/src/api/client';
import { tecnicoApi } from '@/src/api/endpoints';
import type { Especialidad } from '@/src/api/types';
import { useLoader } from '@/src/lib/useLoader';
import { pickDocument } from '@/src/lib/media';
import { useCategorias } from '@/src/features/orders/hooks';
import { useRealtime } from '@/src/state/realtime';
import { dialog } from '@/src/ui/dialog';
import { toast } from '@/src/ui/toast';

const ESTADO: Record<string, { label: string; tone: 'success' | 'danger' | 'warning' }> = {
  VERIFICADO: { label: 'Aprobada', tone: 'success' },
  RECHAZADA: { label: 'Rechazada', tone: 'danger' },
  EN_REVISION: { label: 'En revisión', tone: 'warning' },
};

// Observación del asesor: el técnico no activa especialidades por su cuenta. Cada una lleva un comprobante
// (título, certificado o diplomado) que revisa un administrador; solo con la especialidad aprobada recibe
// solicitudes de esa categoría. Las aprobadas se pueden pausar sin perder la aprobación.
export default function Especialidades() {
  const router = useRouter();
  const categorias = useCategorias();
  const { data, loading, setData, reload } = useLoader(() => tecnicoApi.especialidades().then((r) => r.especialidades), []);
  const [busy, setBusy] = useState<string | null>(null);
  const [nueva, setNueva] = useState<string | null>(null);
  const mias = data || [];
  const aprobada = (e: Especialidad) => e.estado === 'VERIFICADO';
  const disponibles = categorias.filter((c) => !mias.some((m) => m.categoria === c.codigo));
  const ninguna = !loading && !mias.some((e) => aprobada(e) && e.activa);

  // Cuando el administrador revisa una especialidad, la lista se actualiza sola.
  useRealtime('especialidad.revisada', useCallback(() => reload(), [reload]));

  async function enviar(codigo: string) {
    const archivo = await pickDocument().catch(() => null);
    if (!archivo) return;
    setBusy(codigo);
    try {
      const r = await tecnicoApi.agregarEspecialidad(codigo, archivo);
      setData(r.especialidades);
      setNueva(null);
      toast.success(r.mensaje);
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setBusy(null);
    }
  }

  async function reenviar(e: Especialidad) {
    const archivo = await pickDocument().catch(() => null);
    if (!archivo) return;
    setBusy(String(e.id_especialidad));
    try {
      const r = await tecnicoApi.reenviarComprobante(e.id_especialidad, archivo);
      setData(r.especialidades);
      toast.success(r.mensaje);
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(null);
    }
  }

  async function toggle(e: Especialidad, activa: boolean) {
    setData((prev) => (prev || []).map((x) => (x.id_especialidad === e.id_especialidad ? { ...x, activa } : x)));
    try {
      await tecnicoApi.alternarEspecialidad(e.id_especialidad, activa);
    } catch (err) {
      toast.error(errorMessage(err));
      reload();
    }
  }

  async function remove(e: Especialidad) {
    const ok = await dialog.confirm({
      title: `¿Quitar ${e.nombre}?`,
      message: aprobada(e) ? 'Perderás la aprobación: para volver a agregarla tendrás que subir tu comprobante otra vez.' : undefined,
      confirmText: 'Quitar',
      destructive: true,
    });
    if (!ok) return;
    try {
      await tecnicoApi.quitarEspecialidad(e.id_especialidad);
      reload();
    } catch (err) {
      toast.error(errorMessage(err));
    }
  }

  const catNueva = categorias.find((c) => c.codigo === nueva);

  return (
    <Screen header={<AppBar title="Especialidades" />}>
      {ninguna ? (
        <Banner
          tone="warning"
          title="Aún no recibes solicitudes"
          body="Agrega al menos una especialidad con su comprobante. Te llegarán solicitudes de esa categoría en cuanto la aprobemos."
        />
      ) : null}
      <Surface padded={false} style={styles.note}>
        <ListItem icon="tag" iconTone="accent" title="Mis precios" subtitle="El precio base de cada servicio que ofreces" onPress={() => router.push('/precios')} />
        <Divider />
        <ListItem icon="star" iconTone="accent" title="Mis servicios propios" subtitle="Servicios que solo tú ofreces, en tu perfil" onPress={() => router.push('/servicios-propios')} />
      </Surface>
      <SectionHeader title="Tus especialidades" />
      {loading ? <SkeletonList rows={2} /> : null}
      {mias.length ? (
        <Surface padded={false}>
          {mias.map((e, i) => {
            const cat = categorias.find((c) => c.codigo === e.categoria);
            const est = ESTADO[e.estado] || ESTADO.EN_REVISION;
            const activaVisible = aprobada(e) && e.activa;
            return (
              <View key={e.id_especialidad}>
                {i ? <Divider /> : null}
                <View style={styles.row}>
                  <View style={[styles.icon, !activaVisible && { backgroundColor: color.surfaceSunk }]}>
                    <Icon name={(cat?.icono as IconName) || 'tool'} size={18} color={activaVisible ? color.brandInk : color.inkMuted} />
                  </View>
                  <View style={styles.flex}>
                    <Text variant="subtitle">{e.nombre}</Text>
                    <View style={styles.meta}>
                      <Pill label={est.label} tone={est.tone} size="sm" />
                      {aprobada(e) ? <Text variant="caption" tone="muted">{e.activa ? 'Recibiendo' : 'En pausa'}</Text> : null}
                    </View>
                  </View>
                  {aprobada(e) ? (
                    <Switch value={e.activa} onValueChange={(v) => toggle(e, v)} trackColor={{ false: color.lineStrong, true: color.brand }} thumbColor={color.surface} accessibilityLabel={`Recibir solicitudes de ${e.nombre}`} />
                  ) : null}
                  <IconButton icon="trash-2" label={`Quitar ${e.nombre}`} size={18} onPress={() => remove(e)} />
                </View>
                {e.estado === 'EN_REVISION' ? (
                  <Text variant="caption" tone="muted" style={styles.detalle}>Estamos revisando tu comprobante. Te avisamos cuando quede aprobada.</Text>
                ) : null}
                {e.estado === 'RECHAZADA' ? (
                  <View style={styles.detalle}>
                    <Text variant="bodySm" tone="soft">Motivo: {e.motivo_rechazo || 'El comprobante no fue válido.'}</Text>
                    <Button title="Subir otro comprobante" icon="upload" variant="tonal" loading={busy === String(e.id_especialidad)} onPress={() => reenviar(e)} />
                  </View>
                ) : null}
              </View>
            );
          })}
        </Surface>
      ) : null}

      {catNueva ? (
        <Surface style={styles.nueva}>
          <Text variant="subtitle">Agregar {catNueva.nombre}</Text>
          <Text variant="bodySm" tone="soft">
            Sube una foto o PDF de tu título, certificado o diplomado en {catNueva.nombre.toLowerCase()}. Un administrador lo revisa y, al aprobarlo, empiezas a recibir solicitudes de esta categoría.
          </Text>
          <Button title="Subir comprobante" icon="upload" full loading={busy === catNueva.codigo} onPress={() => enviar(catNueva.codigo)} />
          <Button title="Cancelar" variant="text" full onPress={() => setNueva(null)} />
        </Surface>
      ) : null}

      {disponibles.length ? (
        <>
          <SectionHeader title="Agregar" />
          <View style={styles.chips}>
            {disponibles.map((c) => <Chip key={c.codigo} label={c.nombre} icon="plus" selected={nueva === c.codigo} onPress={() => setNueva(c.codigo)} disabled={!!busy} />)}
          </View>
          <Text variant="caption" tone="muted" style={styles.note}>Cada especialidad necesita un comprobante y queda en revisión hasta que la aprobemos.</Text>
        </>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, gap: 4 },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.lg },
  icon: { width: 40, height: 40, borderRadius: radius.full, backgroundColor: color.brandSoft, alignItems: 'center', justifyContent: 'center' },
  meta: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  detalle: { paddingHorizontal: space.lg, paddingBottom: space.lg, marginTop: -space.sm, gap: space.sm },
  nueva: { gap: space.md, marginTop: space.md },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  note: { marginTop: space.md },
});
