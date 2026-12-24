import React, { useEffect, useState } from 'react';

function isEditableElement(el: Element | null): boolean {
  if (!el) return false;
  const tag = el.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return true;
  return (el as HTMLElement).isContentEditable === true;
}

/**
 * Detects mobile/compact landscape orientation accurately on BOTH:
 * - Real iOS / Android smartphones (rotated horizontally)
 * - Desktop browser DevTools / preview iframes resized to mobile landscape
 *
 * While staying immune to:
 * 1. Portrait mobile virtual keyboard pushing up the viewport
 * 2. Full desktop / laptop / tablet landscape viewports
 */
function detectMobileLandscape(): boolean {
  if (typeof window === 'undefined') return false;

  const vw = window.innerWidth;
  const vh = window.innerHeight;

  // Must actually be in a horizontal aspect ratio
  if (vw <= vh * 1.08) return false;

  // Exclude desktop / laptop / large tablet landscape screens (height > 540px or width > 1024px)
  if (vh > 540 || vw > 1024) return false;

  // Keyboard-push protection #1 (most reliable across all phones):
  // When a phone is in portrait and the virtual keyboard pops up, viewport height shrinks
  // dramatically, making vh < vw, BUT viewport width remains phone-portrait (< 480px).
  // A true rotated landscape phone is always >= 500px wide (even iPhone SE 1st gen is 568px).
  if (vw < 480) return false;

  // Keyboard-push protection #2:
  // On real touch devices, trust hardware screen.orientation when it explicitly reports portrait.
  // (This does not flip when the software keyboard opens, and handles wide foldables in portrait.)
  const isCoarsePointer =
    window.matchMedia?.('(pointer: coarse)').matches ||
    window.matchMedia?.('(any-pointer: coarse)').matches ||
    navigator.maxTouchPoints > 0;

  if (isCoarsePointer) {
    const orientationType = window.screen?.orientation?.type;
    if (orientationType && orientationType.startsWith('portrait')) {
      return false;
    }
    const legacyOrientation = (window as unknown as { orientation?: number }).orientation;
    if (typeof legacyOrientation === 'number' && Math.abs(legacyOrientation) !== 90) {
      return false;
    }
  }

  // Keyboard-push protection #3:
  // If user is actively typing in an input/textarea AND physical screen is taller than wide
  // (or width is barely above threshold), suppress the overlay.
  if (isEditableElement(document.activeElement)) {
    if (window.screen?.width && window.screen?.height && window.screen.width <= window.screen.height) {
      return false;
    }
    if (vw < 560) {
      return false;
    }
  }

  return true;
}

export const LandscapeGuardOverlay: React.FC = () => {
  const [isMobileLandscape, setIsMobileLandscape] = useState<boolean>(() =>
    detectMobileLandscape()
  );

  useEffect(() => {
    const update = () => {
      setIsMobileLandscape(detectMobileLandscape());
    };

    update();
    window.addEventListener('resize', update);
    window.addEventListener('orientationchange', update);
    window.screen?.orientation?.addEventListener?.('change', update);
    window.visualViewport?.addEventListener('resize', update);
    document.addEventListener('focusin', update);
    document.addEventListener('focusout', update);

    return () => {
      window.removeEventListener('resize', update);
      window.removeEventListener('orientationchange', update);
      window.screen?.orientation?.removeEventListener?.('change', update);
      window.visualViewport?.removeEventListener('resize', update);
      document.removeEventListener('focusin', update);
      document.removeEventListener('focusout', update);
    };
  }, []);

  if (!isMobileLandscape) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="請將手機轉回直式"
      className="fixed inset-0 z-[100] bg-[#3E2A1E] flex items-center justify-center p-4 sm:p-5 select-none touch-none overscroll-none"
    >
      <div className="w-full max-w-sm bg-[#FFFDF5] pixel-box p-5 flex items-center gap-5">
        {/* Animated pixel-art phone rotating from landscape to portrait */}
        <div className="shrink-0 w-20 h-20 bg-[#FCECC9] pixel-box-sm flex items-center justify-center">
          <svg
            viewBox="0 0 48 48"
            className="w-14 h-14 pixel-art animate-rotate-portrait"
            aria-hidden="true"
          >
            {/* Pixel smartphone */}
            <rect x="14" y="6" width="20" height="36" fill="#3E2A1E" />
            <rect x="16" y="8" width="16" height="32" fill="#E85D4A" />
            <rect x="18" y="12" width="12" height="22" fill="#FFFDF5" />
            {/* Tiny golden lottery ball on phone screen */}
            <rect x="21" y="19" width="6" height="6" fill="#F5B041" />
            <rect x="22" y="20" width="2" height="2" fill="#FFFDF5" />
            {/* Home button dot */}
            <rect x="22" y="36" width="4" height="2" fill="#FFE082" />
          </svg>
        </div>

        <div className="flex-1 min-w-0 space-y-1.5 text-left">
          <h2 className="text-lg font-bold text-[#3E2A1E]">請將手機轉回直式</h2>
          <p className="text-xs text-[#6B503B] font-body leading-relaxed">
            本遊戲僅支援直式單手操作，請旋轉您的裝置回直向畫面以繼續搖獎。
          </p>
        </div>
      </div>
    </div>
  );
};
