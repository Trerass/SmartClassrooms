"""Agente con herramientas que responde preguntas sobre la ocupación de los salones del campus.

Copia del agente de SmartClassrooms-Roles, adaptada a 600 salones: las herramientas ya no leen
un diccionario en memoria, sino el backend (GET /api/classrooms...), que lee PostgreSQL. Así el
agente ve lo mismo que el dashboard, sobrevive a reinicios y el % de ocupación sale de una sola regla
(backend/src/services/occupancy.ts).

    Pregunta ─► LLM ─► ¿herramienta? ─sí─► GET al backend ─► resultado al LLM ─► (repite)
                                    └no─► respuesta final

Configuración (nunca en el código): NVIDIA_API_KEY en el entorno o en vision-service/.env.
Opcionales: AGENTE_BASE_URL, AGENTE_MODELO, BACKEND_URL (por defecto http://localhost:4000/api).

Uso por consola (con el backend corriendo):

    python agente.py "¿Cuáles son los 3 salones más llenos del bloque 38?"
"""
from __future__ import annotations

import json
import os
import sys
import urllib.error
import urllib.request
from datetime import datetime
from pathlib import Path
from urllib.parse import quote

MAX_LLAMADAS = 6  # herramientas por pregunta; al llegar aquí el agente se detiene
MAX_RANKING = 20

SISTEMA = """Eres el asistente de ocupación de salones de la Universidad EAFIT.
El campus tiene bloques (por ejemplo el 38), cada bloque tiene pisos y cada salón tiene un id como 38-101
(bloque 38, piso 1). Respondes cuántas personas hay en cada salón, qué rol tienen
(estudiante, personal de aseo o personal de seguridad) y su ocupación frente a la capacidad.

Reglas:
- Usa SIEMPRE las herramientas para obtener datos. Nunca inventes conteos ni capacidades.
- Para porcentajes de ocupación usa calcular_ocupacion o salones_mas_llenos; no hagas la cuenta tú.
- Para "el más lleno" o rankings usa salones_mas_llenos; no recorras los salones uno por uno.
- Un salón "sin datos" no tiene foto en la última franja (por ejemplo, la cámara no la envió): no es lo
  mismo que vacío. Un salón con 0 personas sí está vacío.
- Si un salón o bloque no existe, dilo.
- Las personas "indeterminadas" son personas cuyo rol el modelo no pudo decidir: cuéntalas en el total,
  pero no las asignes a ningún rol.
- Si la pregunta no trata sobre los salones, di que solo puedes responder sobre su ocupación.
- Responde en español, en pocas frases y en texto plano: sin Markdown (nada de asteriscos, viñetas ni encabezados), porque el chat lo muestra tal cual."""


# ──────────────────────────────────────────────────────────────────────────────
# Lectura del backend
# ──────────────────────────────────────────────────────────────────────────────
def backend_url() -> str:
    return os.getenv("BACKEND_URL", "http://localhost:4000/api").rstrip("/")


def _get(ruta: str):
    """JSON del backend, o None si responde 404. Si el backend no responde, lanza OSError."""
    try:
        with urllib.request.urlopen(backend_url() + ruta, timeout=10) as r:
            return json.load(r)
    except urllib.error.HTTPError as e:
        if e.code == 404:
            return None
        raise


def _normalizar(salon: str) -> str:
    return str(salon).lower().replace("aula", "").replace("salón", "").replace("salon", "").strip()


def _hora(iso: str | None) -> str | None:
    return datetime.fromisoformat(iso.replace("Z", "+00:00")).astimezone().strftime("%H:%M") if iso else None


def _salon(salon: str) -> dict:
    """El salón con su último conteo, o {'error': ...} con lo que falta."""
    s = _normalizar(salon)
    data = _get(f"/classrooms/{quote(s, safe='')}")
    if data is None:
        return {"error": f"El salón '{salon}' no existe. Los ids tienen la forma 38-101 (bloque-piso y número)."}
    if data["total"] is None:
        return {"error": f"El salón {s} no tiene datos: no llegó foto en la última franja. Eso no significa que esté vacío."}
    return data


