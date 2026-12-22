"use client";

import { useEffect } from "react";

/** Keeps --vv-height in sync with the visible viewport height so the chat
 *  composer stays above the mobile keyboard instead of being covered by it. */
export function ViewportSync() {
  useEffect(() => {
    const root = document.documentElement;
    const vv = window.visualViewport;
    function update() {
      const height = vv ? vv.height : window.innerHeight;
      root.style.setProperty("--vv-height", `${Math.round(height)}px`);
    }
    update();
    if (vv) {
      vv.addEventListener("resize", update);
      vv.addEventListener("scroll", update);
    }
    window.addEventListener("resize", update);
    return () => {
      if (vv) {
        vv.removeEventListener("resize", update);
        vv.removeEventListener("scroll", update);
      }
      window.removeEventListener("resize", update);
    };
  }, []);
  return null;
}
