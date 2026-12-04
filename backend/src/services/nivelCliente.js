const { getPool } = require('../db/pool');
const { HttpError } = require('../lib/http');

// Niveles de confianza del cliente (observación del asesor): un cliente nuevo solo puede tener un servicio activo
// a la vez hasta demostrar que paga y cumple el proceso; con servicios terminados y buena reputación desbloquea más.
//
// Hay dos reputaciones distintas:
//   - Reputación del sistema (0 a 5): la calcula la plataforma según cómo cumple el flujo (servicios terminados
//     contra cancelaciones después de asignar técnico, incidencias en su contra y sanciones recientes).
//   - Calificación de usuarios (1 a 5): el promedio de estrellas que le dieron los técnicos.
const NIVELES = [
  { nivel: 1, nombre: 'Nuevo', max_activos: 1, finalizados: 0, reputacion: 0, calificacion: 0, lo_antes_posible: false },
  { nivel: 2, nombre: 'Confiable', max_activos: 3, finalizados: 3, reputacion: 4, calificacion: 4, lo_antes_posible: true },
  { nivel: 3, nombre: 'Frecuente', max_activos: 5, finalizados: 10, reputacion: 4.5, calificacion: 4.5, lo_antes_posible: true },
];

const BENEFICIOS = {
  1: ['1 servicio activo a la vez', 'Pago protegido en custodia', 'Garantía de 90 días'],
  2: ['Hasta 3 servicios activos a la vez', 'Opción "lo antes posible" al pedir', 'Pago protegido en custodia', 'Garantía de 90 días'],
  3: ['Hasta 5 servicios activos a la vez', 'Opción "lo antes posible" al pedir', 'Pago protegido en custodia', 'Garantía de 90 días'],
};

const ACTIVOS = "('PENDIENTE','ASIGNADA','EN_CAMINO','EN_SITIO','ESPERANDO_APROBACION','EN_PROCESO','POR_CONFIRMAR','SUSPENDIDA')";

async function datos(idUsuario, db = getPool()) {
  const { rows: [d] } = await db.query(
    `SELECT
       (SELECT COUNT(*)::int FROM solicitudes_servicio WHERE id_usuario = $1 AND estado = 'FINALIZADA') AS finalizados,
       (SELECT COUNT(*)::int FROM solicitudes_servicio WHERE id_usuario = $1 AND estado IN ${ACTIVOS}) AS activos,
       (SELECT COUNT(*)::int FROM solicitudes_servicio
         WHERE id_usuario = $1 AND estado = 'CANCELADA' AND cancelado_por = 'CLIENTE' AND fecha_asignacion IS NOT NULL) AS cancelados,
       (SELECT COUNT(*)::int FROM solicitudes_servicio WHERE id_usuario = $1 AND cancelado_por = 'SISTEMA') AS vencidos,
       (SELECT COUNT(*)::int FROM sanciones WHERE id_usuario = $1 AND nivel >= 2 AND levantada = false AND inicio > NOW() - INTERVAL '90 days') AS sanciones,
       (SELECT ROUND(AVG(cs.puntuacion_cliente)::numeric, 1) FROM calificaciones_servicio cs
          JOIN solicitudes_servicio s ON s.id_solicitud = cs.id_solicitud
         WHERE s.id_usuario = $1 AND cs.puntuacion_cliente IS NOT NULL) AS calificacion,
       (SELECT COUNT(*)::int FROM calificaciones_servicio cs JOIN solicitudes_servicio s ON s.id_solicitud = cs.id_solicitud
         WHERE s.id_usuario = $1 AND cs.puntuacion_cliente IS NOT NULL) AS resenas`,
    [idUsuario]
  );
  return d;
}

// Reputación del sistema: proporción de servicios que el cliente llevó hasta el final, en escala de 5,
// menos medio punto por cada sanción vigente de los últimos 90 días. Sin historial empieza en 5.
function reputacionSistema(d) {
  const intentos = d.finalizados + d.cancelados + d.vencidos;
  const base = intentos ? (5 * d.finalizados) / intentos : 5;
  return Math.max(0, Math.round((base - 0.5 * d.sanciones) * 10) / 10);
}

function nivelDe(d, rep) {
  // La calificación de usuarios solo cuenta si ya tiene reseñas; sin reseñas no lo frena.
  const cal = d.resenas ? Number(d.calificacion) : 5;
  let actual = NIVELES[0];
  for (const n of NIVELES) {
    if (d.finalizados >= n.finalizados && rep >= n.reputacion && cal >= n.calificacion) actual = n;
  }
  return actual;
}

async function obtener(idUsuario, db = getPool()) {
  const d = await datos(idUsuario, db);
  const rep = reputacionSistema(d);
  const n = nivelDe(d, rep);
  const sig = NIVELES.find((x) => x.nivel === n.nivel + 1) || null;
  return {
    nivel: n.nivel,
    nombre: n.nombre,
    max_activos: n.max_activos,
    activos: d.activos,
    lo_antes_posible: n.lo_antes_posible,
    finalizados: d.finalizados,
    reputacion_sistema: rep,
    calificacion_usuarios: d.resenas ? Number(d.calificacion) : null,
    resenas: d.resenas,
    beneficios: BENEFICIOS[n.nivel],
    siguiente: sig && {
      nivel: sig.nivel,
      nombre: sig.nombre,
      max_activos: sig.max_activos,
      faltan_servicios: Math.max(0, sig.finalizados - d.finalizados),
      reputacion_minima: sig.reputacion,
      calificacion_minima: sig.calificacion,
    },
  };
}

// Antes de crear una solicitud: respeta el máximo de servicios activos del nivel.
async function exigirCupo(idUsuario, db = getPool()) {
  const info = await obtener(idUsuario, db);
  if (info.activos >= info.max_activos) {
    const extra = info.siguiente ? ` Al llegar al nivel ${info.siguiente.nombre} podrás tener hasta ${info.siguiente.max_activos}.` : '';
    throw new HttpError(
      409,
      'ACTIVE_LIMIT',
      `Tu nivel ${info.nombre} permite ${info.max_activos} servicio${info.max_activos === 1 ? '' : 's'} activo${info.max_activos === 1 ? '' : 's'} a la vez. Termina o cancela el que tienes para pedir otro.${extra}`,
      { nivel: info }
    );
  }
  return info;
}

module.exports = { NIVELES, obtener, exigirCupo, reputacionSistema };