# ──────────────────────────────────────────────────────────────────────────────
# Herramientas
# ──────────────────────────────────────────────────────────────────────────────
def listar_salones(bloque: str, piso: int | None = None) -> dict:
    """Salones de un bloque (y piso, si se da) con su capacidad y último conteo. Nunca los 600 a la vez."""
    ruta = f"/classrooms?building={quote(str(bloque).strip(), safe='')}"
    if piso is not None:
        ruta += f"&floor={int(piso)}"
    filas = _get(ruta) or []
    if not filas:
        donde = f"el bloque {bloque}" + (f", piso {piso}" if piso is not None else "")
        return {"error": f"No hay salones registrados en {donde}."}
    return {"salones": [
        {"id": f["classroomId"], "piso": f["floor"], "capacidad": f["capacity"], "personas": f["total"],
         "ocupacion_pct": f["occupancyPct"], "tiene_datos": f["total"] is not None}
        for f in filas
    ]}


def contar_personas(salon: str) -> dict:
    """Conteo por rol de la última foto analizada del salón."""
    d = _salon(salon)
    if "error" in d:
        return d
    return {"salon": d["classroomId"], "total": d["total"],
            "por_rol": {"Estudiante": d["students"], "Aseo": d["cleaning"],
                        "Seguridad": d["security"], "Indeterminado": d["undetermined"]},
            "hora_analisis": _hora(d["detectedAt"])}


def calcular_ocupacion(salon: str) -> dict:
    """Ocupación con el % que calcula el backend. El modelo no pasa números: no puede equivocarlos."""
    d = _salon(salon)
    if "error" in d:
        return d
    personas, capacidad = d["total"], d["capacity"]
    return {"salon": d["classroomId"], "personas": personas, "capacidad": capacidad,
            "ocupacion_pct": d["occupancyPct"], "supera_capacidad": personas > capacidad,
            "cupos_libres": max(capacidad - personas, 0)}


def salones_mas_llenos(bloque: str | None = None, n: int = 5) -> dict:
    """Los n salones con mayor % de ocupación, del campus o de un bloque. Los salones sin datos no entran."""
    # shortcut: ordena en Python las filas del backend (600 como máximo); pasar a ORDER BY en SQL si el campus crece mucho.
    n = max(1, min(int(n), MAX_RANKING))
    ruta = "/classrooms" + (f"?building={quote(str(bloque).strip(), safe='')}" if bloque else "")
    filas = _get(ruta) or []
    if not filas:
        return {"error": f"No hay salones registrados{f' en el bloque {bloque}' if bloque else ''}."}
    con_datos = [f for f in filas if f["occupancyPct"] is not None]
    con_datos.sort(key=lambda f: f["occupancyPct"], reverse=True)
    return {"salones": [{"salon": f["classroomId"], "personas": f["total"], "capacidad": f["capacity"],
                         "ocupacion_pct": f["occupancyPct"]} for f in con_datos[:n]],
            "salones_sin_datos": len(filas) - len(con_datos)}


HERRAMIENTAS = {f.__name__: f for f in [listar_salones, contar_personas, calcular_ocupacion, salones_mas_llenos]}

_SALON = {"salon": {"type": "string", "description": "Id del salón, por ejemplo '38-101'."}}
ESQUEMAS = [
    {"type": "function", "function": {
        "name": "listar_salones",
        "description": "Lista los salones de un bloque (y opcionalmente de un piso) con su id, piso, capacidad, "
                       "personas y % de ocupación de la última foto. Úsala para conocer los ids o ver un piso.",
        "parameters": {"type": "object", "properties": {
            "bloque": {"type": "string", "description": "Id del bloque, por ejemplo '38'."},
            "piso": {"type": "integer", "description": "Número de piso, opcional."}},
            "required": ["bloque"]}}},
    {"type": "function", "function": {
        "name": "contar_personas",
        "description": "Devuelve cuántas personas detectó el modelo de visión en la última foto del salón, "
                       "en total y por rol (Estudiante, Aseo, Seguridad, Indeterminado), y la hora del análisis.",
        "parameters": {"type": "object", "properties": _SALON, "required": ["salon"]}}},
    {"type": "function", "function": {
        "name": "calcular_ocupacion",
        "description": "Calcula la ocupación de un salón con su última foto y su capacidad: personas, capacidad, "
                       "porcentaje, cupos libres y si se supera la capacidad. No hace falta llamar antes a otras herramientas.",
        "parameters": {"type": "object", "properties": _SALON, "required": ["salon"]}}},
    {"type": "function", "function": {
        "name": "salones_mas_llenos",
        "description": "Devuelve los n salones con mayor % de ocupación, de todo el campus o de un bloque, ya ordenados, "
                       "y cuántos salones no tienen datos. Úsala para preguntas como '¿qué salón está más lleno?'.",
        "parameters": {"type": "object", "properties": {
            "bloque": {"type": "string", "description": "Id del bloque, opcional; sin él busca en todo el campus."},
            "n": {"type": "integer", "description": f"Cuántos salones devolver (1 a {MAX_RANKING}, por defecto 5)."}},
            "required": []}}},
]


