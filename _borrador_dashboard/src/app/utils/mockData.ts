// Datos simulados para el sistema de monitoreo de aulas

export interface LecturaAula {
  timestamp: string;
  aulaId: string;
  wifi: number;
  ble: number;
  movimiento: boolean;
  ocupada: boolean;
  totalDispositivos: number;
}

export interface Aula {
  id: string;
  nombre: string;
  edificio: string;
  piso: number;
  capacidad: number;
  estadoActual: 'OCUPADA' | 'VACIA' | 'PARCIAL';
  ultimaLectura: LecturaAula;
}

export interface HorarioClase {
  id: string;
  aulaId: string;
  nombreCurso: string;
  profesor: string;
  horaInicio: string;
  horaFin: string;
  diaSemana: string;
  estudiantesEsperados: number;
}

export interface Alerta {
  id: string;
  tipo: 'OCUPACION_IRREGULAR' | 'CLASE_NO_DICTADA' | 'SOBRECUPO' | 'MANTENIMIENTO';
  aulaId: string;
  mensaje: string;
  timestamp: string;
  prioridad: 'ALTA' | 'MEDIA' | 'BAJA';
  resuelta: boolean;
}

// Genera datos históricos de las últimas 24 horas
export function generarDatosHistoricos(aulaId: string, periodo: 'dia' | 'semana' | 'mes' = 'dia'): LecturaAula[] {
  const datos: LecturaAula[] = [];
  const ahora = new Date();

  // Determinar número de lecturas según el período
  // Cada lectura = 15 minutos
  const lecturasSegunPeriodo = {
    dia: 96,     // 24 horas × 4 lecturas/hora
    semana: 672, // 7 días × 96 lecturas/día
    mes: 2880,   // 30 días × 96 lecturas/día
  };

  const numLecturas = lecturasSegunPeriodo[periodo];

  // Generar lecturas
  for (let i = numLecturas; i >= 0; i--) {
    const timestamp = new Date(ahora.getTime() - i * 15 * 60 * 1000);
    const hora = timestamp.getHours();

    // Simular patrones de ocupación (más ocupación entre 7am-9pm)
    const esHorarioActivo = hora >= 7 && hora <= 21;
    const probabilidadOcupacion = esHorarioActivo ? 0.7 : 0.1;
    const ocupada = Math.random() < probabilidadOcupacion;

    const wifi = ocupada ? Math.floor(Math.random() * 25) + 5 : Math.floor(Math.random() * 3);
    const ble = ocupada ? Math.floor(Math.random() * 35) + 10 : Math.floor(Math.random() * 5);
    const movimiento = ocupada ? Math.random() > 0.3 : Math.random() > 0.9;

    datos.push({
      timestamp: timestamp.toISOString(),
      aulaId,
      wifi,
      ble,
      movimiento,
      ocupada,
      totalDispositivos: wifi + ble,
    });
  }

  return datos;
}

// Aulas del edificio 38
export const aulas: Aula[] = [
  {
    id: '38-101',
    nombre: 'Aula 38-101',
    edificio: '38',
    piso: 1,
    capacidad: 40,
    estadoActual: 'OCUPADA',
    ultimaLectura: {
      timestamp: new Date().toISOString(),
      aulaId: '38-101',
      wifi: 18,
      ble: 22,
      movimiento: true,
      ocupada: true,
      totalDispositivos: 40,
    },
  },
  {
    id: '38-102',
    nombre: 'Aula 38-102',
    edificio: '38',
    piso: 1,
    capacidad: 35,
    estadoActual: 'VACIA',
    ultimaLectura: {
      timestamp: new Date().toISOString(),
      aulaId: '38-102',
      wifi: 1,
      ble: 2,
      movimiento: false,
      ocupada: false,
      totalDispositivos: 3,
    },
  },
  {
    id: '38-201',
    nombre: 'Aula 38-201',
    edificio: '38',
    piso: 2,
    capacidad: 45,
    estadoActual: 'OCUPADA',
    ultimaLectura: {
      timestamp: new Date().toISOString(),
      aulaId: '38-201',
      wifi: 20,
      ble: 28,
      movimiento: true,
      ocupada: true,
      totalDispositivos: 48,
    },
  },
  {
    id: '38-202',
    nombre: 'Aula 38-202',
    edificio: '38',
    piso: 2,
    capacidad: 50,
    estadoActual: 'PARCIAL',
    ultimaLectura: {
      timestamp: new Date().toISOString(),
      aulaId: '38-202',
      wifi: 8,
      ble: 12,
      movimiento: true,
      ocupada: true,
      totalDispositivos: 20,
    },
  },
  {
    id: '38-301',
    nombre: 'Aula 38-301',
    edificio: '38',
    piso: 3,
    capacidad: 30,
    estadoActual: 'VACIA',
    ultimaLectura: {
      timestamp: new Date().toISOString(),
      aulaId: '38-301',
      wifi: 0,
      ble: 1,
      movimiento: false,
      ocupada: false,
      totalDispositivos: 1,
    },
  },
  {
    id: '38-302',
    nombre: 'Laboratorio 38-302',
    edificio: '38',
    piso: 3,
    capacidad: 25,
    estadoActual: 'OCUPADA',
    ultimaLectura: {
      timestamp: new Date().toISOString(),
      aulaId: '38-302',
      wifi: 15,
      ble: 18,
      movimiento: true,
      ocupada: true,
      totalDispositivos: 33,
    },
  },
];

