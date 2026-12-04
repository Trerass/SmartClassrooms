"""Pruebas del worker sin modelos, sin Redis y sin base de datos. Ejecutar: python test_worker.py"""
import json
from collections import Counter

import db
import worker

FOTO = b"\xff\xd8\xff\xe0 foto de prueba"


class RedisFalso:
    def __init__(self):
        self.ack, self.borradas = [], []

    def xack(self, stream, group, msg_id):
        self.ack.append(msg_id)

    def xdel(self, stream, msg_id):
        self.borradas.append(msg_id)


def analizar_ok(foto):
    assert foto.read() == FOTO
    dets = [{"conf": 0.9, "role": "estudiante"}, {"conf": 0.7, "role": "estudiante"}, {"conf": 0.8, "role": "persona_aseo"},
            {"conf": 0.5, "role": "indeterminado"}]
    return None, dets, Counter({"estudiante": 2, "persona_aseo": 1, "persona_seguridad": 0, "indeterminado": 1})


campos = {b"aulaId": b"38-101", b"slot": b"2026-12-01T07:30", b"recibidaEn": b"2026-12-01T12:52:10.000Z", b"foto": FOTO}

# Camino normal: guarda el conteo por rol, y solo después confirma y borra la foto; luego avisa.
r, guardadas, avisos, orden = RedisFalso(), [], [], []
r.xdel = lambda s, m: (orden.append("borrar"), r.borradas.append(m))
lectura = worker.procesar(r, b"1-0", campos, analizar_ok, lambda l: (orden.append("guardar"), guardadas.append(l)),
                          lambda l: avisos.append(worker.aviso(l)))
assert orden == ["guardar", "borrar"], orden
assert r.ack == [b"1-0"] and r.borradas == [b"1-0"]
assert guardadas[0] == {"aulaId": "38-101", "slot": "2026-12-01T07:30", "total": 4, "estudiantes": 2, "aseo": 1,
                        "seguridad": 0, "indeterminados": 1, "confianza": 0.725, "ocupado": True, "frameId": "1-0",
                        "detectadoEn": "2026-12-01T12:52:10.000Z"}, guardadas[0]
assert "foto" not in json.dumps(guardadas[0])  # nada de la imagen llega a la base
tema, mensaje = avisos[0]
assert tema == "campus/eafit/aulas/38-101/conteo"
assert json.loads(mensaje) == {"aulaId": "38-101", "slot": "2026-12-01T07:30", "total": 4, "estudiantes": 2, "aseo": 1,
                               "seguridad": 0, "indeterminados": 1}

# Si la base de datos falla, la foto NO se confirma ni se borra: queda pendiente para reintentar.
r = RedisFalso()


def guardar_falla(l):
    raise ConnectionError("base caída")


try:
    worker.procesar(r, b"2-0", campos, analizar_ok, guardar_falla, lambda l: None)
    raise AssertionError("debía fallar")
except ConnectionError:
    pass
assert r.ack == [] and r.borradas == []

# Una foto que el modelo no puede abrir se descarta (fallaría igual en cualquier worker) y no se guarda nada.
r, guardadas = RedisFalso(), []


def analizar_roto(foto):
    raise OSError("imagen cortada")


assert worker.procesar(r, b"3-0", campos, analizar_roto, guardadas.append, lambda l: None) is None
assert guardadas == [] and r.ack == [b"3-0"] and r.borradas == [b"3-0"]

# Salón vacío: 0 personas, sin ocupación.
r, guardadas = RedisFalso(), []
worker.procesar(r, b"4-0", campos, lambda f: (None, [], Counter()), guardadas.append, lambda l: None)
assert guardadas[0]["total"] == 0 and guardadas[0]["ocupado"] is False and guardadas[0]["confianza"] == 0.0

# Si falla el aviso MQTT, el conteo ya guardado no se pierde ni se reintenta.
r, guardadas = RedisFalso(), []


def aviso_falla(l):
    raise OSError("broker caído")


assert worker.procesar(r, b"5-0", campos, analizar_ok, guardadas.append, aviso_falla) is not None
assert len(guardadas) == 1 and r.borradas == [b"5-0"]


# La cola: primero reclama fotos de workers caídos, después lee nuevas.
class ColaFalsa:
    def __init__(self, reclamables, nuevas):
        self.reclamables, self.nuevas = reclamables, nuevas

    def xautoclaim(self, *a, **k):
        return [b"0-0", self.reclamables, []]

    def xreadgroup(self, *a, **k):
        return [[b"fotos", self.nuevas]] if self.nuevas else []


assert worker.siguiente(ColaFalsa([(b"7-0", campos)], [(b"8-0", campos)]), "w1")[0] == b"7-0"
assert worker.siguiente(ColaFalsa([(b"7-0", None)], [(b"8-0", campos)]), "w1")[0] == b"8-0"  # la reclamada ya no existía
assert worker.siguiente(ColaFalsa([], []), "w1") is None

# La URL de Prisma sirve para el worker.
assert db.url_para_psycopg("postgresql://u:p@h:5432/db?schema=public") == "postgresql://u:p@h:5432/db"
assert db.url_para_psycopg("postgresql://u:p@h/db?schema=public&sslmode=require") == "postgresql://u:p@h/db?sslmode=require"

print("OK")
