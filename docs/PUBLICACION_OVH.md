# Publicar Click & Serve (panel web + backend) en OVH con Nginx y HTTPS

Dominio: **clickserve.duckdns.org** → servidor OVH **148.113.238.36** (Ubuntu).
Todo queda en un solo sitio: el panel en `/`, la API en `/api` y el WebSocket en `/ws`.

```
Internet ──HTTPS──> Nginx (80/443) ─┬─ /      → archivos del panel (/var/www/clickserve)
                                    ├─ /api   → backend Node en 127.0.0.1:3000
                                    └─ /ws    → backend Node (WebSocket)
                       PostgreSQL escucha solo en localhost:5432 (nunca abierto a Internet)
```

Los comandos con `servidor$` se ejecutan **dentro del servidor** (`ssh ubuntu@148.113.238.36`).
Los marcados `tu-pc>` se ejecutan en tu computadora.

## 0. Comprobar que el nombre apunta al servidor

```powershell
nslookup clickserve.duckdns.org
```
Debe responder `148.113.238.36`. Si no, entra a duckdns.org y pulsa "update ip".

## 1. Programas en el servidor

```bash
servidor$ sudo apt update && sudo apt install -y nginx git certbot python3-certbot-nginx
servidor$ curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash -
servidor$ sudo apt install -y nodejs
servidor$ node -v        # debe ser 20 o superior
```

## 2. Firewall (solo SSH, HTTP y HTTPS)

```bash
servidor$ sudo ufw allow OpenSSH
servidor$ sudo ufw allow 'Nginx Full'
servidor$ sudo ufw enable
servidor$ sudo ufw status
```
Si OVH tiene activado su firewall de red (Panel OVH → Red → Firewall), permite también los puertos 80 y 443.
**No abras el 5432**: el backend usa la base por localhost.

## 3. Subir el código del backend

El backend vive en la carpeta `backend/`. Desde tu PC:

```powershell
tu-pc> cd C:\Users\Zequi\click-serve-admin-web
tu-pc> scp -r backend ubuntu@148.113.238.36:/home/ubuntu/clickserve-backend
```
(excluye `node_modules`, `respaldos` y `.env` si prefieres: bórralos de la copia o usa `git clone` si el repositorio está en GitHub).

En el servidor:

```bash
servidor$ cd /home/ubuntu/clickserve-backend
servidor$ rm -rf node_modules respaldos
servidor$ npm ci --omit=dev
```

## 4. Variables de entorno del backend (`.env` del servidor)

```bash
servidor$ nano /home/ubuntu/clickserve-backend/.env
```
Contenido mínimo (cambia los valores entre `<>`):

```
PORT=3000
NODE_ENV=production

DB_HOST=localhost
DB_PORT=5432
DB_USER=<usuario de PostgreSQL>
DB_PASSWORD=<contraseña de PostgreSQL>
DB_NAME=<nombre de la base>

# Llaves largas y distintas. Genera cada una con:  openssl rand -hex 48
JWT_SECRET=<llave 1>
FILES_SECRET=<llave 2>

# Detrás de Nginx hay exactamente 1 proxy
TRUST_PROXY=1
CORS_ORIGINS=https://clickserve.duckdns.org
PANEL_URL=https://clickserve.duckdns.org

# OBLIGATORIO en producción: sin correo no llega el código del panel y nadie entra.
SMTP_USER=<correo emisor>
SMTP_PASS=<contraseña de aplicación>
SMTP_FROM="Click & Serve <correo emisor>"
# SMTP_SERVICE=gmail   (por defecto)
```

Con `NODE_ENV=production` el servidor **no** imprime códigos en consola ni usa llaves de respaldo:
si falta `JWT_SECRET` o el SMTP, se detiene o responde 503. Es lo esperado.

Protege el archivo: `chmod 600 .env`.

## 5. Dejar el backend corriendo siempre (systemd)

```bash
servidor$ sudo nano /etc/systemd/system/clickserve.service
```
```ini
[Unit]
Description=Click & Serve backend
After=network.target postgresql.service

[Service]
Type=simple
User=ubuntu
WorkingDirectory=/home/ubuntu/clickserve-backend
ExecStart=/usr/bin/node index.js
Restart=always
RestartSec=3
Environment=NODE_ENV=production

[Install]
WantedBy=multi-user.target
```
```bash
servidor$ sudo systemctl daemon-reload
servidor$ sudo systemctl enable --now clickserve
servidor$ sudo systemctl status clickserve
servidor$ curl http://127.0.0.1:3000/api/salud      # {"ok":true,...}
```
Registros (logs) del backend: `journalctl -u clickserve -f`.