// Horarios de la semana actual
export const horarios: HorarioClase[] = [
  {
    id: 'h1',
    aulaId: '38-101',
    nombreCurso: 'Programación Orientada a Objetos',
    profesor: 'Dr. Carlos Ramírez',
    horaInicio: '07:00',
    horaFin: '09:00',
    diaSemana: 'Lunes',
    estudiantesEsperados: 35,
  },
  {
    id: 'h2',
    aulaId: '38-101',
    nombreCurso: 'Bases de Datos',
    profesor: 'Dra. María González',
    horaInicio: '09:00',
    horaFin: '11:00',
    diaSemana: 'Lunes',
    estudiantesEsperados: 38,
  },
  {
    id: 'h3',
    aulaId: '38-102',
    nombreCurso: 'Cálculo Diferencial',
    profesor: 'Dr. Juan Torres',
    horaInicio: '07:00',
    horaFin: '09:00',
    diaSemana: 'Lunes',
    estudiantesEsperados: 30,
  },
  {
    id: 'h4',
    aulaId: '38-201',
    nombreCurso: 'Estructuras de Datos',
    profesor: 'Ing. Ana López',
    horaInicio: '10:00',
    horaFin: '12:00',
    diaSemana: 'Lunes',
    estudiantesEsperados: 42,
  },
  {
    id: 'h5',
    aulaId: '38-202',
    nombreCurso: 'Inteligencia Artificial',
    profesor: 'PhD. Roberto Martínez',
    horaInicio: '14:00',
    horaFin: '16:00',
    diaSemana: 'Lunes',
    estudiantesEsperados: 45,
  },
  {
    id: 'h6',
    aulaId: '38-302',
    nombreCurso: 'Lab. Visión por Computador',
    profesor: 'Ing. Patricia Sánchez',
    horaInicio: '08:00',
    horaFin: '10:00',
    diaSemana: 'Lunes',
    estudiantesEsperados: 20,
  },
];

// Alertas del sistema
export const alertas: Alerta[] = [
  {
    id: 'a1',
    tipo: 'CLASE_NO_DICTADA',
    aulaId: '38-102',
    mensaje: 'Clase de Cálculo Diferencial (07:00-09:00) no registra ocupación. Profesor: Dr. Juan Torres',
    timestamp: new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString(),
    prioridad: 'ALTA',
    resuelta: false,
  },
  {
    id: 'a2',
    tipo: 'SOBRECUPO',
    aulaId: '38-201',
    mensaje: 'Aula 38-201 registra 48 dispositivos detectados. Capacidad máxima: 45 personas.',
    timestamp: new Date(Date.now() - 30 * 60 * 1000).toISOString(),
    prioridad: 'MEDIA',
    resuelta: false,
  },
  {
    id: 'a3',
    tipo: 'OCUPACION_IRREGULAR',
    aulaId: '38-301',
    mensaje: 'Aula 38-301 registra ocupación sin clase programada en horario actual.',
    timestamp: new Date(Date.now() - 45 * 60 * 1000).toISOString(),
    prioridad: 'BAJA',
    resuelta: true,
  },
  {
    id: 'a4',
    tipo: 'MANTENIMIENTO',
    aulaId: '38-302',
    mensaje: 'ESP32 del aula 38-302 no ha enviado datos en los últimos 30 minutos.',
    timestamp: new Date(Date.now() - 15 * 60 * 1000).toISOString(),
    prioridad: 'ALTA',
    resuelta: false,
  },
];

// Calcular estadísticas
export function calcularEstadisticas(lecturas: LecturaAula[]) {
  const ocupadas = lecturas.filter(l => l.ocupada).length;
  const tasaOcupacion = (ocupadas / lecturas.length) * 100;
  const promedioDispositivos = lecturas.reduce((sum, l) => sum + l.totalDispositivos, 0) / lecturas.length;
  
  return {
    tasaOcupacion: tasaOcupacion.toFixed(1),
    promedioDispositivos: promedioDispositivos.toFixed(1),
    totalLecturas: lecturas.length,
    horasOcupadas: ((ocupadas * 15) / 60).toFixed(1),
  };
}
