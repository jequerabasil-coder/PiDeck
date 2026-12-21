export type HapticKind = 'tap' | 'success' | 'warning' | 'reject' | 'tick';

const PATTERNS: Record<HapticKind, number | number[]> = {
  tick: 12,
  tap: 18,
  success: [18, 40, 28],
  warning: [30, 45, 30],
  reject: [35, 30, 20],
};

/**
 * Safe haptic feedback helper for mobile browsers & Android Capacitor WebView.
 * Automatically no-ops when disabled or unsupported.
 */
export function triggerHaptic(kind: HapticKind = 'tap', enabled = true): void {
  if (!enabled) return;
  if (typeof navigator === 'undefined' || typeof navigator.vibrate !== 'function') {
    return;
  }
  try {
    navigator.vibrate(PATTERNS[kind]);
  } catch {
    // Ignore blocked vibration calls (e.g. without prior user gesture)
  }
}
