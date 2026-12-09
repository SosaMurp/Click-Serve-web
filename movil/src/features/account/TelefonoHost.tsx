import React, { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { Banner, Button, OtpField, Sheet, space, Text } from '../../design';
import { errorMessage, onApiEvent } from '../../api/client';
import { cuentaApi } from '../../api/endpoints';
import { formatPhone } from '../../lib/validators';
import { hapticSuccess } from '../../lib/media';
import { useSession } from '../../state/session';
import { toast } from '../../ui/toast';
import { confirmarCodigoFirebase, enviarCodigoFirebase, firebaseDisponible, mensajeFirebase } from '../../lib/firebaseTelefono';

// Verificación del celular (observación del asesor): código de 6 dígitos por SMS. Sin número verificado no se
// pueden pedir ni aceptar servicios; si el servidor responde PHONE_UNVERIFIED se abre esta hoja sola.
// En el APK con Firebase el SMS lo manda Firebase Phone Auth (los primeros 10 del día son gratis); en la web,
// Expo Go o un build sin Firebase, lo manda el backend.
const abridores = new Set<() => void>();
export const abrirVerificacionTelefono = () => abridores.forEach((fn) => fn());

export function TelefonoHost() {
  const { user, setUser } = useSession();
  const [visible, setVisible] = useState(false);
  const [enviado, setEnviado] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [reset, setReset] = useState(0);
  const [porFirebase, setPorFirebase] = useState(false);

  useEffect(() => {
    const abrir = () => { setVisible(true); setError(null); };
    abridores.add(abrir);
    const off = onApiEvent((e) => { if (e.type === 'phone-unverified') abrir(); });
    return () => { abridores.delete(abrir); off(); };
  }, []);

  if (!user) return null;
  const cerrar = () => { setVisible(false); setEnviado(null); setError(null); };

  const enviar = async () => {
    setBusy(true);
    setError(null);
    const fb = firebaseDisponible();
    try {
      if (fb) {
        const digitos = String(user.telefono || '').replace(/\D/g, '').slice(-10);
        await enviarCodigoFirebase(digitos);
        setEnviado(`Te enviamos un código por SMS al *** *** ${digitos.slice(-4)}.`);
      } else {
        const r = await cuentaApi.telefonoCodigo();
        if (r.telefono_verificado) { cerrar(); return; }
        setEnviado(r.mensaje);
      }
      setPorFirebase(fb);
      setReset((n) => n + 1);
    } catch (e) {
      setError(fb ? mensajeFirebase(e) : errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  const verificar = async (codigo: string) => {
    setBusy(true);
    setError(null);
    try {
      const r = porFirebase
        ? await cuentaApi.telefonoFirebase(await confirmarCodigoFirebase(codigo).catch((e) => { throw new Error(mensajeFirebase(e)); }))
        : await cuentaApi.telefonoVerificar(codigo);
      setUser(r.usuario);
      hapticSuccess();
      toast.success(r.mensaje);
      cerrar();
    } catch (e) {
      setError(errorMessage(e));
      setReset((n) => n + 1);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Sheet visible={visible} onClose={cerrar} title="Verifica tu celular">
      <View style={styles.body}>
        {!user.telefono ? (
          <>
            <Text variant="body" tone="soft">Agrega tu número celular en tus datos personales para poder verificarlo.</Text>
            <Button title="Ir a mis datos" icon="user" onPress={() => { cerrar(); router.push('/datos-personales'); }} full />
          </>
        ) : !enviado ? (
          <>
            <Text variant="body" tone="soft">
              {`Te enviaremos un código por SMS al ${formatPhone(user.telefono)}. Así confirmamos que el número es tuyo antes de pedir o aceptar servicios.`}
            </Text>
            <Button title="Enviar código" icon="send" onPress={enviar} loading={busy} full />
            <Button title="Cambiar mi número" variant="text" onPress={() => { cerrar(); router.push('/datos-personales'); }} />
          </>
        ) : (
          <>
            <Text variant="body" tone="soft">{enviado}</Text>
            <OtpField onComplete={verificar} disabled={busy} error={error} resetKey={reset} />
            <Button title="Reenviar código" variant="text" onPress={enviar} disabled={busy} />
          </>
        )}
        {error && !enviado ? <Text variant="caption" tone="danger">{error}</Text> : null}
      </View>
    </Sheet>
  );
}

// Aviso en el inicio mientras el número no está verificado.
export function TelefonoBanner({ style }: { style?: object }) {
  const { user } = useSession();
  if (!user || user.telefono_verificado !== false) return null;
  return (
    <Banner
      tone="warning"
      title="Verifica tu número celular"
      body="Para pedir o aceptar servicios necesitamos confirmar tu número con un código por SMS."
      action={<Button title="Verificar ahora" variant="text" onPress={abrirVerificacionTelefono} />}
      style={style}
    />
  );
}

const styles = StyleSheet.create({
  body: { gap: space.md, paddingBottom: space.md },
});
