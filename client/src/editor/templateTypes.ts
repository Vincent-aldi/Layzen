import type { Node } from './types';
import type { CustomFont } from './fonts';

export const TEMPLATE_CATEGORIES = [
  'Landing Page',
  'Portfolio',
  'E-Commerce',
  'Blog',
  'Bisnis',
  'Lainnya',
] as const;

export interface TemplateItem {
  id: number;
  name: string;
  category: string | null;
  description: string | null;
  credit?: string | null;
  structure: Node;
  updated_at: string;
  created_at?: string;
  is_published?: boolean;
  fonts?: CustomFont[];
}
