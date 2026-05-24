import { Card, CardContent, CardHeader, CardTitle } from "./ui/card";
import { Badge } from "./ui/badge";
import { 
  Table, TableBody, TableCell, TableHead, 
  TableHeader, TableRow 
} from "./ui/table";
import { Calendar, Clock, User, Users, CheckCircle, XCircle, AlertTriangle } from "lucide-react";
import { horarios, aulas } from "../utils/mockData";

export function Horarios() {
  const diasSemana = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes'];
  
  // Simulamos el cumplimiento de clases
  const getCumplimiento = () => {
    const random = Math.random();
    if (random > 0.8) return 'NO_DICTADA';
    if (random > 0.6) return 'PARCIAL';
    return 'CUMPLIDA';
  };

  const cumplimientoConfig = {
    CUMPLIDA: {
      icon: CheckCircle,
      color: 'text-green-600',
      bg: 'bg-green-100',
      badge: 'default' as const,
      label: 'Cumplida'
    },
    PARCIAL: {
      icon: AlertTriangle,
      color: 'text-yellow-600',
      bg: 'bg-yellow-100',
      badge: 'outline' as const,
      label: 'Parcial'
    },
    NO_DICTADA: {
      icon: XCircle,
      color: 'text-red-600',
      bg: 'bg-red-100',
      badge: 'destructive' as const,
      label: 'No Dictada'
    },
  };

  const horariosConCumplimiento = horarios.map(h => ({
    ...h,
    cumplimiento: getCumplimiento(),
    asistenciaReal: Math.floor(Math.random() * h.estudiantesEsperados) + 
                    (getCumplimiento() === 'CUMPLIDA' ? 5 : 0)
  }));

  const getAula = (aulaId: string) => {
    return aulas.find(a => a.id === aulaId);
  };

  // Estadísticas
  const totalClases = horariosConCumplimiento.length;
  const clasesCumplidas = horariosConCumplimiento.filter(h => h.cumplimiento === 'CUMPLIDA').length;
  const clasesParciales = horariosConCumplimiento.filter(h => h.cumplimiento === 'PARCIAL').length;
  const clasesNoDictadas = horariosConCumplimiento.filter(h => h.cumplimiento === 'NO_DICTADA').length;
  const tasaCumplimiento = ((clasesCumplidas / totalClases) * 100).toFixed(0);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h2 className="text-2xl font-bold text-gray-900">Integración con Sistema de Horarios</h2>
        <p className="text-gray-500 mt-1">
          Verificación automática del cumplimiento de clases programadas
        </p>
      </div>

      {/* Estadísticas */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card>
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-500">Clases Programadas</p>
                <p className="text-3xl font-bold text-gray-900 mt-1">{totalClases}</p>
              </div>
              <div className="bg-blue-100 p-3 rounded-lg">
                <Calendar className="w-8 h-8 text-blue-600" />
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-500">Cumplimiento</p>
                <p className="text-3xl font-bold text-green-600 mt-1">{tasaCumplimiento}%</p>
              </div>
              <div className="bg-green-100 p-3 rounded-lg">
                <CheckCircle className="w-8 h-8 text-green-600" />
              </div>
            </div>
            <p className="text-xs text-gray-500 mt-2">{clasesCumplidas} de {totalClases} clases</p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-500">Asistencia Parcial</p>
                <p className="text-3xl font-bold text-yellow-600 mt-1">{clasesParciales}</p>
              </div>
              <div className="bg-yellow-100 p-3 rounded-lg">
                <AlertTriangle className="w-8 h-8 text-yellow-600" />
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-500">No Dictadas</p>
                <p className="text-3xl font-bold text-red-600 mt-1">{clasesNoDictadas}</p>
              </div>
              <div className="bg-red-100 p-3 rounded-lg">
                <XCircle className="w-8 h-8 text-red-600" />
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Tabla de horarios por día */}
      {diasSemana.map(dia => {
        const clasesDelDia = horariosConCumplimiento.filter(h => h.diaSemana === dia);
        
        if (clasesDelDia.length === 0) return null;

        return (
          <Card key={dia}>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Calendar className="w-5 h-5" />
                {dia}
                <Badge variant="outline" className="ml-2">
                  {clasesDelDia.length} clase{clasesDelDia.length > 1 ? 's' : ''}
                </Badge>
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Horario</TableHead>
                      <TableHead>Aula</TableHead>
                      <TableHead>Curso</TableHead>
                      <TableHead>Profesor</TableHead>
                      <TableHead>Estudiantes</TableHead>
                      <TableHead>Asistencia Real</TableHead>
                      <TableHead>Estado</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {clasesDelDia.map(clase => {
                      const config = cumplimientoConfig[clase.cumplimiento as keyof typeof cumplimientoConfig];
                      const Icon = config.icon;
                      const aula = getAula(clase.aulaId);
                      const porcentajeAsistencia = ((clase.asistenciaReal / clase.estudiantesEsperados) * 100).toFixed(0);

                      return (
                        <TableRow key={clase.id}>
                          <TableCell>
                            <div className="flex items-center gap-2">
                              <Clock className="w-4 h-4 text-gray-400" />
                              <span className="font-medium">
                                {clase.horaInicio} - {clase.horaFin}
                              </span>
                            </div>
                          </TableCell>
                          <TableCell>
                            <div className="flex items-center gap-2">
                              <div className={`w-2 h-2 rounded-full ${
                                aula?.estadoActual === 'OCUPADA' ? 'bg-green-500' : 'bg-gray-400'
                              }`} />
                              <span className="font-medium">{aula?.nombre}</span>
                            </div>
                          </TableCell>
                          <TableCell>
                            <span className="font-medium text-gray-900">{clase.nombreCurso}</span>
                          </TableCell>
                          <TableCell>
                            <div className="flex items-center gap-2">
                              <User className="w-4 h-4 text-gray-400" />
                              <span>{clase.profesor}</span>
                            </div>
                          </TableCell>
                          <TableCell>
                            <div className="flex items-center gap-2">
                              <Users className="w-4 h-4 text-gray-400" />
                              <span>{clase.estudiantesEsperados}</span>
                            </div>
                          </TableCell>
                          <TableCell>
                            <div className="space-y-1">
                              <div className="flex items-center gap-2">
                                <span className="font-medium">{clase.asistenciaReal}</span>
                                <span className="text-xs text-gray-500">({porcentajeAsistencia}%)</span>
                              </div>
                              <div className="w-full bg-gray-200 rounded-full h-1.5">
                                <div 
                                  className={`h-1.5 rounded-full ${
                                    parseInt(porcentajeAsistencia) > 80 ? 'bg-green-500' :
                                    parseInt(porcentajeAsistencia) > 50 ? 'bg-yellow-500' : 'bg-red-500'
                                  }`}
                                  style={{ width: `${porcentajeAsistencia}%` }}
                                />
                              </div>
                            </div>
                          </TableCell>
                          <TableCell>
                            <div className="flex items-center gap-2">
                              <div className={`p-2 rounded-lg ${config.bg}`}>
                                <Icon className={`w-4 h-4 ${config.color}`} />
                              </div>
                              <Badge variant={config.badge}>
                                {config.label}
                              </Badge>
                            </div>
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </div>
            </CardContent>
          </Card>
        );
      })}

      {/* Información sobre integración */}
      <Card className="bg-blue-50 border-blue-200">
        <CardContent className="p-6">
          <div className="flex items-start gap-3">
            <div className="bg-blue-100 p-2 rounded-lg">
              <Calendar className="w-5 h-5 text-blue-600" />
            </div>
            <div>
              <h4 className="font-semibold text-blue-900 mb-2">
                Integración Automática con Sistema de Horarios
              </h4>
              <p className="text-sm text-blue-700 mb-2">
                El sistema compara automáticamente los horarios programados con la ocupación real detectada por los ESP32CAM.
                Esto permite:
              </p>
              <ul className="text-sm text-blue-700 space-y-1 list-disc list-inside">
                <li>Verificar que las clases se dicten según lo programado</li>
                <li>Detectar ausencias de profesores automáticamente</li>
                <li>Comparar asistencia esperada vs. asistencia real</li>
                <li>Generar alertas cuando hay inconsistencias significativas</li>
                <li>Optimizar el uso de espacios físicos basado en datos reales</li>
              </ul>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
