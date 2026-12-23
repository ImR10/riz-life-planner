import { useCallback } from "react";

export default function useScrollFade(ref) {
  return useCallback(element => {
    if (!element) return;
    if (ref) ref.current = element;

    function update() {
      element.toggleAttribute("data-more-right", element.scrollLeft + element.clientWidth < element.scrollWidth - 1);
      element.toggleAttribute("data-more-below", element.scrollTop + element.clientHeight < element.scrollHeight - 1);
    }

    const resize = new ResizeObserver(update);
    function observeContent() {
      resize.disconnect();
      resize.observe(element);
      for (const child of element.children) resize.observe(child);
      update();
    }

    element.setAttribute("data-scroll-fade", "");
    element.addEventListener("scroll", update, { passive: true });
    const mutation = new MutationObserver(observeContent);
    mutation.observe(element, { childList: true });
    observeContent();
    return () => {
      element.removeEventListener("scroll", update);
      mutation.disconnect();
      resize.disconnect();
      if (ref) ref.current = null;
    };
  }, [ref]);
}
