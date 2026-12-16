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
  tag?: string;
  name?: string;
  hidden?: boolean;
  group?: boolean;
  locked?: boolean;
  props?: { text?: string; src?: string; alt?: string; href?: string; svg?: string };
  styles?: Record<string, string>;
  free?: FreePosition;
  responsive?: { tablet?: ResponsiveOverride; mobile?: ResponsiveOverride };
  children?: Node[];
}
