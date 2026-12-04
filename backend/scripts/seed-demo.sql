-- Click & Serve: cuentas de prueba para desarrollo (datos ficticios). Lo corre `npm run db:seed`
-- después de las migraciones; se puede correr las veces que haga falta.
--
--   CLIENTE (id_rol 1): cliente.prueba@clickserve.test / ClienteTest#2026
--   TECNICO (id_rol 2): tecnico.prueba@clickserve.test / TecnicoTest#2026
--
-- Ya aprobadas, con identidad y biometría verificadas y sin 2FA. Las contraseñas van con bcrypt de
-- 10 rondas, igual que el registro. NUNCA se corre contra producción (el script lo impide).
INSERT INTO usuarios
    (nombre, apellido, correo, contrasena, telefono, fecha_nacimiento, id_rol,
     estado, estado_cuenta, identidad_verificada, verificado_sep, biometria_estado, "2FA_Activo",
     fecha_actualizacion_contrasena)
VALUES
    ('Cliente', 'Prueba', 'cliente.prueba@clickserve.test',
     '$2b$10$KJp9zmdOISJ2UIyAiwZJ7eD3sl/E8W9gnFndUUgamMsJ1ARGB613C',
     '2220000001', '1995-01-01', 1,
     'APROBADO', 'Activo', true, false, 'verificada', false, NOW()),
    ('Tecnico', 'Prueba', 'tecnico.prueba@clickserve.test',
     '$2b$10$0MUOcIxXbp0XsEg//flfse6LTOApG7kc6dSC0Piy9nlowpMFPYHRq',
     '2220000002', '1990-01-01', 2,
     'APROBADO', 'Activo', true, true, 'verificada', false, NOW())
ON CONFLICT (correo) DO UPDATE SET
    contrasena = EXCLUDED.contrasena,
    id_rol = EXCLUDED.id_rol,
    estado = EXCLUDED.estado,
    estado_cuenta = EXCLUDED.estado_cuenta,
    identidad_verificada = EXCLUDED.identidad_verificada,
    verificado_sep = EXCLUDED.verificado_sep,
    biometria_estado = EXCLUDED.biometria_estado,
    "2FA_Activo" = EXCLUDED."2FA_Activo";

-- Tarjeta de prueba del cliente (sandbox): así puede pagar en custodia sin agregar una tarjeta.
-- Sin CONEKTA_PRIVATE_KEY el backend la cobra en modo SANDBOX; no es una tarjeta real.
INSERT INTO metodos_pago (id_usuario, titular, ultimos_4, expiracion, token, marca, predeterminada)
SELECT u.id_usuario, 'Cliente Prueba', '4242', '12/30', 'tok_test_visa_4242', 'VISA', true
FROM usuarios u
WHERE u.correo = 'cliente.prueba@clickserve.test'
  AND NOT EXISTS (SELECT 1 FROM metodos_pago m WHERE m.id_usuario = u.id_usuario AND m.token = 'tok_test_visa_4242');

-- Técnicos de demostración para la búsqueda: uno por categoría, cada uno con UNA sola especialidad
-- aprobada (así al buscar por especialidad aparece un técnico distinto). Misma contraseña que el técnico
-- de prueba. Ubicados en distintas colonias de Lázaro Cárdenas, con identidad y teléfono verificados.
INSERT INTO usuarios
    (nombre, apellido, correo, contrasena, telefono, fecha_nacimiento, id_rol,
     estado, estado_cuenta, identidad_verificada, verificado_sep, biometria_estado, "2FA_Activo",
     fecha_actualizacion_contrasena, latitud, longitud, telefono_verificado, bio)
SELECT t.nombre, t.apellido, t.correo,
       '$2b$10$0MUOcIxXbp0XsEg//flfse6LTOApG7kc6dSC0Piy9nlowpMFPYHRq',
       t.telefono, t.nacimiento::date, 2,
       'APROBADO', 'Activo', true, true, 'verificada', false, NOW(), t.lat, t.lng, NOW(), t.bio
