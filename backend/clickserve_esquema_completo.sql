-- Click & Serve · esquema completo de la base de datos (PostgreSQL)
-- Generado el 19/11/2026 aplicando las 24 migraciones del backend (src/db/migrate.js) sobre una base vacía.
-- Incluye tablas, índices, llaves, funciones y los catálogos (categorías, estados, roles, servicios).
-- No incluye usuarios ni datos de prueba.
--
-- Uso: crear una base vacía y ejecutar este archivo.
--   createdb clickyserve_db
--   psql -d clickyserve_db -f clickserve_esquema_completo.sql
-- (o en pgAdmin: Query Tool sobre la base vacía → abrir archivo → ejecutar)
--
-- La tabla schema_migraciones queda llena, así que al arrancar el backend no vuelve a aplicar nada.

--
-- PostgreSQL database dump
--


-- Dumped from database version 18.6
-- Dumped by pg_dump version 18.6

SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;
SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SELECT pg_catalog.set_config('search_path', '', false);
SET check_function_bodies = false;
SET xmloption = content;
SET client_min_messages = warning;
SET row_security = off;

--
-- Name: pgcrypto; Type: EXTENSION; Schema: -; Owner: -
--

CREATE EXTENSION IF NOT EXISTS pgcrypto WITH SCHEMA public;


--
-- Name: EXTENSION pgcrypto; Type: COMMENT; Schema: -; Owner: -
--

COMMENT ON EXTENSION pgcrypto IS 'cryptographic functions';


--
-- Name: cs_liquidacion(numeric); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.cs_liquidacion(p_total numeric) RETURNS TABLE(total numeric, comision numeric, base numeric, retencion_isr numeric, retencion_iva numeric, neto_tecnico numeric)
    LANGUAGE sql STABLE
    AS $$
    WITH c AS (
        SELECT COALESCE((SELECT comision_porcentaje FROM configuracion_plataforma WHERE id = 1), 10.00) / 100 AS pct
    ), v AS (SELECT ROUND(p_total, 2) AS t, ROUND(ROUND(p_total, 2) / 1.16, 2) AS b, c.pct FROM c)
    SELECT t, ROUND(t * pct, 2), b, ROUND(b * 0.021, 2), ROUND(b * 0.08, 2),
           t - ROUND(t * pct, 2) - ROUND(b * 0.021, 2) - ROUND(b * 0.08, 2)
    FROM v
$$;


SET default_tablespace = '';

SET default_table_access_method = heap;

--
-- Name: aceptaciones_chat; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.aceptaciones_chat (
    id_usuario integer NOT NULL,
    tipo_chat character varying(10) NOT NULL,
    id_chat bigint NOT NULL,
    version character varying(20) NOT NULL,
    fecha_aceptacion timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT aceptaciones_chat_tipo_chat_check CHECK (((tipo_chat)::text = ANY ((ARRAY['SOLICITUD'::character varying, 'DIRECTO'::character varying])::text[])))
);


