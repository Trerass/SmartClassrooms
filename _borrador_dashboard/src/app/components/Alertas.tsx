import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "./ui/card";
import { Badge } from "./ui/badge";
import { Button } from "./ui/button";
import { 
  AlertTriangle, CheckCircle, XCircle, Clock, 
  Filter, ArrowUpDown 
} from "lucide-react";
import { alertas, aulas } from "../utils/mockData";
import { cn } from "./ui/utils";

type FiltroTipo = 'TODAS' | 'OCUPACION_IRREGULAR' | 'CLASE_NO_DICTADA' | 'SOBRECUPO' | 'MANTENIMIENTO';
type FiltroPrioridad = 'TODAS' | 'ALTA' | 'MEDIA' | 'BAJA';
type FiltroEstado = 'TODAS' | 'ACTIVAS' | 'RESUELTAS';

export function Alertas() {
  const [filtroTipo, setFiltroTipo] = useState<FiltroTipo>('TODAS');
  const [filtroPrioridad, setFiltroPrioridad] = useState<FiltroPrioridad>('TODAS');
  const [filtroEstado, setFiltroEstado] = useState<FiltroEstado>('ACTIVAS');

  const alertasFiltradas = alertas.filter(alerta => {
    if (filtroTipo !== 'TODAS' && alerta.tipo !== filtroTipo) return false;
    if (filtroPrioridad !== 'TODAS' && alerta.prioridad !== filtroPrioridad) return false;
    if (filtroEstado === 'ACTIVAS' && alerta.resuelta) return false;
    if (filtroEstado === 'RESUELTAS' && !alerta.resuelta) return false;
    return true;
  });

  const alertasActivas = alertas.filter(a => !a.resuelta);
  const alertasResueltas = alertas.filter(a => a.resuelta);

  const tipoConfig = {
    OCUPACION_IRREGULAR: {
      icon: AlertTriangle,
      color: 'text-yellow-600',
      bg: 'bg-yellow-100',
      label: 'Ocupación Irregular'
    },
    CLASE_NO_DICTADA: {
      icon: XCircle,
      color: 'text-red-600',
      bg: 'bg-red-100',
      label: 'Clase No Dictada'
    },
    SOBRECUPO: {
      icon: AlertTriangle,
      color: 'text-orange-600',
      bg: 'bg-orange-100',
      label: 'Sobrecupo'
    },
    MANTENIMIENTO: {
      icon: Clock,
      color: 'text-purple-600',
      bg: 'bg-purple-100',
      label: 'Mantenimiento'
    },
  };

  const prioridadConfig = {
    ALTA: { variant: 'destructive' as const, label: 'Alta' },
    MEDIA: { variant: 'default' as const, label: 'Media' },
    BAJA: { variant: 'secondary' as const, label: 'Baja' },
  };

  const getAulaNombre = (aulaId: string) => {
    const aula = aulas.find(a => a.id === aulaId);
    return aula?.nombre || aulaId;
  };

  const getTiempoTranscurrido = (timestamp: string) => {
    const ahora = new Date();
    const fecha = new Date(timestamp);
    const diff = ahora.getTime() - fecha.getTime();
    
    const minutos = Math.floor(diff / 60000);
    const horas = Math.floor(minutos / 60);
    
    if (horas > 0) return `Hace ${horas}h`;
    return `Hace ${minutos}m`;
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h2 className="text-2xl font-bold text-gray-900">Sistema de Alertas</h2>
        <p className="text-gray-500 mt-1">
          Monitoreo automático de inconsistencias y eventos relevantes
        </p>
      </div>

      {/* Resumen de alertas */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card>
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-500">Alertas Activas</p>
                <p className="text-3xl font-bold text-red-600 mt-1">{alertasActivas.length}</p>
              </div>
              <div className="bg-red-100 p-3 rounded-lg">
                <AlertTriangle className="w-8 h-8 text-red-600" />
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-500">Alertas Resueltas</p>
                <p className="text-3xl font-bold text-green-600 mt-1">{alertasResueltas.length}</p>
              </div>
              <div className="bg-green-100 p-3 rounded-lg">
                <CheckCircle className="w-8 h-8 text-green-600" />
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-500">Total de Alertas</p>
                <p className="text-3xl font-bold text-gray-900 mt-1">{alertas.length}</p>
              </div>
              <div className="bg-blue-100 p-3 rounded-lg">
                <ArrowUpDown className="w-8 h-8 text-blue-600" />
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Filtros */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Filter className="w-5 h-5" />
            Filtros
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="text-sm font-medium text-gray-700 mb-2 block">
                Tipo de Alerta
              </label>
              <div className="flex flex-wrap gap-2">
                {(['TODAS', 'OCUPACION_IRREGULAR', 'CLASE_NO_DICTADA', 'SOBRECUPO', 'MANTENIMIENTO'] as FiltroTipo[]).map(tipo => (
                  <Button
                    key={tipo}
                    variant={filtroTipo === tipo ? "default" : "outline"}
                    size="sm"
                    onClick={() => setFiltroTipo(tipo)}
                  >
                    {tipo === 'TODAS' ? 'Todas' : tipoConfig[tipo as keyof typeof tipoConfig]?.label}
                  </Button>
                ))}
              </div>
            </div>

            <div>
              <label className="text-sm font-medium text-gray-700 mb-2 block">
                Prioridad
              </label>
              <div className="flex flex-wrap gap-2">
                {(['TODAS', 'ALTA', 'MEDIA', 'BAJA'] as FiltroPrioridad[]).map(prioridad => (
                  <Button
                    key={prioridad}
                    variant={filtroPrioridad === prioridad ? "default" : "outline"}
                    size="sm"
                    onClick={() => setFiltroPrioridad(prioridad)}
                  >
                    {prioridad === 'TODAS' ? 'Todas' : prioridad}
                  </Button>
                ))}
              </div>
            </div>

            <div>
              <label className="text-sm font-medium text-gray-700 mb-2 block">
                Estado
              </label>
              <div className="flex flex-wrap gap-2">
                {(['TODAS', 'ACTIVAS', 'RESUELTAS'] as FiltroEstado[]).map(estado => (
                  <Button
                    key={estado}
                    variant={filtroEstado === estado ? "default" : "outline"}
                    size="sm"
                    onClick={() => setFiltroEstado(estado)}
                  >
                    {estado === 'TODAS' ? 'Todas' : estado}
                  </Button>
                ))}
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Lista de alertas */}
      <div className="space-y-3">
        <h3 className="text-lg font-semibold text-gray-900">
          {alertasFiltradas.length} alerta{alertasFiltradas.length !== 1 ? 's' : ''} encontrada{alertasFiltradas.length !== 1 ? 's' : ''}
        </h3>

        {alertasFiltradas.length === 0 ? (
          <Card>
            <CardContent className="p-12 text-center">
              <CheckCircle className="w-12 h-12 text-green-500 mx-auto mb-4" />
              <p className="text-gray-500">No hay alertas que coincidan con los filtros seleccionados</p>
            </CardContent>
          </Card>
        ) : (
          alertasFiltradas.map(alerta => {
            const config = tipoConfig[alerta.tipo];
            const Icon = config.icon;
            const prioridad = prioridadConfig[alerta.prioridad];

            return (
              <Card 
                key={alerta.id}
                className={cn(
                  "transition-all hover:shadow-md",
                  alerta.resuelta && "opacity-60"
                )}
              >
                <CardContent className="p-6">
                  <div className="flex items-start gap-4">
                    <div className={cn("p-3 rounded-lg", config.bg)}>
                      <Icon className={cn("w-6 h-6", config.color)} />
                    </div>

                    <div className="flex-1 min-w-0">
                      <div className="flex items-start justify-between gap-4 mb-2">
                        <div className="flex items-center gap-2 flex-wrap">
                          <h4 className="font-semibold text-gray-900">{config.label}</h4>
                          <Badge variant={prioridad.variant}>
                            Prioridad {prioridad.label}
                          </Badge>
                          {alerta.resuelta && (
                            <Badge variant="outline" className="bg-green-50 text-green-700 border-green-200">
                              ✓ Resuelta
                            </Badge>
                          )}
                        </div>
                        
                        <span className="text-sm text-gray-500 whitespace-nowrap">
                          {getTiempoTranscurrido(alerta.timestamp)}
                        </span>
                      </div>

                      <p className="text-gray-700 mb-3">{alerta.mensaje}</p>

                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-4 text-sm text-gray-500">
                          <span>📍 {getAulaNombre(alerta.aulaId)}</span>
                          <span>🕒 {new Date(alerta.timestamp).toLocaleString('es-CO')}</span>
                        </div>

                        {!alerta.resuelta && (
                          <Button size="sm" variant="outline">
                            Marcar como resuelta
                          </Button>
                        )}
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            );
          })
        )}
      </div>
    </div>
  );
}
