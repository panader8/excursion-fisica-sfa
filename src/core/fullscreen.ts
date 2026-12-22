import { isStandalonePwa } from './pwa';

/**
 * Best-effort mobile fullscreen + landscape orientation lock.
 * In installed standalone PWA mode, skips requestFullscreen() so Android never
 * displays the native fullscreen exit toast (only locks landscape orientation).
 */
function isTouchMobile(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    window.matchMedia('(pointer: coarse)').matches ||
    'ontouchstart' in window ||
    navigator.maxTouchPoints > 0
  );
}

export async function enterLandscapeFullscreen(forceFullscreen = false): Promise<void> {
  const docEl = document.documentElement as HTMLElement & {
    webkitRequestFullscreen?: () => Promise<void> | void;
  };

  // In standalone PWA mode, skip requestFullscreen() unless explicitly requested
  if (forceFullscreen || !isStandalonePwa()) {
    try {
      if (!document.fullscreenElement) {
        if (typeof docEl.requestFullscreen === 'function') {
          await docEl.requestFullscreen({ navigationUI: 'hide' }).catch(() =>
            docEl.requestFullscreen()
          );
        } else if (typeof docEl.webkitRequestFullscreen === 'function') {
          await docEl.webkitRequestFullscreen();
        }
      }
    } catch {
      // Fullscreen can be unavailable or blocked (e.g. iOS Safari in-tab).
    }
  }

  // Orientation lock disabled temporarily while testing vertical (portrait) handheld layout.
}

export function initMobileLandscapeBehavior(): void {
  const rotateBtn = document.getElementById('btn-rotate-fs');
  if (rotateBtn) {
    rotateBtn.addEventListener('click', () => {
      void enterLandscapeFullscreen();
    });
  }

  if (!isTouchMobile()) return;
}
