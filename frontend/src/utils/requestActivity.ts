// Count concurrent requests so one fast response cannot hide a slower one.
let pending = 0;
let visible = false;
let timer: ReturnType<typeof setTimeout> | undefined;
const listeners = new Set<() => void>();

export function subscribeToActivity(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

export const hasSlowRequest = () => visible;

function publish(next: boolean) {
  if (visible === next) return;
  visible = next;
  listeners.forEach(listener => listener());
}

export async function trackRequest<T>(request: Promise<T>): Promise<T> {
  if (++pending === 1) timer = setTimeout(() => publish(true), 350);
  try {
    return await request;
  } finally {
    if (--pending === 0) {
      clearTimeout(timer);
      publish(false);
    }
  }
}
