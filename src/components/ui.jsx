import { useEffect, useRef, useState } from 'react';
import Icon from './Icon';
import { hostOf } from '../lib/util';

export function Favicon({ item, size = 16 }) {
  const [stage, setStage] = useState(0);
  const host = hostOf(item.url);
  const srcs = [item.favicon, host && `https://www.google.com/s2/favicons?domain=${host}&sz=64`].filter(Boolean);
  useEffect(() => setStage(0), [item.favicon, item.url]);
  if (stage >= srcs.length) return <span aria-hidden="true" style={{ width: size, height: size }} className="inline-block shrink-0 rounded-[4px] bg-line" />;
  return (
    <img
      src={srcs[stage]} width={size} height={size} alt="" loading="lazy" decoding="async"
      referrerPolicy="no-referrer" onError={() => setStage((s) => s + 1)}
      className="shrink-0 rounded-[4px]" style={{ width: size, height: size }}
    />
  );
}

/** Gambar preview dengan ruang tetap (aspect ratio) dan fallback. */
export function Thumb({ item, ratio = '1.91 / 1', className = '' }) {
  const [bad, setBad] = useState(false);
  useEffect(() => setBad(false), [item.image]);
  return (
    <div className={`relative w-full overflow-hidden bg-sunk ${className}`} style={{ aspectRatio: ratio }}>
      {item.image && !bad ? (
        <img
          src={item.image} alt="" loading="lazy" decoding="async" referrerPolicy="no-referrer"
          onError={() => setBad(true)} className="absolute inset-0 h-full w-full object-cover"
        />
      ) : (
        <div className="absolute inset-0 flex items-center justify-center">
          <Favicon item={item} size={28} />
        </div>
      )}
    </div>
  );
}

export function TagChip({ tag, onClick, onRemove }) {
  const base = 'inline-flex items-center gap-1 rounded-full border border-line bg-sunk px-2.5 py-0.5 text-xs text-ink';
  return (
    <span className={base}>
      {onClick ? (
        <button type="button" onClick={onClick} className="hover:underline">#{tag}</button>
      ) : (
        <span>#{tag}</span>
      )}
      {onRemove && (
        <button type="button" onClick={onRemove} aria-label={`Hapus tag ${tag}`} className="-mr-1 rounded-full p-0.5 hover:bg-line">
          <Icon name="x" size={12} />
        </button>
      )}
    </span>
  );
}

export function IconButton({ icon, label, onClick, active = false, danger = false, className = '', size = 18, ...rest }) {
  return (
    <button
      type="button" onClick={onClick} aria-label={label} title={label} aria-pressed={active || undefined}
      className={`inline-flex h-9 w-9 items-center justify-center rounded-[10px] transition-colors ${
        active ? 'hl-solid' : danger ? 'text-danger hover:bg-sunk' : 'text-ink hover:bg-sunk'
      } ${className}`}
      {...rest}
    >
      <Icon name={icon} size={size} fill={active && icon === 'pin'} />
    </button>
  );
}

export function Checkbox({ checked, onChange, label }) {
  return (
    <button
      type="button" role="checkbox" aria-checked={!!checked} aria-label={label}
      onClick={(e) => { e.stopPropagation(); onChange(); }}
      className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-[6px] border-2 ${checked ? 'border-ink bg-ink text-bg' : 'border-muted bg-surface'}`}
    >
      {checked ? <Icon name="check" size={13} /> : null}
    </button>
  );
}

export function AutoTextarea({ value, onChange, className = '', minRows = 1, ...rest }) {
  const ref = useRef(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = el.scrollHeight + 2 + 'px';
  }, [value]);
  return <textarea ref={ref} rows={minRows} value={value} onChange={(e) => onChange(e.target.value)} className={`resize-none ${className}`} {...rest} />;
}

/** Esc menutup, fokus masuk ke dialog, fokus kembali saat ditutup. */
export function useDialog(onClose, initialRef) {
  const prev = useRef(null);
  useEffect(() => {
    prev.current = document.activeElement;
    initialRef?.current?.focus();
    const onKey = (e) => e.key === 'Escape' && (e.stopPropagation(), onClose());
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
      prev.current?.focus?.();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
}
