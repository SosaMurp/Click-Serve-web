import React, { useState } from 'react';
import { Image, StyleSheet, View } from 'react-native';
import { Button, color, Icon, radius, space, Text } from '../../design';
import type { LocalFile } from '../../api/types';
import { errorMessage } from '../../api/client';
import { MediaPermissionError, pickImages } from '../../lib/media';

export type PasoVida = { id: 'FRENTE' | 'GIRA' | 'BOCA'; instruccion: string };
export type FotosVida = { frente: LocalFile; reto1: LocalFile; reto2: LocalFile };

type Props = {
  step?: number;
  title?: string;
  // Pide al servidor un reto nuevo (el orden de los retos lo decide el servidor).
  iniciar: () => Promise<PasoVida[]>;
  // Envía las tres fotos; si falla, lanza el error con el motivo para mostrarlo.
  enviar: (fotos: FotosVida) => Promise<void>;
  listo: boolean;
  onReiniciar?: () => void;
  disabled?: boolean;
};

const ICONO: Record<PasoVida['id'], 'smile' | 'refresh-cw' | 'message-circle'> = { FRENTE: 'smile', GIRA: 'refresh-cw', BOCA: 'message-circle' };

// Prueba de vida (observación del asesor): tres fotos con la cámara frontal siguiendo instrucciones
// (de frente, girar la cabeza y abrir la boca, en el orden que decide el servidor). No se aceptan fotos de la
// galería: una foto impresa o en pantalla no puede cumplir los retos.
export function PruebaVida({ step, title = 'Prueba de vida', iniciar, enviar, listo, onReiniciar, disabled }: Props) {
  const [pasos, setPasos] = useState<PasoVida[] | null>(null);
  const [fotos, setFotos] = useState<LocalFile[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const actual = pasos?.[fotos.length];

  const empezar = async () => {
    setBusy(true);
    setError(null);
    setFotos([]);
    onReiniciar?.();
    try {
      setPasos(await iniciar());
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  const tomar = async () => {
    if (!pasos) return;
    setError(null);
    try {
      const [f] = await pickImages({ camera: true, front: true, soloCamara: true, max: 1 });
      if (!f) return;
      const nuevas = [...fotos, f];
      setFotos(nuevas);
      if (nuevas.length < pasos.length) return;
      setBusy(true);
      try {
        await enviar({ frente: nuevas[0], reto1: nuevas[1], reto2: nuevas[2] });
      } catch (e) {
        setError(errorMessage(e));
        setPasos(null);
        setFotos([]);
      } finally {
        setBusy(false);
      }
    } catch (e) {
      setError(e instanceof MediaPermissionError ? e.message : 'No se pudo usar la cámara. Intenta de nuevo.');
    }
  };

  return (
    <View style={[styles.tile, listo && styles.tileDone, disabled && styles.tileOff]} accessibilityState={{ disabled: !!disabled }}>
      <View style={styles.head}>
        <View style={[styles.num, listo && styles.numDone]}>
          {listo ? <Icon name="check" size={16} color={color.inkOnColor} /> : <Text variant="label" tone={disabled ? 'muted' : 'brand'}>{step ?? ''}</Text>}
        </View>
        <View style={styles.flex}>
          <Text variant="subtitle" tone={disabled ? 'muted' : 'default'}>{title}</Text>
          <Text variant="bodySm" tone="muted">
            {listo ? 'Listo: confirmamos que eres una persona real.' : 'Tres fotos rápidas con tu cámara frontal siguiendo instrucciones. Buena luz, sin lentes oscuros ni gorra.'}
          </Text>
        </View>
      </View>

      {listo ? (
        <View style={styles.previewRow}>
          {fotos[0] ? <Image source={{ uri: fotos[0].uri }} style={styles.preview} accessibilityLabel="Tu foto de frente" /> : null}
          <Button title="Repetir" variant="outlined" icon="refresh-cw" onPress={empezar} />
        </View>
      ) : disabled ? null : !pasos ? (
        <Button title="Empezar prueba de vida" icon="camera" onPress={empezar} loading={busy} />
      ) : (
        <>
          <View style={styles.pasos}>
            {pasos.map((p, i) => (
              <View key={p.id} style={[styles.paso, i === fotos.length && styles.pasoOn]}>
                <Icon name={i < fotos.length ? 'check-circle' : ICONO[p.id]} size={18} color={i < fotos.length ? color.successInk : i === fotos.length ? color.brandInk : color.lineStrong} />
                <Text variant="bodySm" tone={i === fotos.length ? 'default' : 'muted'} weight={i === fotos.length ? '700' : undefined} style={styles.flex}>
                  {`${i + 1}. ${p.instruccion}`}
                </Text>
              </View>
            ))}
          </View>
          {actual ? (
            <Button title={`Tomar foto ${fotos.length + 1} de ${pasos.length}`} icon="camera" onPress={tomar} loading={busy} />
          ) : (
            <Button title="Revisando…" loading disabled />
          )}
        </>
      )}
      {error ? <Text variant="caption" tone="danger" accessibilityLiveRegion="polite">{error}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  tile: { borderWidth: 1.5, borderStyle: 'dashed', borderColor: color.lineStrong, borderRadius: radius.md, padding: space.lg, gap: space.md, marginBottom: space.md },
  tileDone: { borderStyle: 'solid', borderColor: color.success, backgroundColor: color.successSoft },
  tileOff: { opacity: 0.6 },
  head: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  num: { width: 28, height: 28, borderRadius: 14, borderWidth: 2, borderColor: color.brand, alignItems: 'center', justifyContent: 'center' },
  numDone: { backgroundColor: color.success, borderColor: color.success },
  pasos: { gap: space.xs },
  paso: { flexDirection: 'row', alignItems: 'center', gap: space.sm, padding: space.sm, borderRadius: radius.sm },
  pasoOn: { backgroundColor: color.brandSoft },
  previewRow: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  preview: { width: 64, height: 64, borderRadius: radius.sm, backgroundColor: color.groundAlt },
});
