import { useEffect, useRef, useState } from 'react';
import { useStore } from '../lib/store';
import { isOnlyUrl, parseTags } from '../lib/util';
import { parseBoard } from '../lib/board';

export default function Composer({ board }) {
  const add = useStore((s) => s.addFromText);
  const toast = useStore((s) => s.showToast);
  const [value, setValue] = useState('');
  const ref = useRef(null);

  const fit = () => {
    const el = ref.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = Math.min(el.scrollHeight + 2, 220) + 'px';
  };
  useEffect(fit, [value]);

  const submit = (text = value) => {
    if (!text.trim()) return;
    const created = add(text, board ? { board: board.id, col: parseBoard(board)[0].id } : undefined);
    setValue('');
    if (created.length) {
      const untagged = created.every((c) => !c.tags.length);
      toast(board ? `Ditambahkan ke kolom ${parseBoard(board)[0].name}` : created.length > 1 ? `${created.length} item tersimpan` : untagged ? 'Tersimpan di kotak masuk' : 'Tersimpan');
    }
  };

  const onKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      submit();
    }
  };

  // Tempel link ke kolom kosong: langsung tersimpan.
  const onPaste = (e) => {
    const t = e.clipboardData.getData('text');
    if (!value.trim() && isOnlyUrl(t)) {
      e.preventDefault();
      submit(t.trim());
    }
  };

  const preview = parseTags(value).tags;

  return (
    <form onSubmit={(e) => { e.preventDefault(); submit(); }} className={board ? 'mb-6 max-sm:hidden' : 'mb-6'}>
      <label htmlFor="composer" className="sr-only">Simpan item baru</label>
      <div className="flex items-end gap-2 rounded-[12px] border-2 border-line bg-surface p-2 focus-within:border-ink">
        <textarea
          id="composer" ref={ref} rows={1} value={value} autoComplete="off" enterKeyHint="send"
          onChange={(e) => setValue(e.target.value)} onKeyDown={onKeyDown} onPaste={onPaste}
          placeholder={board ? `Tambah kartu ke ${parseBoard(board)[0].name}` : 'Tempel link, tulis catatan, atau awali dengan t: untuk tugas'}
          className="max-h-[220px] min-h-[44px] flex-1 resize-none bg-transparent px-2 py-2 text-base leading-snug outline-none placeholder:text-muted"
        />
        <button
          type="submit" disabled={!value.trim()}
          className="hl-solid h-11 shrink-0 rounded-[10px] px-5 font-display font-semibold"
        >
          Simpan
        </button>
      </div>
      <p className="mt-2 px-1 text-xs text-muted">
        {preview.length ? `Tag: ${preview.map((t) => '#' + t).join(' ')}. ` : ''}
        Enter untuk simpan, Shift+Enter untuk baris baru. Tulis #tag di mana saja.
      </p>
    </form>
  );
}
