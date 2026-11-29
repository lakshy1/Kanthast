import { useEffect, useState } from "react";

export default function useDelayedLoading(loading, delayMs = 200) {
  const [show, setShow] = useState(false);

  useEffect(() => {
    if (!loading) {
      const reset = setTimeout(() => setShow(false), 0);
      return () => clearTimeout(reset);
    }
    const timer = setTimeout(() => setShow(true), delayMs);
    return () => clearTimeout(timer);
  }, [loading, delayMs]);

  return loading && show;
}
