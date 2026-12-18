import { useEffect, useRef } from 'react';
import { useRouter } from '@tanstack/react-router';
import { useLocation } from '@/lib/router-compat';

const ScrollToTop = () => {
  const { pathname } = useLocation();
  const router = useRouter();
  const lastAction = useRef<string>('PUSH');

  useEffect(() => {
    return router.history.subscribe(({ action }) => {
      lastAction.current = action.type;
    });
  }, [router]);

  useEffect(() => {
    // Don't reset scroll on back/forward navigation - let the browser restore position
    if (['BACK', 'FORWARD', 'GO'].includes(lastAction.current)) return;
    window.scrollTo({ top: 0, left: 0, behavior: "instant" as ScrollBehavior });
  }, [pathname]);

  return null;
};

export default ScrollToTop;
