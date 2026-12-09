# Firebase en el APK: notificaciones push y verificación del celular por SMS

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

## 2b. Verificación del celular por SMS (Firebase Phone Auth)

Con el mismo proyecto de Firebase, la app manda el código del celular por SMS sin Twilio. Firebase no cobra
los primeros 10 SMS de cada día; después cobra cada SMS según el país (revisa la tabla de "Identity Platform").

1. En Firebase: **Authentication → Comenzar → Método de acceso → Teléfono → Habilitar**.
2. Cambia el proyecto al plan **Blaze** (pago por uso). Firebase pide una tarjeta para mandar SMS aunque no
   pases de lo gratuito. Pon una alerta de presupuesto: Google Cloud → Facturación → Presupuestos y alertas.
3. Agrega las huellas **SHA-1 y SHA-256** de la llave con la que EAS firma el APK (sin esto Android rechaza el
   envío): en la carpeta `movil/` ejecuta `eas credentials` → `Android` → el perfil (`preview`) → verás
   "SHA1 Fingerprint" y "SHA256 Fingerprint". Cópialas en Firebase: ⚙️ Configuración del proyecto → General →
   tu app de Android → **Agregar huella digital** (una por cada una). Si publicas en Google Play, agrega también
   las de "App signing" de Play Console.
4. En el backend, en `backend/.env`, escribe el ID del proyecto (Configuración del proyecto → General →
   "ID del proyecto"): `FIREBASE_PROJECT_ID=tu-id-del-proyecto`. Solo sirve para comprobar los tokens; no hace
   falta ninguna llave privada en el backend. Reinicia el backend.
5. Para probar sin gastar SMS: Authentication → Método de acceso → Teléfono → **Números de teléfono para
   pruebas**: agrega `+52` y el número de la cuenta de prueba con un código fijo (por ejemplo `123456`).

Cómo funciona: en el APK, "Enviar código" le pide el SMS a Firebase; al escribir el código, Firebase lo confirma
y la app manda al backend el comprobante (ID token). El backend revisa que el número confirmado sea el de la
cuenta y lo marca como verificado. En la web, en Expo Go o en un APK sin `google-services.json`, el código lo
sigue mandando el backend (Twilio si está configurado; si no, se simula en la consola).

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
