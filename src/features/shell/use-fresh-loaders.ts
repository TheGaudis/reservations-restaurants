import { useRouter } from "@tanstack/react-router";
import { useEffect } from "react";

const TICK_MS = 60_000;

/**
 * Loaders fix « today » and « now » once. This runs them again when the tab shows again after having been hidden
 * (a phone resumed the next morning), and every minute while it shows (a page left open across a closing time).
 * They read the query cache, so nothing is asked from the backend unless the day changed.
 */
export function useFreshLoaders(): void {
  const router = useRouter();
  useEffect(() => {
    const reload = () => {
      if (document.visibilityState === "visible") void router.invalidate();
    };
    document.addEventListener("visibilitychange", reload);
    const tick = setInterval(reload, TICK_MS);
    return () => {
      document.removeEventListener("visibilitychange", reload);
      clearInterval(tick);
    };
  }, [router]);
}
