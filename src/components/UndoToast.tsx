interface UndoToastProps {
  taskTitle: string;
  onUndo: () => void;
  onDismiss: () => void;
}

export function UndoToast({ taskTitle, onUndo, onDismiss }: UndoToastProps) {
  const shortTitle = taskTitle.length > 34 ? `${taskTitle.slice(0, 34).trim()}…` : taskTitle;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-6 left-1/2 -translate-x-1/2 z-40 inline-flex items-center gap-gutter-md px-gutter-lg py-gutter-sm rounded-full bg-inverse-surface text-inverse-on-surface shadow-lg border border-outline-variant/25"
    >
      <span className="font-body text-body-sm whitespace-nowrap">
        Task removed — <span className="opacity-80">“{shortTitle}”</span>
      </span>

      <button
        type="button"
        onClick={onUndo}
        className="inline-flex items-center gap-gutter-xs px-gutter-sm py-0.5 rounded-full bg-primary text-on-primary font-label text-label-md hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary transition-opacity duration-state-change ease-state-change"
      >
        <span>Undo</span>
        <span className="font-mono text-label-sm opacity-80">Ctrl+Z</span>
      </button>

      <button
        type="button"
        onClick={onDismiss}
        aria-label="Dismiss notification"
        className="inline-flex items-center justify-center w-6 h-6 rounded-full text-inverse-on-surface/70 hover:text-inverse-on-surface transition-colors duration-state-change ease-state-change"
      >
        <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
          close
        </span>
      </button>
    </div>
  );
}
