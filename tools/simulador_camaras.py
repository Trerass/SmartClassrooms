#!/usr/bin/env python3
"""
Simulador de cámaras (T36): imita a N ESP32-CAM con el mismo contrato que la real (la L de SOLID).

  escuchar  Se suscribe a campus/eafit/aulas/+/capturar y, por cada orden, sube una foto de prueba a
            POST /api/capturas con aulaId y la franja recibida, con reintentos como el firmware.
  carga     Prueba de carga (T38): sube N fotos repartidas en M minutos, sin esperar órdenes, y mide
            el tiempo de respuesta. Con --verificar, espera a que los workers guarden todos los conteos
            y mide el retraso de la cola y si se perdió alguna foto.

Ejemplos (con el entorno de vision-service, que ya trae requests y paho-mqtt):
  python tools/simulador_camaras.py escuchar --bloques 38 --apagadas 38-101
  python tools/simulador_camaras.py carga --fotos 600 --minutos 10 --verificar
"""
from __future__ import annotations

import argparse
import itertools
import json
import random
import statistics
import sys
import threading
import time
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timedelta, timezone
from pathlib import Path

import requests

RAIZ = Path(__file__).resolve().parent.parent
COLOMBIA = timezone(timedelta(hours=-5))


def fotos_de_prueba(carpeta: Path) -> list[bytes]:
    archivos = sorted(p for p in carpeta.iterdir() if p.suffix.lower() in {".jpg", ".jpeg"})
    if not archivos:
        sys.exit(f"No hay fotos .jpg en {carpeta}")
    return [p.read_bytes() for p in archivos]


def salones(backend: str, bloques: list[str] | None) -> list[str]:
    """Ids de los salones registrados (GET /api/classrooms), filtrados por bloque si se pide."""
    if bloques:
        ids = []
        for b in bloques:
            ids += [s["classroomId"] for s in requests.get(f"{backend}/api/classrooms", params={"building": b}, timeout=30).json()]
        return ids
    return [s["classroomId"] for s in requests.get(f"{backend}/api/classrooms", timeout=60).json()]


def subir(backend: str, aula: str, slot: str, foto: bytes, intentos: int = 4) -> tuple[int, float]:
    """Sube la foto como la ESP32-CAM: multipart con foto, aulaId y slot; reintenta con espera creciente y azar."""
    status, inicio = 0, time.perf_counter()
    for intento in range(intentos):
        inicio = time.perf_counter()
        try:
            res = requests.post(f"{backend}/api/capturas", data={"aulaId": aula, "slot": slot},
                                files={"foto": (f"{aula}.jpg", foto, "image/jpeg")}, timeout=15)
            status = res.status_code
            if status == 202 or 400 <= status < 500:  # 4xx no se arregla reintentando
                break
        except requests.RequestException:
            status = 0
        if intento < intentos - 1:
            time.sleep(2 ** intento + random.random() * 2)
    return status, time.perf_counter() - inicio


def cmd_escuchar(args) -> None:
    import paho.mqtt.client as mqtt

    fotos = itertools.cycle(fotos_de_prueba(args.carpeta_fotos))
    propias = set(salones(args.backend, args.bloques)) if args.bloques else None
    apagadas = set(args.apagadas or [])
    pool = ThreadPoolExecutor(max_workers=16)
    lock = threading.Lock()

    def al_recibir(client, userdata, msg):
        aula = msg.topic.split("/")[-2]
        if (propias is not None and aula not in propias) or aula in apagadas:
            return
        try:
            slot = json.loads(msg.payload)["slot"]
        except (ValueError, KeyError):
            print(f"Orden inválida en {msg.topic}: {msg.payload!r}")
            return
        with lock:
            foto = next(fotos)

        def tarea():
            time.sleep(random.random() * args.retraso)  # la cámara tarda un poco en tomar la foto
            status, seg = subir(args.backend, aula, slot, foto)
            print(f"{datetime.now():%H:%M:%S} {aula} {slot} → {status} ({seg * 1000:.0f} ms)")

        pool.submit(tarea)

    cliente = mqtt.Client(mqtt.CallbackAPIVersion.VERSION2, client_id=f"simulador-{random.randrange(10**6)}")
    cliente.on_connect = lambda c, u, f, rc, p=None: c.subscribe("campus/eafit/aulas/+/capturar", qos=1)
    cliente.on_message = al_recibir
    cliente.connect(args.mqtt_host, args.mqtt_port)
    print(f"Simulando cámaras ({'bloques ' + ', '.join(args.bloques) if args.bloques else 'todos los salones'}"
          f"{', apagadas: ' + ', '.join(sorted(apagadas)) if apagadas else ''}). Ctrl+C para salir.")
    cliente.loop_forever()


def franja_actual() -> str:
    """Una franja que no choque con conteos reales: la de la prueba, con fecha y hora de ahora."""
    return datetime.now(COLOMBIA).strftime("%Y-%m-%dT%H:%M")