--
-- Name: archivos; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.archivos (
    id_archivo bigint NOT NULL,
    id_propietario integer,
    categoria character varying(30) NOT NULL,
    nombre character varying(255) NOT NULL,
    tipo_mime character varying(100) NOT NULL,
    tamano integer NOT NULL,
    contenido bytea NOT NULL,
    fecha_creacion timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: archivos_id_archivo_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.archivos_id_archivo_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: archivos_id_archivo_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.archivos_id_archivo_seq OWNED BY public.archivos.id_archivo;


--
-- Name: auditoria; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.auditoria (
    id_auditoria bigint NOT NULL,
    id_usuario integer,
    accion character varying(60) NOT NULL,
    entidad character varying(40),
    id_entidad character varying(60),
    ip character varying(64),
    user_agent text,
    detalle jsonb,
    fecha timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: auditoria_id_auditoria_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.auditoria_id_auditoria_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: auditoria_id_auditoria_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.auditoria_id_auditoria_seq OWNED BY public.auditoria.id_auditoria;


--
-- Name: billetera_tecnico; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.billetera_tecnico (
    id_billetera integer NOT NULL,
    id_usuario integer NOT NULL,
    saldo_actual numeric(19,4) DEFAULT 0.00,
    clabe_interbancaria character varying(18) DEFAULT NULL::character varying,
    fecha_actualizacion timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    banco character varying(60)
);


--
-- Name: billetera_tecnico_id_billetera_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.billetera_tecnico_id_billetera_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: billetera_tecnico_id_billetera_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.billetera_tecnico_id_billetera_seq OWNED BY public.billetera_tecnico.id_billetera;


--
-- Name: calificaciones_servicio; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.calificaciones_servicio (
    id_calificacion integer NOT NULL,
    id_solicitud bigint NOT NULL,
    id_cliente integer NOT NULL,
    id_tecnico integer,
    puntuacion_tecnico smallint,
    comentario_cliente text,
    puntuacion_cliente smallint,
    comentario_tecnico text,
    fecha_calificacion timestamp with time zone DEFAULT now(),
    CONSTRAINT calificaciones_servicio_puntuacion_cliente_check CHECK (((puntuacion_cliente >= 1) AND (puntuacion_cliente <= 5))),
    CONSTRAINT calificaciones_servicio_puntuacion_tecnico_check CHECK (((puntuacion_tecnico >= 1) AND (puntuacion_tecnico <= 5)))
);


--
-- Name: calificaciones_servicio_id_calificacion_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.calificaciones_servicio_id_calificacion_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: calificaciones_servicio_id_calificacion_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.calificaciones_servicio_id_calificacion_seq OWNED BY public.calificaciones_servicio.id_calificacion;


--
-- Name: categorias_servicio; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.categorias_servicio (
    id_categoria integer NOT NULL,
    codigo character varying(40) NOT NULL,
    nombre character varying(100) NOT NULL,
    descripcion text,
    icono character varying(50),
    tarifa_base numeric(10,2) DEFAULT 0.00,
    orden smallint DEFAULT 50,
    precio_min numeric(10,2),
    precio_max numeric(10,2)
);


--
-- Name: categorias_servicio_id_categoria_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.categorias_servicio_id_categoria_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: categorias_servicio_id_categoria_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.categorias_servicio_id_categoria_seq OWNED BY public.categorias_servicio.id_categoria;


--
-- Name: comunicados_admin; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.comunicados_admin (
    id_comunicado bigint NOT NULL,
    id_admin integer NOT NULL,
    id_usuario integer NOT NULL,
    canal character varying(5) NOT NULL,
    asunto character varying(80) NOT NULL,
    mensaje character varying(500) NOT NULL,
    fecha timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT comunicados_admin_canal_check CHECK (((canal)::text = ANY ((ARRAY['PUSH'::character varying, 'EMAIL'::character varying])::text[])))
);


--
-- Name: comunicados_admin_id_comunicado_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.comunicados_admin_id_comunicado_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: comunicados_admin_id_comunicado_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.comunicados_admin_id_comunicado_seq OWNED BY public.comunicados_admin.id_comunicado;


--
-- Name: conceptos_cotizacion; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.conceptos_cotizacion (
    id_concepto bigint NOT NULL,
    id_solicitud bigint NOT NULL,
    id_cotizacion integer,
    tipo character varying(12) NOT NULL,
    descripcion character varying(200) NOT NULL,
    monto numeric(19,4) NOT NULL,
    fecha_creacion timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT conceptos_cotizacion_monto_check CHECK ((monto > (0)::numeric)),
    CONSTRAINT conceptos_cotizacion_tipo_check CHECK (((tipo)::text = ANY ((ARRAY['MANO_OBRA'::character varying, 'MATERIAL'::character varying, 'EXTRA'::character varying])::text[])))
);


--
-- Name: conceptos_cotizacion_id_concepto_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.conceptos_cotizacion_id_concepto_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: conceptos_cotizacion_id_concepto_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.conceptos_cotizacion_id_concepto_seq OWNED BY public.conceptos_cotizacion.id_concepto;


--
-- Name: configuracion_plataforma; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.configuracion_plataforma (
    id integer DEFAULT 1 NOT NULL,
    comision_porcentaje numeric(5,2) DEFAULT 10.00,
    monto_minimo_retiro numeric(10,2) DEFAULT 100.00,
    radio_maximo_km integer DEFAULT 25,
    tolerancia_minutos integer DEFAULT 10,
    sensibilidad_ia character varying(20) DEFAULT 'Media'::character varying,
    modo_mantenimiento boolean DEFAULT false,
    mensaje_mantenimiento text DEFAULT 'El sistema se encuentra en mantenimiento programado.'::text,
    actualizado_en timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    multa_operativa numeric(10,2) DEFAULT 100.00 NOT NULL
);


--
-- Name: conversaciones_directas; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.conversaciones_directas (
    id_conversacion bigint NOT NULL,
    id_cliente integer NOT NULL,
    id_tecnico integer NOT NULL,
    fecha_creacion timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT conversaciones_directas_distintos_ck CHECK ((id_cliente <> id_tecnico))
);


--
-- Name: conversaciones_directas_id_conversacion_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.conversaciones_directas_id_conversacion_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: conversaciones_directas_id_conversacion_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.conversaciones_directas_id_conversacion_seq OWNED BY public.conversaciones_directas.id_conversacion;


--
-- Name: cotizaciones_servicio; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.cotizaciones_servicio (
    id_cotizacion integer NOT NULL,
    id_solicitud bigint NOT NULL,
    id_tecnico integer NOT NULL,
    monto_mano_obra numeric(19,4) DEFAULT 0.00 NOT NULL,
    monto_materiales numeric(19,4) DEFAULT 0.00 NOT NULL,
    monto_total numeric(19,4) NOT NULL,
    detalles text,
    tiempo_estimado_minutos integer,
    estado character varying(20) DEFAULT 'ENVIADA'::character varying,
    fecha_creacion timestamp with time zone DEFAULT now(),
    fecha_respuesta timestamp with time zone,
    motivo_rechazo character varying(20),
    comentario_rechazo character varying(300),
    CONSTRAINT cotizaciones_motivo_rechazo_ck CHECK (((motivo_rechazo IS NULL) OR ((motivo_rechazo)::text = ANY ((ARRAY['PRECIO_ALTO'::character varying, 'NO_LO_DESEA'::character varying, 'OTRO'::character varying])::text[]))))
);


--
-- Name: cotizaciones_servicio_id_cotizacion_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.cotizaciones_servicio_id_cotizacion_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: cotizaciones_servicio_id_cotizacion_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.cotizaciones_servicio_id_cotizacion_seq OWNED BY public.cotizaciones_servicio.id_cotizacion;


--
-- Name: custodias; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.custodias (
    id_custodia bigint NOT NULL,
    id_solicitud bigint NOT NULL,
    id_cliente integer NOT NULL,
    id_metodo integer,
    monto numeric(19,4) NOT NULL,
    modo character varying(10) NOT NULL,
    referencia character varying(80),
    estado character varying(20) NOT NULL,
    referencia_reembolso character varying(80),
    fecha_cobro timestamp with time zone DEFAULT now() NOT NULL,
    fecha_cierre timestamp with time zone,
    cargo_cancelacion numeric(19,4),
    CONSTRAINT custodias_estado_check CHECK (((estado)::text = ANY ((ARRAY['RETENIDO'::character varying, 'LIBERADO'::character varying, 'REEMBOLSO_PENDIENTE'::character varying, 'REEMBOLSADO'::character varying])::text[]))),
    CONSTRAINT custodias_modo_check CHECK (((modo)::text = ANY ((ARRAY['CONEKTA'::character varying, 'SANDBOX'::character varying, 'STRIPE'::character varying])::text[]))),
    CONSTRAINT custodias_monto_check CHECK ((monto > (0)::numeric))
);


--
-- Name: custodias_id_custodia_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.custodias_id_custodia_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: custodias_id_custodia_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.custodias_id_custodia_seq OWNED BY public.custodias.id_custodia;


--
-- Name: direcciones; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.direcciones (
    id_direccion integer NOT NULL,
    id_usuario integer,
    etiqueta character varying(50),
    calle character varying(255),
    numero character varying(50),
    interior character varying(50),
    colonia character varying(100),
    cp character varying(10),
    latitud numeric(10,7),
    longitud numeric(10,7),
    referencias text,
    ciudad character varying(100) DEFAULT 'Lázaro Cárdenas'::character varying,
    predeterminada boolean DEFAULT false NOT NULL
);


--
-- Name: direcciones_id_direccion_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.direcciones_id_direccion_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: direcciones_id_direccion_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.direcciones_id_direccion_seq OWNED BY public.direcciones.id_direccion;


--
-- Name: documentos_usuario; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.documentos_usuario (
    id_documento bigint NOT NULL,
    id_usuario integer NOT NULL,
    tipo character varying(25) NOT NULL,
    id_archivo bigint,
    numero character varying(40),
    descripcion character varying(150),
    estado character varying(12) DEFAULT 'EN_REVISION'::character varying NOT NULL,
    fecha_creacion timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT documentos_usuario_estado_check CHECK (((estado)::text = ANY ((ARRAY['EN_REVISION'::character varying, 'APROBADO'::character varying, 'RECHAZADO'::character varying])::text[]))),
    CONSTRAINT documentos_usuario_tipo_check CHECK (((tipo)::text = ANY ((ARRAY['INE_FRENTE'::character varying, 'INE_REVERSO'::character varying, 'ROSTRO'::character varying, 'CEDULA'::character varying, 'CERTIFICACION'::character varying, 'COMPROBANTE_DOMICILIO'::character varying, 'ANTECEDENTES'::character varying])::text[])))
);


--
-- Name: documentos_usuario_id_documento_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.documentos_usuario_id_documento_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: documentos_usuario_id_documento_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.documentos_usuario_id_documento_seq OWNED BY public.documentos_usuario.id_documento;


--
-- Name: especialidades_tecnico; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.especialidades_tecnico (
    id_especialidad integer NOT NULL,
    id_usuario integer NOT NULL,
    nombre character varying(100) NOT NULL,
    estado character varying(30) DEFAULT 'VERIFICADO'::character varying NOT NULL,
    activa boolean DEFAULT true,
    fecha_creacion timestamp with time zone DEFAULT now(),
    categoria character varying(40),
    precio_base numeric(10,2)
);


--
-- Name: especialidades_tecnico_id_especialidad_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.especialidades_tecnico_id_especialidad_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: especialidades_tecnico_id_especialidad_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.especialidades_tecnico_id_especialidad_seq OWNED BY public.especialidades_tecnico.id_especialidad;


--
-- Name: estados_cuenta; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.estados_cuenta (
    codigo character varying(20) NOT NULL,
    descripcion character varying(100) NOT NULL
);


--
-- Name: estados_pago; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.estados_pago (
    codigo character varying(20) NOT NULL,
    descripcion character varying(100) NOT NULL
);


--
-- Name: estados_solicitud; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.estados_solicitud (
    id_estado character varying(20) NOT NULL,
    nombre character varying(50) NOT NULL,
    descripcion character varying(255),
    orden_flujo smallint DEFAULT 0
);


--
-- Name: evidencias_servicio; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.evidencias_servicio (
    id_evidencia integer NOT NULL,
    id_solicitud bigint NOT NULL,
    id_tecnico integer NOT NULL,
    tipo_evidencia character varying(20) DEFAULT 'POST_TRABAJO'::character varying,
    url_foto text,
    descripcion text,
    fecha_subida timestamp with time zone DEFAULT now(),
    id_archivo bigint
);


--
-- Name: evidencias_servicio_id_evidencia_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.evidencias_servicio_id_evidencia_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: evidencias_servicio_id_evidencia_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.evidencias_servicio_id_evidencia_seq OWNED BY public.evidencias_servicio.id_evidencia;


--
-- Name: idempotencia; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.idempotencia (
    clave uuid NOT NULL,
    id_usuario integer NOT NULL,
    alcance character varying(60) NOT NULL,
    status integer,
    cuerpo jsonb,
    creado timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: incidencias; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.incidencias (
    id_incidencia bigint NOT NULL,
    folio character varying(20) NOT NULL,
    id_solicitud bigint,
    id_usuario integer NOT NULL,
    tipo character varying(20) NOT NULL,
    descripcion text NOT NULL,
    prioridad character varying(5) DEFAULT 'MEDIA'::character varying NOT NULL,
    estado character varying(10) DEFAULT 'ABIERTA'::character varying NOT NULL,
    resolucion character varying(12),
    estado_previo character varying(20),
    fecha_creacion timestamp with time zone DEFAULT now() NOT NULL,
    fecha_resolucion timestamp with time zone,
    notas_admin text,
    id_admin integer,
    monto_reembolso numeric(19,4),
    multa numeric(19,4),
    reembolso_a_cargo_tecnico boolean,
    fecha_liquidacion timestamp with time zone,
    CONSTRAINT incidencias_estado_check CHECK (((estado)::text = ANY ((ARRAY['ABIERTA'::character varying, 'RESUELTA'::character varying])::text[]))),
    CONSTRAINT incidencias_prioridad_check CHECK (((prioridad)::text = ANY ((ARRAY['BAJA'::character varying, 'MEDIA'::character varying, 'ALTA'::character varying])::text[]))),
    CONSTRAINT incidencias_resolucion_check CHECK (((resolucion)::text = ANY ((ARRAY['REASIGNAR'::character varying, 'CANCELAR'::character varying, 'CONTINUAR'::character varying])::text[]))),
    CONSTRAINT incidencias_tipo_check CHECK (((tipo)::text = ANY ((ARRAY['NO_SE_PRESENTO'::character varying, 'COBRO_INDEBIDO'::character varying, 'MALA_CALIDAD'::character varying, 'DANOS'::character varying, 'SEGURIDAD'::character varying, 'GARANTIA'::character varying, 'OTRO'::character varying])::text[])))
);


--
-- Name: incidencias_id_incidencia_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.incidencias_id_incidencia_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: incidencias_id_incidencia_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.incidencias_id_incidencia_seq OWNED BY public.incidencias.id_incidencia;


--
-- Name: infracciones; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.infracciones (
    id_infraccion bigint NOT NULL,
    id_usuario integer NOT NULL,
    tipo character varying(40) NOT NULL,
    id_solicitud bigint,
    id_conversacion bigint,
    detalle jsonb,
    nivel_resultante smallint,
    fecha timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT infracciones_nivel_resultante_check CHECK (((nivel_resultante >= 1) AND (nivel_resultante <= 4)))
);


--
-- Name: infracciones_id_infraccion_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.infracciones_id_infraccion_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: infracciones_id_infraccion_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.infracciones_id_infraccion_seq OWNED BY public.infracciones.id_infraccion;


--
-- Name: intentos_asignacion; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.intentos_asignacion (
    id_solicitud bigint NOT NULL,
    id_tecnico integer NOT NULL,
    distancia_km numeric(8,1),
    resultado character varying(12) DEFAULT 'PROPUESTA'::character varying NOT NULL,
    fecha timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT intentos_asignacion_resultado_check CHECK (((resultado)::text = ANY ((ARRAY['PROPUESTA'::character varying, 'VENCIDA'::character varying, 'DESCARTADA'::character varying])::text[])))
);


--
-- Name: mensajes_chat; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.mensajes_chat (
    id bigint NOT NULL,
    id_solicitud bigint NOT NULL,
    id_emisor integer NOT NULL,
    mensaje text,
    fecha_envio timestamp with time zone DEFAULT now() NOT NULL,
    id_archivo bigint
);


--
-- Name: mensajes_chat_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.mensajes_chat_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: mensajes_chat_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.mensajes_chat_id_seq OWNED BY public.mensajes_chat.id;


--
-- Name: mensajes_directos; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.mensajes_directos (
    id bigint NOT NULL,
    id_conversacion bigint NOT NULL,
    id_emisor integer NOT NULL,
    mensaje text,
    id_archivo bigint,
    fecha_envio timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT mensajes_directos_contenido_ck CHECK (((mensaje IS NOT NULL) OR (id_archivo IS NOT NULL)))
);


--
-- Name: mensajes_directos_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.mensajes_directos_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: mensajes_directos_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.mensajes_directos_id_seq OWNED BY public.mensajes_directos.id;


--
-- Name: metodos_pago; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.metodos_pago (
    id_metodo integer NOT NULL,
    id_usuario integer,
    titular character varying(100),
    ultimos_4 character varying(4),
    expiracion character varying(10),
    token text,
    marca character varying(20),
    predeterminada boolean DEFAULT false NOT NULL,
    fecha_creacion timestamp with time zone DEFAULT now() NOT NULL,
    proveedor character varying(10),
    cliente_externo character varying(40)
);


--
-- Name: metodos_pago_id_metodo_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.metodos_pago_id_metodo_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: metodos_pago_id_metodo_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.metodos_pago_id_metodo_seq OWNED BY public.metodos_pago.id_metodo;


--
-- Name: pagos; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.pagos (
    id_pago bigint NOT NULL,
    id_solicitud bigint NOT NULL,
    id_cliente integer NOT NULL,
    id_metodo integer,
    monto numeric(19,4) NOT NULL,
    moneda character varying(3) DEFAULT 'MXN'::character varying NOT NULL,
    estado character varying(12) NOT NULL,
    modo character varying(10) NOT NULL,
    referencia character varying(80),
    desglose jsonb DEFAULT '{}'::jsonb NOT NULL,
    fecha timestamp with time zone DEFAULT now() NOT NULL,
    monto_reembolsado numeric(19,4) DEFAULT 0 NOT NULL,
    CONSTRAINT pagos_estado_check CHECK (((estado)::text = ANY ((ARRAY['PAGADO'::character varying, 'FALLIDO'::character varying, 'REEMBOLSADO'::character varying])::text[]))),
    CONSTRAINT pagos_modo_check CHECK (((modo)::text = ANY ((ARRAY['CONEKTA'::character varying, 'SANDBOX'::character varying, 'STRIPE'::character varying])::text[])))
);


--
-- Name: pagos_id_pago_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.pagos_id_pago_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: pagos_id_pago_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.pagos_id_pago_seq OWNED BY public.pagos.id_pago;


--
-- Name: permiso; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.permiso (
    id_permiso integer NOT NULL,
    clave_permiso character varying(50) NOT NULL,
    descripcion text
);


--
-- Name: permiso_id_permiso_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.permiso_id_permiso_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: permiso_id_permiso_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.permiso_id_permiso_seq OWNED BY public.permiso.id_permiso;


--
-- Name: portafolio_tecnico; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.portafolio_tecnico (
    id_item bigint NOT NULL,
    id_usuario integer NOT NULL,
    id_archivo bigint NOT NULL,
    titulo character varying(120) NOT NULL,
    descripcion text,
    fecha_creacion timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: portafolio_tecnico_id_item_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.portafolio_tecnico_id_item_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: portafolio_tecnico_id_item_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.portafolio_tecnico_id_item_seq OWNED BY public.portafolio_tecnico.id_item;


--
-- Name: precios_tecnico; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.precios_tecnico (
    id_usuario integer NOT NULL,
    id_servicio integer NOT NULL,
    precio numeric(10,2) NOT NULL,
    fecha_actualizacion timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT precios_tecnico_precio_check CHECK ((precio > (0)::numeric))
);


--
-- Name: reprogramaciones; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.reprogramaciones (
    id_reprogramacion bigint NOT NULL,
    id_solicitud bigint NOT NULL,
    propuesta_por integer NOT NULL,
    fecha date NOT NULL,
    hora time without time zone NOT NULL,
    motivo text,
    estado character varying(10) DEFAULT 'PENDIENTE'::character varying NOT NULL,
    id_anterior bigint,
    fecha_creacion timestamp with time zone DEFAULT now() NOT NULL,
    fecha_respuesta timestamp with time zone,
    CONSTRAINT reprogramaciones_estado_check CHECK (((estado)::text = ANY ((ARRAY['PENDIENTE'::character varying, 'ACEPTADA'::character varying, 'RECHAZADA'::character varying, 'CANCELADA'::character varying])::text[])))
);


--
-- Name: reprogramaciones_id_reprogramacion_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.reprogramaciones_id_reprogramacion_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: reprogramaciones_id_reprogramacion_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.reprogramaciones_id_reprogramacion_seq OWNED BY public.reprogramaciones.id_reprogramacion;


--
-- Name: retos_2fa; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.retos_2fa (
    id_reto uuid DEFAULT gen_random_uuid() NOT NULL,
    id_usuario integer NOT NULL,
    intentos smallint DEFAULT 0 NOT NULL,
    usado boolean DEFAULT false NOT NULL,
    expira timestamp with time zone DEFAULT (now() + '00:03:00'::interval) NOT NULL,
    fecha_creacion timestamp with time zone DEFAULT now() NOT NULL,
    codigo_hash text
);


--
-- Name: rol; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.rol (
    id_rol integer NOT NULL,
    nombre_rol character varying(50) NOT NULL
);


--
-- Name: rol_id_rol_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.rol_id_rol_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: rol_id_rol_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.rol_id_rol_seq OWNED BY public.rol.id_rol;


--
-- Name: rol_permiso; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.rol_permiso (
    id_rol_permiso integer NOT NULL,
    id_rol integer,
    id_permiso integer
);


--
-- Name: rol_permiso_id_rol_permiso_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.rol_permiso_id_rol_permiso_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: rol_permiso_id_rol_permiso_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.rol_permiso_id_rol_permiso_seq OWNED BY public.rol_permiso.id_rol_permiso;


--
-- Name: roles; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.roles (
    id_rol smallint NOT NULL,
    nombre character varying(50) NOT NULL,
    descripcion character varying(255)
);


--
-- Name: sanciones; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.sanciones (
    id_sancion bigint NOT NULL,
    id_usuario integer NOT NULL,
    nivel smallint NOT NULL,
    motivo text NOT NULL,
    inicio timestamp with time zone DEFAULT now() NOT NULL,
    fin timestamp with time zone,
    aplicada_por character varying(10) DEFAULT 'SISTEMA'::character varying NOT NULL,
    id_admin integer,
    id_infraccion bigint,
    levantada boolean DEFAULT false NOT NULL,
    fecha_levantada timestamp with time zone,
    CONSTRAINT sanciones_aplicada_por_check CHECK (((aplicada_por)::text = ANY ((ARRAY['SISTEMA'::character varying, 'ADMIN'::character varying])::text[]))),
    CONSTRAINT sanciones_nivel_check CHECK (((nivel >= 1) AND (nivel <= 4)))
);


--
-- Name: sanciones_id_sancion_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.sanciones_id_sancion_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: sanciones_id_sancion_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.sanciones_id_sancion_seq OWNED BY public.sanciones.id_sancion;


--
-- Name: schema_migraciones; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.schema_migraciones (
    id character varying(80) NOT NULL,
    aplicada timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: servicios_catalogo; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.servicios_catalogo (
    id_servicio integer NOT NULL,
    categoria character varying(30) NOT NULL,
    nombre character varying(80) NOT NULL,
    descripcion character varying(200),
    precio_min numeric(10,2) NOT NULL,
    precio_max numeric(10,2) NOT NULL,
    precio_sugerido numeric(10,2) NOT NULL,
    es_diagnostico boolean DEFAULT false NOT NULL,
    activo boolean DEFAULT true NOT NULL,
    orden smallint DEFAULT 100 NOT NULL,
    fecha_actualizacion timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT servicios_catalogo_precio_min_check CHECK ((precio_min > (0)::numeric)),
    CONSTRAINT servicios_rango_ck CHECK (((precio_min <= precio_sugerido) AND (precio_sugerido <= precio_max)))
);


--
-- Name: servicios_catalogo_id_servicio_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.servicios_catalogo_id_servicio_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: servicios_catalogo_id_servicio_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.servicios_catalogo_id_servicio_seq OWNED BY public.servicios_catalogo.id_servicio;


--
-- Name: sesiones_activas; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.sesiones_activas (
    id_sesion uuid DEFAULT gen_random_uuid() NOT NULL,
    id_usuario integer,
    dispositivo character varying(255),
    fecha_creacion timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    estado character varying(20) DEFAULT 'activa'::character varying,
    id_rol integer,
    ultima_actividad timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: solicitud_imagenes; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.solicitud_imagenes (
    id_imagen bigint NOT NULL,
    id_solicitud bigint NOT NULL,
    nombre character varying(255) NOT NULL,
    tipo_mime character varying(100) NOT NULL,
    contenido bytea NOT NULL,
    fecha_creacion timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: solicitud_imagenes_id_imagen_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.solicitud_imagenes_id_imagen_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: solicitud_imagenes_id_imagen_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.solicitud_imagenes_id_imagen_seq OWNED BY public.solicitud_imagenes.id_imagen;


--
-- Name: solicitudes_descartadas; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.solicitudes_descartadas (
    id_solicitud bigint NOT NULL,
    id_tecnico integer NOT NULL,
    fecha timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: solicitudes_servicio; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.solicitudes_servicio (
    id_solicitud bigint NOT NULL,
    folio character varying(24) NOT NULL,
    id_usuario integer NOT NULL,
    id_tecnico integer,
    categoria character varying(30),
    descripcion text NOT NULL,
    direccion text NOT NULL,
    fecha_preferida date,
    hora_preferida time without time zone,
    estado character varying(20) DEFAULT 'PENDIENTE'::character varying NOT NULL,
    fecha_creacion timestamp with time zone DEFAULT now() NOT NULL,
    calificacion smallint,
    comentario_calificacion text,
    estado_pago character varying(20) DEFAULT 'PENDIENTE'::character varying,
    calificacion_cliente integer,
    comentario_cliente text,
    evidencia_foto text,
    monto_cotizacion numeric(19,4),
    detalles_cotizacion text,
    latitud numeric(10,7),
    longitud numeric(10,7),
    id_tecnico_propuesto integer,
    propuesto_hasta timestamp with time zone,
    fecha_asignacion timestamp with time zone,
    fecha_llegada timestamp with time zone,
    fecha_finalizacion timestamp with time zone,
    garantia_hasta date,
    motivo_cancelacion text,
    cancelado_por character varying(10),
    monto_total numeric(19,4),
    estado_previo character varying(20),
    alerta_sos boolean DEFAULT false NOT NULL,
    latitud_sos numeric(10,7),
    longitud_sos numeric(10,7),
    fecha_sos timestamp with time zone,
    referencias text,
    direccion_liberada boolean DEFAULT false NOT NULL,
    modo_asignacion character varying(12) DEFAULT 'MANUAL'::character varying NOT NULL,
    precio_base numeric(10,2),
    cargo_cancelacion numeric(10,2),
    id_servicio integer,
    CONSTRAINT solicitudes_estado_ck CHECK (((estado)::text = ANY ((ARRAY['PENDIENTE'::character varying, 'ASIGNADA'::character varying, 'EN_CAMINO'::character varying, 'EN_SITIO'::character varying, 'ESPERANDO_APROBACION'::character varying, 'EN_PROCESO'::character varying, 'POR_CONFIRMAR'::character varying, 'FINALIZADA'::character varying, 'SUSPENDIDA'::character varying, 'CANCELADA'::character varying])::text[]))),
    CONSTRAINT solicitudes_modo_asignacion_ck CHECK (((modo_asignacion)::text = ANY ((ARRAY['MANUAL'::character varying, 'AUTOMATICA'::character varying])::text[])))
);


--
-- Name: solicitudes_servicio_id_solicitud_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.solicitudes_servicio_id_solicitud_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: solicitudes_servicio_id_solicitud_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.solicitudes_servicio_id_solicitud_seq OWNED BY public.solicitudes_servicio.id_solicitud;


--
-- Name: soporte_mensajes; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.soporte_mensajes (
    id_mensaje bigint NOT NULL,
    id_ticket bigint NOT NULL,
    id_emisor integer,
    es_asesor boolean DEFAULT false NOT NULL,
    mensaje text,
    id_archivo bigint,
    fecha_envio timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: soporte_mensajes_id_mensaje_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.soporte_mensajes_id_mensaje_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: soporte_mensajes_id_mensaje_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.soporte_mensajes_id_mensaje_seq OWNED BY public.soporte_mensajes.id_mensaje;


--
-- Name: soporte_tickets; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.soporte_tickets (
    id_ticket bigint NOT NULL,
    folio character varying(20) NOT NULL,
    id_usuario integer NOT NULL,
    id_solicitud bigint,
    asunto character varying(150) NOT NULL,
    categoria character varying(15) DEFAULT 'OTRO'::character varying NOT NULL,
    prioridad character varying(5) DEFAULT 'MEDIA'::character varying NOT NULL,
    estado character varying(12) DEFAULT 'ABIERTO'::character varying NOT NULL,
    fecha_creacion timestamp with time zone DEFAULT now() NOT NULL,
    fecha_actualizacion timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT soporte_tickets_categoria_check CHECK (((categoria)::text = ANY ((ARRAY['PAGOS'::character varying, 'SERVICIO'::character varying, 'CUENTA'::character varying, 'SEGURIDAD'::character varying, 'OTRO'::character varying])::text[]))),
    CONSTRAINT soporte_tickets_estado_check CHECK (((estado)::text = ANY ((ARRAY['ABIERTO'::character varying, 'EN_ATENCION'::character varying, 'ESCALADO'::character varying, 'CERRADO'::character varying])::text[]))),
    CONSTRAINT soporte_tickets_prioridad_check CHECK (((prioridad)::text = ANY ((ARRAY['BAJA'::character varying, 'MEDIA'::character varying, 'ALTA'::character varying])::text[])))
);


--
-- Name: soporte_tickets_id_ticket_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.soporte_tickets_id_ticket_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: soporte_tickets_id_ticket_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.soporte_tickets_id_ticket_seq OWNED BY public.soporte_tickets.id_ticket;


--
-- Name: tareas_servicio; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.tareas_servicio (
    id_tarea bigint NOT NULL,
    id_solicitud bigint NOT NULL,
    descripcion character varying(200) NOT NULL,
    origen character varying(12) DEFAULT 'TECNICO'::character varying NOT NULL,
    norma character varying(40),
    completada boolean DEFAULT false NOT NULL,
    fecha_completada timestamp with time zone,
    orden smallint DEFAULT 0 NOT NULL,
    CONSTRAINT tareas_servicio_origen_check CHECK (((origen)::text = ANY ((ARRAY['PLANTILLA'::character varying, 'TECNICO'::character varying])::text[])))
);


--
-- Name: tareas_servicio_id_tarea_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.tareas_servicio_id_tarea_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: tareas_servicio_id_tarea_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.tareas_servicio_id_tarea_seq OWNED BY public.tareas_servicio.id_tarea;


--
-- Name: tokens_temporales; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.tokens_temporales (
    id_token integer NOT NULL,
    token character varying(64) NOT NULL,
    tipo_accion character varying(50) NOT NULL,
    fecha_creacion timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    fecha_expiracion timestamp without time zone DEFAULT (CURRENT_TIMESTAMP + '00:15:00'::interval),
    estado_uso character varying(20) DEFAULT 'sin usar'::character varying,
    id_usuario integer NOT NULL,
    canal character varying(10) DEFAULT 'EMAIL'::character varying,
    reset_token uuid,
    fecha_verificacion timestamp with time zone,
    intentos smallint DEFAULT 0 NOT NULL
);


--
-- Name: tokens_temporales_id_token_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.tokens_temporales_id_token_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: tokens_temporales_id_token_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.tokens_temporales_id_token_seq OWNED BY public.tokens_temporales.id_token;


--
-- Name: transacciones; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.transacciones (
    id_transaccion integer NOT NULL,
    id_billetera integer NOT NULL,
    monto numeric(19,4) NOT NULL,
    tipo character varying(20) NOT NULL,
    estado character varying(20) DEFAULT 'COMPLETADO'::character varying,
    fecha timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    folio character varying(24),
    concepto character varying(20) DEFAULT 'SERVICIO'::character varying,
    id_solicitud bigint,
    desglose jsonb,
    clabe_destino character varying(30),
    banco_destino character varying(60),
    motivo_rechazo text,
    fecha_procesado timestamp with time zone,
    CONSTRAINT transacciones_tipo_check CHECK (((tipo)::text = ANY ((ARRAY['INGRESO'::character varying, 'RETIRO'::character varying, 'AJUSTE'::character varying])::text[])))
);


--
-- Name: transacciones_id_transaccion_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.transacciones_id_transaccion_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: transacciones_id_transaccion_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.transacciones_id_transaccion_seq OWNED BY public.transacciones.id_transaccion;


--
-- Name: usuario_direcciones; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.usuario_direcciones (
    id_direccion integer NOT NULL,
    id_usuario integer NOT NULL,
    etiqueta character varying(50) DEFAULT 'Casa'::character varying,
    calle character varying(255) NOT NULL,
    numero_exterior character varying(50),
    numero_interior character varying(50),
    colonia character varying(100),
    codigo_postal character varying(10),
    ciudad character varying(100) DEFAULT 'Puebla'::character varying,
    estado character varying(100) DEFAULT 'Puebla'::character varying,
    pais character varying(50) DEFAULT 'México'::character varying,
    latitud numeric(10,7),
    longitud numeric(10,7),
    es_predeterminada boolean DEFAULT false,
    creado_en timestamp with time zone DEFAULT now()
);


--
-- Name: usuario_direcciones_id_direccion_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.usuario_direcciones_id_direccion_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: usuario_direcciones_id_direccion_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.usuario_direcciones_id_direccion_seq OWNED BY public.usuario_direcciones.id_direccion;


--
-- Name: usuario_metodos_pago; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.usuario_metodos_pago (
    id_metodo integer NOT NULL,
    id_usuario integer NOT NULL,
    titular character varying(150) NOT NULL,
    ultimos_4 character varying(4) NOT NULL,
    marca_tarjeta character varying(30) DEFAULT 'VISA'::character varying,
    expiracion character varying(10) NOT NULL,
    token_pasarela text,
    es_predeterminado boolean DEFAULT false,
    creado_en timestamp with time zone DEFAULT now()
);


--
-- Name: usuario_metodos_pago_id_metodo_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.usuario_metodos_pago_id_metodo_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: usuario_metodos_pago_id_metodo_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.usuario_metodos_pago_id_metodo_seq OWNED BY public.usuario_metodos_pago.id_metodo;


--
-- Name: usuarios; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.usuarios (
    id_usuario integer NOT NULL,
    nombre character varying(100) NOT NULL,
    apellido character varying(100) NOT NULL,
    correo character varying(150) NOT NULL,
    contrasena character varying(255) NOT NULL,
    fecha_registro timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    estado_cuenta character varying(20) DEFAULT 'Activo'::character varying,
    fecha_nacimiento date,
    telefono character varying(15),
    url_ine_front text,
    url_ine_rev text,
    fecha_actualizacion_contrasena timestamp without time zone,
    "2FA_Activo" boolean DEFAULT false,
    "2FA_Sem" character varying(255),
    id_rol integer,
    version_sesion integer DEFAULT 1,
    biometria_estado character varying(30) DEFAULT 'pendiente'::character varying NOT NULL,
    fecha_actualizacion timestamp with time zone DEFAULT now() NOT NULL,
    referencia_facial bytea,
    estado character varying(30) DEFAULT 'pendiente'::character varying,
    identidad_verificada boolean DEFAULT false,
    verificado_sep boolean DEFAULT false,
    ine_frente text,
    ine_reverso text,
    foto_rostro text,
    latitud numeric(10,7),
    longitud numeric(10,7),
    ultima_conexion timestamp with time zone DEFAULT now(),
    foto_perfil text,
    push_token text,
    disponible boolean DEFAULT false NOT NULL,
    ultimo_latido timestamp with time zone,
    preferencias jsonb DEFAULT '{}'::jsonb NOT NULL,
    totp_secreto text,
    totp_pendiente text,
    foto_archivo bigint,
    anonimizado boolean DEFAULT false NOT NULL,
    consentimiento_privacidad timestamp with time zone,
    bio text,
    motivo_rechazo text,
    fecha_revision timestamp with time zone,
    estado_cedula character varying(20),
    folio_profesional character varying(20),
    suspendido_hasta timestamp with time zone,
    prioridad_baja_hasta timestamp with time zone,
    baneado boolean DEFAULT false NOT NULL,
    stripe_customer_id character varying(40),
    debe_cambiar_contrasena boolean DEFAULT false NOT NULL,
    contrasena_temporal_expira timestamp with time zone
);


--
-- Name: usuarios_id_usuario_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.usuarios_id_usuario_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: usuarios_id_usuario_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.usuarios_id_usuario_seq OWNED BY public.usuarios.id_usuario;


--
-- Name: verificaciones_biometricas; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.verificaciones_biometricas (
    id_verificacion uuid DEFAULT gen_random_uuid() NOT NULL,
    id_usuario integer NOT NULL,
    desafio character varying(128) NOT NULL,
    proveedor character varying(40) DEFAULT 'opencv'::character varying NOT NULL,
    estado character varying(30) DEFAULT 'solicitada'::character varying NOT NULL,
    resultado jsonb,
    fecha_creacion timestamp with time zone DEFAULT now() NOT NULL,
    fecha_expiracion timestamp with time zone DEFAULT (now() + '00:10:00'::interval) NOT NULL,
    fecha_resolucion timestamp with time zone,
    CONSTRAINT verificaciones_estado_ck CHECK (((estado)::text = ANY ((ARRAY['solicitada'::character varying, 'procesando'::character varying, 'APROBADO'::character varying, 'RECHAZADO'::character varying, 'expirada'::character varying])::text[])))
);


--
-- Name: verificaciones_ine; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.verificaciones_ine (
    id_verificacion_ine integer NOT NULL,
    id_usuario integer NOT NULL,
    lado character varying(10) NOT NULL,
    curp character varying(18),
    comprobaciones jsonb NOT NULL,
    hash_imagen character(64) NOT NULL,
    proveedor character varying(30) DEFAULT 'propio'::character varying NOT NULL,
    fecha timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT verificaciones_ine_lado_check CHECK (((lado)::text = ANY ((ARRAY['frente'::character varying, 'reverso'::character varying])::text[])))
);


--
-- Name: verificaciones_ine_id_verificacion_ine_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.verificaciones_ine_id_verificacion_ine_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: verificaciones_ine_id_verificacion_ine_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.verificaciones_ine_id_verificacion_ine_seq OWNED BY public.verificaciones_ine.id_verificacion_ine;


--
-- Name: archivos id_archivo; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.archivos ALTER COLUMN id_archivo SET DEFAULT nextval('public.archivos_id_archivo_seq'::regclass);


--
-- Name: auditoria id_auditoria; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.auditoria ALTER COLUMN id_auditoria SET DEFAULT nextval('public.auditoria_id_auditoria_seq'::regclass);


--
-- Name: billetera_tecnico id_billetera; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.billetera_tecnico ALTER COLUMN id_billetera SET DEFAULT nextval('public.billetera_tecnico_id_billetera_seq'::regclass);


--
-- Name: calificaciones_servicio id_calificacion; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.calificaciones_servicio ALTER COLUMN id_calificacion SET DEFAULT nextval('public.calificaciones_servicio_id_calificacion_seq'::regclass);


--
-- Name: categorias_servicio id_categoria; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.categorias_servicio ALTER COLUMN id_categoria SET DEFAULT nextval('public.categorias_servicio_id_categoria_seq'::regclass);


--
-- Name: comunicados_admin id_comunicado; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.comunicados_admin ALTER COLUMN id_comunicado SET DEFAULT nextval('public.comunicados_admin_id_comunicado_seq'::regclass);


--
-- Name: conceptos_cotizacion id_concepto; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.conceptos_cotizacion ALTER COLUMN id_concepto SET DEFAULT nextval('public.conceptos_cotizacion_id_concepto_seq'::regclass);


--
-- Name: conversaciones_directas id_conversacion; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.conversaciones_directas ALTER COLUMN id_conversacion SET DEFAULT nextval('public.conversaciones_directas_id_conversacion_seq'::regclass);


--
-- Name: cotizaciones_servicio id_cotizacion; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.cotizaciones_servicio ALTER COLUMN id_cotizacion SET DEFAULT nextval('public.cotizaciones_servicio_id_cotizacion_seq'::regclass);


--
-- Name: custodias id_custodia; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.custodias ALTER COLUMN id_custodia SET DEFAULT nextval('public.custodias_id_custodia_seq'::regclass);


--
-- Name: direcciones id_direccion; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.direcciones ALTER COLUMN id_direccion SET DEFAULT nextval('public.direcciones_id_direccion_seq'::regclass);


--
-- Name: documentos_usuario id_documento; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.documentos_usuario ALTER COLUMN id_documento SET DEFAULT nextval('public.documentos_usuario_id_documento_seq'::regclass);


--
-- Name: especialidades_tecnico id_especialidad; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.especialidades_tecnico ALTER COLUMN id_especialidad SET DEFAULT nextval('public.especialidades_tecnico_id_especialidad_seq'::regclass);


--
-- Name: evidencias_servicio id_evidencia; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.evidencias_servicio ALTER COLUMN id_evidencia SET DEFAULT nextval('public.evidencias_servicio_id_evidencia_seq'::regclass);


--
-- Name: incidencias id_incidencia; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.incidencias ALTER COLUMN id_incidencia SET DEFAULT nextval('public.incidencias_id_incidencia_seq'::regclass);


--
-- Name: infracciones id_infraccion; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.infracciones ALTER COLUMN id_infraccion SET DEFAULT nextval('public.infracciones_id_infraccion_seq'::regclass);


--
-- Name: mensajes_chat id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.mensajes_chat ALTER COLUMN id SET DEFAULT nextval('public.mensajes_chat_id_seq'::regclass);


--
-- Name: mensajes_directos id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.mensajes_directos ALTER COLUMN id SET DEFAULT nextval('public.mensajes_directos_id_seq'::regclass);


--
-- Name: metodos_pago id_metodo; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.metodos_pago ALTER COLUMN id_metodo SET DEFAULT nextval('public.metodos_pago_id_metodo_seq'::regclass);


--
-- Name: pagos id_pago; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.pagos ALTER COLUMN id_pago SET DEFAULT nextval('public.pagos_id_pago_seq'::regclass);


--
-- Name: permiso id_permiso; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.permiso ALTER COLUMN id_permiso SET DEFAULT nextval('public.permiso_id_permiso_seq'::regclass);


--
-- Name: portafolio_tecnico id_item; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.portafolio_tecnico ALTER COLUMN id_item SET DEFAULT nextval('public.portafolio_tecnico_id_item_seq'::regclass);


--
-- Name: reprogramaciones id_reprogramacion; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.reprogramaciones ALTER COLUMN id_reprogramacion SET DEFAULT nextval('public.reprogramaciones_id_reprogramacion_seq'::regclass);


--
-- Name: rol id_rol; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.rol ALTER COLUMN id_rol SET DEFAULT nextval('public.rol_id_rol_seq'::regclass);


--
-- Name: rol_permiso id_rol_permiso; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.rol_permiso ALTER COLUMN id_rol_permiso SET DEFAULT nextval('public.rol_permiso_id_rol_permiso_seq'::regclass);


--
-- Name: sanciones id_sancion; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.sanciones ALTER COLUMN id_sancion SET DEFAULT nextval('public.sanciones_id_sancion_seq'::regclass);


--
-- Name: servicios_catalogo id_servicio; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.servicios_catalogo ALTER COLUMN id_servicio SET DEFAULT nextval('public.servicios_catalogo_id_servicio_seq'::regclass);


--
-- Name: solicitud_imagenes id_imagen; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.solicitud_imagenes ALTER COLUMN id_imagen SET DEFAULT nextval('public.solicitud_imagenes_id_imagen_seq'::regclass);


--
-- Name: solicitudes_servicio id_solicitud; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.solicitudes_servicio ALTER COLUMN id_solicitud SET DEFAULT nextval('public.solicitudes_servicio_id_solicitud_seq'::regclass);


--
-- Name: soporte_mensajes id_mensaje; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.soporte_mensajes ALTER COLUMN id_mensaje SET DEFAULT nextval('public.soporte_mensajes_id_mensaje_seq'::regclass);


--
-- Name: soporte_tickets id_ticket; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.soporte_tickets ALTER COLUMN id_ticket SET DEFAULT nextval('public.soporte_tickets_id_ticket_seq'::regclass);


--
-- Name: tareas_servicio id_tarea; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tareas_servicio ALTER COLUMN id_tarea SET DEFAULT nextval('public.tareas_servicio_id_tarea_seq'::regclass);


--
-- Name: tokens_temporales id_token; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tokens_temporales ALTER COLUMN id_token SET DEFAULT nextval('public.tokens_temporales_id_token_seq'::regclass);


--
-- Name: transacciones id_transaccion; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.transacciones ALTER COLUMN id_transaccion SET DEFAULT nextval('public.transacciones_id_transaccion_seq'::regclass);


--
-- Name: usuario_direcciones id_direccion; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.usuario_direcciones ALTER COLUMN id_direccion SET DEFAULT nextval('public.usuario_direcciones_id_direccion_seq'::regclass);


--
-- Name: usuario_metodos_pago id_metodo; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.usuario_metodos_pago ALTER COLUMN id_metodo SET DEFAULT nextval('public.usuario_metodos_pago_id_metodo_seq'::regclass);


--
-- Name: usuarios id_usuario; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.usuarios ALTER COLUMN id_usuario SET DEFAULT nextval('public.usuarios_id_usuario_seq'::regclass);


--
-- Name: verificaciones_ine id_verificacion_ine; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.verificaciones_ine ALTER COLUMN id_verificacion_ine SET DEFAULT nextval('public.verificaciones_ine_id_verificacion_ine_seq'::regclass);


--
-- Data for Name: aceptaciones_chat; Type: TABLE DATA; Schema: public; Owner: -
--



--
-- Data for Name: archivos; Type: TABLE DATA; Schema: public; Owner: -
--



--
-- Data for Name: auditoria; Type: TABLE DATA; Schema: public; Owner: -
--



--
-- Data for Name: billetera_tecnico; Type: TABLE DATA; Schema: public; Owner: -
--



--
-- Data for Name: calificaciones_servicio; Type: TABLE DATA; Schema: public; Owner: -
--



--
-- Data for Name: categorias_servicio; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.categorias_servicio VALUES (7, 'COMPUTO', 'Cómputo y redes', 'Soporte, hardware, redes domésticas y equipo de oficina', 'monitor', 250.00, 1, 150.00, 600.00);
INSERT INTO public.categorias_servicio VALUES (2, 'ELECTRICIDAD', 'Electricidad', 'Instalaciones, contactos, luminarias y fallas eléctricas (NOM-001-SEDE)', 'zap', 300.00, 2, 200.00, 800.00);
INSERT INTO public.categorias_servicio VALUES (1, 'PLOMERIA', 'Plomería', 'Fugas, tuberías, sanitarios, calentadores e instalaciones de gas', 'droplet', 300.00, 3, 200.00, 800.00);
INSERT INTO public.categorias_servicio VALUES (3, 'CERRAJERIA', 'Cerrajería', 'Apertura, cambio de chapas y duplicados', 'key', 300.00, 6, 200.00, 800.00);
INSERT INTO public.categorias_servicio VALUES (4, 'LINEA_BLANCA', 'Línea blanca', 'Refrigeradores, lavadoras, secadoras y estufas', 'box', 400.00, 5, 250.00, 1000.00);
INSERT INTO public.categorias_servicio VALUES (5, 'CLIMATIZACION', 'Climatización', 'Instalación y mantenimiento de aire acondicionado', 'wind', 450.00, 4, 300.00, 1200.00);
INSERT INTO public.categorias_servicio VALUES (6, 'PINTURA', 'Pintura e impermeabilización', 'Pintura interior, exterior e impermeabilizado', 'edit-3', 500.00, 7, 300.00, 1500.00);
INSERT INTO public.categorias_servicio VALUES (14, 'MECANICA', 'Mecánica automotriz', 'Diagnóstico, afinación y reparaciones a domicilio', 'truck', 400.00, 8, 250.00, 1200.00);


--
-- Data for Name: comunicados_admin; Type: TABLE DATA; Schema: public; Owner: -
--



--
-- Data for Name: conceptos_cotizacion; Type: TABLE DATA; Schema: public; Owner: -
--



--
-- Data for Name: configuracion_plataforma; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.configuracion_plataforma VALUES (1, 10.00, 100.00, 25, 10, 'Media', false, 'El sistema se encuentra en mantenimiento programado.', '2026-11-19 08:01:46.268416', 100.00);


--
-- Data for Name: conversaciones_directas; Type: TABLE DATA; Schema: public; Owner: -
--



--
-- Data for Name: cotizaciones_servicio; Type: TABLE DATA; Schema: public; Owner: -
--



--
-- Data for Name: custodias; Type: TABLE DATA; Schema: public; Owner: -
--



--
-- Data for Name: direcciones; Type: TABLE DATA; Schema: public; Owner: -
--



--
-- Data for Name: documentos_usuario; Type: TABLE DATA; Schema: public; Owner: -
--



--
-- Data for Name: especialidades_tecnico; Type: TABLE DATA; Schema: public; Owner: -
--



--
-- Data for Name: estados_cuenta; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.estados_cuenta VALUES ('Activo', 'Cuenta verificada y activa');
INSERT INTO public.estados_cuenta VALUES ('Pendiente', 'Pendiente de confirmación o verificación');
INSERT INTO public.estados_cuenta VALUES ('Suspendido', 'Cuenta temporal o definitivamente inactiva');


--
-- Data for Name: estados_pago; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.estados_pago VALUES ('PENDIENTE', 'Pago no procesado o en espera');
INSERT INTO public.estados_pago VALUES ('PAGADO', 'Pago acreditado satisfactoriamente');
INSERT INTO public.estados_pago VALUES ('REEMBOLSADO', 'Monto reintegrado al cliente');
INSERT INTO public.estados_pago VALUES ('FALLIDO', 'Intento de cobro denegado');
INSERT INTO public.estados_pago VALUES ('NO_APLICA', 'Servicio cancelado sin cargo');
INSERT INTO public.estados_pago VALUES ('PROCESANDO', 'Cobro enviado a la pasarela, pendiente de registrar');
INSERT INTO public.estados_pago VALUES ('EN_CUSTODIA', 'Pagado por el cliente y retenido por Click & Serve hasta confirmar el trabajo');
INSERT INTO public.estados_pago VALUES ('REEMBOLSO_PENDIENTE', 'Hay un cargo en custodia por devolver al cliente');


--
-- Data for Name: estados_solicitud; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.estados_solicitud VALUES ('PENDIENTE', 'Buscando técnico', 'La solicitud espera a que un técnico la acepte', 1);
INSERT INTO public.estados_solicitud VALUES ('ASIGNADA', 'Técnico asignado', 'Un técnico aceptó la solicitud', 2);
INSERT INTO public.estados_solicitud VALUES ('EN_CAMINO', 'Técnico en camino', 'El técnico se dirige al domicilio', 3);
INSERT INTO public.estados_solicitud VALUES ('EN_SITIO', 'Técnico en sitio', 'El técnico llegó al domicilio', 4);
INSERT INTO public.estados_solicitud VALUES ('ESPERANDO_APROBACION', 'Cotización enviada', 'El cliente debe aprobar la cotización', 5);
INSERT INTO public.estados_solicitud VALUES ('EN_PROCESO', 'Trabajo en proceso', 'El técnico realiza el trabajo', 6);
INSERT INTO public.estados_solicitud VALUES ('POR_CONFIRMAR', 'Por confirmar', 'El técnico terminó; el cliente confirma y paga', 7);
INSERT INTO public.estados_solicitud VALUES ('FINALIZADA', 'Servicio finalizado', 'Servicio confirmado y pagado', 8);
INSERT INTO public.estados_solicitud VALUES ('SUSPENDIDA', 'Orden suspendida', 'Orden detenida por una incidencia', 90);
INSERT INTO public.estados_solicitud VALUES ('CANCELADA', 'Cancelada', 'Servicio cancelado', 99);


--
-- Data for Name: evidencias_servicio; Type: TABLE DATA; Schema: public; Owner: -
--



--
-- Data for Name: idempotencia; Type: TABLE DATA; Schema: public; Owner: -
--



--
-- Data for Name: incidencias; Type: TABLE DATA; Schema: public; Owner: -
--



--
-- Data for Name: infracciones; Type: TABLE DATA; Schema: public; Owner: -
--



--
-- Data for Name: intentos_asignacion; Type: TABLE DATA; Schema: public; Owner: -
--



--
-- Data for Name: mensajes_chat; Type: TABLE DATA; Schema: public; Owner: -
--



--
-- Data for Name: mensajes_directos; Type: TABLE DATA; Schema: public; Owner: -
--



--
-- Data for Name: metodos_pago; Type: TABLE DATA; Schema: public; Owner: -
--



--
-- Data for Name: pagos; Type: TABLE DATA; Schema: public; Owner: -
--



--
-- Data for Name: permiso; Type: TABLE DATA; Schema: public; Owner: -
--



--
-- Data for Name: portafolio_tecnico; Type: TABLE DATA; Schema: public; Owner: -
--



--
-- Data for Name: precios_tecnico; Type: TABLE DATA; Schema: public; Owner: -
--



--
-- Data for Name: reprogramaciones; Type: TABLE DATA; Schema: public; Owner: -
--



--
-- Data for Name: retos_2fa; Type: TABLE DATA; Schema: public; Owner: -
--



--
-- Data for Name: rol; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.rol VALUES (1, 'CLIENTE');
INSERT INTO public.rol VALUES (2, 'TECNICO');
INSERT INTO public.rol VALUES (3, 'ADMIN');


--
-- Data for Name: rol_permiso; Type: TABLE DATA; Schema: public; Owner: -
--



--
-- Data for Name: roles; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.roles VALUES (1, 'CLIENTE', 'Usuario solicitante de servicios para hogar o negocio');
INSERT INTO public.roles VALUES (2, 'TECNICO', 'Profesional prestador de servicios técnicos especializados');
INSERT INTO public.roles VALUES (3, 'ADMIN', 'Administrador de plataforma y soporte central');


--
-- Data for Name: sanciones; Type: TABLE DATA; Schema: public; Owner: -
--



--
-- Data for Name: schema_migraciones; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.schema_migraciones VALUES ('000_base', '2026-11-19 08:01:45.739386-06');
INSERT INTO public.schema_migraciones VALUES ('001_columnas_runtime', '2026-11-19 08:01:46.017863-06');
INSERT INTO public.schema_migraciones VALUES ('001b_normalizacion_3nf', '2026-11-19 08:01:46.048376-06');
INSERT INTO public.schema_migraciones VALUES ('002_requisitos_moviles', '2026-11-19 08:01:46.124938-06');
INSERT INTO public.schema_migraciones VALUES ('003_cobro_en_proceso', '2026-11-19 08:01:46.257155-06');
INSERT INTO public.schema_migraciones VALUES ('004_verificaciones_ine', '2026-11-19 08:01:46.259469-06');
INSERT INTO public.schema_migraciones VALUES ('005_panel_admin', '2026-11-19 08:01:46.268416-06');
INSERT INTO public.schema_migraciones VALUES ('006_liquidacion_conflictos', '2026-11-19 08:01:46.278939-06');
INSERT INTO public.schema_migraciones VALUES ('007_tablas_heredadas', '2026-11-19 08:01:46.292854-06');
INSERT INTO public.schema_migraciones VALUES ('008_codigos_con_hash', '2026-11-19 08:01:46.312246-06');
INSERT INTO public.schema_migraciones VALUES ('009_reconciliar_esquema_heredado', '2026-11-19 08:01:46.316942-06');
INSERT INTO public.schema_migraciones VALUES ('007_cedula_sep', '2026-11-19 08:01:46.334399-06');
INSERT INTO public.schema_migraciones VALUES ('008_chat_directo', '2026-11-19 08:01:46.337899-06');
INSERT INTO public.schema_migraciones VALUES ('009_chat_seguro', '2026-11-19 08:01:46.350989-06');
INSERT INTO public.schema_migraciones VALUES ('010_pago_custodia', '2026-11-19 08:01:46.356937-06');
INSERT INTO public.schema_migraciones VALUES ('011_asignacion_proximidad', '2026-11-19 08:01:46.36975-06');
INSERT INTO public.schema_migraciones VALUES ('012_sanciones', '2026-11-19 08:01:46.380161-06');
INSERT INTO public.schema_migraciones VALUES ('013_precio_base', '2026-11-19 08:01:46.40046-06');
INSERT INTO public.schema_migraciones VALUES ('014_cargo_cancelacion', '2026-11-19 08:01:46.406822-06');
INSERT INTO public.schema_migraciones VALUES ('015_stripe', '2026-11-19 08:01:46.409364-06');
INSERT INTO public.schema_migraciones VALUES ('016_catalogo_servicios', '2026-11-19 08:01:46.415757-06');
INSERT INTO public.schema_migraciones VALUES ('017_motivo_rechazo', '2026-11-19 08:01:46.432271-06');
INSERT INTO public.schema_migraciones VALUES ('010_contrasena_temporal', '2026-11-19 08:01:46.435505-06');
INSERT INTO public.schema_migraciones VALUES ('018_inactividad_sesion', '2026-11-19 08:01:46.438045-06');


--
-- Data for Name: servicios_catalogo; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.servicios_catalogo VALUES (1, 'COMPUTO', 'Eliminación de virus', 'Limpieza de malware y antivirus', 250.00, 600.00, 350.00, false, true, 5, '2026-11-19 08:01:46.415757-06');
INSERT INTO public.servicios_catalogo VALUES (2, 'COMPUTO', 'Configuración de red o WiFi', 'Módem, repetidores y equipos conectados', 300.00, 800.00, 450.00, false, true, 4, '2026-11-19 08:01:46.415757-06');
INSERT INTO public.servicios_catalogo VALUES (3, 'COMPUTO', 'Limpieza y mantenimiento', 'Limpieza interna, pasta térmica y revisión general', 250.00, 600.00, 350.00, false, true, 3, '2026-11-19 08:01:46.415757-06');
INSERT INTO public.servicios_catalogo VALUES (4, 'COMPUTO', 'Formateo e instalación de sistema', 'Respaldo básico, sistema operativo y controladores', 300.00, 700.00, 450.00, false, true, 2, '2026-11-19 08:01:46.415757-06');
INSERT INTO public.servicios_catalogo VALUES (5, 'COMPUTO', 'Visita de diagnóstico', 'Revisión del equipo cuando no sabes qué falla', 250.00, 250.00, 250.00, true, true, 1, '2026-11-19 08:01:46.415757-06');
INSERT INTO public.servicios_catalogo VALUES (6, 'ELECTRICIDAD', 'Instalar centro de carga', 'Centro de carga con pastillas', 800.00, 2500.00, 1400.00, false, true, 5, '2026-11-19 08:01:46.415757-06');
INSERT INTO public.servicios_catalogo VALUES (7, 'ELECTRICIDAD', 'Reparar cortocircuito', 'Localizar y reparar la falla', 350.00, 1200.00, 600.00, false, true, 4, '2026-11-19 08:01:46.415757-06');
INSERT INTO public.servicios_catalogo VALUES (8, 'ELECTRICIDAD', 'Instalación de lámpara', 'Lámpara, plafón o ventilador de techo', 250.00, 700.00, 400.00, false, true, 3, '2026-11-19 08:01:46.415757-06');
INSERT INTO public.servicios_catalogo VALUES (9, 'ELECTRICIDAD', 'Cambio de contacto o apagador', 'Por pieza, material aparte', 200.00, 500.00, 300.00, false, true, 2, '2026-11-19 08:01:46.415757-06');
INSERT INTO public.servicios_catalogo VALUES (10, 'ELECTRICIDAD', 'Visita de diagnóstico', 'Revisión de la instalación cuando no sabes qué falla', 250.00, 250.00, 250.00, true, true, 1, '2026-11-19 08:01:46.415757-06');
INSERT INTO public.servicios_catalogo VALUES (11, 'PLOMERIA', 'Instalar calentador', 'Boiler de paso o de depósito', 800.00, 2000.00, 1200.00, false, true, 5, '2026-11-19 08:01:46.415757-06');
INSERT INTO public.servicios_catalogo VALUES (12, 'PLOMERIA', 'Reparar fuga', 'Fuga visible en tubería o conexión', 250.00, 800.00, 400.00, false, true, 4, '2026-11-19 08:01:46.415757-06');
INSERT INTO public.servicios_catalogo VALUES (13, 'PLOMERIA', 'Cambiar llave o mezcladora', 'Mano de obra; la pieza se cotiza aparte', 250.00, 600.00, 350.00, false, true, 3, '2026-11-19 08:01:46.415757-06');
INSERT INTO public.servicios_catalogo VALUES (14, 'PLOMERIA', 'Destapar drenaje', 'Lavabo, fregadero, regadera o WC', 200.00, 500.00, 300.00, false, true, 2, '2026-11-19 08:01:46.415757-06');
INSERT INTO public.servicios_catalogo VALUES (15, 'PLOMERIA', 'Visita de diagnóstico', 'Revisión cuando no sabes qué falla', 250.00, 250.00, 250.00, true, true, 1, '2026-11-19 08:01:46.415757-06');
INSERT INTO public.servicios_catalogo VALUES (16, 'CERRAJERIA', 'Instalar cerrojo', 'Cerrojo o pasador adicional', 250.00, 700.00, 400.00, false, true, 4, '2026-11-19 08:01:46.415757-06');
INSERT INTO public.servicios_catalogo VALUES (17, 'CERRAJERIA', 'Cambio de chapa', 'Mano de obra; la chapa se cotiza aparte', 300.00, 900.00, 500.00, false, true, 3, '2026-11-19 08:01:46.415757-06');
INSERT INTO public.servicios_catalogo VALUES (18, 'CERRAJERIA', 'Apertura de puerta', 'Puerta de casa, sin daño cuando es posible', 300.00, 800.00, 450.00, false, true, 2, '2026-11-19 08:01:46.415757-06');
INSERT INTO public.servicios_catalogo VALUES (19, 'CERRAJERIA', 'Visita de diagnóstico', 'Revisión de chapa o puerta', 250.00, 250.00, 250.00, true, true, 1, '2026-11-19 08:01:46.415757-06');
INSERT INTO public.servicios_catalogo VALUES (20, 'LINEA_BLANCA', 'Reparar estufa', 'Quemadores, encendido y fugas de gas', 300.00, 900.00, 500.00, false, true, 4, '2026-11-19 08:01:46.415757-06');
INSERT INTO public.servicios_catalogo VALUES (21, 'LINEA_BLANCA', 'Reparar refrigerador', 'Mano de obra; refacciones aparte', 450.00, 1500.00, 800.00, false, true, 3, '2026-11-19 08:01:46.415757-06');
INSERT INTO public.servicios_catalogo VALUES (22, 'LINEA_BLANCA', 'Reparar lavadora', 'Mano de obra; refacciones aparte', 400.00, 1200.00, 700.00, false, true, 2, '2026-11-19 08:01:46.415757-06');
INSERT INTO public.servicios_catalogo VALUES (23, 'LINEA_BLANCA', 'Visita de diagnóstico', 'Revisión del aparato cuando no sabes qué falla', 300.00, 300.00, 300.00, true, true, 1, '2026-11-19 08:01:46.415757-06');
INSERT INTO public.servicios_catalogo VALUES (24, 'CLIMATIZACION', 'Instalación de minisplit', 'Equipo del cliente, instalación estándar', 1500.00, 4000.00, 2500.00, false, true, 4, '2026-11-19 08:01:46.415757-06');
INSERT INTO public.servicios_catalogo VALUES (25, 'CLIMATIZACION', 'Recarga de gas', 'Revisión de fugas y recarga', 600.00, 1500.00, 900.00, false, true, 3, '2026-11-19 08:01:46.415757-06');
INSERT INTO public.servicios_catalogo VALUES (26, 'CLIMATIZACION', 'Mantenimiento de minisplit', 'Limpieza de evaporador y condensador', 450.00, 1000.00, 650.00, false, true, 2, '2026-11-19 08:01:46.415757-06');
INSERT INTO public.servicios_catalogo VALUES (27, 'CLIMATIZACION', 'Visita de diagnóstico', 'Revisión del equipo cuando no sabes qué falla', 300.00, 300.00, 300.00, true, true, 1, '2026-11-19 08:01:46.415757-06');
INSERT INTO public.servicios_catalogo VALUES (28, 'PINTURA', 'Impermeabilizar azotea', 'Hasta 30 m², material aparte', 1500.00, 6000.00, 3000.00, false, true, 4, '2026-11-19 08:01:46.415757-06');
INSERT INTO public.servicios_catalogo VALUES (29, 'PINTURA', 'Pintar habitación', 'Habitación estándar, pintura aparte', 800.00, 2500.00, 1500.00, false, true, 3, '2026-11-19 08:01:46.415757-06');
INSERT INTO public.servicios_catalogo VALUES (30, 'PINTURA', 'Retoques y resanes', 'Resanes y pintura en áreas pequeñas', 300.00, 1000.00, 500.00, false, true, 2, '2026-11-19 08:01:46.415757-06');
INSERT INTO public.servicios_catalogo VALUES (31, 'PINTURA', 'Visita de presupuesto', 'Medición y presupuesto del trabajo', 300.00, 300.00, 300.00, true, true, 1, '2026-11-19 08:01:46.415757-06');
INSERT INTO public.servicios_catalogo VALUES (32, 'MECANICA', 'Cambio de balatas', 'Por eje, balatas aparte', 500.00, 1500.00, 900.00, false, true, 4, '2026-11-19 08:01:46.415757-06');
INSERT INTO public.servicios_catalogo VALUES (33, 'MECANICA', 'Cambio de aceite', 'Mano de obra; aceite y filtro aparte', 400.00, 1000.00, 600.00, false, true, 3, '2026-11-19 08:01:46.415757-06');
INSERT INTO public.servicios_catalogo VALUES (34, 'MECANICA', 'Paso de corriente o cambio de batería', 'La batería se cotiza aparte', 250.00, 700.00, 350.00, false, true, 2, '2026-11-19 08:01:46.415757-06');
INSERT INTO public.servicios_catalogo VALUES (35, 'MECANICA', 'Visita de diagnóstico', 'Revisión del vehículo en tu domicilio', 350.00, 350.00, 350.00, true, true, 1, '2026-11-19 08:01:46.415757-06');


--
-- Data for Name: sesiones_activas; Type: TABLE DATA; Schema: public; Owner: -
--



--
-- Data for Name: solicitud_imagenes; Type: TABLE DATA; Schema: public; Owner: -
--



--
-- Data for Name: solicitudes_descartadas; Type: TABLE DATA; Schema: public; Owner: -
--



--
-- Data for Name: solicitudes_servicio; Type: TABLE DATA; Schema: public; Owner: -
--



--
-- Data for Name: soporte_mensajes; Type: TABLE DATA; Schema: public; Owner: -
--



--
-- Data for Name: soporte_tickets; Type: TABLE DATA; Schema: public; Owner: -
--



--
-- Data for Name: tareas_servicio; Type: TABLE DATA; Schema: public; Owner: -
--



--
-- Data for Name: tokens_temporales; Type: TABLE DATA; Schema: public; Owner: -
--



--
-- Data for Name: transacciones; Type: TABLE DATA; Schema: public; Owner: -
--



--
-- Data for Name: usuario_direcciones; Type: TABLE DATA; Schema: public; Owner: -
--



--
-- Data for Name: usuario_metodos_pago; Type: TABLE DATA; Schema: public; Owner: -
--



--
-- Data for Name: usuarios; Type: TABLE DATA; Schema: public; Owner: -
--



--
-- Data for Name: verificaciones_biometricas; Type: TABLE DATA; Schema: public; Owner: -
--



--
-- Data for Name: verificaciones_ine; Type: TABLE DATA; Schema: public; Owner: -
--



--
-- Name: archivos_id_archivo_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.archivos_id_archivo_seq', 1, false);


--
-- Name: auditoria_id_auditoria_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.auditoria_id_auditoria_seq', 1, false);


--
-- Name: billetera_tecnico_id_billetera_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.billetera_tecnico_id_billetera_seq', 1, false);


--
-- Name: calificaciones_servicio_id_calificacion_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.calificaciones_servicio_id_calificacion_seq', 1, false);


--
-- Name: categorias_servicio_id_categoria_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.categorias_servicio_id_categoria_seq', 14, true);


--
-- Name: comunicados_admin_id_comunicado_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.comunicados_admin_id_comunicado_seq', 1, false);


--
-- Name: conceptos_cotizacion_id_concepto_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.conceptos_cotizacion_id_concepto_seq', 1, false);


--
-- Name: conversaciones_directas_id_conversacion_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.conversaciones_directas_id_conversacion_seq', 1, false);


--
-- Name: cotizaciones_servicio_id_cotizacion_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.cotizaciones_servicio_id_cotizacion_seq', 1, false);


--
-- Name: custodias_id_custodia_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.custodias_id_custodia_seq', 1, false);


--
-- Name: direcciones_id_direccion_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.direcciones_id_direccion_seq', 1, false);


--
-- Name: documentos_usuario_id_documento_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.documentos_usuario_id_documento_seq', 1, false);


--
-- Name: especialidades_tecnico_id_especialidad_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.especialidades_tecnico_id_especialidad_seq', 1, false);


--
-- Name: evidencias_servicio_id_evidencia_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.evidencias_servicio_id_evidencia_seq', 1, false);


--
-- Name: incidencias_id_incidencia_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.incidencias_id_incidencia_seq', 1, false);


--
-- Name: infracciones_id_infraccion_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.infracciones_id_infraccion_seq', 1, false);


--
-- Name: mensajes_chat_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.mensajes_chat_id_seq', 1, false);


--
-- Name: mensajes_directos_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.mensajes_directos_id_seq', 1, false);


--
-- Name: metodos_pago_id_metodo_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.metodos_pago_id_metodo_seq', 1, false);


--
-- Name: pagos_id_pago_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.pagos_id_pago_seq', 1, false);


--
-- Name: permiso_id_permiso_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.permiso_id_permiso_seq', 1, false);


--
-- Name: portafolio_tecnico_id_item_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.portafolio_tecnico_id_item_seq', 1, false);


--
-- Name: reprogramaciones_id_reprogramacion_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.reprogramaciones_id_reprogramacion_seq', 1, false);


--
-- Name: rol_id_rol_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.rol_id_rol_seq', 3, true);


--
-- Name: rol_permiso_id_rol_permiso_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.rol_permiso_id_rol_permiso_seq', 1, false);


--
-- Name: sanciones_id_sancion_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.sanciones_id_sancion_seq', 1, false);


--
-- Name: servicios_catalogo_id_servicio_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.servicios_catalogo_id_servicio_seq', 35, true);


--
-- Name: solicitud_imagenes_id_imagen_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.solicitud_imagenes_id_imagen_seq', 1, false);


--
-- Name: solicitudes_servicio_id_solicitud_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.solicitudes_servicio_id_solicitud_seq', 1, false);


--
-- Name: soporte_mensajes_id_mensaje_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.soporte_mensajes_id_mensaje_seq', 1, false);


--
-- Name: soporte_tickets_id_ticket_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.soporte_tickets_id_ticket_seq', 1, false);


--
-- Name: tareas_servicio_id_tarea_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.tareas_servicio_id_tarea_seq', 1, false);


--
-- Name: tokens_temporales_id_token_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.tokens_temporales_id_token_seq', 1, false);


--
-- Name: transacciones_id_transaccion_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.transacciones_id_transaccion_seq', 1, false);


--
-- Name: usuario_direcciones_id_direccion_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.usuario_direcciones_id_direccion_seq', 1, false);


--
-- Name: usuario_metodos_pago_id_metodo_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.usuario_metodos_pago_id_metodo_seq', 1, false);


--
-- Name: usuarios_id_usuario_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.usuarios_id_usuario_seq', 1, false);


--
-- Name: verificaciones_ine_id_verificacion_ine_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.verificaciones_ine_id_verificacion_ine_seq', 1, false);


--
-- Name: aceptaciones_chat aceptaciones_chat_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.aceptaciones_chat
    ADD CONSTRAINT aceptaciones_chat_pkey PRIMARY KEY (id_usuario, tipo_chat, id_chat, version);


--
-- Name: archivos archivos_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.archivos
    ADD CONSTRAINT archivos_pkey PRIMARY KEY (id_archivo);


--
-- Name: auditoria auditoria_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.auditoria
    ADD CONSTRAINT auditoria_pkey PRIMARY KEY (id_auditoria);


--
-- Name: billetera_tecnico billetera_tecnico_id_usuario_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.billetera_tecnico
    ADD CONSTRAINT billetera_tecnico_id_usuario_key UNIQUE (id_usuario);


--
-- Name: billetera_tecnico billetera_tecnico_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.billetera_tecnico
    ADD CONSTRAINT billetera_tecnico_pkey PRIMARY KEY (id_billetera);


--
-- Name: calificaciones_servicio calificaciones_servicio_id_solicitud_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.calificaciones_servicio
    ADD CONSTRAINT calificaciones_servicio_id_solicitud_key UNIQUE (id_solicitud);


--
-- Name: calificaciones_servicio calificaciones_servicio_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.calificaciones_servicio
    ADD CONSTRAINT calificaciones_servicio_pkey PRIMARY KEY (id_calificacion);


--
-- Name: categorias_servicio categorias_servicio_codigo_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.categorias_servicio
    ADD CONSTRAINT categorias_servicio_codigo_key UNIQUE (codigo);


--
-- Name: categorias_servicio categorias_servicio_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.categorias_servicio
    ADD CONSTRAINT categorias_servicio_pkey PRIMARY KEY (id_categoria);


--
-- Name: comunicados_admin comunicados_admin_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.comunicados_admin
    ADD CONSTRAINT comunicados_admin_pkey PRIMARY KEY (id_comunicado);


--
-- Name: conceptos_cotizacion conceptos_cotizacion_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.conceptos_cotizacion
    ADD CONSTRAINT conceptos_cotizacion_pkey PRIMARY KEY (id_concepto);


--
-- Name: configuracion_plataforma configuracion_plataforma_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.configuracion_plataforma
    ADD CONSTRAINT configuracion_plataforma_pkey PRIMARY KEY (id);


--
-- Name: conversaciones_directas conversaciones_directas_par_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.conversaciones_directas
    ADD CONSTRAINT conversaciones_directas_par_key UNIQUE (id_cliente, id_tecnico);


--
-- Name: conversaciones_directas conversaciones_directas_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.conversaciones_directas
    ADD CONSTRAINT conversaciones_directas_pkey PRIMARY KEY (id_conversacion);


--
-- Name: cotizaciones_servicio cotizaciones_servicio_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.cotizaciones_servicio
    ADD CONSTRAINT cotizaciones_servicio_pkey PRIMARY KEY (id_cotizacion);


--
-- Name: custodias custodias_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.custodias
    ADD CONSTRAINT custodias_pkey PRIMARY KEY (id_custodia);


--
-- Name: direcciones direcciones_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.direcciones
    ADD CONSTRAINT direcciones_pkey PRIMARY KEY (id_direccion);


--
-- Name: documentos_usuario documentos_usuario_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.documentos_usuario
    ADD CONSTRAINT documentos_usuario_pkey PRIMARY KEY (id_documento);


--
-- Name: especialidades_tecnico especialidades_tecnico_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.especialidades_tecnico
    ADD CONSTRAINT especialidades_tecnico_pkey PRIMARY KEY (id_especialidad);


--
-- Name: estados_cuenta estados_cuenta_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.estados_cuenta
    ADD CONSTRAINT estados_cuenta_pkey PRIMARY KEY (codigo);


--
-- Name: estados_pago estados_pago_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.estados_pago
    ADD CONSTRAINT estados_pago_pkey PRIMARY KEY (codigo);


--
-- Name: estados_solicitud estados_solicitud_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.estados_solicitud
    ADD CONSTRAINT estados_solicitud_pkey PRIMARY KEY (id_estado);


--
-- Name: evidencias_servicio evidencias_servicio_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.evidencias_servicio
    ADD CONSTRAINT evidencias_servicio_pkey PRIMARY KEY (id_evidencia);


--
-- Name: idempotencia idempotencia_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.idempotencia
    ADD CONSTRAINT idempotencia_pkey PRIMARY KEY (clave, id_usuario);


--
-- Name: incidencias incidencias_folio_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.incidencias
    ADD CONSTRAINT incidencias_folio_key UNIQUE (folio);


--
-- Name: incidencias incidencias_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.incidencias
    ADD CONSTRAINT incidencias_pkey PRIMARY KEY (id_incidencia);


--
-- Name: infracciones infracciones_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.infracciones
    ADD CONSTRAINT infracciones_pkey PRIMARY KEY (id_infraccion);


--
-- Name: intentos_asignacion intentos_asignacion_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.intentos_asignacion
    ADD CONSTRAINT intentos_asignacion_pkey PRIMARY KEY (id_solicitud, id_tecnico);


--
-- Name: mensajes_chat mensajes_chat_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.mensajes_chat
    ADD CONSTRAINT mensajes_chat_pkey PRIMARY KEY (id);


--
-- Name: mensajes_directos mensajes_directos_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.mensajes_directos
    ADD CONSTRAINT mensajes_directos_pkey PRIMARY KEY (id);


--
-- Name: metodos_pago metodos_pago_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.metodos_pago
    ADD CONSTRAINT metodos_pago_pkey PRIMARY KEY (id_metodo);


--
-- Name: pagos pagos_id_solicitud_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.pagos
    ADD CONSTRAINT pagos_id_solicitud_key UNIQUE (id_solicitud);


--
-- Name: pagos pagos_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.pagos
    ADD CONSTRAINT pagos_pkey PRIMARY KEY (id_pago);


--
-- Name: permiso permiso_clave_permiso_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.permiso
    ADD CONSTRAINT permiso_clave_permiso_key UNIQUE (clave_permiso);


--
-- Name: permiso permiso_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.permiso
    ADD CONSTRAINT permiso_pkey PRIMARY KEY (id_permiso);


--
-- Name: portafolio_tecnico portafolio_tecnico_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.portafolio_tecnico
    ADD CONSTRAINT portafolio_tecnico_pkey PRIMARY KEY (id_item);


--
-- Name: precios_tecnico precios_tecnico_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.precios_tecnico
    ADD CONSTRAINT precios_tecnico_pkey PRIMARY KEY (id_usuario, id_servicio);


--
-- Name: reprogramaciones reprogramaciones_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.reprogramaciones
    ADD CONSTRAINT reprogramaciones_pkey PRIMARY KEY (id_reprogramacion);


--
-- Name: retos_2fa retos_2fa_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.retos_2fa
    ADD CONSTRAINT retos_2fa_pkey PRIMARY KEY (id_reto);


--
-- Name: rol_permiso rol_permiso_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.rol_permiso
    ADD CONSTRAINT rol_permiso_pkey PRIMARY KEY (id_rol_permiso);


--
-- Name: rol rol_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.rol
    ADD CONSTRAINT rol_pkey PRIMARY KEY (id_rol);


--
-- Name: roles roles_nombre_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.roles
    ADD CONSTRAINT roles_nombre_key UNIQUE (nombre);


--
-- Name: roles roles_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.roles
    ADD CONSTRAINT roles_pkey PRIMARY KEY (id_rol);


--
-- Name: sanciones sanciones_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.sanciones
    ADD CONSTRAINT sanciones_pkey PRIMARY KEY (id_sancion);


--
-- Name: schema_migraciones schema_migraciones_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.schema_migraciones
    ADD CONSTRAINT schema_migraciones_pkey PRIMARY KEY (id);


--
-- Name: servicios_catalogo servicios_catalogo_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.servicios_catalogo
    ADD CONSTRAINT servicios_catalogo_pkey PRIMARY KEY (id_servicio);


--
-- Name: servicios_catalogo servicios_categoria_nombre_uq; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.servicios_catalogo
    ADD CONSTRAINT servicios_categoria_nombre_uq UNIQUE (categoria, nombre);


--
-- Name: sesiones_activas sesiones_activas_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.sesiones_activas
    ADD CONSTRAINT sesiones_activas_pkey PRIMARY KEY (id_sesion);


--
-- Name: solicitud_imagenes solicitud_imagenes_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.solicitud_imagenes
    ADD CONSTRAINT solicitud_imagenes_pkey PRIMARY KEY (id_imagen);


--
-- Name: solicitudes_descartadas solicitudes_descartadas_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.solicitudes_descartadas
    ADD CONSTRAINT solicitudes_descartadas_pkey PRIMARY KEY (id_solicitud, id_tecnico);


--
-- Name: solicitudes_servicio solicitudes_servicio_folio_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.solicitudes_servicio
    ADD CONSTRAINT solicitudes_servicio_folio_key UNIQUE (folio);


--
-- Name: solicitudes_servicio solicitudes_servicio_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.solicitudes_servicio
    ADD CONSTRAINT solicitudes_servicio_pkey PRIMARY KEY (id_solicitud);


--
-- Name: soporte_mensajes soporte_mensajes_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.soporte_mensajes
    ADD CONSTRAINT soporte_mensajes_pkey PRIMARY KEY (id_mensaje);


--
-- Name: soporte_tickets soporte_tickets_folio_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.soporte_tickets
    ADD CONSTRAINT soporte_tickets_folio_key UNIQUE (folio);


--
-- Name: soporte_tickets soporte_tickets_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.soporte_tickets
    ADD CONSTRAINT soporte_tickets_pkey PRIMARY KEY (id_ticket);


--
-- Name: tareas_servicio tareas_servicio_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tareas_servicio
    ADD CONSTRAINT tareas_servicio_pkey PRIMARY KEY (id_tarea);


--
-- Name: tokens_temporales tokens_temporales_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tokens_temporales
    ADD CONSTRAINT tokens_temporales_pkey PRIMARY KEY (id_token);


--
-- Name: transacciones transacciones_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.transacciones
    ADD CONSTRAINT transacciones_pkey PRIMARY KEY (id_transaccion);


--
-- Name: especialidades_tecnico uq_usuario_especialidad; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.especialidades_tecnico
    ADD CONSTRAINT uq_usuario_especialidad UNIQUE (id_usuario, nombre);


--
-- Name: usuario_direcciones usuario_direcciones_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.usuario_direcciones
    ADD CONSTRAINT usuario_direcciones_pkey PRIMARY KEY (id_direccion);


--
-- Name: usuario_metodos_pago usuario_metodos_pago_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.usuario_metodos_pago
    ADD CONSTRAINT usuario_metodos_pago_pkey PRIMARY KEY (id_metodo);


--
-- Name: usuarios usuarios_correo_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.usuarios
    ADD CONSTRAINT usuarios_correo_key UNIQUE (correo);


--
-- Name: usuarios usuarios_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.usuarios
    ADD CONSTRAINT usuarios_pkey PRIMARY KEY (id_usuario);


--
-- Name: verificaciones_biometricas verificaciones_biometricas_desafio_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.verificaciones_biometricas
    ADD CONSTRAINT verificaciones_biometricas_desafio_key UNIQUE (desafio);


--
-- Name: verificaciones_biometricas verificaciones_biometricas_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.verificaciones_biometricas
    ADD CONSTRAINT verificaciones_biometricas_pkey PRIMARY KEY (id_verificacion);


--
-- Name: verificaciones_ine verificaciones_ine_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.verificaciones_ine
    ADD CONSTRAINT verificaciones_ine_pkey PRIMARY KEY (id_verificacion_ine);


--
-- Name: auditoria_usuario_fecha_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX auditoria_usuario_fecha_idx ON public.auditoria USING btree (id_usuario, fecha DESC);


--
-- Name: comunicados_admin_usuario_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX comunicados_admin_usuario_idx ON public.comunicados_admin USING btree (id_usuario, fecha DESC);


--
-- Name: conceptos_solicitud_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX conceptos_solicitud_idx ON public.conceptos_cotizacion USING btree (id_solicitud);


--
-- Name: custodias_estado_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX custodias_estado_idx ON public.custodias USING btree (estado, fecha_cobro);


--
-- Name: custodias_retenida_unica; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX custodias_retenida_unica ON public.custodias USING btree (id_solicitud) WHERE ((estado)::text = 'RETENIDO'::text);


--
-- Name: idempotencia_creado_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idempotencia_creado_idx ON public.idempotencia USING btree (creado);


--
-- Name: idx_calificaciones_tecnico; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_calificaciones_tecnico ON public.calificaciones_servicio USING btree (id_tecnico);


--
-- Name: idx_cotizaciones_solicitud; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_cotizaciones_solicitud ON public.cotizaciones_servicio USING btree (id_solicitud);


--
-- Name: idx_evidencias_solicitud; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_evidencias_solicitud ON public.evidencias_servicio USING btree (id_solicitud);


--
-- Name: idx_usuario_direcciones_usuario; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_usuario_direcciones_usuario ON public.usuario_direcciones USING btree (id_usuario);


--
-- Name: idx_usuario_metodos_pago_usuario; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_usuario_metodos_pago_usuario ON public.usuario_metodos_pago USING btree (id_usuario);


--
-- Name: infracciones_usuario_fecha_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX infracciones_usuario_fecha_idx ON public.infracciones USING btree (id_usuario, fecha DESC);


--
-- Name: mensajes_chat_solicitud_fecha_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX mensajes_chat_solicitud_fecha_idx ON public.mensajes_chat USING btree (id_solicitud, fecha_envio);


--
-- Name: mensajes_directos_conv_fecha_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX mensajes_directos_conv_fecha_idx ON public.mensajes_directos USING btree (id_conversacion, fecha_envio);


--
-- Name: metodos_pago_stripe_uq; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX metodos_pago_stripe_uq ON public.metodos_pago USING btree (id_usuario, token) WHERE ((proveedor)::text = 'STRIPE'::text);


--
-- Name: pagos_estado_fecha_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX pagos_estado_fecha_idx ON public.pagos USING btree (estado, fecha DESC);


--
-- Name: sanciones_usuario_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX sanciones_usuario_idx ON public.sanciones USING btree (id_usuario, inicio DESC);


--
-- Name: servicios_catalogo_categoria_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX servicios_catalogo_categoria_idx ON public.servicios_catalogo USING btree (categoria, activo, orden);


--
-- Name: sesiones_usuario_estado_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX sesiones_usuario_estado_idx ON public.sesiones_activas USING btree (id_usuario, estado);


--
-- Name: solicitudes_asignacion_pendiente_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX solicitudes_asignacion_pendiente_idx ON public.solicitudes_servicio USING btree (propuesto_hasta) WHERE (((estado)::text = 'PENDIENTE'::text) AND ((modo_asignacion)::text = 'AUTOMATICA'::text));


--
-- Name: solicitudes_estado_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX solicitudes_estado_idx ON public.solicitudes_servicio USING btree (estado);


--
-- Name: solicitudes_tecnico_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX solicitudes_tecnico_idx ON public.solicitudes_servicio USING btree (id_tecnico, estado);


--
-- Name: solicitudes_usuario_fecha_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX solicitudes_usuario_fecha_idx ON public.solicitudes_servicio USING btree (id_usuario, fecha_creacion DESC);


--
-- Name: soporte_mensajes_ticket_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX soporte_mensajes_ticket_idx ON public.soporte_mensajes USING btree (id_ticket, fecha_envio);


--
-- Name: tareas_solicitud_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX tareas_solicitud_idx ON public.tareas_servicio USING btree (id_solicitud);


--
-- Name: tokens_usuario_tipo_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX tokens_usuario_tipo_idx ON public.tokens_temporales USING btree (id_usuario, tipo_accion, estado_uso);


--
-- Name: transacciones_folio_uq; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX transacciones_folio_uq ON public.transacciones USING btree (folio) WHERE (folio IS NOT NULL);


--
-- Name: transacciones_retiros_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX transacciones_retiros_idx ON public.transacciones USING btree (tipo, estado, fecha DESC);


--
-- Name: usuarios_folio_profesional_key; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX usuarios_folio_profesional_key ON public.usuarios USING btree (folio_profesional) WHERE (folio_profesional IS NOT NULL);


--
-- Name: usuarios_stripe_customer_uq; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX usuarios_stripe_customer_uq ON public.usuarios USING btree (stripe_customer_id) WHERE (stripe_customer_id IS NOT NULL);


--
-- Name: verificaciones_ine_usuario_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX verificaciones_ine_usuario_idx ON public.verificaciones_ine USING btree (id_usuario);


--
-- Name: verificaciones_usuario_estado_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX verificaciones_usuario_estado_idx ON public.verificaciones_biometricas USING btree (id_usuario, estado);


--
-- Name: aceptaciones_chat aceptaciones_chat_id_usuario_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.aceptaciones_chat
    ADD CONSTRAINT aceptaciones_chat_id_usuario_fkey FOREIGN KEY (id_usuario) REFERENCES public.usuarios(id_usuario) ON DELETE CASCADE;


--
-- Name: archivos archivos_id_propietario_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.archivos
    ADD CONSTRAINT archivos_id_propietario_fkey FOREIGN KEY (id_propietario) REFERENCES public.usuarios(id_usuario) ON DELETE SET NULL;


--
-- Name: billetera_tecnico billetera_tecnico_id_usuario_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.billetera_tecnico
    ADD CONSTRAINT billetera_tecnico_id_usuario_fkey FOREIGN KEY (id_usuario) REFERENCES public.usuarios(id_usuario) ON DELETE CASCADE;


--
-- Name: calificaciones_servicio calificaciones_servicio_id_cliente_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.calificaciones_servicio
    ADD CONSTRAINT calificaciones_servicio_id_cliente_fkey FOREIGN KEY (id_cliente) REFERENCES public.usuarios(id_usuario);


--
-- Name: calificaciones_servicio calificaciones_servicio_id_solicitud_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.calificaciones_servicio
    ADD CONSTRAINT calificaciones_servicio_id_solicitud_fkey FOREIGN KEY (id_solicitud) REFERENCES public.solicitudes_servicio(id_solicitud) ON DELETE CASCADE;


--
-- Name: calificaciones_servicio calificaciones_servicio_id_tecnico_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.calificaciones_servicio
    ADD CONSTRAINT calificaciones_servicio_id_tecnico_fkey FOREIGN KEY (id_tecnico) REFERENCES public.usuarios(id_usuario);


--
-- Name: comunicados_admin comunicados_admin_id_admin_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.comunicados_admin
    ADD CONSTRAINT comunicados_admin_id_admin_fkey FOREIGN KEY (id_admin) REFERENCES public.usuarios(id_usuario);


--
-- Name: comunicados_admin comunicados_admin_id_usuario_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.comunicados_admin
    ADD CONSTRAINT comunicados_admin_id_usuario_fkey FOREIGN KEY (id_usuario) REFERENCES public.usuarios(id_usuario) ON DELETE CASCADE;


--
-- Name: conceptos_cotizacion conceptos_cotizacion_id_cotizacion_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.conceptos_cotizacion
    ADD CONSTRAINT conceptos_cotizacion_id_cotizacion_fkey FOREIGN KEY (id_cotizacion) REFERENCES public.cotizaciones_servicio(id_cotizacion) ON DELETE CASCADE;


--
-- Name: conceptos_cotizacion conceptos_cotizacion_id_solicitud_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.conceptos_cotizacion
    ADD CONSTRAINT conceptos_cotizacion_id_solicitud_fkey FOREIGN KEY (id_solicitud) REFERENCES public.solicitudes_servicio(id_solicitud) ON DELETE CASCADE;


--
-- Name: conversaciones_directas conversaciones_directas_id_cliente_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.conversaciones_directas
    ADD CONSTRAINT conversaciones_directas_id_cliente_fkey FOREIGN KEY (id_cliente) REFERENCES public.usuarios(id_usuario) ON DELETE CASCADE;


--
-- Name: conversaciones_directas conversaciones_directas_id_tecnico_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.conversaciones_directas
    ADD CONSTRAINT conversaciones_directas_id_tecnico_fkey FOREIGN KEY (id_tecnico) REFERENCES public.usuarios(id_usuario) ON DELETE CASCADE;


--
-- Name: cotizaciones_servicio cotizaciones_servicio_id_solicitud_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.cotizaciones_servicio
    ADD CONSTRAINT cotizaciones_servicio_id_solicitud_fkey FOREIGN KEY (id_solicitud) REFERENCES public.solicitudes_servicio(id_solicitud) ON DELETE CASCADE;


--
-- Name: cotizaciones_servicio cotizaciones_servicio_id_tecnico_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.cotizaciones_servicio
    ADD CONSTRAINT cotizaciones_servicio_id_tecnico_fkey FOREIGN KEY (id_tecnico) REFERENCES public.usuarios(id_usuario) ON DELETE CASCADE;


--
-- Name: custodias custodias_id_cliente_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.custodias
    ADD CONSTRAINT custodias_id_cliente_fkey FOREIGN KEY (id_cliente) REFERENCES public.usuarios(id_usuario);


--
-- Name: custodias custodias_id_solicitud_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.custodias
    ADD CONSTRAINT custodias_id_solicitud_fkey FOREIGN KEY (id_solicitud) REFERENCES public.solicitudes_servicio(id_solicitud) ON DELETE CASCADE;


--
-- Name: documentos_usuario documentos_usuario_id_archivo_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.documentos_usuario
    ADD CONSTRAINT documentos_usuario_id_archivo_fkey FOREIGN KEY (id_archivo) REFERENCES public.archivos(id_archivo) ON DELETE SET NULL;


--
-- Name: documentos_usuario documentos_usuario_id_usuario_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.documentos_usuario
    ADD CONSTRAINT documentos_usuario_id_usuario_fkey FOREIGN KEY (id_usuario) REFERENCES public.usuarios(id_usuario) ON DELETE CASCADE;


--
-- Name: especialidades_tecnico especialidades_tecnico_id_usuario_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.especialidades_tecnico
    ADD CONSTRAINT especialidades_tecnico_id_usuario_fkey FOREIGN KEY (id_usuario) REFERENCES public.usuarios(id_usuario) ON DELETE CASCADE;


--
-- Name: evidencias_servicio evidencias_servicio_id_archivo_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.evidencias_servicio
    ADD CONSTRAINT evidencias_servicio_id_archivo_fkey FOREIGN KEY (id_archivo) REFERENCES public.archivos(id_archivo) ON DELETE SET NULL;


--
-- Name: evidencias_servicio evidencias_servicio_id_solicitud_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.evidencias_servicio
    ADD CONSTRAINT evidencias_servicio_id_solicitud_fkey FOREIGN KEY (id_solicitud) REFERENCES public.solicitudes_servicio(id_solicitud) ON DELETE CASCADE;


--
-- Name: evidencias_servicio evidencias_servicio_id_tecnico_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.evidencias_servicio
    ADD CONSTRAINT evidencias_servicio_id_tecnico_fkey FOREIGN KEY (id_tecnico) REFERENCES public.usuarios(id_usuario);


--
-- Name: solicitudes_servicio fk_solicitudes_estado; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.solicitudes_servicio
    ADD CONSTRAINT fk_solicitudes_estado FOREIGN KEY (estado) REFERENCES public.estados_solicitud(id_estado) ON UPDATE CASCADE;


--
-- Name: solicitudes_servicio fk_solicitudes_estado_pago; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.solicitudes_servicio
    ADD CONSTRAINT fk_solicitudes_estado_pago FOREIGN KEY (estado_pago) REFERENCES public.estados_pago(codigo) ON UPDATE CASCADE;


--
-- Name: tokens_temporales fk_usuario; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tokens_temporales
    ADD CONSTRAINT fk_usuario FOREIGN KEY (id_usuario) REFERENCES public.usuarios(id_usuario);


--
-- Name: incidencias incidencias_id_admin_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.incidencias
    ADD CONSTRAINT incidencias_id_admin_fkey FOREIGN KEY (id_admin) REFERENCES public.usuarios(id_usuario);


--
-- Name: incidencias incidencias_id_solicitud_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.incidencias
    ADD CONSTRAINT incidencias_id_solicitud_fkey FOREIGN KEY (id_solicitud) REFERENCES public.solicitudes_servicio(id_solicitud) ON DELETE CASCADE;


--
-- Name: incidencias incidencias_id_usuario_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.incidencias
    ADD CONSTRAINT incidencias_id_usuario_fkey FOREIGN KEY (id_usuario) REFERENCES public.usuarios(id_usuario) ON DELETE CASCADE;


--
-- Name: infracciones infracciones_id_conversacion_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.infracciones
    ADD CONSTRAINT infracciones_id_conversacion_fkey FOREIGN KEY (id_conversacion) REFERENCES public.conversaciones_directas(id_conversacion) ON DELETE SET NULL;


--
-- Name: infracciones infracciones_id_solicitud_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.infracciones
    ADD CONSTRAINT infracciones_id_solicitud_fkey FOREIGN KEY (id_solicitud) REFERENCES public.solicitudes_servicio(id_solicitud) ON DELETE SET NULL;


--
-- Name: infracciones infracciones_id_usuario_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.infracciones
    ADD CONSTRAINT infracciones_id_usuario_fkey FOREIGN KEY (id_usuario) REFERENCES public.usuarios(id_usuario) ON DELETE CASCADE;


--
-- Name: intentos_asignacion intentos_asignacion_id_solicitud_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.intentos_asignacion
    ADD CONSTRAINT intentos_asignacion_id_solicitud_fkey FOREIGN KEY (id_solicitud) REFERENCES public.solicitudes_servicio(id_solicitud) ON DELETE CASCADE;


--
-- Name: intentos_asignacion intentos_asignacion_id_tecnico_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.intentos_asignacion
    ADD CONSTRAINT intentos_asignacion_id_tecnico_fkey FOREIGN KEY (id_tecnico) REFERENCES public.usuarios(id_usuario) ON DELETE CASCADE;


--
-- Name: mensajes_chat mensajes_chat_id_archivo_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.mensajes_chat
    ADD CONSTRAINT mensajes_chat_id_archivo_fkey FOREIGN KEY (id_archivo) REFERENCES public.archivos(id_archivo) ON DELETE SET NULL;


--
-- Name: mensajes_chat mensajes_chat_id_emisor_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.mensajes_chat
    ADD CONSTRAINT mensajes_chat_id_emisor_fkey FOREIGN KEY (id_emisor) REFERENCES public.usuarios(id_usuario) ON DELETE CASCADE;


--
-- Name: mensajes_chat mensajes_chat_id_solicitud_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.mensajes_chat
    ADD CONSTRAINT mensajes_chat_id_solicitud_fkey FOREIGN KEY (id_solicitud) REFERENCES public.solicitudes_servicio(id_solicitud) ON DELETE CASCADE;


--
-- Name: mensajes_directos mensajes_directos_id_archivo_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.mensajes_directos
    ADD CONSTRAINT mensajes_directos_id_archivo_fkey FOREIGN KEY (id_archivo) REFERENCES public.archivos(id_archivo) ON DELETE SET NULL;


--
-- Name: mensajes_directos mensajes_directos_id_conversacion_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.mensajes_directos
    ADD CONSTRAINT mensajes_directos_id_conversacion_fkey FOREIGN KEY (id_conversacion) REFERENCES public.conversaciones_directas(id_conversacion) ON DELETE CASCADE;


--
-- Name: mensajes_directos mensajes_directos_id_emisor_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.mensajes_directos
    ADD CONSTRAINT mensajes_directos_id_emisor_fkey FOREIGN KEY (id_emisor) REFERENCES public.usuarios(id_usuario) ON DELETE CASCADE;


--
-- Name: pagos pagos_id_cliente_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.pagos
    ADD CONSTRAINT pagos_id_cliente_fkey FOREIGN KEY (id_cliente) REFERENCES public.usuarios(id_usuario);


--
-- Name: pagos pagos_id_solicitud_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.pagos
    ADD CONSTRAINT pagos_id_solicitud_fkey FOREIGN KEY (id_solicitud) REFERENCES public.solicitudes_servicio(id_solicitud) ON DELETE CASCADE;


--
-- Name: portafolio_tecnico portafolio_tecnico_id_archivo_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.portafolio_tecnico
    ADD CONSTRAINT portafolio_tecnico_id_archivo_fkey FOREIGN KEY (id_archivo) REFERENCES public.archivos(id_archivo) ON DELETE CASCADE;


--
-- Name: portafolio_tecnico portafolio_tecnico_id_usuario_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.portafolio_tecnico
    ADD CONSTRAINT portafolio_tecnico_id_usuario_fkey FOREIGN KEY (id_usuario) REFERENCES public.usuarios(id_usuario) ON DELETE CASCADE;


--
-- Name: precios_tecnico precios_tecnico_id_servicio_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.precios_tecnico
    ADD CONSTRAINT precios_tecnico_id_servicio_fkey FOREIGN KEY (id_servicio) REFERENCES public.servicios_catalogo(id_servicio) ON DELETE CASCADE;


--
-- Name: precios_tecnico precios_tecnico_id_usuario_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.precios_tecnico
    ADD CONSTRAINT precios_tecnico_id_usuario_fkey FOREIGN KEY (id_usuario) REFERENCES public.usuarios(id_usuario) ON DELETE CASCADE;


--
-- Name: reprogramaciones reprogramaciones_id_anterior_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.reprogramaciones
    ADD CONSTRAINT reprogramaciones_id_anterior_fkey FOREIGN KEY (id_anterior) REFERENCES public.reprogramaciones(id_reprogramacion) ON DELETE SET NULL;


--
-- Name: reprogramaciones reprogramaciones_id_solicitud_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.reprogramaciones
    ADD CONSTRAINT reprogramaciones_id_solicitud_fkey FOREIGN KEY (id_solicitud) REFERENCES public.solicitudes_servicio(id_solicitud) ON DELETE CASCADE;


--
-- Name: reprogramaciones reprogramaciones_propuesta_por_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.reprogramaciones
    ADD CONSTRAINT reprogramaciones_propuesta_por_fkey FOREIGN KEY (propuesta_por) REFERENCES public.usuarios(id_usuario) ON DELETE CASCADE;


--
-- Name: retos_2fa retos_2fa_id_usuario_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.retos_2fa
    ADD CONSTRAINT retos_2fa_id_usuario_fkey FOREIGN KEY (id_usuario) REFERENCES public.usuarios(id_usuario) ON DELETE CASCADE;


--
-- Name: rol_permiso rol_permiso_id_permiso_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.rol_permiso
    ADD CONSTRAINT rol_permiso_id_permiso_fkey FOREIGN KEY (id_permiso) REFERENCES public.permiso(id_permiso);


--
-- Name: rol_permiso rol_permiso_id_rol_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.rol_permiso
    ADD CONSTRAINT rol_permiso_id_rol_fkey FOREIGN KEY (id_rol) REFERENCES public.rol(id_rol);


--
-- Name: sanciones sanciones_id_admin_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.sanciones
    ADD CONSTRAINT sanciones_id_admin_fkey FOREIGN KEY (id_admin) REFERENCES public.usuarios(id_usuario);


--
-- Name: sanciones sanciones_id_infraccion_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.sanciones
    ADD CONSTRAINT sanciones_id_infraccion_fkey FOREIGN KEY (id_infraccion) REFERENCES public.infracciones(id_infraccion) ON DELETE SET NULL;


--
-- Name: sanciones sanciones_id_usuario_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.sanciones
    ADD CONSTRAINT sanciones_id_usuario_fkey FOREIGN KEY (id_usuario) REFERENCES public.usuarios(id_usuario) ON DELETE CASCADE;


--
-- Name: servicios_catalogo servicios_catalogo_categoria_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.servicios_catalogo
    ADD CONSTRAINT servicios_catalogo_categoria_fkey FOREIGN KEY (categoria) REFERENCES public.categorias_servicio(codigo) ON UPDATE CASCADE;


--
-- Name: sesiones_activas sesiones_activas_id_usuario_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.sesiones_activas
    ADD CONSTRAINT sesiones_activas_id_usuario_fkey FOREIGN KEY (id_usuario) REFERENCES public.usuarios(id_usuario);


--
-- Name: solicitud_imagenes solicitud_imagenes_id_solicitud_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.solicitud_imagenes
    ADD CONSTRAINT solicitud_imagenes_id_solicitud_fkey FOREIGN KEY (id_solicitud) REFERENCES public.solicitudes_servicio(id_solicitud) ON DELETE CASCADE;


--
-- Name: solicitudes_descartadas solicitudes_descartadas_id_solicitud_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.solicitudes_descartadas
    ADD CONSTRAINT solicitudes_descartadas_id_solicitud_fkey FOREIGN KEY (id_solicitud) REFERENCES public.solicitudes_servicio(id_solicitud) ON DELETE CASCADE;


--
-- Name: solicitudes_descartadas solicitudes_descartadas_id_tecnico_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.solicitudes_descartadas
    ADD CONSTRAINT solicitudes_descartadas_id_tecnico_fkey FOREIGN KEY (id_tecnico) REFERENCES public.usuarios(id_usuario) ON DELETE CASCADE;


--
-- Name: solicitudes_servicio solicitudes_servicio_id_servicio_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.solicitudes_servicio
    ADD CONSTRAINT solicitudes_servicio_id_servicio_fkey FOREIGN KEY (id_servicio) REFERENCES public.servicios_catalogo(id_servicio);


--
-- Name: solicitudes_servicio solicitudes_servicio_id_tecnico_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.solicitudes_servicio
    ADD CONSTRAINT solicitudes_servicio_id_tecnico_fkey FOREIGN KEY (id_tecnico) REFERENCES public.usuarios(id_usuario) ON DELETE SET NULL;


--
-- Name: solicitudes_servicio solicitudes_servicio_id_tecnico_propuesto_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.solicitudes_servicio
    ADD CONSTRAINT solicitudes_servicio_id_tecnico_propuesto_fkey FOREIGN KEY (id_tecnico_propuesto) REFERENCES public.usuarios(id_usuario) ON DELETE SET NULL;


--
-- Name: solicitudes_servicio solicitudes_servicio_id_usuario_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.solicitudes_servicio
    ADD CONSTRAINT solicitudes_servicio_id_usuario_fkey FOREIGN KEY (id_usuario) REFERENCES public.usuarios(id_usuario) ON DELETE CASCADE;


--
-- Name: soporte_mensajes soporte_mensajes_id_archivo_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.soporte_mensajes
    ADD CONSTRAINT soporte_mensajes_id_archivo_fkey FOREIGN KEY (id_archivo) REFERENCES public.archivos(id_archivo) ON DELETE SET NULL;


--
-- Name: soporte_mensajes soporte_mensajes_id_emisor_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.soporte_mensajes
    ADD CONSTRAINT soporte_mensajes_id_emisor_fkey FOREIGN KEY (id_emisor) REFERENCES public.usuarios(id_usuario) ON DELETE SET NULL;


--
-- Name: soporte_mensajes soporte_mensajes_id_ticket_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.soporte_mensajes
    ADD CONSTRAINT soporte_mensajes_id_ticket_fkey FOREIGN KEY (id_ticket) REFERENCES public.soporte_tickets(id_ticket) ON DELETE CASCADE;


--
-- Name: soporte_tickets soporte_tickets_id_solicitud_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.soporte_tickets
    ADD CONSTRAINT soporte_tickets_id_solicitud_fkey FOREIGN KEY (id_solicitud) REFERENCES public.solicitudes_servicio(id_solicitud) ON DELETE SET NULL;


--
-- Name: soporte_tickets soporte_tickets_id_usuario_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.soporte_tickets
    ADD CONSTRAINT soporte_tickets_id_usuario_fkey FOREIGN KEY (id_usuario) REFERENCES public.usuarios(id_usuario) ON DELETE CASCADE;


--
-- Name: tareas_servicio tareas_servicio_id_solicitud_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tareas_servicio
    ADD CONSTRAINT tareas_servicio_id_solicitud_fkey FOREIGN KEY (id_solicitud) REFERENCES public.solicitudes_servicio(id_solicitud) ON DELETE CASCADE;


--
-- Name: transacciones transacciones_id_billetera_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.transacciones
    ADD CONSTRAINT transacciones_id_billetera_fkey FOREIGN KEY (id_billetera) REFERENCES public.billetera_tecnico(id_billetera) ON DELETE CASCADE;


--
-- Name: transacciones transacciones_id_solicitud_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.transacciones
    ADD CONSTRAINT transacciones_id_solicitud_fkey FOREIGN KEY (id_solicitud) REFERENCES public.solicitudes_servicio(id_solicitud) ON DELETE SET NULL;


--
-- Name: usuario_direcciones usuario_direcciones_id_usuario_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.usuario_direcciones
    ADD CONSTRAINT usuario_direcciones_id_usuario_fkey FOREIGN KEY (id_usuario) REFERENCES public.usuarios(id_usuario) ON DELETE CASCADE;


--
-- Name: usuario_metodos_pago usuario_metodos_pago_id_usuario_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.usuario_metodos_pago
    ADD CONSTRAINT usuario_metodos_pago_id_usuario_fkey FOREIGN KEY (id_usuario) REFERENCES public.usuarios(id_usuario) ON DELETE CASCADE;


--
-- Name: usuarios usuarios_id_rol_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.usuarios
    ADD CONSTRAINT usuarios_id_rol_fkey FOREIGN KEY (id_rol) REFERENCES public.rol(id_rol);


--
-- Name: verificaciones_biometricas verificaciones_biometricas_id_usuario_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.verificaciones_biometricas
    ADD CONSTRAINT verificaciones_biometricas_id_usuario_fkey FOREIGN KEY (id_usuario) REFERENCES public.usuarios(id_usuario) ON DELETE CASCADE;


--
-- Name: verificaciones_ine verificaciones_ine_id_usuario_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.verificaciones_ine
    ADD CONSTRAINT verificaciones_ine_id_usuario_fkey FOREIGN KEY (id_usuario) REFERENCES public.usuarios(id_usuario) ON DELETE CASCADE;


--
-- PostgreSQL database dump complete
--


