# Arquitectura para todo el campus

Propuesta para pasar de un bloque de prueba a **40 bloques × 15 salones = 600 salones**, uniendo este repositorio (plataforma: ESP32-CAM, MQTT, backend, PostgreSQL y dashboard) con el modelo de roles y el agente de [SmartClassrooms-Roles](https://github.com/Trerass/SmartClassrooms-Roles).

## 1. El problema de carga, con números

| Dato | Valor | Origen |
|---|---|---|
| Salones | 600 | 40 bloques × 15 salones |
| Analizar una foto (YOLOv8m + clasificador de roles) | ~2,3 s | Medido en un PC de 8 núcleos sin GPU |
| 600 fotos seguidas en un solo proceso | ~23 min | 600 × 2,3 s |
| Firmware actual (`esp32_cam_sender.ino`) | 1 foto cada 15 s por salón | `delay(15000)` |
| Con el firmware actual y 600 salones | 40 fotos por segundo, ~92 s de cálculo por cada segundo | **Imposible**: hay que cambiarlo |
| Conteos guardados por día (10 franjas) | ~6.000 filas, ~1,2 MB | La base de datos no es el problema |

**Conclusión:** lo que se satura es el modelo de visión, no la base de datos. Por eso:

1. Se toma **una foto por salón en cada franja de 90 minutos** (lunes a viernes, 6:00 a 21:00), haya clase o no, no cada 15 segundos.
2. Cada salón tiene un **desfase fijo** de hasta ±5 minutos, para que las fotos de una franja se repartan en 10 minutos.
3. Entre las cámaras y el modelo hay una **cola**: la cámara entrega la foto y se va, y varios **workers** la analizan a su ritmo.

## 2. Arquitectura

**La elegida, en una frase:** **orientada a eventos con una cola de trabajos** (productor–consumidor) para el sistema completo, **dos servicios** (un backend en Node.js organizado como monolito modular y un servicio de visión en Python) y **capas** dentro de cada servicio, con los principios **SOLID** como guía para escribir el código.

Hay dos tipos de decisiones de arquitectura:
- **Del sistema:** cómo se reparte en piezas y cómo se comunican esas piezas.
- **Del código:** cómo se organiza cada pieza por dentro.

### 2.1 Opciones para el sistema

| Arquitectura | Qué es | ¿Para este proyecto? |
|---|---|---|
| **Monolito** | Toda la aplicación en un solo programa | ❌ Sirve para el prototipo, pero con 600 salones el modelo de visión frenaría la web |
| **Monolito modular** | Un solo programa, dividido en módulos bien separados | ✅ **Para el backend** |
| **Microservicios** | Muchos servicios pequeños, cada uno con su base de datos | ❌ Demasiado para 2 personas: más despliegues, más fallas de red y más cosas que vigilar |
| **Orientada a eventos** | Las piezas se avisan por mensajes (MQTT, colas) en vez de llamarse y esperar | ✅ **Elegida:** las cámaras ya hablan por MQTT |
| **Productor–consumidor (cola de trabajos)** | Unos generan tareas y otros las procesan a su ritmo | ✅ **Elegida:** resuelve el pico de fotos |
| **Serverless** | Funciones en la nube que se encienden solo cuando llega algo | ❌ El modelo tarda en cargar cada vez que se enciende y necesita mucha memoria. Además, depende de un proveedor de nube |
| **Edge (procesar en el borde)** | El análisis se hace cerca de la cámara y solo viaja el conteo | 🟡 Buena para la privacidad, pero son 40 equipos que mantener. Queda como evolución futura (ver 2.6) |
| **Lambda / Kappa (big data)** | Para millones de eventos por segundo | ❌ Exagerado: aquí son unas 6.000 fotos al día |

### 2.2 Opciones para organizar el código

| Arquitectura | Qué es | ¿Para este proyecto? |
|---|---|---|
| **En capas** | Entrada → reglas → datos | ✅ **Elegida:** simple y fácil de entender para el equipo |
| **Hexagonal / limpia** | Las reglas en el centro y todo lo externo conectado por "puertos" | 🟡 Se toma solo una idea: que las reglas no dependan de Express ni de Prisma. Aplicarla completa obliga a crear muchas interfaces |
| **MVC** | Modelo, vista, controlador | Ya ocurre en el frontend con React. No hace falta en el backend |

### 2.3 Por qué esta combinación

1. **El cuello de botella es la visión,** con unos 2,3 s por foto. La cola absorbe el pico de 600 fotos, y para aguantar más carga se agregan workers sin cambiar el código.
2. **Las cámaras ya hablan por mensajes** (MQTT, en este repositorio). Los eventos son la forma natural de conectarlas: una cámara lenta o caída no frena a las demás.
3. **Son 2 personas.** Un backend modular y un servicio de visión se mantienen bien. Con microservicios se pasaría más tiempo cuidando la infraestructura que programando.
4. **Dos servicios porque son dos mundos distintos:** la web (Node.js) y el modelo de IA (Python, TensorFlow, YOLO). Separarlos permite escalar solo la visión.
5. **Las capas permiten probar las reglas solas,** como el tercio, el desfase, la ocupación y las alertas, sin cámaras ni base de datos.
6. **La base ya existe:** este repositorio tiene MQTT, PostgreSQL, Socket.IO y node-cron. Solo falta agregar la cola y los workers.

| Nivel | Qué se usa |
|---|---|
| Sistema | Orientada a eventos + productor–consumidor con cola Redis |
| Servicios | Backend Node.js (monolito modular) + servicio de visión Python (workers) |
| Dentro de cada servicio | Capas: entrada → reglas → datos |
| Código | Principios SOLID, donde ayudan |

### 2.4 Capas del backend

```mermaid
flowchart TB
    subgraph Entrada["Capa de entrada: cómo llegan las cosas"]
        R1[Rutas REST]
        R2[Suscriptor MQTT]
        R3[Socket.IO]
        R4[Tarea programada<br/>node-cron]
    end
    subgraph Reglas["Capa de reglas: qué decide el sistema"]
        S1[Programador de capturas<br/>franja + desfase]
        S2[Ocupación y resúmenes<br/>por bloque y piso]
        S3[Alertas]
    end
    subgraph Datos["Capa de datos: dónde se guarda"]
        D1[Prisma]
        D2[(PostgreSQL)]
    end
    R1 --> S2
    R2 --> S3
    R4 --> S1
    S1 --> D1
    S2 --> D1
    S3 --> D1
    D1 --> D2
```

| Módulo del backend | Capa de entrada | Capa de reglas | Capa de datos |
|---|---|---|---|
| Salones y bloques | `routes/buildings.ts`, `routes/classrooms.ts` | `services/occupancy.ts` | `repositories/classrooms.ts` |
| Capturas | `routes/captures.ts`, `jobs/scheduler.ts` | `services/scheduler.ts` (franja + desfase) | `repositories/readings.ts` |
| Alertas | `mqtt/client.ts`, `jobs/alerts.ts` | `services/alerts.ts` | `repositories/alerts.ts` |

Los nombres de archivo son una propuesta; los que ya existen se conservan. **Regla de dependencia:** la entrada llama a las reglas y las reglas llaman a los datos, nunca al revés. Ninguna regla importa Express, MQTT ni Socket.IO.

El servicio de visión tiene las mismas capas, más pequeñas: **entrada** (leer la cola), **reglas** (YOLOv8m + clasificador de roles, ya hechos en SmartClassrooms-Roles) y **datos** (guardar el conteo en PostgreSQL).

### 2.5 SOLID: principios, no arquitectura

SOLID no es una arquitectura. Son cinco principios para diseñar clases y módulos. Así se aplican aquí, sin crear capas de más:

| Principio | Qué significa | Ejemplo en este proyecto |
|---|---|---|
| **S**: una responsabilidad | Cada módulo tiene un solo motivo para cambiar | El programador decide *cuándo* capturar, pero no sabe de HTTP ni de MQTT. Otro módulo envía el comando |
| **O**: abierto a extensión | Se agrega comportamiento sin reescribir lo que funciona | Una alerta nueva (por ejemplo, "salón lleno fuera de horario") es una función más en `alerts`, sin tocar las demás |
| **L**: sustitución | Si algo cumple el mismo contrato, se puede cambiar por otro | El simulador de cámaras de la prueba de carga envía el mismo JSON que una ESP32-CAM real |
| **I**: interfaces pequeñas | Nadie depende de funciones que no usa | El worker solo necesita "dame la siguiente foto" y "guarda este conteo" |
| **D**: depender de contratos | Las reglas dependen de *qué* se hace, no de *con qué librería* | El cálculo de ocupación recibe números, no un objeto de Prisma, así que se prueba sin base de datos |

**Regla práctica:** solo se crea una interfaz cuando ya hay dos implementaciones reales, como la cámara real y el simulador. Si no, es código de más.

### 2.6 Evolución futura

Si el campus crece mucho más o la red se vuelve el problema, el siguiente paso es **edge**: un equipo por bloque analiza las fotos y envía solo el conteo. Con esta arquitectura ese cambio es pequeño:
- El worker se mueve de un servidor central a un equipo por bloque.
- En vez de leer de la cola central, recibe las fotos directo de las cámaras de su bloque.
- El backend, la base de datos, el dashboard y el agente no cambian, porque siguen recibiendo el mismo conteo.

## 3. Cuándo se toma la foto

- **Una foto por salón en cada franja, haya clase o no.** Así se sabe también si hay gente cuando no hay clase.
- **Franjas fijas de 90 minutos, solo de lunes a viernes,** desde las 6:00 hasta las 21:00: 6:00, 7:30, 9:00, 10:30, 12:00, 13:30, 15:00, 16:30, 18:00 y 19:30. Son **10 franjas al día**. Después de las 21:00 y los fines de semana no se toman fotos. *(La hora de inicio debe coincidir con el horario real que cargue el seed, T07.)*
- **Momento de la foto:** `inicio de la franja + 30 min + desfase(salón)`. Los 30 minutos son el tercio de una clase de 1,5 h. Una clase de 3 h ocupa dos franjas y tiene dos fotos (minutos 30 y 120), lo que además muestra si la gente se fue antes.
- **El desfase es fijo para cada salón:** `fnv1a(id) % 601 − 300` segundos, es decir ±5 min (`backend/src/services/scheduler.ts`). Las fotos de una franja se reparten en una **ventana de 10 minutos** y cada salón dispara siempre en el mismo minuto.
- **Por qué hacia el tercio:** los que llegan tarde ya entraron y casi nadie se ha ido.

```mermaid
gantt
    title Franja de las 7:30
    dateFormat HH:mm
    axisFormat %H:%M
    section Todos los salones
    Franja                         :a1, 07:30, 90m
    Fotos (min 30 ± 5)             :crit, f1, 07:55, 10m
```

**Qué se hace con cada foto** (`classify` en `backend/src/services/occupancy.ts`). Solo cuentan estudiantes e indeterminados: una persona de aseo o vigilancia no prueba que haya clase ni es uso indebido.

| | Hay gente | No hay nadie |
|---|---|---|
| **Hay clase** | Normal | Alerta `MISSED_CLASS` (clase no dictada) |
| **No hay clase** | Alerta `IRREGULAR_OCCUPANCY` (uso fuera de horario) | Normal |
| **No llegó foto** | "Sin datos" y alerta de mantenimiento; nunca cuenta como vacío | |

**Carga:** en cada franja llegan las 600 fotos repartidas en 10 minutos, unas **1 por segundo**. Con ~2,3 s por foto, **3 workers** procesan ~1,3 por segundo, así que la cola se vacía antes de que termine la ventana. En el día son 10 × 600 = **6.000 fotos**, y cada una deja solo una fila de números.

**Por qué no se satura:**
- El programador revisa cada minuto y solo envía el comando a los salones a los que les toca ese minuto (unos 40), nunca a los 600 juntos.
- El backend no analiza la foto: la deja en la cola de Redis y responde enseguida (202).
- La cámara reintenta 3 veces si no hay respuesta, esperando cada vez más tiempo más unos segundos al azar, para que no reintenten todas a la vez.
- Un reintento de la misma franja reemplaza el conteo por la clave `(salón, franja)` y no lo duplica.
- Si la cola pasa de 300 fotos, se genera una alerta: faltan workers.
- Una cámara que no está asignada a un salón se registra como viva, pero su foto no entra a la cola.

## 4. Componentes

```mermaid
flowchart LR
    subgraph Salon["Cada salón (×600)"]
        CAM[ESP32-CAM]
    end

    subgraph Backend["Backend Node.js"]
        PROG[Programador<br/>node-cron + horario]
        REC[POST /capturas<br/>recibe la foto]
        API[API REST<br/>bloques, pisos, salones]
        RT[Socket.IO<br/>una sala por bloque]
    end

    MQ[(MQTT<br/>Mosquitto)]
    COLA[(Cola<br/>Redis)]

    subgraph Vision["Servicio de visión Python (×3 workers)"]
        W[YOLOv8m +<br/>clasificador de roles]
    end

    DB[(PostgreSQL)]
    AG[Agente LLM<br/>herramientas sobre la BD]
    WEB[Dashboard React]

    PROG -- "comando capturar<br/>campus/eafit/aulas/{id}/capturar" --> MQ --> CAM
    CAM -- "foto JPEG + id + franja" --> REC
    REC -- "encola, responde 202" --> COLA
    COLA --> W
    W -- "conteo por rol<br/>(la foto se borra)" --> DB
    W -- "aviso" --> MQ --> RT
    RT --> WEB
    API --> DB
    WEB --> API
    WEB -- "preguntas" --> AG --> DB
```

| Pieza | Qué hace | Ya existe en |
|---|---|---|
| ESP32-CAM | Toma la foto **solo cuando recibe el comando** y la sube | `esp32-firmware/` (hoy envía cada 15 s: cambiar) |
| Programador | Cada minuto mira el horario y manda el comando a los salones a los que les toca ese minuto de su franja (todos, con o sin clase) | `backend/src/jobs/` (ya usa node-cron) |
| `POST /capturas` | Recibe la foto, la mete en la cola y responde 202 de inmediato | Nuevo |
| Cola (Redis) | Guarda las fotos pendientes; si llegan muchas, esperan su turno | Nuevo (un contenedor más en `docker-compose.yml`) |
| Workers de visión | Sacan fotos de la cola, cuentan por rol, guardan el conteo y borran la foto | Modelo de `SmartClassrooms-Roles/vision-service` |
| PostgreSQL | Salones, horarios, conteos y alertas. Nunca fotos | `backend/prisma/schema.prisma` |
| Socket.IO | Avisa al dashboard. Cada navegador recibe solo el bloque que está mirando | `backend/src/realtime.ts` |
| Agente | Responde preguntas con herramientas que consultan la base de datos | `SmartClassrooms-Roles/vision-service/agente.py` |

## 5. Recorrido de una foto

```mermaid
sequenceDiagram
    autonumber
    participant P as Programador
    participant M as MQTT
    participant C as ESP32-CAM 38-101
    participant B as POST /capturas
    participant Q as Cola Redis
    participant W as Worker de visión
    participant D as PostgreSQL
    participant S as Socket.IO
    participant N as Dashboard

    P->>M: capturar {franja: "2026-12-01T07:00/38-101"}
    M->>C: capturar
    C->>B: foto JPEG + aulaId + franja
    B->>Q: encolar
    B-->>C: 202 Recibida
    Q->>W: siguiente foto
    W->>W: YOLOv8m + clasificador (~2,3 s)
    W->>D: UPSERT conteo (aulaId, franja)
    W->>S: aula 38-101 actualizada
    S->>N: solo a quienes miran el bloque 38
```

- **Reintentos sin contar doble:** si la cámara reenvía la misma foto, el conteo se reemplaza gracias a la clave única `(aulaId, franja)`.
- **Si una cámara no responde:** a los 15 minutos de su orden la franja queda "sin datos" (no hay fila de conteo) y se genera una alerta de mantenimiento, que se cierra sola cuando el salón vuelve a enviar foto.

## 6. Cambios en la base de datos

```mermaid
erDiagram
    Building ||--o{ Classroom : tiene
    Classroom ||--o{ ClassSchedule : tiene
    Classroom ||--o{ OccupancyReading : tiene
    Classroom ||--o{ Device : tiene
    Classroom ||--o{ Alert : tiene

    Building {
        string id "38"
        string name
        int floors
    }
    Classroom {
        string id "38-101"
        string buildingId
        int floor
        int capacity
    }
    OccupancyReading {
        string classroomId
        string slot "franja, única con classroomId"
        int total
        int students
        int cleaning
        int security
        int undetermined
        datetime detectedAt
    }
```

- **`Building`, nuevo:** hoy el bloque es solo un texto dentro de `Classroom`. Como tabla aparte se pueden agregar datos por bloque (pisos, nombre).
- **`OccupancyReading` con roles:** hoy guarda solo `peopleCount`. Agrega estudiantes, aseo, seguridad e indeterminados, y una `slot` única por salón para evitar duplicados.
- **Índice para el resumen por bloque:** `(buildingId, detectedAt)`, para que la vista del campus se calcule con una sola consulta.
- **Seed:** generar los 40 bloques y sus 600 salones en `backend/prisma/seed.ts`.

## 7. Interfaz: campus → bloque → piso → salón

```mermaid
flowchart LR
    C["Campus<br/>40 bloques<br/>ocupación media por color"] --> B["Bloque 38<br/>pisos con su ocupación"]
    B --> P["Piso 1<br/>tarjetas de salones"]
    P --> S["Salón 38-101<br/>último conteo por rol,<br/>histórico y horario"]
    S -.-> A["Asistente<br/>preguntas sobre lo que se ve"]
```

| Vista | Ruta | Qué muestra | Datos (una sola petición) |
|---|---|---|---|
| Campus | `/` | 40 bloques en cuadrícula, coloreados por ocupación; buscador por id de salón | `GET /buildings` (resumen agregado en SQL) |
| Bloque | `/bloque/:id` | Pisos del bloque, con ocupación y alertas de cada piso | `GET /buildings/:id` |
| Piso | `/bloque/:id/piso/:n` | Tarjetas de salón (reutilizar `AulaCard`) con total, roles y % de capacidad | `GET /classrooms?building=&floor=` |
| Salón | `/aula/:aulaId` | Último conteo por rol, gráfica del día y la semana, horario (reutilizar `AulaDetalle`) | `GET /classrooms/:id` y `/readings` |
| Asistente | panel lateral | Chat con el agente | `POST /preguntar` |

- **Migas de pan** (Campus › Bloque 38 › Piso 1 › 38-101), para subir de nivel sin el botón Atrás.
- **Nunca se cargan los 600 salones a la vez:** cada vista pide solo su nivel.
- **Tiempo real por bloque:** el navegador se une a la sala de Socket.IO del bloque que está viendo.

## 8. El agente a escala

- **`ANALISIS` en memoria pasa a la base de datos:** sobrevive a los reinicios y la comparten todos los procesos.
- **`listar_salones` con 600 salones es demasiado texto para el modelo:** pasa a `listar_salones(bloque, piso)`.
- **Herramienta nueva `salones_mas_llenos(bloque=None, n=5)`:** hace el `ORDER BY` en SQL. Sin ella, "¿qué salón está más lleno?" necesitaría 600 llamadas.
- **`calcular_ocupacion(salon)` y `contar_personas(salon)`** siguen igual, pero leen de la base de datos.

## 9. División del trabajo (2 personas)

Primero, **juntos (medio día):** acordar los JSON de las rutas de la sección 7 y del aviso de Socket.IO. Con ese contrato fijo, cada uno trabaja con datos de prueba sin esperar al otro.

| | Persona A: datos y procesamiento | Persona B: interfaz y dispositivo |
|---|---|---|
| 1 | Esquema Prisma (`Building`, roles y `slot`) y seed de 600 salones | Navegación campus → bloque → piso → salón con datos de prueba |
| 2 | Rutas `GET /buildings`, `/buildings/:id`, `/classrooms?building=&floor=` | Vista de campus: cuadrícula de 40 bloques, colores y buscador |
| 3 | Redis en `docker-compose.yml`, `POST /capturas` y la cola | Vista de piso y salón, reutilizando `AulaCard` y `AulaDetalle` |
| 4 | Workers con el modelo de roles, guardando en PostgreSQL | Tiempo real por bloque con Socket.IO |
| 5 | Programador: franja + desfase y comando MQTT de captura | Firmware ESP32: tomar la foto solo al recibir el comando |
| 6 | Herramientas del agente sobre la base de datos | Panel del asistente en el dashboard |
| 7 | **Juntos:** prueba de carga con 600 fotos simuladas en 10 minutos; medir el retraso de la cola y ajustar el número de workers | |

**Cómo se reparte:** A es dueño de `backend/` y `vision-service/`, y B de `frontend/` y `esp32-firmware/`. Así nunca tocan los mismos archivos. Los cambios al contrato se acuerdan entre los dos antes de tocar código.

## 10. Pendiente de decidir

- **Dónde corren los workers:** un servidor con GPU haría que cada foto tarde mucho menos que 2,3 s. Hay que medirlo antes de comprar o reservar algo.
- **Alternativa en el borde:** un equipo pequeño por bloque (40 en total) analiza las fotos y envía solo el conteo. Así nada se satura en el centro y las fotos nunca salen del bloque, pero son 40 equipos que mantener.
