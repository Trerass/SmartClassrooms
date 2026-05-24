import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "./ui/card";
import { Button } from "./ui/button";
import { Badge } from "./ui/badge";
import { 
  FileText, Download, Calendar, TrendingUp, 
  Building2, BarChart3, PieChart, FileSpreadsheet 
} from "lucide-react";
import { 
  BarChart, Bar, PieChart as RechartsPie, Pie, Cell,
  XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer 
} from "recharts";
import { aulas, generarDatosHistoricos, calcularEstadisticas } from "../utils/mockData";

export function Reportes() {
  const [tipoReporte, setTipoReporte] = useState<'ocupacion' | 'asistencia' | 'comparativo'>('ocupacion');
  const [periodo, setPeriodo] = useState<'dia' | 'semana' | 'mes'>('dia');

  // Datos para reporte de ocupación por aula
  const datosOcupacionPorAula = aulas.map(aula => {
    const historicos = generarDatosHistoricos(aula.id, periodo);
    const stats = calcularEstadisticas(historicos);
    return {
      nombre: aula.id,
      ocupacion: parseFloat(stats.tasaOcupacion),
      horas: parseFloat(stats.horasOcupadas),
      capacidad: aula.capacidad,
    };
  });

  // Datos para gráfico de pastel
  const totalOcupadas = aulas.filter(a => a.estadoActual === 'OCUPADA').length;
  const totalVacias = aulas.filter(a => a.estadoActual === 'VACIA').length;
  const totalParciales = aulas.filter(a => a.estadoActual === 'PARCIAL').length;

  const datosPastel = [
    { name: 'Ocupadas', value: totalOcupadas, color: '#10b981' },
    { name: 'Vacías', value: totalVacias, color: '#9ca3af' },
    { name: 'Parciales', value: totalParciales, color: '#f59e0b' },
  ];

  // Datos de ocupación por hora del día (promedio de todas las aulas)
  const datosOcupacionPorHora = Array.from({ length: 24 }, (_, hora) => {
    let totalDispositivos = 0;
    let count = 0;

    aulas.forEach(aula => {
      const historicos = generarDatosHistoricos(aula.id, periodo);
      const lecturasHora = historicos.filter(l => {
        const h = new Date(l.timestamp).getHours();
        return h === hora;
      });

      lecturasHora.forEach(l => {
        totalDispositivos += l.totalDispositivos;
        count++;
      });
    });

    return {
      hora: `${hora}:00`,
      promedio: count > 0 ? Math.round(totalDispositivos / count) : 0,
    };
  });

  const generarReportePDF = () => {
    alert('Generando reporte PDF... (Funcionalidad simulada)');
  };

  const generarReporteExcel = () => {
    alert('Generando reporte Excel... (Funcionalidad simulada)');
  };

  const generarReporteCSV = () => {
    alert('Generando reporte CSV... (Funcionalidad simulada)');
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold text-gray-900">Generación de Reportes</h2>
          <p className="text-gray-500 mt-1">
            Análisis estadístico y exportación de datos
          </p>
        </div>

        <div className="flex gap-2">
          <Button variant="outline" onClick={generarReportePDF}>
            <FileText className="w-4 h-4 mr-2" />
            PDF
          </Button>
          <Button variant="outline" onClick={generarReporteExcel}>
            <FileSpreadsheet className="w-4 h-4 mr-2" />
            Excel
          </Button>
          <Button variant="default" onClick={generarReporteCSV}>
            <Download className="w-4 h-4 mr-2" />
            CSV
          </Button>
        </div>
      </div>

      {/* Selectores de tipo de reporte */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <BarChart3 className="w-5 h-5" />
            Configuración del Reporte
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div>
              <label className="text-sm font-medium text-gray-700 mb-2 block">
                Tipo de Reporte
              </label>
              <div className="flex flex-wrap gap-2">
                <Button
                  variant={tipoReporte === 'ocupacion' ? "default" : "outline"}
                  onClick={() => setTipoReporte('ocupacion')}
                >
                  Ocupación de Aulas
                </Button>
                <Button
                  variant={tipoReporte === 'asistencia' ? "default" : "outline"}
                  onClick={() => setTipoReporte('asistencia')}
                >
                  Asistencia a Clases
                </Button>
                <Button
                  variant={tipoReporte === 'comparativo' ? "default" : "outline"}
                  onClick={() => setTipoReporte('comparativo')}
                >
                  Comparativo
                </Button>
              </div>
            </div>

            <div>
              <label className="text-sm font-medium text-gray-700 mb-2 block">
                Período
              </label>
              <div className="flex flex-wrap gap-2">
                <Button
                  variant={periodo === 'dia' ? "default" : "outline"}
                  onClick={() => setPeriodo('dia')}
                >
                  <Calendar className="w-4 h-4 mr-2" />
                  Hoy
                </Button>
                <Button
                  variant={periodo === 'semana' ? "default" : "outline"}
                  onClick={() => setPeriodo('semana')}
                >
                  <Calendar className="w-4 h-4 mr-2" />
                  Semana
                </Button>
                <Button
                  variant={periodo === 'mes' ? "default" : "outline"}
                  onClick={() => setPeriodo('mes')}
                >
                  <Calendar className="w-4 h-4 mr-2" />
                  Mes
                </Button>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Resumen ejecutivo */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card>
          <CardContent className="p-6">
            <div className="flex items-center justify-between mb-4">
              <div className="bg-blue-100 p-3 rounded-lg">
                <TrendingUp className="w-6 h-6 text-blue-600" />
              </div>
              <Badge>
                {periodo === 'dia' ? 'Hoy' : periodo === 'semana' ? 'Esta semana' : 'Este mes'}
              </Badge>
            </div>
            <p className="text-sm text-gray-500">Tasa de Ocupación Promedio</p>
            <p className="text-3xl font-bold text-gray-900 mt-1">
              {(datosOcupacionPorAula.reduce((sum, a) => sum + a.ocupacion, 0) / datosOcupacionPorAula.length).toFixed(1)}%
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-6">
            <div className="flex items-center justify-between mb-4">
              <div className="bg-green-100 p-3 rounded-lg">
                <Building2 className="w-6 h-6 text-green-600" />
              </div>
              <Badge>Edificio 38</Badge>
            </div>
            <p className="text-sm text-gray-500">Aula Más Utilizada</p>
            <p className="text-3xl font-bold text-gray-900 mt-1">
              {datosOcupacionPorAula.reduce((max, a) => a.ocupacion > max.ocupacion ? a : max).nombre}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-6">
            <div className="flex items-center justify-between mb-4">
              <div className="bg-purple-100 p-3 rounded-lg">
                <PieChart className="w-6 h-6 text-purple-600" />
              </div>
              <Badge>
                {periodo === 'dia' ? 'Hoy' : periodo === 'semana' ? 'Esta semana' : 'Este mes'}
              </Badge>
            </div>
            <p className="text-sm text-gray-500">Horas de Uso Acumuladas</p>
            <p className="text-3xl font-bold text-gray-900 mt-1">
              {datosOcupacionPorAula.reduce((sum, a) => sum + a.horas, 0).toFixed(0)}h
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Gráficos */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <CardTitle>
              Tasa de Ocupación por Aula
              {periodo === 'dia' ? ' (Hoy)' : periodo === 'semana' ? ' (Esta semana)' : ' (Este mes)'}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={300}>
              <BarChart data={datosOcupacionPorAula}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                <XAxis 
                  dataKey="nombre" 
                  stroke="#6b7280"
                  tick={{ fontSize: 12 }}
                />
                <YAxis 
                  stroke="#6b7280"
                  tick={{ fontSize: 12 }}
                  label={{ value: '%', angle: -90, position: 'insideLeft' }}
                />
                <Tooltip 
                  contentStyle={{ 
                    backgroundColor: 'white', 
                    border: '1px solid #e5e7eb',
                    borderRadius: '8px'
                  }}
                  formatter={(value: number) => `${value.toFixed(1)}%`}
                />
                <Bar 
                  dataKey="ocupacion" 
                  fill="#3b82f6" 
                  name="Ocupación"
                  radius={[8, 8, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Distribución de Estados Actuales</CardTitle>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={300}>
              <RechartsPie>
                <Pie
                  data={datosPastel}
                  cx="50%"
                  cy="50%"
                  labelLine={false}
                  label={({ name, value }) => `${name}: ${value}`}
                  outerRadius={100}
                  fill="#8884d8"
                  dataKey="value"
                >
                  {datosPastel.map((entry) => (
                    <Cell key={`cell-${entry.name}`} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip />
                <Legend />
              </RechartsPie>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>
              Ocupación Promedio por Hora del Día
              {periodo === 'dia' ? ' (Hoy)' : periodo === 'semana' ? ' (Promedio semanal)' : ' (Promedio mensual)'}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={300}>
              <BarChart data={datosOcupacionPorHora}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                <XAxis 
                  dataKey="hora" 
                  stroke="#6b7280"
                  tick={{ fontSize: 12 }}
                />
                <YAxis
                  stroke="#6b7280"
                  tick={{ fontSize: 12 }}
                  label={{ value: 'Personas', angle: -90, position: 'insideLeft' }}
                />
                <Tooltip 
                  contentStyle={{ 
                    backgroundColor: 'white', 
                    border: '1px solid #e5e7eb',
                    borderRadius: '8px'
                  }}
                />
                <Legend />
                <Bar
                  dataKey="promedio"
                  fill="#10b981"
                  name="Promedio de Personas"
                  radius={[8, 8, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>

      {/* Tabla detallada */}
      <Card>
        <CardHeader>
          <CardTitle>Reporte Detallado por Aula</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-gray-200">
                  <th className="text-left py-3 px-4 text-sm font-medium text-gray-700">Aula</th>
                  <th className="text-left py-3 px-4 text-sm font-medium text-gray-700">Piso</th>
                  <th className="text-right py-3 px-4 text-sm font-medium text-gray-700">Capacidad</th>
                  <th className="text-right py-3 px-4 text-sm font-medium text-gray-700">Tasa Ocupación</th>
                  <th className="text-right py-3 px-4 text-sm font-medium text-gray-700">Horas Ocupada</th>
                  <th className="text-left py-3 px-4 text-sm font-medium text-gray-700">Estado Actual</th>
                </tr>
              </thead>
              <tbody>
                {datosOcupacionPorAula.map((dato, index) => {
                  const aula = aulas[index];
                  const estadoConfig = {
                    OCUPADA: { badge: 'default' as const, text: 'Ocupada' },
                    VACIA: { badge: 'secondary' as const, text: 'Vacía' },
                    PARCIAL: { badge: 'outline' as const, text: 'Parcial' },
                  };
                  const config = estadoConfig[aula.estadoActual];

                  return (
                    <tr key={dato.nombre} className="border-b border-gray-100 hover:bg-gray-50">
                      <td className="py-3 px-4 font-medium text-gray-900">{aula.nombre}</td>
                      <td className="py-3 px-4 text-gray-600">Piso {aula.piso}</td>
                      <td className="py-3 px-4 text-right text-gray-600">{dato.capacidad}</td>
                      <td className="py-3 px-4 text-right">
                        <span className="font-semibold text-blue-600">{dato.ocupacion.toFixed(1)}%</span>
                      </td>
                      <td className="py-3 px-4 text-right text-gray-600">{dato.horas}h</td>
                      <td className="py-3 px-4">
                        <Badge variant={config.badge}>{config.text}</Badge>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      {/* Información sobre automatización */}
      <Card className="bg-purple-50 border-purple-200">
        <CardContent className="p-6">
          <div className="flex items-start gap-3">
            <div className="bg-purple-100 p-2 rounded-lg">
              <FileText className="w-5 h-5 text-purple-600" />
            </div>
            <div>
              <h4 className="font-semibold text-purple-900 mb-2">
                Generación Automática de Reportes
              </h4>
              <p className="text-sm text-purple-700 mb-2">
                El sistema puede generar reportes automáticamente mediante Power Automate:
              </p>
              <ul className="text-sm text-purple-700 space-y-1 list-disc list-inside">
                <li>Reportes diarios enviados por correo cada mañana</li>
                <li>Reportes semanales de ocupación y cumplimiento de clases</li>
                <li>Reportes mensuales con análisis estadístico completo</li>
                <li>Alertas automáticas cuando se detectan anomalías</li>
                <li>Exportación a múltiples formatos (PDF, Excel, CSV)</li>
                <li>Integración con SharePoint para almacenamiento centralizado</li>
              </ul>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}