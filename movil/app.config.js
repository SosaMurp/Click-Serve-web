const fs = require('fs');
const path = require('path');

// Toma app.json y agrega lo de las notificaciones push (Firebase Cloud Messaging en Android).
// google-services.json se descarga de la consola de Firebase y va en la raíz de movil/. Solo se usa si
// existe, así un build sin ese archivo no falla (simplemente no recibe notificaciones push en Android).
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
    ],
    android: {
      ...config.android,
      ...(tieneFirebase ? { googleServicesFile: GOOGLE_SERVICES } : {}),
    },
  };
};
