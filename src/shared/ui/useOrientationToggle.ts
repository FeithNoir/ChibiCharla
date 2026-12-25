import { useCallback, useEffect, useState } from 'react';

interface LockableScreenOrientation {
  lock?: (orientation: 'landscape' | 'portrait') => Promise<void>;
  unlock?: () => void;
}

/**
 * Toggle between portrait and landscape orientation on mobile devices.
 * Attempts native Screen Orientation API lock (with fullscreen on Android Chrome),
 * and falls back smoothly to a CSS-rotated landscape viewport on iOS Safari or
 * browsers that disallow orientation locking.
 */
export function useOrientationToggle() {
  const [isLandscape, setIsLandscape] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth > window.innerHeight : false
  );
  const [cssRotated, setCssRotated] = useState(false);

  useEffect(() => {
    const syncNative = () => {
      if (typeof window === 'undefined') return;
      if (!cssRotated) {
        setIsLandscape(window.innerWidth > window.innerHeight);
      }
    };
    window.addEventListener('resize', syncNative);
    window.addEventListener('orientationchange', syncNative);
    return () => {
      window.removeEventListener('resize', syncNative);
      window.removeEventListener('orientationchange', syncNative);
    };
  }, [cssRotated]);

  // Clean up any native orientation lock when leaving the screen
  useEffect(() => {
    return () => {
      const orientation = (typeof screen !== 'undefined' ? screen.orientation : null) as
        | LockableScreenOrientation
        | null;
      try {
        orientation?.unlock?.();
      } catch {
        // Ignore unsupported unlock errors
      }
    };
  }, []);

  const toggleOrientation = useCallback(async (): Promise<boolean> => {
    const nextLandscape = !isLandscape;
    const orientation = (typeof screen !== 'undefined' ? screen.orientation : null) as
      | LockableScreenOrientation
      | null;

    // If currently using CSS rotation, exit cleanly back to portrait
    if (cssRotated) {
      const nowNativeLandscape = window.innerWidth > window.innerHeight;
      setCssRotated(false);
      setIsLandscape(nowNativeLandscape);
      return nowNativeLandscape;
    }

    // Attempt native fullscreen + orientation lock first (works on Android Chrome/Edge)
    if (orientation?.lock) {
      try {
        if (nextLandscape) {
          if (!document.fullscreenElement && document.documentElement.requestFullscreen) {
            await document.documentElement.requestFullscreen().catch(() => {});
          }
          await orientation.lock('landscape');
          setIsLandscape(true);
          setCssRotated(false);
          return true;
        } else {
          orientation.unlock?.();
          if (document.fullscreenElement && document.exitFullscreen) {
            await document.exitFullscreen().catch(() => {});
          }
          setIsLandscape(false);
          setCssRotated(false);
          return false;
        }
      } catch {
        // Fall through cleanly to CSS rotation fallback
      }
    }

    // Fallback for iOS Safari / embedded iframes / browsers blocking orientation.lock()
    const applyCssRotate = nextLandscape && window.innerHeight >= window.innerWidth;
    const finalLandscape = applyCssRotate || window.innerWidth > window.innerHeight;
    setCssRotated(applyCssRotate);
    setIsLandscape(finalLandscape);
    return finalLandscape;
  }, [isLandscape, cssRotated]);

  return {
    isLandscape,
    cssRotated,
    toggleOrientation,
  };
}
