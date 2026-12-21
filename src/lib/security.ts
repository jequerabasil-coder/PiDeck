import type { AppState, RiskLevel } from '../types';

export const USD_TO_IDR_ESTIMATE = 16_200;

export function generateSalt(bytes = 16): string {
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    const arr = new Uint8Array(bytes);
    crypto.getRandomValues(arr);
    return Array.from(arr, (b) => b.toString(16).padStart(2, '0')).join('');
  }
  return `${Date.now().toString(16)}${Math.random().toString(16).slice(2, 18)}`;
}

function fallbackHash(input: string): string {
  let h1 = 0xdeadbeef ^ input.length;
  let h2 = 0x41c6ce57 ^ input.length;
  for (let i = 0; i < input.length; i += 1) {
    const ch = input.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return `fb-${(h2 >>> 0).toString(16).padStart(8, '0')}${(h1 >>> 0).toString(16).padStart(8, '0')}`;
}

export async function hashPin(pin: string, salt: string): Promise<string> {
  const payload = `pideck-pin-v1:${salt}:${pin}`;
  if (typeof crypto !== 'undefined' && crypto.subtle && typeof TextEncoder !== 'undefined') {
    const data = new TextEncoder().encode(payload);
    const digest = await crypto.subtle.digest('SHA-256', data);
    const bytes = new Uint8Array(digest);
    return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  }
  return fallbackHash(payload);
}

const FATAL_PATTERNS: { pattern: RegExp; reason: string }[] = [
  { pattern: /\brm\s+-[a-z]*r[a-z]*f|\brm\s+-[a-z]*f[a-z]*r/i, reason: 'Menghapus file/folder secara paksa (rm -rf)' },
  { pattern: /\bgit\s+push\s+.*(--force|-f\b)/i, reason: 'Menimpa riwayat repository remote (git push --force)' },
  { pattern: /\bgit\s+reset\s+--hard/i, reason: 'Menghapus perubahan lokal tanpa backup (git reset --hard)' },
  { pattern: /\bDROP\s+TABLE\b/i, reason: 'Menghapus tabel database secara permanen (DROP TABLE)' },
  { pattern: /\bDROP\s+DATABASE\b/i, reason: 'Menghapus seluruh database (DROP DATABASE)' },
  { pattern: /\bTRUNCATE\b/i, reason: 'Mengosongkan seluruh isi tabel (TRUNCATE)' },
  { pattern: /\bpsql\b.*migrations?/i, reason: 'Menjalankan migrasi database langsung di VPS' },
  { pattern: /\bmkfs(\.[a-z0-9]+)?\b/i, reason: 'Memformat partisi atau disk (mkfs)' },
  { pattern: /\bdd\s+if=/i, reason: 'Menulis data mentah langsung ke disk (dd if=)' },
  { pattern: /\bshutdown\b/i, reason: 'Mematikan server VPS (shutdown)' },
  { pattern: /\breboot\b/i, reason: 'Memuat ulang server VPS (reboot)' },
  { pattern: /\bchmod\s+-R\s+777\b/i, reason: 'Membuka izin penuh semua file (chmod -R 777)' },
];

export function detectFatalCommand(
  cmd: string,
  riskLevel?: RiskLevel
): { isFatal: boolean; reasons: string[] } {
  const reasons: string[] = [];
  for (const rule of FATAL_PATTERNS) {
    if (rule.pattern.test(cmd)) {
      reasons.push(rule.reason);
    }
  }
  if (riskLevel === 'tinggi' && reasons.length === 0) {
    reasons.push('Ditandai berisiko tinggi oleh agent');
  } else if (riskLevel === 'tinggi') {
    reasons.push('Tingkat risiko: Tinggi');
  }
  return {
    isFatal: reasons.length > 0,
    reasons,
  };
}

// Blended input/output estimate in USD per 1M tokens (approximate public rates).
// Local / self-hosted providers (Ollama, LM Studio, localhost, vLLM) estimate $0.
const MODEL_COST_PER_1M_USD: { match: RegExp; usdPer1M: number }[] = [
  { match: /ollama|lm\s*studio|localhost|127\.0\.0\.1|vllm|:\d{4,5}/i, usdPer1M: 0 },
  { match: /gemini-2\.5-flash/i, usdPer1M: 0.35 },
  { match: /claude-sonnet-4/i, usdPer1M: 6.0 },
  { match: /gpt-4\.1-mini/i, usdPer1M: 0.8 },
  { match: /deepseek-r1|deepseek-chat/i, usdPer1M: 0.9 },
  { match: /qwen3-coder|qwen2\.5/i, usdPer1M: 0.45 },
];

export function isLocalModel(model: string): boolean {
  return /ollama|lm\s*studio|localhost|127\.0\.0\.1|qwen3:8b|llama3\.2|deepseek-r1:7b/i.test(model);
}

export function estimateTokenCostUsd(model: string, tokens: number): number {
  if (!Number.isFinite(tokens) || tokens <= 0) return 0;
  if (isLocalModel(model)) return 0;
  const hit = MODEL_COST_PER_1M_USD.find((item) => item.match.test(model));
  const rate = hit ? hit.usdPer1M : 0.75;
  return (tokens / 1_000_000) * rate;
}

export function formatUsd(usd: number): string {
  if (usd <= 0) return '$0.00';
  if (usd < 0.01) return '<$0.01';
  return `$${usd.toFixed(2)}`;
}

export function formatIdr(usd: number): string {
  const idr = Math.round(usd * USD_TO_IDR_ESTIMATE);
  return `Rp${idr.toLocaleString('id-ID')}`;
}

export function getTodayKey(date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getDayLabel(date: Date): string {
  const days = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];
  return days[date.getDay()];
}

export interface BackupPreview {
  valid: boolean;
  error?: string;
  exportedAt?: string;
  counts?: {
    agents: number;
    tasks: number;
    routines: number;
    customProviders: number;
    auditLogs: number;
  };
  payload?: Partial<AppState>;
}

export interface BackupEnvelope {
  app: 'PiDeck';
  version: number;
  exportedAt: string;
  data: AppState;
}

export function buildSanitizedBackup(state: AppState): BackupEnvelope {
  // Never export raw PIN hash/salt or bridge token secrets — keep hints only
  const sanitizedVps = {
    ...state.vps,
    pinEnabled: false,
    pinHash: undefined,
    pinSalt: undefined,
  };
  return {
    app: 'PiDeck',
    version: 6,
    exportedAt: new Date().toISOString(),
    data: {
      ...state,
      vps: sanitizedVps,
    },
  };
}

export function validateBackupPayload(input: unknown): BackupPreview {
  if (!input || typeof input !== 'object') {
    return { valid: false, error: 'Format file bukan JSON objek yang valid.' };
  }
  const obj = input as Record<string, unknown>;
  const rawData =
    obj.app === 'PiDeck' && obj.data && typeof obj.data === 'object'
      ? (obj.data as Record<string, unknown>)
      : obj;

  if (!Array.isArray(rawData.agents) || !Array.isArray(rawData.tasks) || !rawData.vps || typeof rawData.vps !== 'object') {
    return {
      valid: false,
      error: 'Struktur backup tidak cocok. Pastikan file berasal dari Export Backup PiDeck.',
    };
  }

  const agents = rawData.agents.filter(
    (a): a is Record<string, unknown> => Boolean(a && typeof a === 'object' && typeof (a as Record<string, unknown>).id === 'string')
  );
  const tasks = rawData.tasks.filter(
    (t): t is Record<string, unknown> => Boolean(t && typeof t === 'object' && typeof (t as Record<string, unknown>).id === 'string')
  );
  const routines = Array.isArray(rawData.routines) ? rawData.routines : [];
  const customProviders = Array.isArray(rawData.customProviders) ? rawData.customProviders : [];
  const auditLogs = Array.isArray(rawData.auditLogs) ? rawData.auditLogs : [];

  return {
    valid: true,
    exportedAt: typeof obj.exportedAt === 'string' ? obj.exportedAt : undefined,
    counts: {
      agents: agents.length,
      tasks: tasks.length,
      routines: routines.length,
      customProviders: customProviders.length,
      auditLogs: auditLogs.length,
    },
    payload: rawData as Partial<AppState>,
  };
}
