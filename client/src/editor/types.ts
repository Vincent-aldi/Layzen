// Posisi bebas: elemen dilepas dari alur halaman dan diletakkan dengan koordinat di dalam induknya.
export interface FreePosition {
  ax: 'left' | 'right' | 'center'; 
  ay: 'top' | 'bottom' | 'center'; 
  x: number; 
  y: number;
}

export type Breakpoint = 'desktop' | 'tablet' | 'mobile';

export interface ResponsiveOverride {
  styles?: Record<string, string>;
  free?: FreePosition | null;      
  hidden?: boolean;
}

export interface Node {
  id: string;
  type: 'container' | 'navbar' | 'heading' | 'text' | 'button' | 'image' | 'svg';
  tag?: string; // tag HTML khusus (section, h2, a, li, ...). Kosong = tag bawaan sesuai type
  name?: string;
  hidden?: boolean;
  group?: boolean;  // grup (Ctrl+G): container pembungkus yang dipilih sebagai satu kesatuan
  locked?: boolean; // terkunci: tidak bisa dipilih/dipindah/diubah di canvas (berlaku juga untuk turunannya)
  props?: { text?: string; src?: string; alt?: string; href?: string; svg?: string };
  styles?: Record<string, string>;
  free?: FreePosition; // jika ada, elemen memakai posisi bebas (position: absolute)
  responsive?: { tablet?: ResponsiveOverride; mobile?: ResponsiveOverride };
  children?: Node[];
}
