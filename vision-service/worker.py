#!/usr/bin/env python3
"""
Worker de visión (T15, T16): saca fotos de la cola Redis, cuenta las personas por rol con
YOLOv8m + el clasificador de roles, guarda el conteo en PostgreSQL, borra la foto y avisa por MQTT.

    Cola "fotos" (stream Redis) ─► analizar_salon ─► UPSERT (salón, franja) ─► XDEL ─► MQTT .../conteo

Se pueden correr varios a la vez (docker compose --scale worker=3): el grupo de consumidores de Redis
entrega cada foto a un solo worker. Si uno se cae a mitad, la foto queda pendiente y otro la reclama
pasado RECLAMAR_TRAS_MS. La foto solo vive en memoria y en la cola hasta guardar el conteo.

    python worker.py            # usa REDIS_URL, DATABASE_URL, MQTT_HOST, MQTT_PORT de .env
"""
from __future__ import annotations

import io
import json
import logging
import os
import socket
import time
from pathlib import Path

STREAM = "fotos"
GROUP = "workers"
# Un análisis tarda ~2,3 s: una foto pendiente hace más de un minuto es de un worker caído.
RECLAMAR_TRAS_MS = int(os.getenv("RECLAMAR_TRAS_MS", "60000"))

# Rol del clasificador → campo del contrato (hoja 'Contrato').
CAMPOS = {"estudiante": "estudiantes", "persona_aseo": "aseo", "persona_seguridad": "seguridad", "indeterminado": "indeterminados"}

log = logging.getLogger("worker")


def lectura_desde(aula: str, slot: str, detectado_en: str, detecciones: list, conteo, frame_id: str) -> dict:
    """Arma la fila del conteo a partir del resultado de analizar_salon. Solo números: nada de la foto."""
    por_rol = {campo: int(conteo.get(rol, 0)) for rol, campo in CAMPOS.items()}
    confs = [d["conf"] for d in detecciones]
    total = len(detecciones)
    return {
        "aulaId": aula,
        "slot": slot,
        "total": total,
        **por_rol,
        "confianza": round(sum(confs) / len(confs), 4) if confs else 0.0,
        "ocupado": total > 0,
        "frameId": frame_id,
        "detectadoEn": detectado_en,
    }


def aviso(lectura: dict) -> tuple[str, str]:
    """Tema y mensaje MQTT del conteo guardado, con los campos del contrato."""
    campos = ["aulaId", "slot", "total", *CAMPOS.values()]
    return f"campus/eafit/aulas/{lectura['aulaId']}/conteo", json.dumps({k: lectura[k] for k in campos})


def asegurar_grupo(r) -> None:
    import redis

    try:
        r.xgroup_create(STREAM, GROUP, id="0", mkstream=True)
    except redis.ResponseError as e:
        if "BUSYGROUP" not in str(e):  # el grupo ya existe: lo creó otro worker
            raise


def siguiente(r, consumidor: str, bloquear_ms: int = 5000):
    """Primero una foto que un worker caído dejó a medias; si no hay, la siguiente nueva. None si no hay nada."""
    resp = r.xautoclaim(STREAM, GROUP, consumidor, min_idle_time=RECLAMAR_TRAS_MS, start_id="0-0", count=1)
    reclamadas = [m for m in resp[1] if m and m[1]]  # una entrada borrada llega sin campos
    if reclamadas:
        log.warning("Foto %s reclamada de un worker caído", reclamadas[0][0])
        return reclamadas[0]
    nuevas = r.xreadgroup(GROUP, consumidor, {STREAM: ">"}, count=1, block=bloquear_ms)
    return nuevas[0][1][0] if nuevas else None


def _texto(v) -> str:
    return v.decode() if isinstance(v, bytes) else str(v)


