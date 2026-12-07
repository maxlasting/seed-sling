import { useEffect, useRef, useState } from 'react';

type FullscreenDocument = Document & {
  webkitFullscreenElement?: Element | null;
  webkitFullscreenEnabled?: boolean;
  webkitExitFullscreen?: () => void;
};

type FullscreenElement = HTMLElement & {
  webkitRequestFullscreen?: () => void;
};

export function useFullscreen() {
  const [active, setActive] = useState(false);
  const [focused, setFocused] = useState(false);
  const requestingWebkit = useRef(false);

  useEffect(() => {
    const doc = document as FullscreenDocument;
    const sync = () => {
      requestingWebkit.current = false;
      setActive(Boolean(doc.fullscreenElement ?? doc.webkitFullscreenElement));
    };
    const onError = () => {
      if (!requestingWebkit.current) return;
      requestingWebkit.current = false;
      setFocused(true);
    };
    sync();
    doc.addEventListener('fullscreenchange', sync);
    doc.addEventListener('webkitfullscreenchange', sync);
    doc.addEventListener('webkitfullscreenerror', onError);
    return () => {
      doc.removeEventListener('fullscreenchange', sync);
      doc.removeEventListener('webkitfullscreenchange', sync);
      doc.removeEventListener('webkitfullscreenerror', onError);
    };
  }, []);

  useEffect(() => {
    if (!focused) return;
    function exitOnEscape(event: KeyboardEvent) {
      if (event.key !== 'Escape') return;
      event.preventDefault();
      setFocused(false);
    }
    document.addEventListener('keydown', exitOnEscape);
    return () => document.removeEventListener('keydown', exitOnEscape);
  }, [focused]);

  async function toggle() {
    const doc = document as FullscreenDocument;
    const root = doc.documentElement as FullscreenElement;
    if (focused) {
      setFocused(false);
      return;
    }
    try {
      if (doc.fullscreenElement) return await doc.exitFullscreen();
      if (doc.webkitFullscreenElement) return doc.webkitExitFullscreen?.();
      if (doc.fullscreenEnabled && root.requestFullscreen) return await root.requestFullscreen();
      if (doc.webkitFullscreenEnabled !== false && root.webkitRequestFullscreen) {
        requestingWebkit.current = true;
        return await root.webkitRequestFullscreen();
      }
    } catch {
      requestingWebkit.current = false;
      if (active) return;
    }
    setFocused(true);
  }

  return { active, focused, toggle };
}
