import { useRef, useState } from 'react';
import { Check, X } from 'lucide-react';
import { triggerHaptic } from '../lib/haptics';

interface SwipeableApprovalCardProps {
  children: React.ReactNode;
  disabled?: boolean;
  hapticsEnabled?: boolean;
  onSwipeApprove: () => void;
  onSwipeReject: () => void;
}

const SWIPE_THRESHOLD = 92;
const MAX_OFFSET = 132;

/**
 * Touch-friendly horizontal swipe wrapper for approval cards:
 * - Swipe right -> Approve (still routed through fatal 2-step confirmation if risky)
 * - Swipe left  -> Reject
 * Vertical scrolling stays native via `touch-action: pan-y`.
 */
export function SwipeableApprovalCard({
  children,
  disabled = false,
  hapticsEnabled = true,
  onSwipeApprove,
  onSwipeReject,
}: SwipeableApprovalCardProps) {
  const [offsetX, setOffsetX] = useState(0);
  const [isDragging, setIsDragging] = useState(false);

  const startXRef = useRef<number | null>(null);
  const startYRef = useRef<number | null>(null);
  const lockedHorizontalRef = useRef<boolean | null>(null);
  const thresholdReachedRef = useRef<'approve' | 'reject' | null>(null);

  const shouldIgnoreStart = (target: EventTarget | null) => {
    if (!(target instanceof HTMLElement)) return false;
    return Boolean(target.closest('button, input, textarea, select, a, pre'));
  };

  const resetGesture = () => {
    startXRef.current = null;
    startYRef.current = null;
    lockedHorizontalRef.current = null;
    thresholdReachedRef.current = null;
    setIsDragging(false);
    setOffsetX(0);
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (disabled || e.button !== 0 || shouldIgnoreStart(e.target)) return;
    startXRef.current = e.clientX;
    startYRef.current = e.clientY;
    lockedHorizontalRef.current = null;
    thresholdReachedRef.current = null;
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (startXRef.current === null || startYRef.current === null) return;
    const dx = e.clientX - startXRef.current;
    const dy = e.clientY - startYRef.current;

    if (lockedHorizontalRef.current === null) {
      if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
      if (Math.abs(dy) > Math.abs(dx)) {
        // User intends vertical scroll
        startXRef.current = null;
        startYRef.current = null;
        return;
      }
      lockedHorizontalRef.current = true;
      setIsDragging(true);
      e.currentTarget.setPointerCapture?.(e.pointerId);
    }

    const clamped = Math.max(-MAX_OFFSET, Math.min(MAX_OFFSET, dx));
    setOffsetX(clamped);

    const nextZone: 'approve' | 'reject' | null =
      clamped >= SWIPE_THRESHOLD ? 'approve' : clamped <= -SWIPE_THRESHOLD ? 'reject' : null;
    if (nextZone && nextZone !== thresholdReachedRef.current) {
      triggerHaptic(nextZone === 'approve' ? 'tick' : 'tap', hapticsEnabled);
    }
    thresholdReachedRef.current = nextZone;
  };

  const handlePointerUp = () => {
    if (startXRef.current === null) {
      resetGesture();
      return;
    }
    const finalOffset = offsetX;
    resetGesture();

    if (finalOffset >= SWIPE_THRESHOLD) {
      triggerHaptic('success', hapticsEnabled);
      onSwipeApprove();
    } else if (finalOffset <= -SWIPE_THRESHOLD) {
      triggerHaptic('reject', hapticsEnabled);
      onSwipeReject();
    }
  };

  const isApproveSide = offsetX > 10;
  const isRejectSide = offsetX < -10;
  const ratio = Math.min(1, Math.abs(offsetX) / SWIPE_THRESHOLD);

  return (
    <div className="relative overflow-hidden rounded-2xl touch-pan-y select-none">
      {/* Revealed action backdrop */}
      {(isApproveSide || isRejectSide) && (
        <div
          className={`absolute inset-0 flex items-center px-5 transition-colors ${
            isApproveSide
              ? 'justify-start bg-emerald-600 text-white'
              : 'justify-end bg-rose-600 text-white'
          }`}
          style={{ opacity: Math.max(0.25, ratio) }}
          aria-hidden="true"
        >
          <div className="flex items-center gap-2 text-sm font-semibold">
            {isApproveSide ? (
              <>
                <Check
                  className="h-5 w-5 transition-transform"
                  style={{ transform: `scale(${0.85 + ratio * 0.25})` }}
                />
                <span>{ratio >= 1 ? 'Lepas: Setujui' : 'Setujui'}</span>
              </>
            ) : (
              <>
                <span>{ratio >= 1 ? 'Lepas: Tolak' : 'Tolak'}</span>
                <X
                  className="h-5 w-5 transition-transform"
                  style={{ transform: `scale(${0.85 + ratio * 0.25})` }}
                />
              </>
            )}
          </div>
        </div>
      )}

      {/* Draggable foreground card */}
      <div
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={resetGesture}
        style={{
          transform: `translate3d(${offsetX}px, 0, 0)`,
          transition: isDragging
            ? 'none'
            : 'transform 260ms cubic-bezier(0.22, 1, 0.36, 1)',
        }}
        className="relative will-change-transform"
      >
        {children}
      </div>
    </div>
  );
}
