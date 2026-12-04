const test = require('node:test');
const assert = require('node:assert/strict');
const { resetDb, startServer, api, getPool, closePool } = require('./helpers');
const { seedDemo, CUENTAS } = require('../scripts/seed-demo');

let server;
test.before(async () => { await resetDb(); server = await startServer(); });
test.after(async () => { await server.close(); await closePool(); });

test('el seed crea las cuentas de prueba aprobadas y se puede correr dos veces', async () => {
  await seedDemo(getPool());
  await seedDemo(getPool());
  const { rows } = await getPool().query(
    'SELECT correo, id_rol, estado, estado_cuenta, identidad_verificada FROM usuarios WHERE correo = ANY($1) ORDER BY id_rol',
    [CUENTAS.map((c) => c.correo)]
  );
  assert.equal(rows.length, CUENTAS.length);
  for (const r of rows) {
    assert.deepEqual([r.estado, r.estado_cuenta, r.identidad_verificada], ['APROBADO', 'Activo', true], r.correo);
  }
  assert.equal(rows.find((r) => r.correo === 'cliente.prueba@clickserve.test').id_rol, 1);
  assert.equal(rows.filter((r) => r.id_rol === 2).length, CUENTAS.length - 1);
});

test('los técnicos de demostración tienen una sola especialidad cada uno y todas distintas', async () => {
  const { rows } = await getPool().query(
    `SELECT u.correo, array_agg(e.categoria) AS cats FROM usuarios u JOIN especialidades_tecnico e USING (id_usuario)
      WHERE u.correo LIKE 'tecnico.%@clickserve.test' AND u.correo <> 'tecnico.prueba@clickserve.test' AND e.estado = 'VERIFICADO'
      GROUP BY u.correo`
  );
  assert.equal(rows.length, 8);
  assert.ok(rows.every((r) => r.cats.length === 1));
  assert.equal(new Set(rows.map((r) => r.cats[0])).size, 8);
});

test('las cuentas de prueba inician sesión con sus contraseñas de prueba', async () => {
  for (const c of CUENTAS) {
    const res = await api(server.url, 'POST', '/api/login', { body: { email: c.correo, password: c.password } });
    assert.equal(res.status, 200, `${c.correo}: ${JSON.stringify(res.body)}`);
    assert.ok(res.body.token);
    assert.equal(res.body.usuario.aprobado, true);
  }
});

test('el seed se niega a correr fuera de desarrollo', async () => {
  const antes = process.env.NODE_ENV;
  process.env.NODE_ENV = 'production';
  try {
    await assert.rejects(seedDemo(getPool()), /solo en desarrollo/);
  } finally {
    process.env.NODE_ENV = antes;
  }
});
