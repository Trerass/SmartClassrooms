"""API del agente: POST /preguntar. El backend la llama desde POST /api/preguntar.

    uvicorn agente_api:app --port 8001
"""
import logging

from fastapi import FastAPI, HTTPException
from pydantic import BaseModel

import agente

app = FastAPI(title="Agente de ocupación")


class Pregunta(BaseModel):
    pregunta: str


@app.post("/preguntar")
def preguntar(p: Pregunta):
    """Responde sobre la ocupación de los salones usando herramientas. Devuelve también los pasos."""
    if not p.pregunta.strip():
        raise HTTPException(400, "Escribe una pregunta.")
    try:
        cliente = agente.crear_cliente()
    except RuntimeError as e:
        raise HTTPException(503, str(e))
    try:
        return agente.preguntar(p.pregunta[:500], cliente)
    except Exception:
        logging.exception("Falló el agente")
        raise HTTPException(502, "El modelo de lenguaje no respondió. Revisa la clave o inténtalo de nuevo.")
