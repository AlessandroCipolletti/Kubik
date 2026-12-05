/** CSS pixel size of the visible app surface (handles mobile browser chrome). */
export function getViewportSize(): { width: number; height: number } {
  const vv = window.visualViewport;
  if (vv && vv.width > 0 && vv.height > 0) {
    return { width: Math.round(vv.width), height: Math.round(vv.height) };
  }
  return { width: window.innerWidth, height: window.innerHeight };
}

export function isCoarsePointer(): boolean {
  return window.matchMedia("(pointer: coarse)").matches;
}

export function prefersReducedMotion(): boolean {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export function onViewportChange(handler: () => void): () => void {
  const vv = window.visualViewport;
  window.addEventListener("resize", handler);
  window.addEventListener("orientationchange", handler);
  vv?.addEventListener("resize", handler);
  vv?.addEventListener("scroll", handler);

  return () => {
    window.removeEventListener("resize", handler);
    window.removeEventListener("orientationchange", handler);
    vv?.removeEventListener("resize", handler);
    vv?.removeEventListener("scroll", handler);
  };
}
