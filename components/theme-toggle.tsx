"use client";

import { useEffect, useState } from "react";
import { Moon, Sun } from "@/components/icons";

export function ThemeToggle() {
  const [light, setLight] = useState(false);

  useEffect(() => {
    try {
      const lightPreference =
        localStorage.getItem("msu-store-theme") === "light" ||
        localStorage.getItem("biasharacampus-theme") === "light" ||
        localStorage.getItem("msutrade-theme") === "light";
      setLight(lightPreference || document.documentElement.classList.contains("light"));
    } catch {
      setLight(document.documentElement.classList.contains("light"));
    }
  }, []);

  function toggle() {
    const next = !light;
    setLight(next);
    document.documentElement.classList.toggle("light", next);
    try {
      localStorage.setItem("msu-store-theme", next ? "light" : "dark");
    } catch {
      // Private browsing can block storage; the toggle still works this session.
    }
  }

  return (
    <button type="button" onClick={toggle} className="icon-btn" aria-label={light ? "Switch to dark theme" : "Switch to light theme"}>
      {light ? <Moon /> : <Sun />}
    </button>
  );
}
