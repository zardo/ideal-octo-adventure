"use client";

import * as React from "react";
import { usePathname, useSearchParams } from "next/navigation";

/**
 * A top-of-page loading bar. It shows while navigating between pages and while
 * saving (server actions). Links and form submits start it; a route/searchParams
 * change or a settled <SubmitButton> completes it.
 */

type ProgressCtx = { start: () => void; done: () => void };

const ProgressContext = React.createContext<ProgressCtx | null>(null);

export function useProgress(): ProgressCtx | null {
  return React.useContext(ProgressContext);
}

export function ProgressProvider({ children }: { children: React.ReactNode }) {
  const [active, setActive] = React.useState(false);
  const [value, setValue] = React.useState(0);
  const activeRef = React.useRef(false);
  const trickle = React.useRef<ReturnType<typeof setInterval> | null>(null);
  const hideTimer = React.useRef<ReturnType<typeof setTimeout> | null>(null);
  const failsafe = React.useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearTrickle = () => {
    if (trickle.current) {
      clearInterval(trickle.current);
      trickle.current = null;
    }
  };

  const done = React.useCallback(() => {
    if (!activeRef.current) return;
    activeRef.current = false;
    clearTrickle();
    if (failsafe.current) clearTimeout(failsafe.current);
    setValue(100);
    hideTimer.current = setTimeout(() => {
      setActive(false);
      setValue(0);
    }, 250);
  }, []);

  const start = React.useCallback(() => {
    if (hideTimer.current) clearTimeout(hideTimer.current);
    if (failsafe.current) clearTimeout(failsafe.current);
    clearTrickle();
    activeRef.current = true;
    setActive(true);
    setValue(10);
    trickle.current = setInterval(() => {
      setValue((v) => (v < 90 ? v + (90 - v) * 0.12 : v));
    }, 300);
    // Safety: never let the bar hang forever if navigation is cancelled.
    failsafe.current = setTimeout(() => done(), 8000);
  }, [done]);

  React.useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) {
        return;
      }
      const anchor = (e.target as HTMLElement | null)?.closest?.("a");
      if (!anchor) return;
      const href = anchor.getAttribute("href");
      if (!href || anchor.target === "_blank" || anchor.hasAttribute("download")) return;
      let url: URL;
      try {
        url = new URL(anchor.href, window.location.href);
      } catch {
        return;
      }
      if (url.origin !== window.location.origin) return;
      // Same page (or pure hash) → no navigation.
      if (url.pathname === window.location.pathname && url.search === window.location.search) return;
      start();
    };
    const onSubmit = () => start();

    document.addEventListener("click", onClick, true);
    document.addEventListener("submit", onSubmit, true);
    return () => {
      document.removeEventListener("click", onClick, true);
      document.removeEventListener("submit", onSubmit, true);
    };
  }, [start]);

  const ctx = React.useMemo(() => ({ start, done }), [start, done]);

  return (
    <ProgressContext.Provider value={ctx}>
      <div className="pointer-events-none fixed inset-x-0 top-0 z-[100] h-0.5">
        <div
          className="h-full bg-accent shadow-[0_0_8px_var(--color-accent)] transition-[width,opacity] duration-200 ease-out"
          style={{ width: `${value}%`, opacity: active ? 1 : 0 }}
        />
      </div>
      <React.Suspense fallback={null}>
        <RouteChangeWatcher onChange={done} />
      </React.Suspense>
      {children}
    </ProgressContext.Provider>
  );
}

/** Completes the bar whenever the resolved route or query string changes. */
function RouteChangeWatcher({ onChange }: { onChange: () => void }) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const first = React.useRef(true);
  React.useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    onChange();
  }, [pathname, searchParams, onChange]);
  return null;
}
