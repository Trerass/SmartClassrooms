"""Capa de datos del worker: guarda el conteo por rol en PostgreSQL. Nunca guarda la foto."""
from __future__ import annotations

import os
import uuid
from urllib.parse import parse_qsl, urlencode, urlsplit, urlunsplit

import psycopg


def url_para_psycopg(url: str) -> str:
    """La URL de Prisma trae ?schema=public, que psycopg no entiende: se quita."""
    partes = urlsplit(url)
    query = [(k, v) for k, v in parse_qsl(partes.query) if k != "schema"]
    return urlunsplit(partes._replace(query=urlencode(query)))


def conectar(url: str | None = None) -> psycopg.Connection:
    url = url or os.getenv("DATABASE_URL", "postgresql://postgres:postgres@localhost:5432/smart_campus")
    return psycopg.connect(url_para_psycopg(url), autocommit=True)


# UPSERT por (salón, franja): si la cámara reintenta y la misma foto se analiza dos veces, queda una sola fila.
SQL_GUARDAR = """
INSERT INTO "OccupancyReading"
    ("id", "classroomId", "slot", "peopleCount", "students", "cleaning", "security", "undetermined",
     "confidence", "occupied", "source", "frameId", "detectedAt")
VALUES (%(id)s, %(aulaId)s, %(slot)s, %(total)s, %(estudiantes)s, %(aseo)s, %(seguridad)s, %(indeterminados)s,
        %(confianza)s, %(ocupado)s, %(fuente)s, %(frameId)s, %(detectadoEn)s)
ON CONFLICT ("classroomId", "slot") DO UPDATE SET
    "peopleCount" = EXCLUDED."peopleCount", "students" = EXCLUDED."students", "cleaning" = EXCLUDED."cleaning",
    "security" = EXCLUDED."security", "undetermined" = EXCLUDED."undetermined",
    "confidence" = EXCLUDED."confidence", "occupied" = EXCLUDED."occupied", "source" = EXCLUDED."source",
    "frameId" = EXCLUDED."frameId", "detectedAt" = EXCLUDED."detectedAt"
"""


def guardar_conteo(conn: psycopg.Connection, lectura: dict) -> None:
    conn.execute(SQL_GUARDAR, {"id": uuid.uuid4().hex, "fuente": "roles", **lectura})
