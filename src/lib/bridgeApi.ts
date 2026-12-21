// Kontrak API & Adapter Bridge PiDeck (siap disambungkan ke daemon Pi CLI asli di VPS)
// Saat ini aplikasi berjalan menggunakan LocalDemoAdapter (localStorage).
// Untuk menghubungkan ke VPS nyata, implementasikan PiDeckBridgeAPI via fetch + WebSocket.

export interface BridgeHealthResponse {
  ok: boolean;
  mode: 'demo' | 'remote';
  latencyMs: number;
  message: string;
}

export const BRIDGE_ENDPOINTS = [
  {
    method: 'GET',
    path: '/v1/health',
    purpose: 'Cek status daemon Pi CLI, RAM bebas, dan versi API.',
  },
  {
    method: 'GET',
    path: '/v1/agents',
    purpose: 'Ambil daftar agent aktif, status tidur, dan token harian.',
  },
  {
    method: 'POST',
    path: '/v1/tasks',
    purpose: 'Kirim instruksi baru atau hasil konversi dari pesan chat/rutinitas.',
  },
  {
    method: 'POST',
    path: '/v1/tasks/:id/approval',
    purpose: 'Kirim keputusan Setujui (beserta perintah teredit) atau Tolak.',
  },
  {
    method: 'POST',
    path: '/v1/routines/:id/run',
    purpose: 'Picu jadwal rutin 24/7 secara manual dari HP.',
  },
  {
    method: 'POST',
    path: '/v1/chat/:threadId/messages',
    purpose: 'Kirim pesan chat langsung atau handoff @agent antar runner.',
  },
  {
    method: 'WS',
    path: '/v1/events',
    purpose: 'Stream progres node sesi, log perintah, dan permintaan izin real-time.',
  },
] as const;

export const BRIDGE_CONTRACT_SNIPPET = `// Contoh payload POST /v1/tasks (PiDeck Bridge API v1)
{
  "agentId": "ag-devops",
  "prompt": "Cek penggunaan RAM, swap, dan log error Nginx 50 baris terakhir",
  "requirePlanFirst": true,
  "sourceRoutineId": "rt-health"
}

// Event WebSocket /v1/events
{
  "type": "approval.requested",
  "taskId": "task-2",
  "agentId": "ag-devops",
  "command": "sudo nginx -t && sudo systemctl reload nginx",
  "riskLevel": "sedang"
}

// Contoh header autentikasi (simpan token di .env / Vault, jangan di kode)
Authorization: Bearer <PIDECK_BRIDGE_TOKEN>`;

export function validateBridgeUrl(rawUrl: string): { valid: boolean; normalized: string; error?: string } {
  const trimmed = rawUrl.trim();
  if (!trimmed) {
    return { valid: false, normalized: '', error: 'Masukkan URL endpoint daemon terlebih dahulu.' };
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return { valid: false, normalized: '', error: 'Gunakan protokol https:// atau http://.' };
    }
    const clean = parsed.toString().replace(/\/+$/, '');
    return { valid: true, normalized: clean };
  } catch {
    return { valid: false, normalized: '', error: 'Format URL tidak valid. Contoh: https://pideck.tailnet.ts.net' };
  }
}

export function testLocalDemoBridge(bridgeUrl: string, mode: 'demo' | 'remote'): BridgeHealthResponse {
  if (mode === 'demo') {
    return {
      ok: true,
      mode: 'demo',
      latencyMs: 8,
      message: 'Adapter Demo Lokal aktif — semua perubahan tersimpan di browser.',
    };
  }
  const check = validateBridgeUrl(bridgeUrl);
  if (!check.valid) {
    return {
      ok: false,
      mode: 'remote',
      latencyMs: 0,
      message: check.error ?? 'URL bridge tidak valid.',
    };
  }
  return {
    ok: true,
    mode: 'remote',
    latencyMs: 0,
    message: `URL valid (${check.normalized}). Kontrak siap dipakai saat daemon VPS aktif.`,
  };
}
