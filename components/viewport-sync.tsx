"use client";

import { useEffect } from "react";

/** Keeps --vv-height and --vv-offset in sync with the visual viewport so the
 *  chat composer sits flush above the mobile keyboard with no empty gap. */
export function ViewportSync() {
  useEffect(() => {
    const root = document.documentElement;
    const vv = window.visualViewport;
    function update() {
      const height = vv ? vv.height : window.innerHeight;
      const offset = vv ? vv.offsetTop : 0;
      root.style.setProperty("--vv-height", `${Math.round(height)}px`);
      root.style.setProperty("--vv-offset", `${Math.round(offset)}px`);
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
