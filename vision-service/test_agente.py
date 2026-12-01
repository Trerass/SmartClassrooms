"""Pruebas del agente con un LLM y un backend simulados (sin clave ni red). Ejecutar: python test_agente.py"""
import json
from types import SimpleNamespace as NS

import agente


def salon(id_, piso, capacidad, total, pct, roles=(0, 0, 0, 0)):
    return {"classroomId": id_, "name": f"Aula {id_}", "buildingId": id_.split("-")[0], "floor": piso,
            "capacity": capacidad, "total": total, "students": roles[0], "cleaning": roles[1],
            "security": roles[2], "undetermined": roles[3], "occupancyPct": pct,
            "detectedAt": "2026-12-01T12:30:00.000Z" if total is not None else None}


S = [salon("38-101", 1, 40, 17, 42.5, (13, 1, 1, 2)), salon("38-102", 1, 35, None, None),
     salon("38-201", 2, 45, 45, 100.0, (45, 0, 0, 0)), salon("19-101", 1, 30, 0, 0.0)]
RUTAS = {
    "/classrooms": S,
    "/classrooms?building=38": S[:3],
    "/classrooms?building=38&floor=1": S[:2],
    "/classrooms?building=99": [],
    **{f"/classrooms/{s['classroomId']}": s for s in S},
}
pedidas = []


def get_falso(ruta):
    pedidas.append(ruta)
    if ruta == "/caido":
        raise OSError("conexión rechazada")
    return RUTAS.get(ruta)


agente._get = get_falso

# Herramientas por separado.
c = agente.contar_personas("Aula 38-101")  # acepta el nombre además del id
assert c["total"] == 17 and c["por_rol"] == {"Estudiante": 13, "Aseo": 1, "Seguridad": 1, "Indeterminado": 2}
assert "no existe" in agente.contar_personas("38-999")["error"]
assert "no tiene datos" in agente.contar_personas("38-102")["error"]  # sin foto ≠ vacío
assert agente.calcular_ocupacion("38-101") == {"salon": "38-101", "personas": 17, "capacidad": 40,
                                               "ocupacion_pct": 42.5, "supera_capacidad": False, "cupos_libres": 23}
assert agente.calcular_ocupacion("19-101")["ocupacion_pct"] == 0.0  # 0 personas sí es vacío

p1 = agente.listar_salones("38", 1)["salones"]
assert [s["id"] for s in p1] == ["38-101", "38-102"] and p1[1]["tiene_datos"] is False
assert "No hay salones" in agente.listar_salones("99")["error"]

r = agente.salones_mas_llenos()
assert [s["salon"] for s in r["salones"]] == ["38-201", "38-101", "19-101"] and r["salones_sin_datos"] == 1
assert [s["salon"] for s in agente.salones_mas_llenos("38", 1)["salones"]] == ["38-201"]
assert len(agente.salones_mas_llenos(n=999)["salones"]) == 3  # n se limita a MAX_RANKING

# Argumentos malos y backend caído vuelven al modelo como error, no detienen el agente.
assert "inválidos" in agente.ejecutar_herramienta("listar_salones", '{"bloque": "38", "piso": "uno"}')["error"]
assert "no existe" in agente.ejecutar_herramienta("borrar_todo", "{}")["error"]
agente._get = lambda ruta: get_falso("/caido")
assert "backend" in agente.ejecutar_herramienta("contar_personas", '{"salon": "38-101"}')["error"]
agente._get = get_falso


# Ciclo completo con un LLM simulado.
def llamada(nombre, **args):
    return NS(id=f"call_{nombre}", function=NS(name=nombre, arguments=json.dumps(args)))


class LLMFalso:
    def __init__(self, *turnos):
        self.turnos, self.recibido = list(turnos), []
        self.chat = NS(completions=NS(create=self.create))

    def create(self, **kw):
        self.recibido.append(kw)
        t = self.turnos.pop(0)
        msg = NS(content=t, tool_calls=None) if isinstance(t, str) else NS(content="", tool_calls=t)
        return NS(choices=[NS(message=msg)])


llm = LLMFalso([llamada("salones_mas_llenos", bloque="38", n=1)], "El más lleno es el 38-201, al 100 %.")
res = agente.preguntar("¿Qué salón del 38 está más lleno?", llm)
assert res["respuesta"].startswith("El más lleno es el 38-201") and not res["limite_alcanzado"]
assert res["pasos"][0]["resultado"]["salones"][0]["salon"] == "38-201"
assert json.loads(llm.recibido[1]["messages"][-1]["content"])["salones"][0]["ocupacion_pct"] == 100.0

# Límite de llamadas: al agotarlo se le quitan las herramientas.
llm = LLMFalso([llamada("contar_personas", salon="38-101")], [llamada("contar_personas", salon="38-101")], "Listo.")
res = agente.preguntar("x", llm, max_llamadas=1)
assert res["limite_alcanzado"] and len(res["pasos"]) == 1 and "tools" not in llm.recibido[-1]

print("OK: todas las pruebas del agente pasaron")
