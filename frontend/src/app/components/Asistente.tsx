import { useEffect, useRef, useState, type FormEvent } from "react";
import { MessageCircle, Send } from "lucide-react";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from "./ui/sheet";
import { Button, buttonVariants } from "./ui/button";
import { Input } from "./ui/input";
import { api, type Paso } from "../services/api";
import { cn } from "./ui/utils";

type Mensaje = { de: "usuario" | "asistente" | "error"; texto: string; pasos?: Paso[] };

const EJEMPLOS = ["¿Qué salón está más lleno?", "¿Hay gente en el 38-101?", "¿Cómo está el piso 1 del bloque 38?"];

/** Panel lateral del chat con el agente (POST /api/preguntar). Muestra qué herramientas usó en cada respuesta. */
export function Asistente() {
  const [mensajes, setMensajes] = useState<Mensaje[]>([]);
  const [texto, setTexto] = useState("");
  const [pensando, setPensando] = useState(false);
  const fin = useRef<HTMLDivElement>(null);
  useEffect(() => {
    fin.current?.scrollIntoView({ block: "end" }); // con llaves: en Chrome reciente devuelve una promesa, y React la tomaría como limpieza
  }, [mensajes, pensando]);

  const enviar = async (pregunta: string) => {
    pregunta = pregunta.trim();
    if (!pregunta || pensando) return;
    setTexto("");
    setMensajes((m) => [...m, { de: "usuario", texto: pregunta }]);
    setPensando(true);
    try {
      const r = await api.preguntar(pregunta);
      setMensajes((m) => [...m, { de: "asistente", texto: r.respuesta || "(sin respuesta)", pasos: r.pasos }]);
    } catch (e) {
      setMensajes((m) => [...m, { de: "error", texto: (e as Error).message }]);
    } finally {
      setPensando(false);
    }
  };

  const alEnviar = (e: FormEvent) => {
    e.preventDefault();
    enviar(texto);
  };

  return (
    <Sheet>
      {/* Sin asChild: Button no reenvía refs (React 18) y Radix necesita uno para el disparador. */}
      <SheetTrigger className={cn(buttonVariants(), "fixed bottom-6 right-6 z-20 h-12 rounded-full px-5 shadow-lg")}>
        <MessageCircle aria-hidden /> Asistente
      </SheetTrigger>
      <SheetContent className="w-full sm:max-w-md">
        <SheetHeader>
          <SheetTitle>Asistente de ocupación</SheetTitle>
          <SheetDescription>Pregunta por un salón, un piso o un bloque. Responde con los últimos conteos.</SheetDescription>
        </SheetHeader>

        <div className="flex-1 space-y-3 overflow-y-auto px-4" aria-live="polite">
          {mensajes.length === 0 && (
            <div className="space-y-2">
              <p className="text-sm text-gray-500">Ejemplos:</p>
              {EJEMPLOS.map((e) => (
                <button key={e} onClick={() => enviar(e)} className="block w-full rounded-md border px-3 py-2 text-left text-sm hover:bg-gray-50">
                  {e}
                </button>
              ))}
            </div>
          )}
          {mensajes.map((m, i) => (
            <div
              key={i}
              className={cn(
                "max-w-[85%] rounded-lg px-3 py-2 text-sm",
                m.de === "usuario" && "ml-auto bg-blue-600 text-white",
                m.de === "asistente" && "bg-gray-100 text-gray-900",
                m.de === "error" && "bg-red-50 text-red-700"
              )}
              role={m.de === "error" ? "alert" : undefined}
            >
              <p className="whitespace-pre-wrap">{m.texto}</p>
              {m.pasos && m.pasos.length > 0 && (
                <details className="mt-2 text-xs text-gray-500">
                  <summary className="cursor-pointer">Consultó {m.pasos.length} herramienta{m.pasos.length > 1 ? "s" : ""}</summary>
                  <ul className="mt-1 space-y-1">
                    {m.pasos.map((p, j) => (
                      <li key={j} className="font-mono">
                        {p.herramienta}({JSON.stringify(p.argumentos)})
                      </li>
                    ))}
                  </ul>
                </details>
              )}
            </div>
          ))}
          {pensando && <p className="text-sm text-gray-500">Consultando…</p>}
          <div ref={fin} />
        </div>

        <form onSubmit={alEnviar} className="flex gap-2 border-t p-4">
          <label htmlFor="pregunta" className="sr-only">Pregunta</label>
          <Input id="pregunta" value={texto} onChange={(e) => setTexto(e.target.value)} maxLength={500} placeholder="Escribe tu pregunta" disabled={pensando} />
          <Button type="submit" size="icon" disabled={pensando || !texto.trim()} aria-label="Enviar pregunta">
            <Send aria-hidden />
          </Button>
        </form>
      </SheetContent>
    </Sheet>
  );
}
