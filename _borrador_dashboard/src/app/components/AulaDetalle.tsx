import { useParams, Link } from "react-router";
import { useState, useMemo } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "./ui/card";
import { Badge } from "./ui/badge";
import { Button } from "./ui/button";
import { 
  ArrowLeft, Wifi, Bluetooth, Activity, Users, 
  TrendingUp, Clock, Download 
} from "lucide-react";
import { 
  LineChart, Line, AreaChart, Area, BarChart, Bar,
  XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer 
} from "recharts";
import { aulas, generarDatosHistoricos, calcularEstadisticas } from "../utils/mockData";

export function AulaDetalle() {
  const { aulaId } = useParams();
  const [periodo, setPeriodo] = useState<'24h' | '7d' | '30d'>('24h');
  
  const aula = aulas.find(a => a.id === aulaId);
  
  const datosHistoricos = useMemo(() => {
    if (!aula) return [];
    return generarDatosHistoricos(aula.id);
  }, [aula]);

  const estadisticas = useMemo(() => {
    return calcularEstadisticas(datosHistoricos);
  }, [datosHistoricos]);

  if (!aula) {
    return (
      <div className="text-center py-12">
        <p className="text-gray-500">Aula no encontrada</p>
        <Link to="/">
          <Button className="mt-4">Volver al Dashboard</Button>
        </Link>
      </div>
    );
  }

  // Preparar datos para gráficos
  const datosGrafico = datosHistoricos.slice(-48).map(lectura => {
    const fecha = new Date(lectura.timestamp);
    return {
      hora: fecha.toLocaleTimeString('es-CO', { hour: '2-digit', minute: '2-digit' }),
      horaCompleta: fecha.toLocaleString('es-CO', { 
        month: 'short', 
        day: 'numeric',
        hour: '2-digit', 
        minute: '2-digit' 
      }),
      wifi: lectura.wifi,
      ble: lectura.ble,
      total: lectura.totalDispositivos,
      ocupada: lectura.ocupada ? 1 : 0,
    };
  });

  // Datos agregados por hora
  const datosPorHora = datosHistoricos.reduce((acc, lectura) => {
    const hora = new Date(lectura.timestamp).getHours();
    if (!acc[hora]) {
      acc[hora] = { hora: `${hora}:00`, total: 0, count: 0 };
    }
    acc[hora].total += lectura.totalDispositivos;
    acc[hora].count += 1;
    return acc;
  }, {} as Record<number, { hora: string; total: number; count: number }>);

  const promediosPorHora = Object.values(datosPorHora).map(item => ({
    hora: item.hora,
    promedio: Math.round(item.total / item.count),
  }));

  const estadoConfig = {
    OCUPADA: { color: "bg-green-500", text: "Ocupada", badge: "default" as const },
    VACIA: { color: "bg-gray-400", text: "Vacía", badge: "secondary" as const },
    PARCIAL: { color: "bg-yellow-500", text: "Parcial", badge: "outline" as const },
  };

  const config = estadoConfig[aula.estadoActual];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Link to="/">
            <Button variant="outline" size="sm">
              <ArrowLeft className="w-4 h-4 mr-2" />
              Volver
            </Button>
          </Link>
          
          <div>
            <div className="flex items-center gap-3 mb-1">
              <div className={`w-4 h-4 rounded-full ${config.color}`} />
              <h2 className="text-2xl font-bold text-gray-900">{aula.nombre}</h2>
              <Badge variant={config.badge}>{config.text}</Badge>
            </div>
            <p className="text-gray-500">
              Edificio {aula.edificio} • Piso {aula.piso} • Capacidad: {aula.capacidad} personas
            </p>
          </div>
        </div>

        <Button variant="outline">
          <Download className="w-4 h-4 mr-2" />
          Exportar Datos
        </Button>
      </div>

      {/* Estadísticas principales */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-gray-500 flex items-center gap-2">
              <TrendingUp className="w-4 h-4" />
              Tasa de Ocupación
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-3xl font-bold text-blue-600">{estadisticas.tasaOcupacion}%</p>
            <p className="text-xs text-gray-500 mt-1">Últimas 24 horas</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-gray-500 flex items-center gap-2">
              <Users className="w-4 h-4" />
              Promedio Dispositivos
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-3xl font-bold text-green-600">{estadisticas.promedioDispositivos}</p>
            <p className="text-xs text-gray-500 mt-1">Por lectura</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-gray-500 flex items-center gap-2">
              <Clock className="w-4 h-4" />
              Horas Ocupada
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-3xl font-bold text-purple-600">{estadisticas.horasOcupadas}h</p>
            <p className="text-xs text-gray-500 mt-1">De 24 horas</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-gray-500 flex items-center gap-2">
              <Activity className="w-4 h-4" />
              Lecturas Totales
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-3xl font-bold text-orange-600">{estadisticas.totalLecturas}</p>
            <p className="text-xs text-gray-500 mt-1">Cada 15 minutos</p>
          </CardContent>
        </Card>
      </div>

      {/* Estado actual detallado */}
      <Card>
        <CardHeader>
          <CardTitle>Estado Actual</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
            <div className="flex items-center gap-3">
              <div className="bg-blue-100 p-3 rounded-lg">
                <Wifi className="w-6 h-6 text-blue-600" />
              </div>
              <div>
                <p className="text-sm text-gray-500">Dispositivos WiFi</p>
                <p className="text-2xl font-bold text-gray-900">{aula.ultimaLectura.wifi}</p>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <div className="bg-indigo-100 p-3 rounded-lg">
                <Bluetooth className="w-6 h-6 text-indigo-600" />
              </div>
              <div>
                <p className="text-sm text-gray-500">Dispositivos BLE</p>
                <p className="text-2xl font-bold text-gray-900">{aula.ultimaLectura.ble}</p>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <div className="bg-purple-100 p-3 rounded-lg">
                <Activity className="w-6 h-6 text-purple-600" />
              </div>
              <div>
                <p className="text-sm text-gray-500">Movimiento PIR</p>
                <p className="text-2xl font-bold text-gray-900">
                  {aula.ultimaLectura.movimiento ? 'Sí' : 'No'}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <div className="bg-green-100 p-3 rounded-lg">
                <Users className="w-6 h-6 text-green-600" />
              </div>
              <div>
                <p className="text-sm text-gray-500">Total Detectado</p>
                <p className="text-2xl font-bold text-gray-900">{aula.ultimaLectura.totalDispositivos}</p>
              </div>
            </div>
          </div>

          <div className="mt-4 pt-4 border-t border-gray-200">
            <p className="text-sm text-gray-500">
              Última actualización: {new Date(aula.ultimaLectura.timestamp).toLocaleString('es-CO')}
            </p>
          </div>
        </CardContent>
      </Card>

      {/* Gráfico de tendencia temporal */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle>Tendencia de Ocupación (Últimas 12 horas)</CardTitle>
            <div className="flex gap-2">
              {(['24h', '7d', '30d'] as const).map(p => (
                <Button
                  key={p}
                  variant={periodo === p ? "default" : "outline"}
                  size="sm"
                  onClick={() => setPeriodo(p)}
                  disabled={p !== '24h'}
                >
                  {p === '24h' ? '24h' : p === '7d' ? '7 días' : '30 días'}
                </Button>
              ))}
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <ResponsiveContainer width="100%" height={300}>
            <AreaChart data={datosGrafico}>
              <defs>
                <linearGradient id="colorTotal" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.3}/>
                  <stop offset="95%" stopColor="#3b82f6" stopOpacity={0}/>
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
              <XAxis 
                dataKey="hora" 
                stroke="#6b7280"
                tick={{ fontSize: 12 }}
              />
              <YAxis 
                stroke="#6b7280"
                tick={{ fontSize: 12 }}
              />
              <Tooltip 
                contentStyle={{ 
                  backgroundColor: 'white', 
                  border: '1px solid #e5e7eb',
                  borderRadius: '8px'
                }}
                labelFormatter={(label, payload) => {
                  if (payload && payload[0]) {
                    return payload[0].payload.horaCompleta;
                  }
                  return label;
                }}
              />
              <Legend />
              <Area 
                type="monotone" 
                dataKey="total" 
                stroke="#3b82f6" 
                fill="url(#colorTotal)" 
                name="Total Dispositivos"
                strokeWidth={2}
              />
            </AreaChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>

      {/* Gráficos WiFi vs BLE */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <CardTitle>Detección WiFi vs Bluetooth</CardTitle>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={250}>
              <LineChart data={datosGrafico}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                <XAxis 
                  dataKey="hora" 
                  stroke="#6b7280"
                  tick={{ fontSize: 12 }}
                />
                <YAxis 
                  stroke="#6b7280"
                  tick={{ fontSize: 12 }}
                />
                <Tooltip 
                  contentStyle={{ 
                    backgroundColor: 'white', 
                    border: '1px solid #e5e7eb',
                    borderRadius: '8px'
                  }}
                />
                <Legend />
                <Line 
                  type="monotone" 
                  dataKey="wifi" 
                  stroke="#3b82f6" 
                  name="WiFi"
                  strokeWidth={2}
                  dot={false}
                />
                <Line 
                  type="monotone" 
                  dataKey="ble" 
                  stroke="#6366f1" 
                  name="BLE"
                  strokeWidth={2}
                  dot={false}
                />
              </LineChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Promedio de Ocupación por Hora del Día</CardTitle>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={250}>
              <BarChart data={promediosPorHora}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                <XAxis 
                  dataKey="hora" 
                  stroke="#6b7280"
                  tick={{ fontSize: 12 }}
                />
                <YAxis 
                  stroke="#6b7280"
                  tick={{ fontSize: 12 }}
                />
                <Tooltip 
                  contentStyle={{ 
                    backgroundColor: 'white', 
                    border: '1px solid #e5e7eb',
                    borderRadius: '8px'
                  }}
                />
                <Bar 
                  dataKey="promedio" 
                  fill="#10b981" 
                  name="Promedio Dispositivos"
                  radius={[8, 8, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
