// client/src/aiApi.ts
// Pemanggil API fitur AI yang dipakai bersama oleh editor (AiTab) dan dashboard (HomeView).
import { api } from './api';
import type { Node } from './editor/types';
import { LOCALE } from './i18n/index';

export interface Usage {
  used: number;
  limit: number;
  remaining: number;
  resetAt: string; // ISO
}

export const getAiStatus = () => api<{ enabled: boolean; usage: Usage }>('/ai/status');

export const generatePageFromIdea = (prompt: string) =>
  api<{ title: string; node: Node; usage: Usage }>('/ai/page', { method: 'POST', body: { prompt } });

export const resetLabel = (iso: string) =>
  new Date(iso).toLocaleTimeString(LOCALE, { hour: '2-digit', minute: '2-digit' });