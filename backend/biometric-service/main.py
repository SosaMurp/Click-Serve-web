from io import BytesIO
from typing import Annotated

import cv2
import face_recognition
import numpy as np
from fastapi import FastAPI, File, Form, HTTPException, UploadFile
from PIL import Image, ImageOps

app = FastAPI(title="Click & Serve Biometric Service", version="1.0.0")


MAX_LADO = 800  # las fotos del celular (4000 px) tardan segundos; el backend espera 5 s como máximo


def decode_image(content: bytes) -> np.ndarray:
    try:
        image = ImageOps.exif_transpose(Image.open(BytesIO(content))).convert("RGB")
        image.thumbnail((MAX_LADO, MAX_LADO))
        return np.asarray(image)
    except Exception as exc:
        raise HTTPException(status_code=400, detail="La imagen no tiene un formato válido.") from exc


def largest_face_encoding(image: np.ndarray) -> np.ndarray:
    # face_recognition encuentra el rostro y genera el embedding de 128 dimensiones.
    locations = face_recognition.face_locations(image, model="hog")
    if not locations:
        raise HTTPException(status_code=422, detail="No se encontró un rostro en la imagen.")
    if len(locations) > 1:
        raise HTTPException(status_code=422, detail="La imagen debe contener un solo rostro.")

    encodings = face_recognition.face_encodings(image, known_face_locations=locations)
    if not encodings:
        raise HTTPException(status_code=422, detail="No se pudo generar el embedding facial.")
    return encodings[0]


# ───────── Prueba de vida (observación del asesor) ─────────
# Evita que alguien pase la validación facial con una foto o una pantalla: además de la foto de frente, la
# persona hace dos retos en un orden aleatorio que decide el backend: girar la cabeza y abrir la boca.
# Una foto impresa o en pantalla no puede girar ni abrir la boca. Los dos retos no dependen de si la cámara
# frontal guarda la imagen en espejo. Las tres fotos deben ser de la misma persona.
GIRO_MIN = 0.12        # desviación de la nariz respecto al centro de la cara (0 = de frente)
FRENTE_MAX = 0.08      # de frente: la nariz casi al centro
BOCA_ABIERTA_MIN = 0.28
BOCA_CERRADA_MAX = 0.20
MISMA_PERSONA = 0.6    # distancia máxima entre las caras de las tres fotos


def _media(puntos):
    return (sum(p[0] for p in puntos) / len(puntos), sum(p[1] for p in puntos) / len(puntos))


def medidas_rostro(landmarks: dict) -> dict[str, float]:
    """Giro (0 = de frente) y apertura de la boca a partir de los puntos de la cara."""
    menton = landmarks["chin"]
    izq, der = menton[0][0], menton[-1][0]
    ancho = max(der - izq, 1)
    nariz_x = _media(landmarks["nose_tip"])[0]
    giro = abs((nariz_x - izq) / ancho - 0.5)

    sup, inf = landmarks["top_lip"], landmarks["bottom_lip"]
    # Los puntos 7 a 11 de cada labio son el contorno interior.
    hueco = _media(inf[7:11])[1] - _media(sup[7:11])[1]
    ancho_boca = max(abs(sup[6][0] - sup[0][0]), 1)
    boca = max(hueco, 0) / ancho_boca
    return {"giro": round(giro, 3), "boca": round(boca, 3)}


def un_rostro(image: np.ndarray, etiqueta: str):
    locations = face_recognition.face_locations(image, model="hog")
    if len(locations) != 1:
        raise HTTPException(status_code=422, detail=f"En la foto {etiqueta} debe verse un solo rostro, completo y con buena luz.")
    landmarks = face_recognition.face_landmarks(image, face_locations=locations)
    encodings = face_recognition.face_encodings(image, known_face_locations=locations)
    if not landmarks or not encodings:
        raise HTTPException(status_code=422, detail=f"No pudimos leer tu rostro en la foto {etiqueta}. Tómala otra vez.")
    return medidas_rostro(landmarks[0]), encodings[0]


def evaluar_retos(frente: dict, retos: list[str], medidas: list[dict]) -> str | None:
    """Motivo del rechazo, o None si la persona hizo lo que se pidió."""
    if frente["giro"] > FRENTE_MAX:
        return "En la primera foto mira de frente a la cámara."
    if frente["boca"] > BOCA_CERRADA_MAX:
        return "En la primera foto mantén la boca cerrada."
    for reto, m in zip(retos, medidas):
        if reto == "GIRA" and m["giro"] < GIRO_MIN:
            return "No detectamos que giraras la cabeza. Gírala hacia un lado y toma la foto."
        if reto == "BOCA" and m["boca"] < BOCA_ABIERTA_MIN:
            return "No detectamos la boca abierta. Ábrela bien y toma la foto."
    return None


@app.post("/liveness")
async def liveness(
    frente: Annotated[UploadFile, File(...)],
    reto1: Annotated[UploadFile, File(...)],
    reto2: Annotated[UploadFile, File(...)],
    retos: Annotated[str, Form(...)],
) -> dict:
    orden = [r.strip().upper() for r in retos.split(",") if r.strip()]
    if len(orden) != 2 or any(r not in ("GIRA", "BOCA") for r in orden):
        raise HTTPException(status_code=400, detail="Retos no válidos.")
    imagenes = [decode_image(await f.read()) for f in (frente, reto1, reto2)]
    m_frente, e_frente = un_rostro(imagenes[0], "de frente")
    resto = [un_rostro(img, f"del reto {i + 1}") for i, img in enumerate(imagenes[1:])]
    distancias = [float(face_recognition.face_distance([e_frente], e)[0]) for _, e in resto]
    medidas = [m for m, _ in resto]
    motivo = None
    if any(d > MISMA_PERSONA for d in distancias):
        motivo = "Las fotos deben ser de la misma persona."
    else:
        motivo = evaluar_retos(m_frente, orden, medidas)
    return {
        "vivo": motivo is None,
        "motivo": motivo,
        "medidas": {"frente": m_frente, "retos": medidas, "distancias": [round(d, 3) for d in distancias]},
        "engine": "face_recognition-landmarks",
    }


@app.get("/health")
def health() -> dict[str, str]:
    return {"status": "ok", "engine": "opencv-face_recognition"}


@app.post("/compare")
async def compare_faces(
    reference_image: Annotated[UploadFile, File(...)],
    live_image: Annotated[UploadFile, File(...)],
) -> dict[str, float | bool | str]:
    reference = decode_image(await reference_image.read())
    live = decode_image(await live_image.read())

    # OpenCV valida que los buffers sean imágenes decodificables antes del modelo.
    if cv2.imencode(".jpg", reference)[0] is False or cv2.imencode(".jpg", live)[0] is False:
        raise HTTPException(status_code=400, detail="No se pudo decodificar una de las imágenes.")

    reference_encoding = largest_face_encoding(reference)
    live_encoding = largest_face_encoding(live)
    distance = float(face_recognition.face_distance([reference_encoding], live_encoding)[0])
    threshold = 0.48
    confidence = max(0.0, min(1.0, 1.0 - (distance / 1.0)))

    return {
        "match": distance <= threshold,
        "distance": round(distance, 6),
        "confidence": round(confidence, 6),
        "threshold": threshold,
        "engine": "opencv-face_recognition",
    }
