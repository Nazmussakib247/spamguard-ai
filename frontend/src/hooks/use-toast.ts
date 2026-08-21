import * as React from "react";

import type { ToastActionElement, ToastProps } from "@/components/ui/toast";

type ToasterToast = ToastProps & {
  id: string;
  title?: React.ReactNode;
  description?: React.ReactNode;
  action?: ToastActionElement;
};

type ToastInput = Omit<ToasterToast, "id">;

type ToastState = {
  toasts: ToasterToast[];
};

const TOAST_LIMIT = 3;
const TOAST_REMOVE_DELAY = 5000;

let count = 0;
const listeners: Array<(state: ToastState) => void> = [];
let memoryState: ToastState = { toasts: [] };

function nextId() {
  count = (count + 1) % Number.MAX_SAFE_INTEGER;
  return String(count);
}

function notify() {
  for (const listener of listeners) listener(memoryState);
}

function updateState(next: ToastState) {
  memoryState = next;
  notify();
}

function dismissToast(id?: string) {
  updateState({
    toasts: memoryState.toasts.map((toast) =>
      id === undefined || toast.id === id ? { ...toast, open: false } : toast,
    ),
  });

  window.setTimeout(() => {
    updateState({
      toasts: id === undefined ? [] : memoryState.toasts.filter((toast) => toast.id !== id),
    });
  }, 150);
}

export function toast(input: ToastInput) {
  const id = nextId();
  const close = () => dismissToast(id);
  const item: ToasterToast = {
    ...input,
    id,
    open: true,
    onOpenChange: (open) => {
      if (!open) close();
      input.onOpenChange?.(open);
    },
  };

  updateState({ toasts: [item, ...memoryState.toasts].slice(0, TOAST_LIMIT) });
  window.setTimeout(close, TOAST_REMOVE_DELAY);

  return { id, dismiss: close, update: (next: ToastInput) => {
    updateState({
      toasts: memoryState.toasts.map((current) => current.id === id ? { ...current, ...next } : current),
    });
  } };
}

export function useToast() {
  const [state, setState] = React.useState<ToastState>(memoryState);

  React.useEffect(() => {
    listeners.push(setState);
    return () => {
      const index = listeners.indexOf(setState);
      if (index >= 0) listeners.splice(index, 1);
    };
  }, []);

  return { ...state, toast, dismiss: dismissToast };
}

export type { ToastInput, ToasterToast };
