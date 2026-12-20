import { useRouter } from "expo-router";
import { useEffect } from "react";

// Quick view has no system back gesture, so a drag from the left edge stands in for the phone's.
type Point = { clientX: number; clientY: number };
type SwipeEvent = Point & { pointerType?: string; changedTouches?: Point[]; preventDefault(): void };
type Listener = (e: SwipeEvent) => void;
declare const document: {
  addEventListener(type: string, listener: Listener, capture?: boolean): void;
  removeEventListener(type: string, listener: Listener, capture?: boolean): void;
};

// Narrower than the page margin, so a drag that starts on the content is never taken for going back.
const EDGE = 18;
const DISTANCE = 70;

export function EdgeSwipeBack() {
  const router = useRouter();

  useEffect(() => {
    // A finger and a mouse are tracked apart: the browser cancels a finger's pointer events once it scrolls.
    let mouse: Point | null = null;
    let finger: Point | null = null;

    const begin = (p: Point | undefined): Point | null =>
      p && p.clientX <= EDGE ? { clientX: p.clientX, clientY: p.clientY } : null;
    const finish = (from: Point | null, to: Point | undefined) => {
      if (!from || !to) return;
      const dx = to.clientX - from.clientX;
      const dy = Math.abs(to.clientY - from.clientY);
      if (dx >= DISTANCE && dx > dy * 1.5 && router.canGoBack()) router.back();
    };

    const pointerDown: Listener = (e) => {
      mouse = e.pointerType === "touch" ? null : begin(e);
    };
    const pointerUp: Listener = (e) => {
      finish(mouse, e);
      mouse = null;
    };
    // A mouse that moves a little during a click would otherwise start the browser's own drag of the photo or link,
    // which swallows the click (a card that won't open) and the release of a swipe. Nothing in the app is dragged that way.
    const dragStart: Listener = (e) => {
      e.preventDefault();
    };
    const touchStart: Listener = (e) => {
      finger = begin(e.changedTouches?.[0]);
    };
    const touchEnd: Listener = (e) => {
      finish(finger, e.changedTouches?.[0]);
      finger = null;
    };
    const touchCancel: Listener = () => {
      finger = null;
    };

    const listeners: [string, Listener][] = [
      ["pointerdown", pointerDown],
      ["pointerup", pointerUp],
      ["dragstart", dragStart],
      ["touchstart", touchStart],
      ["touchend", touchEnd],
      ["touchcancel", touchCancel],
    ];
    for (const [type, listener] of listeners) document.addEventListener(type, listener, true);
    return () => {
      for (const [type, listener] of listeners) document.removeEventListener(type, listener, true);
    };
  }, [router]);

  return null;
}
