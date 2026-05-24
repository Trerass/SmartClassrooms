import { Card, CardContent, CardHeader, CardTitle } from "./ui/card";
import { Button } from "./ui/button";
import { Badge } from "./ui/badge";
import {
  FileText, Download, Calendar, TrendingUp,
  Building2, BarChart3, PieChart, FileSpreadsheet
} from "lucide-react";
import { aulas } from "../utils/mockData";
import type { ReactNode } from "react";

export function Reportes() {
  const generarReportePDF = () => {
    alert('No hay datos reales para generar reportes todavia.');
  };

  const generarReporteExcel = () => {
    alert('No hay datos reales para generar reportes todavia.');
  };

  const generarReporteCSV = () => {
    alert('No hay datos reales para generar reportes todavia.');
  };

  const estadoConfig = {
    OCUPADA: { badge: 'default' as const, text: 'Ocupada' },
    VACIA: { badge: 'secondary' as const, text: 'Vacia' },
    PARCIAL: { badge: 'outline' as const, text: 'Parcial' },
    SIN_DATOS: { badge: 'outline' as const, text: 'Sin datos' },
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold text-gray-900">Generacion de Reportes</h2>
          <p className="text-gray-500 mt-1">
            Los reportes se habilitaran cuando existan lecturas reales de ocupacion
          </p>
        </div>

        <div className="flex gap-2">
          <Button variant="outline" onClick={generarReportePDF} disabled>
            <FileText className="w-4 h-4 mr-2" />
            PDF
          </Button>
          <Button variant="outline" onClick={generarReporteExcel} disabled>
            <FileSpreadsheet className="w-4 h-4 mr-2" />
            Excel
          </Button>
          <Button variant="default" onClick={generarReporteCSV} disabled>
            <Download className="w-4 h-4 mr-2" />
            CSV
          </Button>
        </div>
      </div>

      <Card className="border-slate-200 bg-slate-50">
        <CardContent className="p-6">
          <div className="flex items-start gap-3">
            <div className="bg-slate-100 p-2 rounded-lg">
              <BarChart3 className="w-5 h-5 text-slate-600" />
            </div>
            <div>
              <h4 className="font-semibold text-slate-900 mb-1">Sin datos historicos</h4>
              <p className="text-sm text-slate-600">
                Esta seccion no muestra promedios, graficas ni exportaciones porque aun no se han integrado camaras o sensores.
              </p>
            </div>
          </div>
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <SummaryCard icon={<TrendingUp className="w-6 h-6 text-blue-600" />} label="Tasa de Ocupacion Promedio" value="Sin datos" badge="Pendiente" tone="bg-blue-100" />
        <SummaryCard icon={<Building2 className="w-6 h-6 text-green-600" />} label="Aula Mas Utilizada" value="Sin datos" badge="Edificio 38" tone="bg-green-100" />
        <SummaryCard icon={<PieChart className="w-6 h-6 text-purple-600" />} label="Horas de Uso Acumuladas" value="Sin datos" badge="Pendiente" tone="bg-purple-100" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <EmptyChart title="Tasa de Ocupacion por Aula" />
        <EmptyChart title="Distribucion de Estados Actuales" />
        <div className="lg:col-span-2">
          <EmptyChart title="Ocupacion Promedio por Hora del Dia" />
        </div>
      </div>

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
                  <th className="text-right py-3 px-4 text-sm font-medium text-gray-700">Tasa Ocupacion</th>
                  <th className="text-right py-3 px-4 text-sm font-medium text-gray-700">Horas Ocupada</th>
                  <th className="text-left py-3 px-4 text-sm font-medium text-gray-700">Estado Actual</th>
                </tr>
              </thead>
              <tbody>
                {aulas.map((aula) => {
                  const config = estadoConfig[aula.estadoActual];

                  return (
                    <tr key={aula.id} className="border-b border-gray-100 hover:bg-gray-50">
                      <td className="py-3 px-4 font-medium text-gray-900">{aula.nombre}</td>
                      <td className="py-3 px-4 text-gray-600">Piso {aula.piso}</td>
                      <td className="py-3 px-4 text-right text-gray-600">{aula.capacidad}</td>
                      <td className="py-3 px-4 text-right text-gray-600">Sin datos</td>
                      <td className="py-3 px-4 text-right text-gray-600">Sin datos</td>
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

      <Card className="bg-purple-50 border-purple-200">
        <CardContent className="p-6">
          <div className="flex items-start gap-3">
            <div className="bg-purple-100 p-2 rounded-lg">
              <FileText className="w-5 h-5 text-purple-600" />
            </div>
            <div>
              <h4 className="font-semibold text-purple-900 mb-2">
                Generacion Automatica de Reportes
              </h4>
              <p className="text-sm text-purple-700 mb-2">
                Cuando el sistema reciba lecturas reales, se podran generar:
              </p>
              <ul className="text-sm text-purple-700 space-y-1 list-disc list-inside">
                <li>Reportes diarios enviados por correo.</li>
                <li>Reportes semanales de ocupacion y cumplimiento de clases.</li>
                <li>Reportes mensuales con analisis estadistico.</li>
                <li>Exportacion a PDF, Excel y CSV.</li>
              </ul>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

function SummaryCard({
  icon,
  label,
  value,
  badge,
  tone
}: {
  icon: ReactNode;
  label: string;
  value: string;
  badge: string;
  tone: string;
}) {
  return (
    <Card>
      <CardContent className="p-6">
        <div className="flex items-center justify-between mb-4">
          <div className={`${tone} p-3 rounded-lg`}>
            {icon}
          </div>
          <Badge>{badge}</Badge>
        </div>
        <p className="text-sm text-gray-500">{label}</p>
        <p className="text-3xl font-bold text-gray-900 mt-1">{value}</p>
      </CardContent>
    </Card>
  );
}

function EmptyChart({ title }: { title: string }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
      </CardHeader>
      <CardContent className="h-[300px] flex flex-col items-center justify-center text-center">
        <Calendar className="w-12 h-12 text-slate-300 mb-4" />
        <p className="font-medium text-gray-900">Sin datos</p>
        <p className="text-sm text-gray-500 mt-1">
          La grafica se generara al recibir lecturas reales.
        </p>
      </CardContent>
    </Card>
  );
}
