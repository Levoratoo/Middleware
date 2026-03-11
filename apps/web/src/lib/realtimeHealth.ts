type Listener = (value: string | undefined) => void;

let lastOkAt: string | undefined;
const listeners = new Set<Listener>();

export function markApiOk() {
  lastOkAt = new Date().toISOString();
  for (const listener of listeners) {
    listener(lastOkAt);
  }
}

export function getLastOkAt() {
  return lastOkAt;
}

export function subscribeLastOk(listener: Listener) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
