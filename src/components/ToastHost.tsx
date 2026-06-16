import { useEffect, useState } from 'react';
import { toast, type ToastMessage } from '../app/toast';

function ToastItem({ message }: { message: ToastMessage }) {
  useEffect(() => {
    const timer = window.setTimeout(() => toast.dismiss(message.id), 3600);
    return () => window.clearTimeout(timer);
  }, [message.id]);

  return (
    <button className={`toast-message toast-${message.level}`} type="button" onClick={() => toast.dismiss(message.id)}>
      {message.text}
    </button>
  );
}

export function ToastHost() {
  const [messages, setMessages] = useState(toast.snapshot);

  useEffect(() => toast.subscribe(setMessages), []);

  if (messages.length === 0) {
    return null;
  }

  return (
    <div className="toast-host" role="status" aria-live="polite">
      {messages.map((message) => <ToastItem key={message.id} message={message} />)}
    </div>
  );
}
