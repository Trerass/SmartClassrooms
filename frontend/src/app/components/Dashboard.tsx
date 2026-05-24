import { useState, useEffect } from "react";
import { AulaCard } from "./AulaCard";
import { Card, CardContent, CardHeader, CardTitle } from "./ui/card";
import { Building2, Users, TrendingUp, Clock, AlertTriangle, Radio } from "lucide-react";
import { aulas, alertas } from "../utils/mockData";
import { Badge } from "./ui/badge";

export function Dashboard() {
  const [currentTime, setCurrentTime] = useState(new Date());

  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentTime(new Date());
    }, 1000);

    return () => clearInterval(timer);
  }, []);

  const totalAulas = aulas.length;
  const aulasConLectura = aulas.filter(a => a.ultimaLectura);
  const aulasOcupadas = aulasConLectura.filter(a => a.estadoActual === 'OCUPADA').length;
  const aulasVacias = aulasConLectura.filter(a => a.estadoActual === 'VACIA').length;
  const totalDispositivos = aulasConLectura.reduce((sum, a) => sum + (a.ultimaLectura?.totalDispositivos ?? 0), 0);
  const alertasActivas = alertas.filter(a => !a.resuelta).length;
  const tasaOcupacion = aulasConLectura.length > 0 ? ((aulasOcupadas / totalAulas) * 100).toFixed(0) : null;
  const hayLecturas = aulasConLectura.length > 0;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold text-gray-900">Dashboard en Tiempo Real</h2>
          <p className="text-gray-500 mt-1">
            Edificio 38 listo para recibir lecturas de camaras y sensores
          </p>
        </div>

        <div className="text-right">
          <p className="text-sm text-gray-500">Hora actual</p>
          <p className="text-2xl font-bold text-gray-900 tabular-nums">
            {currentTime.toLocaleTimeString('es-CO')}
          </p>
          <p className="text-sm text-gray-500">
            {currentTime.toLocaleDateString('es-CO', {
              weekday: 'long',
              year: 'numeric',
              month: 'long',
              day: 'numeric'
            })}
          </p>
        </div>
      </div>

      {!hayLecturas && (
        <Card className="border-slate-200 bg-slate-50">
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <Radio className="w-5 h-5 text-slate-600" />
              <div>
                <p className="font-semibold text-slate-900">Sin lecturas registradas</p>
                <p className="text-sm text-slate-600">
                  La informacion de ocupacion aparecera cuando se integren las camaras ESP32-CAM y el servicio de vision publique datos.
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {alertasActivas > 0 && (
        <Card className="border-orange-200 bg-orange-50">
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <AlertTriangle className="w-5 h-5 text-orange-600" />
              <div className="flex-1">
                <p className="font-semibold text-orange-900">
                  {alertasActivas} alerta{alertasActivas > 1 ? 's' : ''} activa{alertasActivas > 1 ? 's' : ''}
                </p>
                <p className="text-sm text-orange-700">
                  Revisa la seccion de alertas para mas detalles
                </p>
              </div>
              <Badge variant="default" className="bg-orange-600">
                {alertasActivas}
              </Badge>
            </div>
          </CardContent>
        </Card>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-gray-500 flex items-center gap-2">
              <Building2 className="w-4 h-4" />
              Aulas Configuradas
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-baseline gap-2">
              <p className="text-3xl font-bold text-gray-900">{totalAulas}</p>
              <p className="text-sm text-gray-500">registradas</p>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-gray-500 flex items-center gap-2">
              <TrendingUp className="w-4 h-4" />
              Ocupacion Actual
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-baseline gap-2">
              <p className="text-3xl font-bold text-green-600">{hayLecturas ? aulasOcupadas : 'Sin datos'}</p>
              <p className="text-sm text-gray-500">{hayLecturas ? `de ${totalAulas} aulas` : 'pendiente'}</p>
            </div>
            <div className="mt-2">
              <div className="w-full bg-gray-200 rounded-full h-2">
                <div
                  className="bg-green-600 h-2 rounded-full"
                  style={{ width: tasaOcupacion ? `${tasaOcupacion}%` : '0%' }}
                />
              </div>
              <p className="text-xs text-gray-500 mt-1">
                {tasaOcupacion ? `${tasaOcupacion}% de tasa de ocupacion` : 'Sin lecturas reales registradas'}
              </p>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-gray-500 flex items-center gap-2">
              <Users className="w-4 h-4" />
              Personas Detectadas
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-baseline gap-2">
              <p className="text-3xl font-bold text-blue-600">{hayLecturas ? totalDispositivos : 'Sin datos'}</p>
              <p className="text-sm text-gray-500">ahora</p>
            </div>
            <p className="text-xs text-gray-500 mt-1">
              YOLO/OpenCV al conectar camaras
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-gray-500 flex items-center gap-2">
              <Clock className="w-4 h-4" />
              Aulas Disponibles
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-baseline gap-2">
              <p className="text-3xl font-bold text-gray-600">{hayLecturas ? aulasVacias : 'Sin datos'}</p>
              <p className="text-sm text-gray-500">disponibles</p>
            </div>
            <p className="text-xs text-gray-500 mt-1">
              Se calculara al recibir lecturas
            </p>
          </CardContent>
        </Card>
      </div>

      <div>
        <h3 className="text-lg font-semibold text-gray-900 mb-4">
          Estado de Aulas por Piso
        </h3>

        {[1, 2, 3].map(piso => {
          const aulasPiso = aulas.filter(a => a.piso === piso);

          return (
            <div key={piso} className="mb-6">
              <h4 className="text-sm font-medium text-gray-700 mb-3">
                Piso {piso} - {aulasPiso.length} aula{aulasPiso.length > 1 ? 's' : ''}
              </h4>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {aulasPiso.map(aula => (
                  <AulaCard key={aula.id} aula={aula} />
                ))}
              </div>
            </div>
          );
        })}
      </div>

      <Card className="bg-blue-50 border-blue-200">
        <CardContent className="p-4">
          <div className="flex items-start gap-3">
            <div className="bg-blue-100 p-2 rounded-lg">
              <Building2 className="w-5 h-5 text-blue-600" />
            </div>
            <div>
              <h4 className="font-semibold text-blue-900 mb-1">
                Sistema de Monitoreo con ESP32-CAM
              </h4>
              <p className="text-sm text-blue-700">
                Los datos se actualizaran desde ESP32-CAM y sensores IoT mediante MQTT.
                El conteo principal se realizara en servidor con YOLO/OpenCV y se sincronizara al dashboard por Socket.IO.
              </p>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
