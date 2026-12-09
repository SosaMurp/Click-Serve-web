const fs = require('fs');
const path = require('path');

// Toma app.json y agrega lo de Firebase: notificaciones push (Cloud Messaging) y la verificación del celular
// por SMS (Phone Auth, con React Native Firebase). google-services.json se descarga de la consola de Firebase
// y va en la raíz de movil/. Solo se usa si existe: un build sin ese archivo no falla (no recibe push y la
// verificación del celular usa el envío del backend).
const GOOGLE_SERVICES = './google-services.json';

module.exports = ({ config }) => {
  const tieneFirebase = fs.existsSync(path.join(__dirname, GOOGLE_SERVICES));
  return {
    ...config,
    plugins: [
      ...(config.plugins || []),
      [
        'expo-notifications',
        {
          // Ícono blanco con fondo transparente (96x96) que Android muestra en la barra de notificaciones.
          icon: './assets/notification-icon.png',
          color: '#FF6B00',
          // Canal para las notificaciones normales; las alertas SOS usan su propio canal "sos".
          defaultChannel: 'default',
        },
      ],
      // El plugin de React Native Firebase falla si no hay google-services.json, por eso va solo con él.
      ...(tieneFirebase ? ['@react-native-firebase/app', '@react-native-firebase/auth'] : []),
    ],
    android: {
      ...config.android,
      ...(tieneFirebase ? { googleServicesFile: GOOGLE_SERVICES } : {}),
    },
  };
};
