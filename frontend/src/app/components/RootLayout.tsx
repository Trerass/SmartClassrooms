import { Link, Outlet, useLocation } from "react-router";
import { Building2, LayoutDashboard, AlertTriangle, FileText, Calendar } from "lucide-react";
import { cn } from "./ui/utils";
import { Asistente } from "./Asistente";

export function RootLayout() {
  const location = useLocation();

  const navItems = [
    { path: "/", label: "Campus", icon: LayoutDashboard },
    { path: "/alertas", label: "Alertas", icon: AlertTriangle },
    { path: "/horarios", label: "Horarios", icon: Calendar },
    { path: "/reportes", label: "Reportes", icon: FileText },
  ];

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="bg-white border-b border-gray-200 sticky top-0 z-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16">
            <div className="flex items-center gap-3">
              <Building2 className="w-8 h-8 text-blue-600" />
              <div>
                <h1 className="text-xl font-bold text-gray-900">
                  Sistema de Monitoreo de Aulas
                </h1>
                <p className="text-sm text-gray-500">Universidad EAFIT</p>
              </div>
            </div>

          </div>
        </div>
      </header>

      {/* Navigation */}
      <nav className="bg-white border-b border-gray-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="-mx-4 flex gap-2 overflow-x-auto px-4 sm:mx-0 sm:gap-6 sm:px-0">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = item.path === "/" ? location.pathname === "/" || location.pathname.startsWith("/bloque") : location.pathname.startsWith(item.path);
              
              return (
                <Link
                  key={item.path}
                  to={item.path}
                  className={cn(
                    "flex shrink-0 items-center gap-2 whitespace-nowrap px-3 py-4 border-b-2 transition-colors",
                    isActive
                      ? "border-blue-600 text-blue-600"
                      : "border-transparent text-gray-600 hover:text-gray-900 hover:border-gray-300"
                  )}
                >
                  <Icon className="w-4 h-4" />
                  <span className="font-medium">{item.label}</span>
                </Link>
              );
            })}
          </div>
        </div>
      </nav>

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <Outlet />
      </main>

      <Asistente />

      {/* Footer */}
      <footer className="bg-white border-t border-gray-200 mt-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 pb-24 sm:pb-6">
          <p className="text-center text-sm text-gray-500">
            EAFIT Smart Campus - ESP32-CAM, YOLO, MQTT y analítica en tiempo real - Universidad EAFIT © 2026
          </p>
        </div>
      </footer>
    </div>
  );
}