FROM (VALUES
    ('Martín',   'Solís Ríos',      'tecnico.computo@clickserve.test',      '2220000011', '1992-03-14', 17.9575, -102.1990, 'Soporte de cómputo, redes Wi‑Fi y equipo de oficina.'),
    ('Ricardo',  'Mendoza Luna',    'tecnico.electricidad@clickserve.test', '2220000012', '1988-07-02', 17.9620, -102.1925, 'Electricista con 10 años de experiencia en casas y comercios.'),
    ('Javier',   'Torres Ávila',    'tecnico.plomeria@clickserve.test',     '2220000013', '1985-11-21', 17.9540, -102.2030, 'Fugas, sanitarios, calentadores y gas.'),
    ('Fernando', 'Castro Pineda',   'tecnico.clima@clickserve.test',        '2220000014', '1990-05-09', 17.9665, -102.1880, 'Instalación y mantenimiento de minisplits.'),
    ('Alejandro','Vega Ramírez',    'tecnico.lineablanca@clickserve.test',  '2220000015', '1987-01-30', 17.9505, -102.1945, 'Reparación de refrigeradores, lavadoras y estufas.'),
    ('Raúl',     'Navarro Cruz',    'tecnico.cerrajeria@clickserve.test',   '2220000016', '1993-09-17', 17.9600, -102.2070, 'Aperturas, cambio de chapas y duplicados.'),
    ('Sergio',   'Ortiz Delgado',   'tecnico.pintura@clickserve.test',      '2220000017', '1986-12-05', 17.9690, -102.1975, 'Pintura interior, exterior e impermeabilizado.'),
    ('Eduardo',  'Ruiz Herrera',    'tecnico.mecanica@clickserve.test',     '2220000018', '1984-04-26', 17.9480, -102.1870, 'Mecánica a domicilio: afinación y diagnóstico.')
) AS t(nombre, apellido, correo, telefono, nacimiento, lat, lng, bio)
ON CONFLICT (correo) DO UPDATE SET
    contrasena = EXCLUDED.contrasena,
    id_rol = EXCLUDED.id_rol,
    estado = EXCLUDED.estado,
    estado_cuenta = EXCLUDED.estado_cuenta,
    identidad_verificada = EXCLUDED.identidad_verificada,
    verificado_sep = EXCLUDED.verificado_sep,
    biometria_estado = EXCLUDED.biometria_estado,
    latitud = EXCLUDED.latitud,
    longitud = EXCLUDED.longitud,
    telefono_verificado = COALESCE(usuarios.telefono_verificado, EXCLUDED.telefono_verificado),
    bio = EXCLUDED.bio;

INSERT INTO especialidades_tecnico (id_usuario, nombre, categoria, estado, activa, fecha_revision)
SELECT u.id_usuario, c.nombre, c.codigo, 'VERIFICADO', true, NOW()
FROM (VALUES
    ('tecnico.computo@clickserve.test', 'COMPUTO'),
    ('tecnico.electricidad@clickserve.test', 'ELECTRICIDAD'),
    ('tecnico.plomeria@clickserve.test', 'PLOMERIA'),
    ('tecnico.clima@clickserve.test', 'CLIMATIZACION'),
    ('tecnico.lineablanca@clickserve.test', 'LINEA_BLANCA'),
    ('tecnico.cerrajeria@clickserve.test', 'CERRAJERIA'),
    ('tecnico.pintura@clickserve.test', 'PINTURA'),
    ('tecnico.mecanica@clickserve.test', 'MECANICA')
) AS e(correo, categoria)
JOIN usuarios u ON u.correo = e.correo
JOIN categorias_servicio c ON c.codigo = e.categoria
ON CONFLICT (id_usuario, nombre) DO UPDATE SET categoria = EXCLUDED.categoria, estado = 'VERIFICADO', activa = true;

-- El técnico de prueba tiene TODAS las especialidades aprobadas, para probar cualquier solicitud con una
-- sola cuenta (los técnicos de demostración de arriba tienen una cada uno).
INSERT INTO especialidades_tecnico (id_usuario, nombre, categoria, estado, activa, fecha_revision)
SELECT u.id_usuario, c.nombre, c.codigo, 'VERIFICADO', true, NOW()
FROM usuarios u CROSS JOIN categorias_servicio c
WHERE u.correo = 'tecnico.prueba@clickserve.test'
  AND NOT EXISTS (SELECT 1 FROM especialidades_tecnico e WHERE e.id_usuario = u.id_usuario AND e.categoria = c.codigo)
ON CONFLICT (id_usuario, nombre) DO UPDATE SET categoria = EXCLUDED.categoria, estado = 'VERIFICADO', activa = true;

UPDATE especialidades_tecnico e SET estado = 'VERIFICADO', activa = true, motivo_rechazo = NULL
FROM usuarios u
WHERE u.id_usuario = e.id_usuario AND u.correo = 'tecnico.prueba@clickserve.test';

-- Cuentas de prueba con el celular de prueba ya verificado (así pueden pedir y aceptar servicios sin
-- esperar el SMS). Si alguien cambia el número desde la app, vuelve a quedar sin verificar.
UPDATE usuarios SET telefono = COALESCE(telefono, CASE correo WHEN 'cliente.prueba@clickserve.test' THEN '2220000001' ELSE '2220000002' END),
       telefono_verificado = COALESCE(telefono_verificado, NOW())
WHERE correo IN ('cliente.prueba@clickserve.test', 'tecnico.prueba@clickserve.test');
