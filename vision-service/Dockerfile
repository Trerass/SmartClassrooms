# Worker de visión (worker.py). Se escala con: docker compose up -d --scale worker=N
FROM python:3.12-slim
ENV PYTHONUNBUFFERED=1 PIP_NO_CACHE_DIR=1 TF_CPP_MIN_LOG_LEVEL=2
WORKDIR /app
# OpenCV (dependencia de ultralytics) necesita estas librerías del sistema.
RUN apt-get update && apt-get install -y --no-install-recommends libgl1 libglib2.0-0 && rm -rf /var/lib/apt/lists/*
COPY requirements.txt .
# torch para CPU: la rueda normal de PyPI trae CUDA (varios GB) que un servidor sin GPU no usa.
RUN pip install --extra-index-url https://download.pytorch.org/whl/cpu -r requirements.txt
# Pesos de YOLOv8m dentro de la imagen: los workers arrancan sin descargar nada.
RUN python -c "from ultralytics import YOLO; YOLO('yolov8m.pt')"
COPY data_roles/modelo data_roles/modelo
COPY roles_salon.py db.py worker.py ./
CMD ["python", "worker.py"]
