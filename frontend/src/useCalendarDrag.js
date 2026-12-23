import { useEffect, useRef, useState } from "react";
import { dragRange, pointerMinute, wallOffset } from "./calendarDragMath";

const edgeSize = 36;
const edgeDelay = 140;

export default function useCalendarDrag({ scroller, onCommit, disabled }) {
  const gesture = useRef(null);
  const frame = useRef(null);
  const skipClick = useRef(null);
  const [preview, setPreview] = useState(null);

  function laneAt(y) {
    return [...scroller.current.querySelectorAll("[data-calendar-lane]")].find(lane => {
      const bounds = lane.getBoundingClientRect();
      return y >= bounds.top && y < bounds.bottom;
    });
  }

  function target(g, scroll = false) {
    const board = scroller.current;
    const bounds = board.getBoundingClientRect();
    const left = bounds.left + board.querySelector(".calendar-day").offsetWidth;
    const right = bounds.left + board.clientWidth;
    const resize = g.operation === "start" || g.operation === "end";
    const tolerance = resize ? 16 : 3;
    if (g.x < left - tolerance || g.x > right + tolerance ||
        g.y < bounds.top - tolerance || g.y > bounds.bottom + tolerance) {
      g.scrollDirection = 0;
      return null;
    }
    const lane = resize ? g.lane : laneAt(g.y);
    if (!lane) {
      g.scrollDirection = 0;
      return null;
    }
    const direction = g.x <= left + edgeSize ? -1 : g.x >= right - edgeSize ? 1 : 0;
    if (scroll && direction !== g.scrollDirection) {
      g.scrollDirection = direction;
      g.scrollSince = performance.now();
    }
    if (scroll && direction && performance.now() - g.scrollSince >= edgeDelay) {
      board.scrollLeft += direction * 9;
    }
    const rect = lane.getBoundingClientRect();
    const x = Math.max(left, Math.min(right, g.x));
    const day = lane.dataset.calendarLane;
    const range = dragRange(g.operation, g.item, day, pointerMinute(x, rect.left, rect.width), g.offset);
    return { day, range };
  }

  function draw() {
    const g = gesture.current;
    if (!g?.moved) return;
    const destination = target(g, true);
    setPreview(old => {
      if (old && old.x === g.x && old.y === g.y &&
          old.day === destination?.day && old.range?.start.getTime() === destination?.range?.start.getTime() &&
          old.range?.end.getTime() === destination?.range?.end.getTime()) return old;
      return { ...destination, x: g.x, y: g.y, item: g.item, operation: g.operation };
    });
    frame.current = requestAnimationFrame(draw);
  }

  function start(event, operation, item) {
    skipClick.current = null;
    if (disabled || event.pointerType !== "mouse" || event.button !== 0 || gesture.current) return;
    const lane = event.currentTarget.closest("[data-calendar-lane]");
    let offset = 0;
    if (lane) {
      const bounds = lane.getBoundingClientRect();
      const edge = operation === "end" ? item.ends_at : item.starts_at;
      offset = wallOffset(edge, lane.dataset.calendarLane, pointerMinute(event.clientX, bounds.left, bounds.width));
    }
    event.currentTarget.setPointerCapture(event.pointerId);
    gesture.current = {
      operation, item, lane, offset, element: event.currentTarget, pointerId: event.pointerId,
      startX: event.clientX, startY: event.clientY, moved: false,
    };
  }

  function follow(event) {
    const g = gesture.current;
    if (g?.pointerId !== event.pointerId) return;
    g.x = event.clientX;
    g.y = event.clientY;
    if (!g.moved && Math.hypot(g.x - g.startX, g.y - g.startY) >= 5) {
      g.moved = true;
      draw();
    }
  }

  function clear(g) {
    gesture.current = null;
    cancelAnimationFrame(frame.current);
    setPreview(null);
    if (g.moved) skipClick.current = g.element;
    if (g.element.hasPointerCapture(g.pointerId)) g.element.releasePointerCapture(g.pointerId);
  }

  function finish(event) {
    const g = gesture.current;
    if (g?.pointerId !== event.pointerId) return;
    const destination = g.moved && event.type === "pointerup"
      ? target({ ...g, x: event.clientX, y: event.clientY }) : null;
    clear(g);
    if (destination?.range) onCommit(g.operation, g.item, destination.range);
  }

  useEffect(() => {
    function escape(event) {
      if (event.key === "Escape" && gesture.current) clear(gesture.current);
    }
    window.addEventListener("keydown", escape);
    return () => {
      window.removeEventListener("keydown", escape);
      cancelAnimationFrame(frame.current);
    };
  }, []);

  return {
    start, preview,
    handlers: {
      onPointerMove: follow, onPointerUp: finish, onPointerCancel: finish, onLostPointerCapture: finish,
      onClickCapture(event) {
        if (event.detail && skipClick.current?.contains(event.target)) {
          skipClick.current = null;
          event.stopPropagation();
          event.preventDefault();
        }
      },
    },
  };
}