def cmd_carga(args) -> None:
    fotos = fotos_de_prueba(args.carpeta_fotos)
    ids = salones(args.backend, args.bloques)
    if args.fotos > len(ids):
        sys.exit(f"Solo hay {len(ids)} salones: una foto por salón y franja (pida --fotos {len(ids)} o menos)")
    ids = ids[: args.fotos]
    slot = args.slot or franja_actual()
    intervalo = args.minutos * 60 / max(len(ids), 1)
    print(f"Enviando {len(ids)} fotos en {args.minutos} min (una cada {intervalo:.2f} s), franja {slot}")

    resultados: list[tuple[str, int, float]] = []
    lock = threading.Lock()

    def tarea(aula, foto):
        status, seg = subir(args.backend, aula, slot, foto)
        with lock:
            resultados.append((aula, status, seg))

    inicio = time.monotonic()
    with ThreadPoolExecutor(max_workers=32) as pool:
        for i, aula in enumerate(ids):
            espera = inicio + i * intervalo - time.monotonic()
            if espera > 0:
                time.sleep(espera)
            pool.submit(tarea, aula, fotos[i % len(fotos)])
            if (i + 1) % 50 == 0:
                print(f"  {i + 1}/{len(ids)} enviadas")

    ok = [r for r in resultados if r[1] == 202]
    tiempos = sorted(r[2] for r in ok)
    print(f"\nRespuestas 202: {len(ok)}/{len(ids)}")
    fallas = [r for r in resultados if r[1] != 202]
    for aula, status, _ in fallas[:20]:
        print(f"  Falló {aula}: HTTP {status}")
    if tiempos:
        p95 = tiempos[min(len(tiempos) - 1, int(len(tiempos) * 0.95))]
        print(f"Tiempo de respuesta de POST /capturas: mediana {statistics.median(tiempos) * 1000:.0f} ms, "
              f"p95 {p95 * 1000:.0f} ms, máximo {tiempos[-1] * 1000:.0f} ms (R05: debe ser < 1 s)")
    if args.verificar:
        verificar(args, slot, [r[0] for r in ok])


def verificar(args, slot: str, enviados: list[str]) -> None:
    """Espera a que los workers guarden un conteo por cada foto aceptada y mide el retraso de la cola."""
    sys.path.insert(0, str(RAIZ / "vision-service"))
    import db

    conn = db.conectar(args.database_url)
    limite = time.monotonic() + args.esperar * 60
    guardados = 0
    while time.monotonic() < limite:
        guardados = conn.execute('SELECT count(*) FROM "OccupancyReading" WHERE slot = %s AND "classroomId" = ANY(%s)',
                                 (slot, enviados)).fetchone()[0]
        print(f"  Conteos guardados: {guardados}/{len(enviados)}", end="\r")
        if guardados >= len(enviados):
            break
        time.sleep(5)
    print()
    # Retraso de la cola = desde que el backend recibió la foto (detectedAt) hasta que el worker guardó el conteo.
    fila = conn.execute(
        """SELECT extract(epoch FROM max(t)), extract(epoch FROM avg(t)) FROM (
             SELECT "createdAt" - "detectedAt" AS t FROM "OccupancyReading" WHERE slot = %s AND "classroomId" = ANY(%s)
           ) x""",
        (slot, enviados),
    ).fetchone()
    perdidas = len(enviados) - guardados
    print(f"Fotos perdidas: {perdidas} (R08: debe ser 0)")
    if fila[0] is not None:
        print(f"Retraso de la cola: máximo {fila[0]:.1f} s, promedio {fila[1]:.1f} s (R09: máximo < 600 s)")
    print("Nota: un reintento de la misma franja reemplaza el conteo; el retraso cuenta desde la recepción.")


def main() -> None:
    # Opciones comunes en cada comando ("escuchar --bloques 38 ..."): --bloques acepta varios valores y,
    # puesta antes del comando, se tragaría su nombre.
    comun = argparse.ArgumentParser(add_help=False)
    comun.add_argument("--backend", default="http://localhost:4000")
    comun.add_argument("--carpeta-fotos", type=Path, default=RAIZ / "vision-service" / "fotos_prueba")
    comun.add_argument("--bloques", nargs="+", help="Solo estos bloques (por defecto, todos)")

    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = ap.add_subparsers(dest="cmd", required=True)

    e = sub.add_parser("escuchar", parents=[comun], help="Responder a las órdenes 'capturar' por MQTT")
    e.add_argument("--mqtt-host", default="localhost")
    e.add_argument("--mqtt-port", type=int, default=1883)
    e.add_argument("--apagadas", nargs="*", help="Salones cuya cámara no responde (para probar la alerta)")
    e.add_argument("--retraso", type=float, default=3.0, help="Segundos máximos al azar antes de subir la foto")
    e.set_defaults(func=cmd_escuchar)

    c = sub.add_parser("carga", parents=[comun], help="Prueba de carga: N fotos en M minutos")
    c.add_argument("--fotos", type=int, default=600)
    c.add_argument("--minutos", type=float, default=10)
    c.add_argument("--slot", help="Franja de la prueba (por defecto, la hora actual: no pisa conteos reales)")
    c.add_argument("--verificar", action="store_true", help="Esperar los conteos en la base y medir el retraso")
    c.add_argument("--esperar", type=float, default=15, help="Minutos máximos esperando a los workers")
    c.add_argument("--database-url", default="postgresql://postgres:postgres@localhost:5432/smart_campus")
    c.set_defaults(func=cmd_carga)

    args = ap.parse_args()
    args.func(args)


if __name__ == "__main__":
    main()
