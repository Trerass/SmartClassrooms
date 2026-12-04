# Pruebas de integración y de carga

Cómo verificar la captura → cola → visión → dashboard con todo el sistema arriba. Los resultados se anotan al final de cada prueba, con fecha y equipo. Cada resultado alimenta la hoja de 'Verificación' del plan (R01-R16).

## Preparación

```powershell
docker compose up -d --build            # postgres, mosquitto, redis, backend, 3 workers y frontend
docker compose exec backend pnpm exec prisma migrate deploy
docker compose exec backend pnpm run prisma:seed      # 40 bloques, 600 salones, horario de ejemplo
```

El simulador usa el entorno de `vision-service` (`.\vision-service\.venv\Scripts\python.exe`), que ya trae `requests`, `paho-mqtt` y `psycopg`.

## T37 · Extremo a extremo con 1 salón

1. Abra el dashboard en `/aula/38-101` (debe decir "En vivo").
2. Simule la cámara del bloque 38: `python tools/simulador_camaras.py escuchar --bloques 38`
3. Envíe la orden a mano (sin esperar la franja):
   `docker exec smart-campus-mosquitto mosquitto_pub -t campus/eafit/aulas/38-101/capturar -q 1 -m '{\"slot\":\"2026-12-01T07:30\"}'`
4. Esperado: el simulador recibe un 202; `docker compose logs worker` muestra `38-101 2026-12-01T07:30: N personas`, y la página del salón se actualiza sola, sin recargar.

| Fecha | Cámara (real/simulador) | Resultado |
|---|---|---|
| 2026-12-04 | Simulador, bloque 38 | ✅ Orden → 202 en 14 ms → worker: 9 personas (8 estudiantes, 1 sin determinar) en 2,0 s → 1 fila en la base → foto borrada de la cola → aviso `occupancy:updated` al bloque 38 en vivo 3 s después de la orden |

## T38 · Carga con 600 salones (R05, R08, R09, R12)

```powershell
python tools/simulador_camaras.py carga --fotos 600 --minutos 10 --verificar
```

Reporta las respuestas 202, el tiempo de respuesta de `POST /api/capturas` (R05: menos de 1 s), las fotos perdidas (R08: 0) y el retraso de la cola entre la recepción y el conteo guardado (R09: máximo menos de 10 min). Después, para R12, revise que no quede ninguna foto: `docker compose exec redis redis-cli XLEN fotos` debe dar 0.

| Fecha | Workers | Equipo (CPU/GPU) | 202 | p95 respuesta | Perdidas | Retraso máx. | Retraso prom. |
|---|---|---|---|---|---|---|---|
| 2026-12-04 | 3 | PC Cristian (i5-13420H, CPU, Docker) | 600/600 | 36 ms (máx. 138 ms) | 0 | 2,0 s | 0,6 s |

Cola vacía al final (`XLEN fotos` = 0) y la base no tiene columnas binarias propias: no quedó ninguna foto (R12). Con 1 foto por segundo y ~2 s por análisis, 3 workers sobran: la cola nunca acumuló.

## T39 · Ajustar workers y desfase

Si el retraso máximo se acerca a 10 min, suba los workers (`docker compose up -d --scale worker=N`) y repita T38. Si con más workers no mejora (la CPU está al 100 %), amplíe la ventana del desfase (`MAX_OFFSET_SECONDS` en `backend/src/services/scheduler.ts`) o use GPU. Anote aquí el valor elegido y póngalo como `replicas` en `docker-compose.yml`.

## T40 · Reintentos y caídas (R06, R07, R10)

| Prueba | Cómo | Esperado |
|---|---|---|
| Reintento no cuenta doble (R06) | Corra dos veces `carga --fotos 5 --slot 2026-12-01T07:30` | Una sola fila por salón: `SELECT "classroomId", count(*) FROM "OccupancyReading" WHERE slot='2026-12-01T07:30' GROUP BY 1` da 1 |
| Cámara apagada (R07) | `escuchar --bloques 38 --apagadas 38-101` durante una franja real | A los 15 min de su orden, alerta de mantenimiento de 38-101 en el dashboard; se cierra cuando vuelve a enviar foto |
| Worker caído a mitad (R10) | En plena carga: `docker compose kill worker` sobre una réplica (`docker compose ps worker`) | Otro worker reclama su foto al minuto; al final, `--verificar` reporta 0 perdidas |
| Backend reiniciado (R10) | En plena carga: `docker compose restart backend` | Las cámaras reintentan; ninguna foto perdida |
| Redis reiniciado (R10) | En plena carga: `docker compose restart redis` | La cola se conserva (appendonly); ninguna foto perdida |

| Fecha | Prueba | Resultado |
|---|---|---|
| | | |

## T17 · Tiempo por foto en el servidor real

`docker compose logs worker` muestra el tiempo de cada análisis (`(2.3 s)`). Anote el promedio en el servidor donde va a correr, con y sin GPU:

| Fecha | Servidor | CPU / GPU | Segundos por foto |
|---|---|---|---|
| 2026-12-04 | PC de Cristian, no el servidor real | i5-13420H, CPU | 2,0-2,3 (solo foto entera) |
| 2026-12-04 | PC de Cristian, no el servidor real | i5-13420H, CPU | 6,7 con `MOSAICO=1`, foto de 1448×1086 |

Con mosaicos, 600 fotos × 6,7 s / 600 s de ventana ≈ 7 workers en CPU para no pasar de 10 min (R09). La prueba T38 de arriba se hizo sin mosaicos: hay que repetirla en T39.
