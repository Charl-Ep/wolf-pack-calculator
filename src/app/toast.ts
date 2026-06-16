export type ToastLevel = 'error';

export type ToastMessage = {
  id: number;
  level: ToastLevel;
  text: string;
};

type ToastListener = (messages: ToastMessage[]) => void;

let nextToastId = 1;
let messages: ToastMessage[] = [];
let listeners: ToastListener[] = [];

function emit(): void {
  const snapshot = [...messages];
  for (const listener of listeners) {
    listener(snapshot);
  }
}

export const toast = {
  error(text: string): number {
    const id = nextToastId;
    nextToastId += 1;
    messages = [...messages, { id, level: 'error', text }];
    emit();
    return id;
  },

  dismiss(id: number): void {
    messages = messages.filter((message) => message.id !== id);
    emit();
  },

  clear(): void {
    messages = [];
    emit();
  },

  snapshot(): ToastMessage[] {
    return [...messages];
  },

  subscribe(listener: ToastListener): () => void {
    listeners = [...listeners, listener];
    listener([...messages]);
    return () => {
      listeners = listeners.filter((entry) => entry !== listener);
    };
  },
};