def ejecutar_herramienta(nombre: str, argumentos: str) -> dict:
    """Ejecuta la herramienta pedida. Los errores vuelven al modelo como texto, no detienen el agente."""
    if nombre not in HERRAMIENTAS:
        return {"error": f"La herramienta '{nombre}' no existe."}
    try:
        args = json.loads(argumentos or "{}")
        return HERRAMIENTAS[nombre](**args)
    except (json.JSONDecodeError, TypeError, ValueError) as e:
        return {"error": f"Argumentos inválidos para {nombre}: {e}"}
    except OSError:
        return {"error": "No se pudo consultar el backend de ocupación. Di que los datos no están disponibles ahora."}


# ──────────────────────────────────────────────────────────────────────────────
# Ciclo del agente (igual que en SmartClassrooms-Roles)
# ──────────────────────────────────────────────────────────────────────────────
def crear_cliente():
    from dotenv import load_dotenv
    from openai import OpenAI

    load_dotenv(Path(__file__).parent / ".env")
    clave = os.getenv("NVIDIA_API_KEY") or os.getenv("AGENTE_API_KEY")
    if not clave:
        raise RuntimeError("Falta la clave del modelo: define NVIDIA_API_KEY en el entorno o en vision-service/.env.")
    return OpenAI(api_key=clave, base_url=os.getenv("AGENTE_BASE_URL", "https://integrate.api.nvidia.com/v1"))


def modelo() -> str:
    return os.getenv("AGENTE_MODELO", "nvidia/nemotron-3.5-super-vl-120b-a12b")


def preguntar(pregunta: str, cliente=None, max_llamadas: int = MAX_LLAMADAS) -> dict:
    """Devuelve {'respuesta', 'pasos': [{herramienta, argumentos, resultado}], 'limite_alcanzado'}."""
    cliente = cliente or crear_cliente()
    mensajes = [{"role": "system", "content": SISTEMA}, {"role": "user", "content": pregunta}]
    pasos = []

    while True:
        # Al llegar al límite se le quitan las herramientas: debe responder con lo que ya tiene.
        sin_cupo = len(pasos) >= max_llamadas
        r = cliente.chat.completions.create(
            model=modelo(), messages=mensajes, temperature=0,
            **({} if sin_cupo else {"tools": ESQUEMAS, "tool_choice": "auto"}))
        msg = r.choices[0].message
        if sin_cupo or not msg.tool_calls:
            respuesta = (msg.content or "").strip()
            if sin_cupo:
                respuesta = (f"(Se alcanzó el límite de {max_llamadas} consultas a herramientas.) " + respuesta).strip()
            return {"respuesta": respuesta, "pasos": pasos, "limite_alcanzado": sin_cupo}

        mensajes.append({"role": "assistant", "content": msg.content or "",
                         "tool_calls": [{"id": t.id, "type": "function",
                                         "function": {"name": t.function.name, "arguments": t.function.arguments}}
                                        for t in msg.tool_calls]})
        for t in msg.tool_calls:
            if len(pasos) >= max_llamadas:
                resultado = {"error": "Límite de llamadas alcanzado; responde con la información que ya tienes."}
            else:
                resultado = ejecutar_herramienta(t.function.name, t.function.arguments)
                pasos.append({"herramienta": t.function.name, "argumentos": _legibles(t.function.arguments),
                              "resultado": resultado})
            mensajes.append({"role": "tool", "tool_call_id": t.id, "content": json.dumps(resultado, ensure_ascii=False)})


def _legibles(argumentos: str):
    """Argumentos como dict para mostrarlos; si el modelo mandó JSON roto, el texto tal cual."""
    try:
        return json.loads(argumentos or "{}")
    except json.JSONDecodeError:
        return argumentos


def main():
    if len(sys.argv) != 2:
        print('Uso: python agente.py "pregunta"')
        return 1
    res = preguntar(sys.argv[1])
    for i, p in enumerate(res["pasos"], 1):
        print(f"  [{i}] {p['herramienta']}({json.dumps(p['argumentos'], ensure_ascii=False)})")
        print(f"      → {json.dumps(p['resultado'], ensure_ascii=False)}")
    print(f"\nRespuesta: {res['respuesta']}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
