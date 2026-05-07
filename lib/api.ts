import { getToken, clearAuth } from './auth';
import type { Cotizacion, CotizacionPage, ImagenCotizacion } from '@/types';

const API = process.env.NEXT_PUBLIC_API_URL ?? '';

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = getToken();
  const baseHeaders: Record<string, string> = token ? { Authorization: `Bearer ${token}` } : {};

  const isFormData = options.body instanceof FormData;
  if (!isFormData) {
    baseHeaders['Content-Type'] = 'application/json';
  }

  const res = await fetch(`${API}${path}`, {
    ...options,
    headers: { ...baseHeaders, ...(options.headers as Record<string, string> ?? {}) },
  });

  if (res.status === 401) {
    clearAuth();
    window.location.href = '/login';
    throw new Error('No autorizado');
  }

  if (!res.ok) {
    const body = await res.text().catch(() => '');
    throw new Error(`Error ${res.status}: ${body || res.statusText}`);
  }

  const text = await res.text();
  return text ? JSON.parse(text) : (undefined as T);
}

export const api = {
  login: (username: string, password: string) =>
    request<{ token: string; username: string; nombre: string }>('/api/movil/login', {
      method: 'POST',
      body: JSON.stringify({ username, password }),
    }),

  // La API devuelve { cotizaciones: [...], totalPages, totalElements, page, ... }
  getCotizaciones: (params: {
    page?: number;
    size?: number;
    clienteNombre?: string;
    fechaInicio?: string;
    fechaFin?: string;
  }) => {
    const q = new URLSearchParams({
      page: String(params.page ?? 0),
      size: String(params.size ?? 10),
      ...(params.clienteNombre ? { clienteNombre: params.clienteNombre } : {}),
      ...(params.fechaInicio ? { fechaInicio: params.fechaInicio } : {}),
      ...(params.fechaFin ? { fechaFin: params.fechaFin } : {}),
    });
    return request<CotizacionPage>(`/api/movil/cotizaciones?${q}`);
  },

  getCotizacion: (id: number) =>
    request<Cotizacion>(`/api/movil/cotizaciones/${id}`),

  guardarCotizacion: (data: {
    cotizacionId: number | null;
    clienteNombre: string;
    atencionPuesto?: string;
    tipoFirma?: string;
    sinIva: boolean;
    items: Partial<ItemCotizacion>[];
  }) =>
    request<{ id: number }>('/api/movil/cotizaciones/guardar', {
      method: 'POST',
      body: JSON.stringify({ ...data, nombreCliente: data.clienteNombre }),
    }),

  deleteCotizacion: (id: number) =>
    request<void>(`/api/movil/cotizaciones/${id}`, { method: 'DELETE' }),

  downloadPdf: async (cotizacionId: number, tipoFirma: string, atencionPuesto?: string) => {
    const token = getToken();
    const params = new URLSearchParams({
      tipoFirma,
      ...(atencionPuesto ? { atencionPuesto } : {}),
    });
    const res = await fetch(`${API}/api/movil/cotizaciones/${cotizacionId}/pdf?${params}`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
    if (!res.ok) {
      const err = await res.text().catch(() => '');
      throw new Error(`PDF error ${res.status}: ${err}`);
    }
    const disposition = res.headers.get('Content-Disposition') ?? '';
    const match = disposition.match(/filename="?([^";\n]+)"?/);
    const filename = match?.[1] ?? `Cotizacion-${cotizacionId}.pdf`;
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  },

  uploadImagen: (cotizacionId: number, file: File, descripcion?: string) => {
    const form = new FormData();
    form.append('file', file);
    form.append('descripcion', descripcion ?? '');
    return request<ImagenCotizacion>(`/api/movil/cotizaciones/${cotizacionId}/imagenes`, {
      method: 'POST',
      body: form,
    });
  },

  deleteImagen: (imagenId: number) =>
    request<void>(`/api/movil/imagenes/${imagenId}`, { method: 'DELETE' }),

  getImagenes: (cotizacionId: number) =>
    request<ImagenCotizacion[]>(`/api/movil/cotizaciones/${cotizacionId}/imagenes`),
};

// Tipo local para evitar import circular en api.ts
type ItemCotizacion = import('@/types').ItemCotizacion;
