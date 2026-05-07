"use client";

import { useState, useEffect, useCallback, useRef, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { isAuthenticated, getToken, getUser } from "@/lib/auth";
import { api } from "@/lib/api";
import type { ItemCotizacion, ImagenCotizacion, Cotizacion } from "@/types";
import BottomNav from "@/components/BottomNav";
import Toast, { type ToastData } from "@/components/Toast";
import {
  Plus, Trash2, Loader2, FileDown, Save, FilePlus2,
  Upload, X, ChevronRight, User,
} from "lucide-react";
import Image from "next/image";
import Link from "next/link";

const MXN = new Intl.NumberFormat("es-MX", { style: "currency", currency: "MXN" });
const fmt = (n: number) => MXN.format(n || 0);

function emptyItem(): ItemCotizacion {
  return { descripcionPersonalizada: "", tecnica: "", cantidadPiezas: 0, tallas: "", precioUnitarioSinIva: 0 };
}

function itemSubtotal(item: ItemCotizacion) {
  return (Number(item.cantidadPiezas) || 0) * (Number(item.precioUnitarioSinIva) || 0);
}

function CotizacionContent() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const [cotizacionId, setCotizacionId] = useState<number | null>(null);
  const [clienteNombre, setClienteNombre] = useState("");
  const [atencionPuesto, setAtencionPuesto] = useState("");
  const [tipoFirma, setTipoFirma] = useState<"CRISTIAN" | "ILIANA">("CRISTIAN");
  const [sinIva, setSinIva] = useState(false);
  const [mostrarTallas, setMostrarTallas] = useState(false);
  const [items, setItems] = useState<ItemCotizacion[]>([emptyItem()]);
  const [imagenes, setImagenes] = useState<ImagenCotizacion[]>([]);
  const [historial, setHistorial] = useState<Cotizacion[]>([]);

  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [generatingPdf, setGeneratingPdf] = useState(false);
  const [uploadingImg, setUploadingImg] = useState(false);
  const [toast, setToast] = useState<ToastData | null>(null);
  const [user, setUser] = useState<{ username: string; nombre: string } | null>(null);
  const [token, setToken] = useState<string | null>(null);

  const [autoSaved, setAutoSaved] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const showToast = useCallback((type: ToastData["type"], message: string) => setToast({ type, message }), []);

  useEffect(() => {
    if (!isAuthenticated()) { router.replace("/login"); return; }
    setUser(getUser());
    setToken(getToken());
  }, [router]);

  useEffect(() => {
    if (!isAuthenticated()) return;
    api.getCotizaciones({ size: 6 })
      .then((res) => setHistorial(res?.cotizaciones ?? []))
      .catch(() => {});
  }, []);

  useEffect(() => {
    const id = Number(searchParams.get("id"));
    if (!id) return;
    setLoading(true);
    api.getCotizacion(id)
      .then((cot) => {
        setCotizacionId(cot.id ?? null);
        setClienteNombre(cot.clienteNombre ?? "");
        setAtencionPuesto(cot.atencionPuesto ?? "");
        setSinIva(cot.sinIva ?? false);
        if (cot.tipoFirma === "ILIANA") setTipoFirma("ILIANA");
        else setTipoFirma("CRISTIAN");
        const loaded = (cot.items ?? []).map((it) => ({
          ...it,
          cantidadPiezas: it.cantidadPiezas ?? 0,
          precioUnitarioSinIva: it.precioUnitarioSinIva ?? 0,
        }));
        setItems(loaded.length > 0 ? loaded : [emptyItem()]);
        setMostrarTallas(loaded.some((it) => !!it.tallas));
        return api.getImagenes(id);
      })
      .then(setImagenes)
      .catch(() => showToast("error", "Error cargando cotización"))
      .finally(() => setLoading(false));
  }, [searchParams, showToast]);

  // Autosave cada 30s — silencioso, solo si hay datos válidos
  useEffect(() => {
    const interval = setInterval(async () => {
      if (!isAuthenticated() || !clienteNombre.trim()) return;
      const validItems = items.filter(
        (it) => it.descripcionPersonalizada.trim() && Number(it.cantidadPiezas) > 0 && Number(it.precioUnitarioSinIva) > 0
      );
      if (validItems.length === 0) return;
      try {
        const result = await api.guardarCotizacion({
          cotizacionId,
          clienteNombre: clienteNombre.trim(),
          atencionPuesto: atencionPuesto.trim() || undefined,
          tipoFirma,
          sinIva,
          items: validItems.map((it) => ({
            id: it.id,
            descripcionPersonalizada: it.descripcionPersonalizada,
            tecnica: it.tecnica,
            cantidadPiezas: Number(it.cantidadPiezas),
            tallas: mostrarTallas ? (it.tallas || undefined) : undefined,
            precioUnitarioSinIva: Number(it.precioUnitarioSinIva),
          })),
        });
        setCotizacionId(result.id);
        const now = new Date().toLocaleTimeString("es-MX", { hour: "2-digit", minute: "2-digit" });
        setAutoSaved(`Guardado automáticamente ${now}`);
      } catch { /* silencioso */ }
    }, 30000);
    return () => clearInterval(interval);
  }, [clienteNombre, atencionPuesto, tipoFirma, sinIva, mostrarTallas, items, cotizacionId]);

  const subtotal = items.reduce((s, it) => s + itemSubtotal(it), 0);
  const iva = sinIva ? 0 : subtotal * 0.16;
  const totalFinal = subtotal + iva;

  function addItem() { setItems((p) => [...p, emptyItem()]); }
  function removeItem(index: number) { setItems((p) => p.filter((_, i) => i !== index)); }
  function updateItem(index: number, field: keyof ItemCotizacion, value: string | number) {
    setItems((p) => p.map((it, i) => (i === index ? { ...it, [field]: value } : it)));
  }

  function nuevaCotizacion() {
    setCotizacionId(null);
    setClienteNombre("");
    setAtencionPuesto("");
    setTipoFirma("CRISTIAN");
    setSinIva(false);
    setMostrarTallas(false);
    setItems([emptyItem()]);
    setImagenes([]);
    router.replace("/cotizacion");
    window.scrollTo(0, 0);
  }

  async function guardarComoNueva() {
    if (!clienteNombre.trim()) { showToast("error", "Ingresa el nombre del cliente"); return; }
    const validItems = items.filter(
      (it) => it.descripcionPersonalizada.trim() && Number(it.cantidadPiezas) > 0 && Number(it.precioUnitarioSinIva) > 0
    );
    if (validItems.length === 0) { showToast("error", "Agrega al menos un artículo con cantidad y precio"); return; }

    setSaving(true);
    try {
      const result = await api.guardarCotizacion({
        cotizacionId: null,
        clienteNombre: clienteNombre.trim(),
        atencionPuesto: atencionPuesto.trim() || undefined,
        tipoFirma,
        sinIva,
        items: validItems.map((it) => ({
          descripcionPersonalizada: it.descripcionPersonalizada,
          tecnica: it.tecnica,
          cantidadPiezas: Number(it.cantidadPiezas),
          tallas: mostrarTallas ? (it.tallas || undefined) : undefined,
          precioUnitarioSinIva: Number(it.precioUnitarioSinIva),
        })),
      });
      setCotizacionId(result.id);
      setImagenes([]);
      showToast("success", `Cotización #${result.id} creada`);
      router.replace(`/cotizacion?id=${result.id}`, { scroll: false });
      api.getCotizaciones({ size: 6 }).then((res) => setHistorial(res?.cotizaciones ?? [])).catch(() => {});
    } catch {
      showToast("error", "Error al crear nueva cotización");
    } finally {
      setSaving(false);
    }
  }

  async function guardar(): Promise<number | null> {
    if (!clienteNombre.trim()) { showToast("error", "Ingresa el nombre del cliente"); return null; }
    const validItems = items.filter(
      (it) => it.descripcionPersonalizada.trim() && Number(it.cantidadPiezas) > 0 && Number(it.precioUnitarioSinIva) > 0
    );
    if (validItems.length === 0) { showToast("error", "Agrega al menos un artículo con cantidad y precio"); return null; }

    setSaving(true);
    try {
      const result = await api.guardarCotizacion({
        cotizacionId,
        clienteNombre: clienteNombre.trim(),
        atencionPuesto: atencionPuesto.trim() || undefined,
        tipoFirma,
        sinIva,
        items: validItems.map((it) => ({
          id: it.id,
          descripcionPersonalizada: it.descripcionPersonalizada,
          tecnica: it.tecnica,
          cantidadPiezas: Number(it.cantidadPiezas),
          tallas: mostrarTallas ? (it.tallas || undefined) : undefined,
          precioUnitarioSinIva: Number(it.precioUnitarioSinIva),
        })),
      });
      setCotizacionId(result.id);
      showToast("success", `Cotización #${result.id} guardada`);
      router.replace(`/cotizacion?id=${result.id}`, { scroll: false });
      api.getCotizaciones({ size: 6 }).then((res) => setHistorial(res?.cotizaciones ?? [])).catch(() => {});
      return result.id;
    } catch {
      showToast("error", "Error al guardar");
      return null;
    } finally {
      setSaving(false);
    }
  }

  async function generarPdf() {
    setGeneratingPdf(true);
    try {
      const idParaPdf = await guardar();
      if (!idParaPdf) return;
      await api.downloadPdf(idParaPdf, tipoFirma, atencionPuesto || undefined);
    } catch {
      showToast("error", "Error generando PDF");
    } finally {
      setGeneratingPdf(false);
    }
  }

  async function handleImageUpload(files: FileList | null) {
    if (!files?.length) return;
    if (!cotizacionId) { showToast("error", "Guarda primero para subir imágenes"); return; }
    setUploadingImg(true);
    try {
      for (const file of Array.from(files)) await api.uploadImagen(cotizacionId, file);
      setImagenes(await api.getImagenes(cotizacionId));
      showToast("success", "Imagen(es) subida(s)");
    } catch {
      showToast("error", "Error subiendo imagen");
    } finally {
      setUploadingImg(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  }

  async function deleteImagen(imagenId: number) {
    await api.deleteImagen(imagenId).catch(() => showToast("error", "Error eliminando imagen"));
    setImagenes((p) => p.filter((img) => img.id !== imagenId));
  }

  if (loading) {
    return (
      <div className="flex flex-col min-h-dvh bg-slate-50">
        <BottomNav />
        <div className="flex-1 flex flex-col items-center justify-center gap-4 pb-20">
          <Image src="/logo.png" alt="CreeatúTip's" width={140} height={56} className="object-contain opacity-80" />
          <div className="flex gap-1.5">
            {[0, 1, 2].map((i) => (
              <span key={i} className="w-2 h-2 rounded-full bg-indigo-400"
                style={{ animation: `bounce 1.2s ease-in-out ${i * 0.2}s infinite` }} />
            ))}
          </div>
          <p className="text-xs text-slate-400">Cargando cotización…</p>
        </div>
        <style>{`@keyframes bounce { 0%,80%,100%{transform:translateY(0)} 40%{transform:translateY(-8px)} }`}</style>
      </div>
    );
  }

  return (
    <div className="flex flex-col min-h-dvh bg-slate-50">
      <BottomNav />

      {/* ── Barra de acciones FIJA — siempre visible ── */}
      <div className="fixed bottom-16 md:bottom-auto md:top-14 inset-x-0 z-40 bg-white border-b border-slate-100 shadow-sm">
        <div className="max-w-2xl mx-auto px-3 py-2 flex items-center gap-2">
          {/* Logo mobile */}
          <div className="md:hidden mr-1">
            <Image src="/logo.png" alt="CreeatúTip's" width={72} height={28} className="object-contain" />
          </div>

          <div className="flex-1 flex items-center gap-1.5 min-w-0">
            {cotizacionId && (
              <span className="text-xs text-slate-400 font-mono">#{cotizacionId}</span>
            )}
            {autoSaved && (
              <span className="text-[10px] text-slate-400 truncate">{autoSaved}</span>
            )}
          </div>

          {cotizacionId && (
            <button
              onClick={guardarComoNueva}
              disabled={saving}
              title="Duplicar esta cotización como nueva"
              className="flex items-center gap-1 text-xs text-slate-500 hover:text-indigo-600 border border-slate-200 rounded-lg px-2.5 py-1.5 transition-colors disabled:opacity-40"
            >
              <FilePlus2 size={13} /> Duplicar
            </button>
          )}
          <button
            onClick={nuevaCotizacion}
            className="flex items-center gap-1 text-xs text-slate-500 hover:text-indigo-600 border border-slate-200 rounded-lg px-2.5 py-1.5 transition-colors"
          >
            Nueva
          </button>
          <button
            onClick={guardar}
            disabled={saving}
            className="flex items-center gap-1.5 text-xs font-semibold bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white rounded-lg px-3 py-1.5 transition-colors"
          >
            {saving ? <Loader2 size={13} className="animate-spin" /> : <Save size={13} />}
            {saving ? "Guardando…" : "Guardar"}
          </button>
          <button
            onClick={generarPdf}
            disabled={generatingPdf || saving}
            className="flex items-center gap-1.5 text-xs font-semibold bg-amber-500 hover:bg-amber-600 disabled:opacity-40 text-white rounded-lg px-3 py-1.5 transition-colors"
          >
            {generatingPdf ? <Loader2 size={13} className="animate-spin" /> : <FileDown size={13} />}
            {generatingPdf ? "PDF…" : "PDF"}
          </button>
        </div>
      </div>

      <main className="flex-1 pt-0 pb-32 md:pt-28 md:pb-10 max-w-2xl mx-auto w-full px-3 md:px-4">

        {/* ── Header de página ── */}
        <div className="pt-4 pb-2 md:hidden">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-base font-bold text-slate-800">
                {cotizacionId ? `Cotización #${cotizacionId}` : "Nueva cotización"}
              </h1>
              {user && (
                <p className="text-xs text-slate-400 flex items-center gap-1 mt-0.5">
                  <User size={10} /> {user.nombre}
                </p>
              )}
            </div>
          </div>
        </div>

        {/* ── Cliente ── */}
        <section className="bg-white rounded-2xl border border-slate-200 p-4 mb-3 shadow-sm">
          <h2 className="text-xs font-bold text-slate-400 tracking-widest mb-3">CLIENTE</h2>
          <div className="flex flex-col gap-2.5">
            <input
              type="text" value={clienteNombre} onChange={(e) => setClienteNombre(e.target.value)}
              placeholder="Nombre del cliente o empresa *"
              className="w-full h-10 px-3 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 bg-slate-50 placeholder:text-slate-400"
            />
            <input
              type="text" value={atencionPuesto} onChange={(e) => setAtencionPuesto(e.target.value)}
              placeholder="Atención / Puesto (opcional)"
              className="w-full h-10 px-3 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 bg-slate-50 placeholder:text-slate-400"
            />

            {/* Firma + opciones */}
            <div className="flex flex-wrap items-center gap-2 pt-0.5">
              <span className="text-xs text-slate-400 font-medium">Firma:</span>
              {(["CRISTIAN", "ILIANA"] as const).map((f) => (
                <button key={f} onClick={() => setTipoFirma(f)}
                  className={`px-3 py-1 rounded-lg text-xs font-semibold border transition-all ${
                    tipoFirma === f
                      ? "bg-indigo-600 text-white border-indigo-600 shadow-sm"
                      : "bg-white text-slate-500 border-slate-200 hover:border-indigo-300"
                  }`}>
                  {f.charAt(0) + f.slice(1).toLowerCase()}
                </button>
              ))}
              <div className="ml-auto flex items-center gap-3">
                <label className="flex items-center gap-1.5 text-xs font-medium text-slate-500 cursor-pointer select-none">
                  <input type="checkbox" checked={sinIva} onChange={(e) => setSinIva(e.target.checked)} className="rounded accent-indigo-600" />
                  Sin IVA
                </label>
                <label className="flex items-center gap-1.5 text-xs font-medium text-slate-500 cursor-pointer select-none">
                  <input type="checkbox" checked={mostrarTallas} onChange={(e) => setMostrarTallas(e.target.checked)} className="rounded accent-indigo-600" />
                  Tallas
                </label>
              </div>
            </div>
          </div>
        </section>

        {/* ── Artículos ── */}
        <section className="bg-white rounded-2xl border border-slate-200 p-4 mb-3 shadow-sm">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-xs font-bold text-slate-400 tracking-widest">ARTÍCULOS</h2>
            <button onClick={addItem}
              className="flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:text-indigo-800 transition-colors">
              <Plus size={13} /> Agregar
            </button>
          </div>

          <div className="flex flex-col gap-2.5">
            {items.map((item, index) => {
              const sub = itemSubtotal(item);
              const total = sinIva ? sub : sub * 1.16;
              return (
                <div key={index} className="border border-slate-100 rounded-xl p-3 bg-slate-50">
                  <div className="flex gap-2 mb-2">
                    <span className="text-[10px] font-bold text-slate-300 pt-2.5 w-4 shrink-0 text-center">{index + 1}</span>
                    <input
                      type="text" value={item.descripcionPersonalizada}
                      onChange={(e) => updateItem(index, "descripcionPersonalizada", e.target.value)}
                      placeholder="Descripción del artículo"
                      className="flex-1 h-9 px-3 rounded-lg border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 bg-white"
                    />
                    {items.length > 1 && (
                      <button onClick={() => removeItem(index)} className="text-slate-300 hover:text-red-400 transition-colors shrink-0 p-1">
                        <Trash2 size={14} />
                      </button>
                    )}
                  </div>

                  <div className="pl-6 flex flex-col gap-2">
                    <input
                      type="text" value={item.tecnica}
                      onChange={(e) => updateItem(index, "tecnica", e.target.value)}
                      placeholder="Técnica (serigrafía, bordado…)"
                      className="w-full h-9 px-3 rounded-lg border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 bg-white"
                    />

                    {mostrarTallas && (
                      <input
                        type="text" value={item.tallas ?? ""}
                        onChange={(e) => updateItem(index, "tallas", e.target.value)}
                        placeholder="Tallas: S, M, L, XL"
                        className="w-full h-9 px-3 rounded-lg border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 bg-white"
                      />
                    )}

                    <div className="flex gap-2 items-end">
                      <div className="flex flex-col gap-0.5">
                        <span className="text-[10px] text-slate-400 font-medium">Piezas</span>
                        <input
                          type="number" inputMode="numeric" min="0"
                          value={item.cantidadPiezas || ""}
                          onChange={(e) => updateItem(index, "cantidadPiezas", e.target.value)}
                          placeholder="0"
                          className="w-20 h-9 px-2 rounded-lg border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 bg-white text-center"
                        />
                      </div>
                      <div className="flex flex-col gap-0.5 flex-1">
                        <span className="text-[10px] text-slate-400 font-medium">Precio s/IVA</span>
                        <input
                          type="number" inputMode="decimal" min="0" step="0.01"
                          value={item.precioUnitarioSinIva || ""}
                          onChange={(e) => updateItem(index, "precioUnitarioSinIva", e.target.value)}
                          placeholder="0.00"
                          className="h-9 px-3 rounded-lg border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 bg-white text-right w-full"
                        />
                      </div>
                      <div className="flex flex-col gap-0.5 items-end shrink-0">
                        <span className="text-[10px] text-slate-400 font-medium">Total</span>
                        <span className="h-9 flex items-center text-sm font-bold text-indigo-700 pr-1">
                          {fmt(total)}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          <button onClick={addItem}
            className="w-full mt-2.5 h-9 border border-dashed border-slate-300 text-slate-400 hover:border-indigo-300 hover:text-indigo-500 rounded-xl text-sm transition-colors flex items-center justify-center gap-1.5">
            <Plus size={14} /> Agregar artículo
          </button>
        </section>

        {/* ── Totales ── */}
        <section className="bg-indigo-600 rounded-2xl p-4 mb-3 shadow-sm">
          <div className="flex flex-col gap-2">
            <div className="flex justify-between text-sm text-indigo-200">
              <span>Subtotal</span><span>{fmt(subtotal)}</span>
            </div>
            {!sinIva && (
              <div className="flex justify-between text-sm text-indigo-200">
                <span>IVA 16%</span><span>{fmt(iva)}</span>
              </div>
            )}
            <div className="flex justify-between border-t border-indigo-500 pt-2 mt-0.5">
              <span className="font-bold text-white">Total</span>
              <span className="font-bold text-xl text-white">{fmt(totalFinal)}</span>
            </div>
          </div>
        </section>

        {/* ── Imágenes ── */}
        <section className="bg-white rounded-2xl border border-slate-200 p-4 mb-3 shadow-sm">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-xs font-bold text-slate-400 tracking-widest">
              IMÁGENES {imagenes.length > 0 && <span className="text-slate-300">({imagenes.length})</span>}
            </h2>
            <button onClick={() => fileInputRef.current?.click()} disabled={uploadingImg || !cotizacionId}
              className="flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:text-indigo-800 disabled:opacity-40 transition-colors">
              {uploadingImg ? <Loader2 size={13} className="animate-spin" /> : <Upload size={13} />}
              Subir
            </button>
          </div>

          <input ref={fileInputRef} type="file" accept="image/*" multiple className="hidden"
            onChange={(e) => handleImageUpload(e.target.files)} />

          {!cotizacionId && (
            <p className="text-xs text-slate-400 text-center py-4">Guarda primero para agregar imágenes</p>
          )}

          {imagenes.length > 0 && (
            <div className="grid grid-cols-3 gap-2 mb-2">
              {imagenes.map((img) => (
                <div key={img.id} className="relative group aspect-square rounded-xl overflow-hidden border border-slate-100">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={`/api/imagen/${img.id}?token=${token}`} alt={img.nombreArchivo}
                    className="w-full h-full object-cover" loading="lazy" />
                  <button onClick={() => deleteImagen(img.id)} aria-label="Eliminar"
                    className="absolute top-1 right-1 w-5 h-5 bg-red-500 text-white rounded-full flex items-center justify-center opacity-0 group-hover:opacity-100 focus:opacity-100 transition-opacity">
                    <X size={11} />
                  </button>
                </div>
              ))}
            </div>
          )}

          {cotizacionId && imagenes.length === 0 && (
            <button onClick={() => fileInputRef.current?.click()}
              className="w-full h-20 border border-dashed border-slate-200 rounded-xl text-xs text-slate-400 hover:border-indigo-300 hover:text-indigo-500 transition-colors flex flex-col items-center justify-center gap-1.5">
              <Upload size={18} /> Toca para subir imágenes de referencia
            </button>
          )}
        </section>

        {/* ── Historial reciente ── */}
        {historial.length > 0 && (
          <section className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden mb-2">
            <div className="flex items-center justify-between px-4 py-3 border-b border-slate-100">
              <h2 className="text-xs font-bold text-slate-400 tracking-widest">RECIENTES</h2>
              <Link href="/historial" className="text-xs text-indigo-500 hover:text-indigo-700 font-medium flex items-center gap-0.5 transition-colors">
                Ver todo <ChevronRight size={12} />
              </Link>
            </div>
            <div className="divide-y divide-slate-50">
              {historial.map((cot) => (
                <button key={cot.id} onClick={() => { router.push(`/cotizacion?id=${cot.id}`); window.scrollTo(0, 0); }}
                  className="w-full flex items-center justify-between px-4 py-3 text-left hover:bg-slate-50 transition-colors">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-slate-800 truncate">{cot.clienteNombre}</p>
                    <p className="text-xs text-slate-400">#{cot.id}</p>
                  </div>
                  <span className="text-sm font-bold text-indigo-600 shrink-0 ml-3">{fmt(cot.totalFinal ?? 0)}</span>
                </button>
              ))}
            </div>
          </section>
        )}
      </main>

      <Toast toast={toast} onClose={() => setToast(null)} />
    </div>
  );
}

export default function CotizacionPage() {
  return (
    <Suspense fallback={
      <div className="flex items-center justify-center min-h-dvh">
        <Loader2 size={32} className="animate-spin text-indigo-600" />
      </div>
    }>
      <CotizacionContent />
    </Suspense>
  );
}
