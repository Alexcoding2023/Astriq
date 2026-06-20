import { useEffect, useRef } from "react";

// Desmos's published demo API key — fine for development/non-commercial use.
// Swap in your own free key from desmos.com/api for production.
const DESMOS_SCRIPT_URL =
  "https://www.desmos.com/api/v1.9/calculator.js?apiKey=dcb31709b452b1cf9dc26972add0fda6";

let desmosLoadPromise = null;
function loadDesmos() {
  if (window.Desmos) return Promise.resolve();
  if (!desmosLoadPromise) {
    desmosLoadPromise = new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = DESMOS_SCRIPT_URL;
      script.onload = resolve;
      script.onerror = reject;
      document.head.appendChild(script);
    });
  }
  return desmosLoadPromise;
}

export default function DesmosGraph({ expressions }) {
  const containerRef = useRef(null);
  const calculatorRef = useRef(null);

  useEffect(() => {
    let mounted = true;
    loadDesmos().then(() => {
      if (!mounted || !containerRef.current) return;
      calculatorRef.current = window.Desmos.GraphingCalculator(containerRef.current, {
        keypad: false,
        settingsMenu: false,
        expressionsCollapsed: true,
      });
      expressions.forEach((latex, i) => {
        calculatorRef.current.setExpression({ id: `expr${i}`, latex });
      });
    });
    return () => {
      mounted = false;
      calculatorRef.current?.destroy();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [JSON.stringify(expressions)]);

  return (
    <div
      ref={containerRef}
      style={{ width: "100%", height: 320 }}
      className="my-2 overflow-hidden rounded-lg border border-slate-200"
    />
  );
}
