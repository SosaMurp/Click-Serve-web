# Servicio biometrico OpenCV

Servicio local FastAPI para comparar una imagen de referencia con una captura en vivo.

## Instalacion en Windows (Python 3.11)

`face-recognition` pide compilar `dlib` (CMake + Visual Studio). Para evitarlo se usa el paquete
precompilado `dlib-bin` y `face-recognition` se instala sin dependencias:

```bash
python -m venv .venv
.venv\Scripts\python -m pip install dlib-bin
.venv\Scripts\python -m pip install fastapi==0.115.12 "uvicorn[standard]==0.34.0" python-multipart==0.0.20 opencv-python-headless==4.11.0.86 numpy==2.2.4 Pillow==11.1.0 Click face_recognition_models
.venv\Scripts\python -m pip install --no-deps face-recognition==1.3.0
```

`face_recognition_models` pesa unos 100 MB; la descarga tarda varios minutos.

## Arranque

```bash
iniciar.bat
```

Comprobar: http://127.0.0.1:8000/health debe responder `{"status":"ok"}`.
Las imagenes se reducen a 800 px por lado antes de buscar el rostro, para responder dentro de los 5 s que espera el backend.

## Endpoint

`POST /compare` recibe dos partes multipart:

- `reference_image`: rostro de referencia.
- `live_image`: captura actual.

Respuesta:

```json
{
  "match": true,
  "distance": 0.31,
  "confidence": 0.69,
  "threshold": 0.48,
  "engine": "opencv-face_recognition"
}
```

El endpoint exige exactamente un rostro por imagen. El umbral 0.48 es conservador y debe calibrarse con un conjunto de validacion del proyecto.
