import React, { useEffect, useRef, useState } from "react";
import { GripVertical, House } from "lucide-react";

const orderKey = "planner-area-order";

function readOrder() {
  try {
    const saved = JSON.parse(localStorage.getItem(orderKey));
    return Array.isArray(saved) ? saved : [];
  } catch {
    return [];
  }
}

export default function AreaNav({ areas, current }) {
  const [order, setOrder] = useState(readOrder);
  const [indicator, setIndicator] = useState(null);
  const [announcement, announce] = useState("");
  const nav = useRef(null);
  const drag = useRef(null);
  const frame = useRef(null);
  useEffect(() => () => cancelAnimationFrame(frame.current), []);
  useEffect(() => {
    try { localStorage.setItem(orderKey, JSON.stringify(order)); }
    catch { /* Keep the current order when browser storage is unavailable. */ }
  }, [order]);

  const positions = new Map(order.map((id, index) => [id, index]));
  const sorted = [...areas].sort((a, b) =>
    (positions.get(a.id) ?? order.length) - (positions.get(b.id) ?? order.length));
  const active = sorted.filter(area => !area.archived);

  function move(id, target) {
    const next = sorted.map(area => area.id);
    const from = next.indexOf(id);
    const to = next.indexOf(target);
    if (from < 0 || to < 0 || from === to) return;
    next.splice(from, 1);
    next.splice(to, 0, id);
    setOrder(next);
    announce(sorted[from].name + " moved to position " +
      (active.findIndex(area => area.id === target) + 2) + " of " + (active.length + 1) + ".");
  }

  function targetAt(x, y) {
    const bounds = nav.current.getBoundingClientRect();
    if (x < bounds.left || x > bounds.right || y < bounds.top - 20 || y > bounds.bottom + 20) {
      return null;
    }
    // Test horizontal bounds so a slightly raised finger can still drop on a tab.
    for (const tab of nav.current.querySelectorAll("[data-area-tab]")) {
      const rect = tab.getBoundingClientRect();
      if (x >= rect.left && x <= rect.right) return Number(tab.dataset.areaTab);
    }
    return null;
  }

  function track() {
    const gesture = drag.current;
    if (!gesture?.moved) return;
    const { left, right, top, bottom } = nav.current.getBoundingClientRect();
    const { x, y, id } = gesture;
    const edge = 28;
    if (y >= top - 20 && y <= bottom + 20 && x >= left && x <= right) {
      if (x < left + edge) nav.current.scrollLeft -= 7;
      if (x > right - edge) nav.current.scrollLeft += 7;
    }
    const target = targetAt(x, y);
    setIndicator(old => old?.target === target && old.id === id ? old : { id, target });
    frame.current = requestAnimationFrame(track);
  }

  function start(event, id) {
    if (event.button !== 0 || drag.current) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = { id, pointerId: event.pointerId, startX: event.clientX, moved: false };
  }

  function follow(event) {
    const gesture = drag.current;
    if (gesture?.pointerId !== event.pointerId) return;
    gesture.x = event.clientX;
    gesture.y = event.clientY;
    if (!gesture.moved && Math.abs(gesture.x - gesture.startX) >= 4) {
      gesture.moved = true;
      track();
    }
  }

  function finish(event) {
    const gesture = drag.current;
    if (gesture?.pointerId !== event.pointerId) return;
    cancelAnimationFrame(frame.current);
    drag.current = null;
    setIndicator(null);
    if (gesture.moved && event.type === "pointerup") move(gesture.id, targetAt(event.clientX, event.clientY));
  }

  function reorderWithKeys(event, id, index) {
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    event.preventDefault();
    const neighbor = active[index + (event.key === "ArrowLeft" ? -1 : 1)];
    if (!neighbor) return;
    const handle = event.currentTarget;
    move(id, neighbor.id);
    requestAnimationFrame(() => handle.focus());
  }

  const from = indicator ? active.findIndex(area => area.id === indicator.id) : -1;
  return (
    <nav ref={nav} aria-label="Planner areas">
      <a href="#home" aria-current={current === "home" ? "page" : undefined}><House />Home</a>
      {active.map(({ id, slug, name, icon: Icon, color }, index) => (
        <div className="area-tab" key={id} data-area-tab={id} style={{ "--accent": color }}
          data-dragging={indicator?.id === id || undefined}
          data-drop={indicator?.target === id && from !== index ? (from < index ? "after" : "before") : undefined}>
          <a href={"#" + slug} aria-current={current === slug ? "page" : undefined}>
            <Icon /><span>{name}</span>
          </a>
          <button type="button" className="tab-grip" aria-label={"Reorder " + name}
            aria-keyshortcuts="ArrowLeft ArrowRight"
            title="Drag to reorder or use the left and right arrow keys"
            onPointerDown={event => start(event, id)} onPointerMove={follow}
            onPointerUp={finish} onPointerCancel={finish} onLostPointerCapture={finish}
            onKeyDown={event => reorderWithKeys(event, id, index)}>
            <GripVertical aria-hidden="true" />
          </button>
        </div>
      ))}
      <span className="tab-announcement" role="status">{announcement}</span>
    </nav>
  );
}
