export interface ItemCotizacion {
  id?: number;
  descripcionPersonalizada: string;
  tecnica: string;
  cantidadPiezas: number;
  tallas?: string;
  precioUnitarioSinIva: number;
}

export interface ImagenCotizacion {
  id: number;
  descripcion?: string;
  contentType: string;
  nombreArchivo: string;
  orden: number;
}

export interface Cotizacion {
  id?: number;
  fechaCreacion?: string;   // "dd/MM/yyyy" format from API
  clienteNombre: string;
  atencionPuesto?: string;
  tipoFirma?: string;
  subtotal?: number;
  iva?: number;
  totalFinal?: number;
  sinIva: boolean;
  items: ItemCotizacion[];
  imagenes?: ImagenCotizacion[];
}

// Estructura real de la API: { cotizaciones: [...], totalPages, totalElements, ... }
export interface CotizacionPage {
  cotizaciones: Cotizacion[];
  totalPages: number;
  totalElements: number;
  page: number;
  size: number;
  numberOfElements: number;
  isFirst: boolean;
  isLast: boolean;
}
