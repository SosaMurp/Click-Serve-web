import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { AppBar, Banner, Button, Chip, Divider, IconButton, Screen, SectionHeader, SkeletonList, space, Surface, Text, TextField } from '@/src/design';
import { ApiError, errorMessage } from '@/src/api/client';
import { tecnicoApi } from '@/src/api/endpoints';
import { useLoader } from '@/src/lib/useLoader';
import { formatMoney } from '@/src/lib/format';
import { useCategorias } from '@/src/features/orders/hooks';
import { dialog } from '@/src/ui/dialog';
import { toast } from '@/src/ui/toast';

type Campo = 'categoria' | 'nombre' | 'precio';

// Observación del asesor: el técnico puede crear servicios propios dentro de sus especialidades aprobadas.
// Solo aparecen en su perfil y solo se le pueden pedir a él; no entran al catálogo de los demás.
export default function ServiciosPropios() {
  const categorias = useCategorias();
  const lista = useLoader(() => tecnicoApi.serviciosPropios().then((r) => r.servicios), []);
  const esp = useLoader(() => tecnicoApi.especialidades().then((r) => r.especialidades), []);
  const aprobadas = (esp.data || []).filter((e) => e.estado === 'VERIFICADO' && e.categoria);
  const [categoria, setCategoria] = useState<string | null>(null);
  const [nombre, setNombre] = useState('');
  const [descripcion, setDescripcion] = useState('');
  const [precio, setPrecio] = useState('');
  const [errors, setErrors] = useState<Partial<Record<Campo, string>>>({});
  const [saving, setSaving] = useState(false);
  const cat = categorias.find((c) => c.codigo === categoria);

  async function guardar() {
    const e: Partial<Record<Campo, string>> = {};
    if (!categoria) e.categoria = 'Elige la especialidad del servicio.';
    if (nombre.trim().length < 3) e.nombre = 'Escribe el nombre del servicio (mínimo 3 letras).';
    if (!precio.trim()) e.precio = 'Escribe el precio del servicio.';
    setErrors(e);
    if (Object.keys(e).length || !categoria) return;
    setSaving(true);
    try {
      const r = await tecnicoApi.crearServicioPropio({ categoria, nombre: nombre.trim(), descripcion: descripcion.trim() || undefined, precio: precio.trim() });
      lista.setData(r.servicios);
      setNombre('');
      setDescripcion('');
      setPrecio('');
      toast.success('Servicio agregado a tu perfil.');
    } catch (err) {
      const field = err instanceof ApiError ? (err.field as Campo | undefined) : undefined;
      if (field && ['categoria', 'nombre', 'precio'].includes(field)) setErrors({ [field]: errorMessage(err) });
      else toast.error(errorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  async function borrar(id: number, n: string) {
    const ok = await dialog.confirm({ title: `¿Quitar "${n}"?`, message: 'Dejará de aparecer en tu perfil.', confirmText: 'Quitar', destructive: true });
    if (!ok) return;
    try {
      lista.setData((await tecnicoApi.borrarServicioPropio(id)).servicios);
    } catch (err) {
      toast.error(errorMessage(err));
    }
  }

  const activos = (lista.data || []).filter((s) => s.activo);

  return (
    <Screen header={<AppBar title="Mis servicios propios" />}>
      <Text variant="body" tone="soft">
        Servicios que solo tú ofreces. Aparecen en tu perfil y el cliente solo te los puede pedir a ti. El precio que fijes es el precio base que paga el cliente en custodia.
      </Text>

      <SectionHeader title="Tus servicios" />
      {lista.loading ? <SkeletonList rows={2} /> : null}
      {activos.length ? (
        <Surface padded={false}>
          {activos.map((s, i) => (
            <View key={s.id_servicio}>
              {i ? <Divider /> : null}
              <View style={styles.row}>
                <View style={styles.flex}>
                  <Text variant="subtitle">{s.nombre}</Text>
                  <Text variant="bodySm" tone="soft">{s.categoria_nombre} · {formatMoney(s.precio)}</Text>
                  {s.descripcion ? <Text variant="caption" tone="muted" numberOfLines={2}>{s.descripcion}</Text> : null}
                </View>
                <IconButton icon="trash-2" label={`Quitar ${s.nombre}`} size={18} onPress={() => borrar(s.id_servicio, s.nombre)} />
              </View>
            </View>
          ))}
        </Surface>
      ) : !lista.loading ? <Text variant="body" tone="muted">Aún no tienes servicios propios.</Text> : null}

      <SectionHeader title="Agregar un servicio" />
      {!esp.loading && !aprobadas.length ? (
        <Banner tone="warning" title="Necesitas una especialidad aprobada" body="Solo puedes crear servicios dentro de tus especialidades aprobadas. Agrégalas con su comprobante en Especialidades." />
      ) : (
        <Surface style={styles.form}>
          <Text variant="overline">Especialidad</Text>
          <View style={styles.chips}>
            {aprobadas.map((e) => (
              <Chip key={e.id_especialidad} label={e.nombre} selected={categoria === e.categoria} onPress={() => { setCategoria(e.categoria); setErrors((x) => ({ ...x, categoria: undefined })); }} />
            ))}
          </View>
          {errors.categoria ? <Text variant="caption" tone="danger">{errors.categoria}</Text> : null}
          <TextField label="Nombre del servicio" value={nombre} onChangeText={(v) => { setNombre(v); setErrors((x) => ({ ...x, nombre: undefined })); }} maxLength={80} error={errors.nombre} placeholder="Ej. Cambio de tinaco con base" />
          <TextField label="Descripción (opcional)" value={descripcion} onChangeText={setDescripcion} maxLength={200} multiline />
          <TextField
            label="Precio"
            value={precio}
            onChangeText={(v) => { setPrecio(v.replace(/[^0-9.]/g, '')); setErrors((x) => ({ ...x, precio: undefined })); }}
            keyboardType="decimal-pad"
            error={errors.precio}
            helper={cat?.precio_min && cat?.precio_max ? `Entre ${formatMoney(cat.precio_min)} y ${formatMoney(cat.precio_max)}` : undefined}
          />
          <Button title="Agregar a mi perfil" icon="plus" full loading={saving} onPress={guardar} />
        </Surface>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, gap: 2 },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.lg },
  form: { gap: space.md },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
});
