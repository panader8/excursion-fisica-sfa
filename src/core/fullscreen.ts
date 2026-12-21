/**
 * Best-effort mobile fullscreen + landscape orientation lock.
 * Browsers require a user gesture to enter fullscreen or lock orientation,
 * so we trigger it both from the first mobile tap and from the rotate prompt button.
 */
function isTouchMobile(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    window.matchMedia('(pointer: coarse)').matches ||
    'ontouchstart' in window ||
    navigator.maxTouchPoints > 0
  );
}

export async function enterLandscapeFullscreen(): Promise<void> {
  const docEl = document.documentElement as HTMLElement & {
    webkitRequestFullscreen?: () => Promise<void> | void;
  };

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

  try {
    const orient = screen.orientation as ScreenOrientation & {
      lock?: (orientation: 'landscape') => Promise<void>;
    };
    if (orient && typeof orient.lock === 'function') {
      await orient.lock('landscape');
    }
  } catch {
    // Orientation lock is not supported on all browsers (e.g. iOS Safari).
  }
}

export function initMobileLandscapeBehavior(): void {
  const rotateBtn = document.getElementById('btn-rotate-fs');
  if (rotateBtn) {
    rotateBtn.addEventListener('click', () => {
      void enterLandscapeFullscreen();
    });
  }

  if (!isTouchMobile()) return;

  // Automatically request fullscreen + landscape on the player's first tap
  const onFirstGesture = () => {
    window.removeEventListener('touchend', onFirstGesture);
    window.removeEventListener('click', onFirstGesture);
    void enterLandscapeFullscreen();
  };
  window.addEventListener('touchend', onFirstGesture, { passive: true });
  window.addEventListener('click', onFirstGesture, { passive: true });
}
