import type { Node } from '../editor/types';

export interface AdminUser {
  id: number;
  username: string;
  email: string;
  avatar_url: string | null;
  status: 'active' | 'suspended';
  created_at: string;
  google: boolean;
  project_count: number;
  last_activity: string | null;
}
export interface UserList { items: AdminUser[]; total: number; page: number; per: number }
export interface UserStats { total: number; active: number; suspended: number; new30: number; admins: number }

export interface AdminComponent {
  id: number;
  name: string;
  type: string | null;
  description: string | null;
  status: 'draft' | 'live';
  structure: Node;
  created_at: string;
  updated_at: string;
}

export interface AdminTemplate {
  id: number;
  name: string;
  category: string | null;
  description: string | null;
  structure: Node;
  is_published: boolean;
  source_type?: 'manual' | 'url' | 'zip';
  source_url?: string | null;
  credit?: string | null;
  created_at: string;
  updated_at: string;
  usage_count?: number;
}

export interface ActivityItem {
  id: number;
  admin_id: number | null;
  admin_name: string;
  action: string;
  category: string;
  target: string | null;
  detail: string | null;
  level: 'info' | 'sukses' | 'peringatan' | 'kritis';
  created_at: string;
}
export interface ActivityList { items: ActivityItem[]; total: number; page: number; per: number }
export interface ActivitySummary { today: number; yesterday: number; critical: number; active_admins: number }

export interface Overview {
  users: { total: number; new30: number };
  components: { total: number; new30: number };
  templates: { total: number; new30: number; published: number };
  activity: { today: number; yesterday: number };
}

export interface Settings {
  platformName: string;
  workspaceUrl: string;
  language: 'id' | 'en';
  timezone: string;
  tailwindPurge: boolean;
  autoSave: boolean;
  sandboxScripts: boolean;
  require2fa: boolean;
  openRegistration: boolean;
  adminSessionHours: number;
  passwordMinLength: number;
  aiEnabled: boolean;
  aiDailyPerUser: number;
  aiDailyGlobal: number;
  backupAuto: 'off' | 'daily' | 'weekly';
  backupKeep: number;
}
export interface SettingsResponse { settings: Settings; enforced: string[]; dbBytes: number; timezones: string[] }

export type AssetKind = 'image' | 'font' | 'script' | 'style' | 'file';
export type AssetCategory = 'foto' | 'vektor' | 'ilustrasi';

export type TrashKind = 'template' | 'component' | 'asset';
export interface TrashItem {
  kind: TrashKind;
  id: string;
  name: string;
  sub: string | null;
  deleted_at: string;
  deleted_by_name: string | null;
  days_left: number;
  info: { source_type?: string; mime?: string; size?: number; width?: number | null; height?: number | null };
  structure?: Node;
}
export interface TrashList {
  items: TrashItem[];
  total: number;
  page: number;
  per: number;
  counts: { all: number; template: number; component: number; asset: number };
  retention_days: number;
}

export interface AdminAsset {
  id: string;
  name: string;
  kind: AssetKind;
  mime: string;
  size: number;
  width: number | null;
  height: number | null;
  template_id: number | null;
  template_name: string | null;
  credit: string | null;
  created_at: string;
  is_public: boolean | null;
  template_published: boolean;
  visible: boolean;
  category: AssetCategory | null;
}
export interface AssetList {
  items: AdminAsset[];
  total: number;
  page: number;
  per: number;
  counts: { all: number; bytes: number; image?: number; font?: number; script?: number; style?: number; file?: number, foto?: number; vektor?: number; ilustrasi?: number; };
  templates: { id: number; name: string; n: number }[];
}

export interface BulkTrashResult {
  moved: number;
  blocked: { id: string; name: string; message: string }[];
  missing: number;
}
export interface TwoFactorStatus {
  required: boolean;
  enabled: boolean;
  enabledAt: string | null;
  recoveryLeft: number;
  me: number;
  admins: { id: number; username: string; email: string; enabled: boolean }[];
}

export interface Integrations {
  database: { connected: boolean };
  smtp: { configured: boolean; host: string | null; port: number | null; from: string | null };
  google: { configured: boolean; clientId: string | null };
  ai: {
    configured: boolean; enabled: boolean; active: boolean;
    model: string | null; fallbackModel: string | null; host: string | null;
    usedToday: number; usersToday: number;
  };
}

export interface BackupItem { name: string; size: number; createdAt: string; kind: 'manual' | 'auto' }
export interface BackupList { items: BackupItem[]; auto: 'off' | 'daily' | 'weekly'; keep: number }

export interface SupportMessage {
  id: number; user_id: number | null; name: string; email: string; topic: string; message: string;
  status: 'open' | 'resolved'; reply: string | null; replied_by: string | null; replied_at: string | null;
  emailed: boolean; created_at: string; updated_at: string;
}
export interface SupportList { items: SupportMessage[]; total: number; page: number; per: number }
export interface SupportStats { total: number; open: number; resolved: number }