def procesar(r, msg_id, campos: dict, analizar, guardar, avisar) -> dict | None:
    """
    Analiza una foto de la cola. El orden importa: primero se guarda el conteo y solo después se
    confirma (XACK) y se borra la foto (XDEL). Si guardar falla, la foto sigue pendiente y se reintenta.
    """
    campos = {_texto(k): v for k, v in campos.items()}
    msg = _texto(msg_id)
    aula, slot, recibida = _texto(campos["aulaId"]), _texto(campos["slot"]), _texto(campos["recibidaEn"])
    try:
        inicio = time.perf_counter()
        _, detecciones, conteo = analizar(io.BytesIO(campos["foto"]))
        segundos = time.perf_counter() - inicio
    except Exception:
        # Una foto que el modelo no puede abrir falla igual en cualquier worker: se descarta, y la franja
        # queda "sin datos" con su alerta de mantenimiento a los 15 minutos.
        log.exception("No se pudo analizar la foto de %s (%s); se descarta", aula, slot)
        r.xack(STREAM, GROUP, msg_id)
        r.xdel(STREAM, msg_id)
        return None

    lectura = lectura_desde(aula, slot, recibida, detecciones, conteo, msg)
    guardar(lectura)
    r.xack(STREAM, GROUP, msg_id)
    r.xdel(STREAM, msg_id)
    log.info("%s %s: %d personas (%.1f s)", aula, slot, lectura["total"], segundos)
    try:
        avisar(lectura)
    except Exception:  # el conteo ya quedó guardado: el dashboard lo verá al recargar
        log.exception("Conteo guardado, pero no se pudo avisar por MQTT")
    return lectura


def cargar_analizador():
    """Carga YOLOv8m y el clasificador una sola vez; devuelve la función que analiza una foto."""
    import roles_salon as rs

    P = rs.rutas(Path(__file__).parent / "data_roles")
    yolo = rs.get_yolo(os.getenv("YOLO_PESOS", "yolov8m.pt"))  # antes que TensorFlow: en Linux chocan sus librerías
    rs.configurar_tf()
    import keras

    model = keras.saving.load_model(P["modelo"])
    class_names = json.loads(P["clases"].read_text(encoding="utf-8"))
    # MOSAICO=0 vuelve a mirar solo la foto entera: unas 3 veces más rápido, pero pierde la mitad
    # de los estudiantes del fondo en un salón lleno (ver docs/pruebas.md, T17 y T39).
    mosaico = os.getenv("MOSAICO", "1") != "0"
    return lambda foto: rs.analizar_salon(foto, yolo, model, class_names, show_objects=False, mosaico=mosaico)


def main() -> None:
    import paho.mqtt.client as mqtt
    import redis
    from dotenv import load_dotenv

    import db

    load_dotenv()
    logging.basicConfig(level=logging.INFO, format="%(asctime)s %(name)s %(levelname)s %(message)s")
    consumidor = os.getenv("WORKER_ID") or socket.gethostname()

    analizar = cargar_analizador()
    # El socket debe esperar más que el bloqueo de XREADGROUP (5 s); redis-py 8 corta a los 5 s por defecto.
    r = redis.Redis.from_url(os.getenv("REDIS_URL", "redis://localhost:6379"), socket_timeout=30)
    asegurar_grupo(r)
    conn = db.conectar()

    cliente = mqtt.Client(mqtt.CallbackAPIVersion.VERSION2, client_id=f"worker-{consumidor}")
    cliente.connect_async(os.getenv("MQTT_HOST", "localhost"), int(os.getenv("MQTT_PORT", "1883")))
    cliente.loop_start()  # reconecta solo si el broker se cae

    def avisar(lectura):
        tema, mensaje = aviso(lectura)
        cliente.publish(tema, mensaje, qos=1)

    log.info("Worker %s listo, esperando fotos en la cola '%s'", consumidor, STREAM)
    while True:
        try:
            msg = siguiente(r, consumidor)
            if msg:
                procesar(r, msg[0], msg[1], analizar, lambda l: db.guardar_conteo(conn, l), avisar)
        except (redis.ConnectionError, redis.TimeoutError):
            log.exception("Redis no responde; reintento en 5 s")
            time.sleep(5)
        except Exception:
            # Casi siempre la base de datos: la foto queda pendiente y se reintenta tras RECLAMAR_TRAS_MS.
            log.exception("Falló el guardado; reconecto a PostgreSQL en 5 s")
            time.sleep(5)
            try:
                conn.close()
                conn = db.conectar()
            except Exception:
                log.exception("PostgreSQL sigue sin responder")


if __name__ == "__main__":
    main()
