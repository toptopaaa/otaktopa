import { useStore } from '../lib/store';

export default function Toast() {
  const toast = useStore((s) => s.toast);
  const hide = useStore((s) => s.hideToast);
  return (
    <div aria-live="polite" role="status" className="pointer-events-none fixed inset-x-0 bottom-0 z-[60] flex justify-center px-4 pb-5 safe-bottom">
      {toast && (
        <div key={toast.id} className="pop-in pointer-events-auto flex items-center gap-4 rounded-[12px] bg-ink px-4 py-3 text-sm text-bg shadow-xl">
          <span>{toast.text}</span>
          {toast.undo && (
            <button type="button" onClick={() => { toast.undo(); hide(); }} className="hl-solid rounded-[8px] px-2.5 py-1 font-semibold">
              Urungkan
            </button>
          )}
        </div>
      )}
    </div>
  );
}
