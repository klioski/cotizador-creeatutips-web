"use client";

import { useState, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";
import { isAuthenticated } from "@/lib/auth";
import { api } from "@/lib/api";
import type { Cotizacion, CotizacionPage } from "@/types";
import BottomNav from "@/components/BottomNav";
import Toast, { type ToastData } from "@/components/Toast";
import {
  Search, ChevronLeft, ChevronRight, Trash2, FolderOpen,
  Loader2, CalendarRange, FileText,
} from "lucide-react";

const PRECIO_FMT = new Intl.NumberFormat("es-MX", { style: "currency", currency: "MXN" });
const fmt = (n: number) => PRECIO_FMT.format(n ?? 0);

// El backend devuelve fechas en formato "dd/MM/yyyy"
function formatDate(fecha?: string) {
  if (!fecha) return "—";
  return fecha; // ya viene formateada
}

export default function HistorialPage() {
  const router = useRouter();
  const [search, setSearch] = useState("");
  const [fechaInicio, setFechaInicio] = useState("");
  const [fechaFin, setFechaFin] = useState("");
  const [page, setPage] = useState(0);
  const [size] = useState(10);
  const [data, setData] = useState<CotizacionPage | null>(null);
  const [loading, setLoading] = useState(false);
  const [deleting, setDeleting] = useState<number | null>(null);
  const [toast, setToast] = useState<ToastData | null>(null);

  const showToast = useCallback((type: ToastData["type"], message: string) => {
    setToast({ type, message });
  }, []);

  useEffect(() => {
    if (!isAuthenticated()) router.replace("/login");
  }, [router]);

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const result = await api.getCotizaciones({
        page,
        size,
        clienteNombre: search || undefined,
        fechaInicio: fechaInicio || undefined,
        fechaFin: fechaFin || undefined,
      });
      setData(result);
    } catch {
      showToast("error", "Error cargando historial");
    } finally {
      setLoading(false);
    }
  }, [page, size, search, fechaInicio, fechaFin, showToast]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  function handleSearch(e: React.FormEvent) {
    e.preventDefault();
    setPage(0);
    fetchData();
  }

  function loadCotizacion(cot: Cotizacion) {
    router.push(`/cotizacion?id=${cot.id}`);
  }

  async function deleteCotizacion(id: number) {
    if (!confirm("¿Eliminar esta cotización?")) return;
    setDeleting(id);
    try {
      await api.deleteCotizacion(id);
      showToast("success", "Cotización eliminada");
      fetchData();
    } catch {
      showToast("error", "Error al eliminar");
    } finally {
      setDeleting(null);
    }
  }

  const cotizaciones: Cotizacion[] = data?.cotizaciones ?? [];
  const totalPages = data?.totalPages ?? 0;
  const totalElements = data?.totalElements ?? 0;

  return (
    <div className="flex flex-col min-h-dvh">
      <BottomNav />

      <main className="flex-1 pt-0 pb-24 md:pt-14 md:pb-8 px-4 md:px-6 max-w-3xl mx-auto w-full">
        {/* Header */}
        <div className="py-4 md:py-6">
          <h1 className="text-xl font-bold text-slate-900">Historial</h1>
          <p className="text-xs text-slate-400 mt-0.5">
            {totalElements > 0 ? `${totalElements} cotización(es)` : "Sin registros"}
          </p>
        </div>

        {/* Filters */}
        <form onSubmit={handleSearch} className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4 mb-4">
          <div className="flex flex-col gap-3">
            <div className="relative">
              <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Buscar por cliente..."
                className="h-11 w-full pl-9 pr-3 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 bg-white"
              />
            </div>
            <div className="flex gap-2 items-center">
              <CalendarRange size={16} className="text-slate-400 shrink-0" />
              <input
                type="date"
                value={fechaInicio}
                onChange={(e) => setFechaInicio(e.target.value)}
                className="flex-1 h-10 px-2 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 bg-white"
              />
              <span className="text-slate-400 text-xs">—</span>
              <input
                type="date"
                value={fechaFin}
                onChange={(e) => setFechaFin(e.target.value)}
                className="flex-1 h-10 px-2 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 bg-white"
              />
            </div>
            <button
              type="submit"
              className="h-10 bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold rounded-lg transition-colors flex items-center justify-center gap-2"
            >
              <Search size={14} />
              Buscar
            </button>
          </div>
        </form>

        {/* List */}
        <div className="flex flex-col gap-3">
          {loading && (
            <div className="flex justify-center py-12">
              <Loader2 size={28} className="animate-spin text-indigo-500" />
            </div>
          )}

          {!loading && cotizaciones.length === 0 && (
            <div className="flex flex-col items-center justify-center py-16 text-slate-400 gap-3">
              <FileText size={40} strokeWidth={1.2} />
              <p className="text-sm">No hay cotizaciones</p>
            </div>
          )}

          {!loading && cotizaciones.map((cot) => (
            <div
              key={cot.id}
              className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4 flex items-start justify-between gap-3"
            >
              <button
                onClick={() => loadCotizacion(cot)}
                className="flex-1 text-left"
              >
                <div className="flex items-start gap-3">
                  <div className="w-9 h-9 bg-indigo-50 rounded-xl flex items-center justify-center shrink-0">
                    <FileText size={16} className="text-indigo-600" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-semibold text-slate-900 truncate">
                      {cot.clienteNombre}
                    </p>
                    <p className="text-xs text-slate-400 mt-0.5">
                      #{cot.id} · {formatDate(cot.fechaCreacion)}
                    </p>
                    <div className="flex items-center gap-3 mt-2">
                      <span className="text-sm font-bold text-indigo-700">
                        {fmt(cot.totalFinal ?? 0)}
                      </span>
                      {cot.sinIva && (
                        <span className="text-xs bg-slate-100 text-slate-500 px-2 py-0.5 rounded-full">
                          Sin IVA
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              </button>

              <div className="flex gap-1 shrink-0">
                <button
                  onClick={() => loadCotizacion(cot)}
                  title="Abrir cotización"
                  className="w-9 h-9 flex items-center justify-center rounded-xl border border-slate-200 text-slate-500 hover:text-indigo-600 hover:border-indigo-200 transition-colors"
                >
                  <FolderOpen size={16} />
                </button>
                <button
                  onClick={() => deleteCotizacion(cot.id!)}
                  disabled={deleting === cot.id}
                  title="Eliminar cotización"
                  className="w-9 h-9 flex items-center justify-center rounded-xl border border-slate-200 text-slate-500 hover:text-red-600 hover:border-red-200 disabled:opacity-40 transition-colors"
                >
                  {deleting === cot.id ? (
                    <Loader2 size={16} className="animate-spin" />
                  ) : (
                    <Trash2 size={16} />
                  )}
                </button>
              </div>
            </div>
          ))}
        </div>

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="flex items-center justify-between mt-4 px-1">
            <button
              onClick={() => setPage((p) => Math.max(0, p - 1))}
              disabled={page === 0 || loading}
              className="flex items-center gap-1 text-sm font-medium text-slate-600 disabled:opacity-40 hover:text-indigo-600 transition-colors"
            >
              <ChevronLeft size={18} />
              Anterior
            </button>
            <span className="text-sm text-slate-500">
              {page + 1} / {totalPages}
            </span>
            <button
              onClick={() => setPage((p) => Math.min(totalPages - 1, p + 1))}
              disabled={page >= totalPages - 1 || loading}
              className="flex items-center gap-1 text-sm font-medium text-slate-600 disabled:opacity-40 hover:text-indigo-600 transition-colors"
            >
              Siguiente
              <ChevronRight size={18} />
            </button>
          </div>
        )}
      </main>

      <Toast toast={toast} onClose={() => setToast(null)} />
    </div>
  );
}
