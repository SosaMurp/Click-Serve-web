# Notificaciones push en el APK (Firebase Cloud Messaging)

La app ya está preparada: crea los canales de Android ("Avisos de tus servicios" y "Alertas SOS"), pide el
permiso, registra el token en el backend, muestra las notificaciones aunque la app esté abierta y, al
tocarlas, abre el servicio, el chat o la solicitud. Para que Android las entregue falta conectar el proyecto
con Firebase. Son 3 pasos que se hacen una sola vez.

> El paquete de Android de la app es **`com.gallo122.clickservemovil`** (está en `app.json`).

## 1. Crear el proyecto en Firebase y descargar `google-services.json`

1. Entra a <https://console.firebase.google.com> con tu cuenta de Google y crea un proyecto
   (por ejemplo "Click & Serve"). Google Analytics es opcional.
2. En la página del proyecto toca el ícono de **Android** ("Agregar app").
3. En "Nombre del paquete de Android" escribe exactamente `com.gallo122.clickservemovil` y registra la app.
4. Descarga **`google-services.json`** y cópialo en la carpeta `movil/` (junto a `app.json`).
   Los pasos de "Agregar el SDK" de Firebase sáltalos: Expo los hace solo.

`app.config.js` detecta el archivo y lo agrega al build. Este archivo sí se puede subir al repositorio
(solo tiene identificadores públicos del proyecto).

## 2. Subir la llave de la cuenta de servicio a EAS (FCM V1)

Expo necesita esta llave para enviar las notificaciones a través de Firebase.

1. En Firebase: ⚙️ **Configuración del proyecto → Cuentas de servicio → Generar nueva clave privada →
   Generar clave**. Se descarga un archivo `...-firebase-adminsdk-....json`.
   **Es una llave privada: no la compartas ni la subas al repositorio** (ya está en `.gitignore`).
2. Súbela a Expo con una de estas dos opciones:
   - **Terminal** (en la carpeta `movil/`):
     ```
     eas credentials
     ```
     Elige: `Android` → `production` (o el perfil que uses, por ejemplo `preview`) →
     `Google Service Account` → `Manage your Google Service Account Key for Push Notifications (FCM V1)` →
     `Set up a Google Service Account Key for Push Notifications (FCM V1)` → `Upload a new service account key`
     y selecciona el archivo.
   - **Página de Expo**: <https://expo.dev> → tu proyecto → **Credentials → Android →
     com.gallo122.clickservemovil → Service credentials → FCM V1 service account key → Add a service account key**.
3. Después de subirla, guarda el archivo en un lugar seguro fuera del proyecto (o bórralo).

## 3. Generar un APK nuevo

Las notificaciones necesitan un build nuevo (el APK anterior no tiene Firebase):

```
eas build -p android --profile preview
```

Instala el APK nuevo, inicia sesión y **acepta el permiso de notificaciones** cuando la app lo pida.

## Cómo probar

1. Con el backend corriendo y el celular conectado a él, inicia sesión en el celular (por ejemplo como
   técnico) y **cierra la app o déjala en segundo plano**.
2. Desde otra sesión (laptop) haz algo que notifique a esa cuenta: pedir un servicio cercano, aceptar,
   pagar el precio base, mandar un mensaje en el chat, etc.
3. Debe llegar la notificación; al tocarla se abre la pantalla del servicio o el chat.

Si no llega:
- Revisa en el celular: Ajustes → Apps → Click & Serve → Notificaciones (que estén activadas).
- En la app: Mi cuenta → Notificaciones → "Notificaciones push" activado.
- En la consola del backend aparece "No se pudo enviar la notificación push" si Expo rechazó el envío.
- Si en Google Cloud restringiste la API key de `google-services.json`, permite también
  "Firebase Installations API" y "FCM Registration API"; si no, la app no obtiene el token.

En la web y en Expo Go no hay notificaciones push (sí los avisos en tiempo real dentro de la app).
