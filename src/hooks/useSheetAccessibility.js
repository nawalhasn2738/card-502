import { useEffect, useRef } from 'react';
import { BackHandler, Platform } from 'react-native';

// Keep the existing animated, in-screen sheets. Web needs explicit focus and
// inert-background handling; native accessibility stays on the sheet view.
export default function useSheetAccessibility(visible, onClose, dismissable) {
  const ref = useRef(null);
  useEffect(() => {
    if (!visible) return undefined;
    if (Platform.OS !== 'web') {
      const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
        if (dismissable) onClose?.();
        return true;
      });
      return () => subscription.remove();
    }
    if (!ref.current) return undefined;
    const panel = ref.current;
    const previous = document.activeElement;
    const controls = () => [...panel.querySelectorAll('[role="button"],input,[tabindex]')]
      .filter((el) => el.tabIndex >= 0 && el.getAttribute('aria-disabled') !== 'true' && el.checkVisibility());
    controls()[0]?.focus({ preventScroll: true });
    const blocked = [];
    for (let node = panel; node?.parentElement && node.parentElement !== document.body; node = node.parentElement) {
      for (const sibling of node.parentElement.children) {
        if (sibling !== node && sibling instanceof HTMLElement && !sibling.inert) {
          blocked.push({ element: sibling, hidden: sibling.getAttribute('aria-hidden') });
          sibling.inert = true;
          sibling.setAttribute('aria-hidden', 'true');
        }
      }
    }
    const keydown = (event) => {
      if (event.key === 'Escape' && dismissable) {
        event.preventDefault(); event.stopPropagation(); onClose?.();
      } else if (event.key === 'Tab') {
        const items = controls();
        if (!items.length) return;
        const index = items.indexOf(document.activeElement);
        const next = index < 0 ? (event.shiftKey ? items.length - 1 : 0)
          : (index + (event.shiftKey ? -1 : 1) + items.length) % items.length;
        event.preventDefault();
        items[next].focus();
      }
    };
    document.addEventListener('keydown', keydown, true);
    return () => {
      document.removeEventListener('keydown', keydown, true);
      blocked.forEach(({ element, hidden }) => {
        element.inert = false;
        if (hidden === null) element.removeAttribute('aria-hidden');
        else element.setAttribute('aria-hidden', hidden);
      });
      if (previous?.isConnected) previous.focus?.({ preventScroll: true });
    };
  }, [visible, onClose, dismissable]);
  return ref;
}
