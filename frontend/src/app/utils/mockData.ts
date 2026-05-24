// Datos de configuracion inicial. No contiene telemetria simulada.

export interface LecturaAula {
  timestamp: string;
  aulaId: string;
  wifi: number;
  ble: number;
  movimiento: boolean;
  ocupada: boolean;
  totalDispositivos: number;
}

export type EstadoAula = 'OCUPADA' | 'VACIA' | 'PARCIAL' | 'SIN_DATOS';

export interface Aula {
  id: string;
  nombre: string;
  edificio: string;
  piso: number;
  capacidad: number;
  estadoActual: EstadoAula;
  ultimaLectura: LecturaAula | null;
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

export function generarDatosHistoricos(aulaId: string, periodo: 'dia' | 'semana' | 'mes' = 'dia'): LecturaAula[] {
  void aulaId;
  void periodo;
  return [];
}

// Aulas configuradas del edificio 38. Las lecturas reales empiezan al integrar camaras/sensores.
export const aulas: Aula[] = [
  {
    id: '38-101',
    nombre: 'Aula 38-101',
    edificio: '38',
    piso: 1,
    capacidad: 40,
    estadoActual: 'SIN_DATOS',
    ultimaLectura: null,
  },
  {
    id: '38-102',
    nombre: 'Aula 38-102',
    edificio: '38',
    piso: 1,
    capacidad: 35,
    estadoActual: 'SIN_DATOS',
    ultimaLectura: null,
  },
  {
    id: '38-201',
    nombre: 'Aula 38-201',
    edificio: '38',
    piso: 2,
    capacidad: 45,
    estadoActual: 'SIN_DATOS',
    ultimaLectura: null,
  },
  {
    id: '38-202',
    nombre: 'Aula 38-202',
    edificio: '38',
    piso: 2,
    capacidad: 50,
    estadoActual: 'SIN_DATOS',
    ultimaLectura: null,
  },
  {
    id: '38-301',
    nombre: 'Aula 38-301',
    edificio: '38',
    piso: 3,
    capacidad: 30,
    estadoActual: 'SIN_DATOS',
    ultimaLectura: null,
  },
  {
    id: '38-302',
    nombre: 'Laboratorio 38-302',
    edificio: '38',
    piso: 3,
    capacidad: 25,
    estadoActual: 'SIN_DATOS',
    ultimaLectura: null,
  },
];

// Horarios academicos de referencia. No son telemetria capturada.
export const horarios: HorarioClase[] = [
  {
    id: 'h1',
    aulaId: '38-101',
    nombreCurso: 'Programacion Orientada a Objetos',
    profesor: 'Dr. Carlos Ramirez',
    horaInicio: '07:00',
    horaFin: '09:00',
    diaSemana: 'Lunes',
    estudiantesEsperados: 35,
  },
  {
    id: 'h2',
    aulaId: '38-101',
    nombreCurso: 'Bases de Datos',
    profesor: 'Dra. Maria Gonzalez',
    horaInicio: '09:00',
    horaFin: '11:00',
    diaSemana: 'Lunes',
    estudiantesEsperados: 38,
  },
  {
    id: 'h3',
    aulaId: '38-102',
    nombreCurso: 'Calculo Diferencial',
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
    profesor: 'Ing. Ana Lopez',
    horaInicio: '10:00',
    horaFin: '12:00',
    diaSemana: 'Lunes',
    estudiantesEsperados: 42,
  },
  {
    id: 'h5',
    aulaId: '38-202',
    nombreCurso: 'Inteligencia Artificial',
    profesor: 'PhD. Roberto Martinez',
    horaInicio: '14:00',
    horaFin: '16:00',
    diaSemana: 'Lunes',
    estudiantesEsperados: 45,
  },
  {
    id: 'h6',
    aulaId: '38-302',
    nombreCurso: 'Lab. Vision por Computador',
    profesor: 'Ing. Patricia Sanchez',
    horaInicio: '08:00',
    horaFin: '10:00',
    diaSemana: 'Lunes',
    estudiantesEsperados: 20,
  },
];

export const alertas: Alerta[] = [];

export function calcularEstadisticas(lecturas: LecturaAula[]) {
  if (lecturas.length === 0) {
    return {
      tasaOcupacion: 'Sin datos',
      promedioDispositivos: 'Sin datos',
      totalLecturas: 'Sin datos',
      horasOcupadas: 'Sin datos',
    };
  }

  const ocupadas = lecturas.filter(l => l.ocupada).length;
  const tasaOcupacion = (ocupadas / lecturas.length) * 100;
  const promedioDispositivos = lecturas.reduce((sum, l) => sum + l.totalDispositivos, 0) / lecturas.length;

  return {
    tasaOcupacion: tasaOcupacion.toFixed(1),
    promedioDispositivos: promedioDispositivos.toFixed(1),
    totalLecturas: lecturas.length.toString(),
    horasOcupadas: ((ocupadas * 15) / 60).toFixed(1),
  };
}