## 6. Compilar y subir el panel

```powershell
tu-pc> cd C:\Users\Zequi\click-serve-admin-web
tu-pc> "VITE_API_BASE_URL=/api" | Out-File -Encoding ascii .env.production
tu-pc> npm run build
```
(`.env.production` solo necesita `VITE_API_BASE_URL=/api`; `/api` es relativo porque el panel y la API comparten dominio.)

```powershell
tu-pc> scp -r dist ubuntu@148.113.238.36:/tmp/clickserve-dist
```
```bash
servidor$ sudo mkdir -p /var/www/clickserve
servidor$ sudo rm -rf /var/www/clickserve/*
servidor$ sudo cp -r /tmp/clickserve-dist/* /var/www/clickserve/
```

## 7. Nginx

```bash
servidor$ sudo nano /etc/nginx/sites-available/clickserve
```
```nginx
server {
    listen 80;
    server_name clickserve.duckdns.org;

    root /var/www/clickserve;
    index index.html;
    client_max_body_size 25m;

    # Panel (React): cualquier ruta devuelve index.html
    location / {
        try_files $uri /index.html;
    }

    # API
    location /api/ {
        proxy_pass http://127.0.0.1:3000;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_read_timeout 60s;
    }

    # WebSocket en tiempo real
    location /ws {
        proxy_pass http://127.0.0.1:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
        proxy_set_header Host $host;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_read_timeout 3600s;
    }
}
```
```bash
servidor$ sudo ln -s /etc/nginx/sites-available/clickserve /etc/nginx/sites-enabled/
servidor$ sudo rm -f /etc/nginx/sites-enabled/default
servidor$ sudo nginx -t && sudo systemctl reload nginx
```

## 8. HTTPS gratis (Let's Encrypt)

```bash
servidor$ sudo certbot --nginx -d clickserve.duckdns.org
```
Responde con tu correo, acepta los términos y elige redirigir HTTP a HTTPS. El certificado se renueva solo
(`sudo certbot renew --dry-run` para comprobarlo).

## 9. Probar

1. `https://clickserve.duckdns.org/api/salud` → `{"ok":true,...}`.
2. `https://clickserve.duckdns.org/` → pantalla de inicio de sesión del panel.
3. Inicia sesión: correo y contraseña → llega el código al correo → entra al panel.
4. Recarga una ruta interna (por ejemplo `/tecnicos`): debe seguir funcionando (si da 404, falta `try_files`).
5. Prueba una función con tiempo real (mapa o soporte) para confirmar el WebSocket.

La base ya contiene tus administradores (es la misma de OVH que usas por el túnel), así que no hace falta crear cuentas.

## 10. Actualizar después de cambiar código

Backend:
```bash
tu-pc>      scp -r backend/src backend/index.js backend/package*.json ubuntu@148.113.238.36:/home/ubuntu/clickserve-backend/
servidor$   cd /home/ubuntu/clickserve-backend && npm ci --omit=dev && sudo systemctl restart clickserve
```
Panel: repite el paso 6 (`npm run build`, `scp` de `dist` y copiar a `/var/www/clickserve`).

## 11. Lista para el día de la demostración

- [ ] `https://clickserve.duckdns.org` abre desde el celular con datos móviles (no solo desde tu red).
- [ ] `sudo systemctl status clickserve nginx postgresql` → los tres `active (running)`.
- [ ] Llega el código por correo (revisa también spam).
- [ ] Probado: login, aprobar técnico, autorizar retiro (botón "Ver completa"), liquidar incidencia, descargar reporte.
- [ ] Una sesión del panel ya iniciada de respaldo, por si el correo tarda.
- [ ] Contraseña SSH y acceso al servidor a la mano (`journalctl -u clickserve -f` para ver errores en vivo).

## Problemas comunes

| Síntoma | Causa probable |
|---|---|
| 502 Bad Gateway | El backend no está corriendo: `sudo systemctl status clickserve` y `journalctl -u clickserve -n 50`. |
| El panel carga pero el login falla | Falta SMTP en `.env` (en producción responde 503) o `CORS_ORIGINS` mal escrito. |
| "Demasiados intentos" siempre | Falta `TRUST_PROXY=1`: todos comparten la IP de Nginx. |
| Rutas internas dan 404 al recargar | Falta `try_files $uri /index.html;` en Nginx. |
| El mapa o el chat no se actualizan | Falta el bloque `location /ws` con `Upgrade`. |
| Certbot falla | El dominio aún no apunta a la IP, o el puerto 80 está cerrado en el firewall de OVH. |
