import { Fragment } from 'react';

const INLINE = /(\*\*[^*\n]+\*\*|`[^`\n]+`|\[[^\]\n]+\]\(https?:\/\/[^)\s]+\)|https?:\/\/[^\s<]+)/g;

function inline(text) {
  return text.split(INLINE).map((p, i) => {
    if (!p) return null;
    if (p.startsWith('**') && p.endsWith('**') && p.length > 4) return <strong key={i}>{p.slice(2, -2)}</strong>;
    if (p.startsWith('`') && p.endsWith('`') && p.length > 2) return <code key={i}>{p.slice(1, -1)}</code>;
    const link = p.match(/^\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)$/);
    if (link) return <a key={i} href={link[2]} target="_blank" rel="noopener noreferrer">{link[1]}</a>;
    if (/^https?:\/\//.test(p)) {
      const m = p.match(/^(.*?)([.,;:!?)]*)$/);
      return <Fragment key={i}><a href={m[1]} target="_blank" rel="noopener noreferrer">{m[1]}</a>{m[2]}</Fragment>;
    }
    return <Fragment key={i}>{p}</Fragment>;
  });
}

/** Renderer Markdown kecil tanpa innerHTML: heading, daftar, checklist (bisa dicentang), kutipan, kode. */
export default function Markdown({ text, onToggleLine }) {
  const lines = (text || '').split('\n');
  const out = [];
  let i = 0;
  let para = [];
  const flushPara = () => {
    if (para.length) out.push(<p key={out.length}>{para.map((l, k) => <Fragment key={k}>{k > 0 && <br />}{inline(l)}</Fragment>)}</p>);
    para = [];
  };

  while (i < lines.length) {
    const line = lines[i];

    if (/^```/.test(line)) {
      flushPara();
      const code = [];
      i++;
      while (i < lines.length && !/^```/.test(lines[i])) code.push(lines[i++]);
      i++;
      out.push(<pre key={out.length}><code>{code.join('\n')}</code></pre>);
      continue;
    }
    const h = line.match(/^(#{1,3})\s+(.*)$/);
    if (h) {
      flushPara();
      const Tag = `h${h[1].length}`;
      out.push(<Tag key={out.length}>{inline(h[2])}</Tag>);
      i++;
      continue;
    }
    if (/^>\s?/.test(line)) {
      flushPara();
      const q = [];
      while (i < lines.length && /^>\s?/.test(lines[i])) q.push(lines[i++].replace(/^>\s?/, ''));
      out.push(<blockquote key={out.length}>{q.map((l, k) => <Fragment key={k}>{k > 0 && <br />}{inline(l)}</Fragment>)}</blockquote>);
      continue;
    }
    if (/^\s*([-*]|\d+\.)\s+/.test(line)) {
      flushPara();
      const ordered = /^\s*\d+\./.test(line);
      const items = [];
      while (i < lines.length && /^\s*([-*]|\d+\.)\s+/.test(lines[i])) {
        const raw = lines[i];
        const chk = raw.match(/^\s*[-*]\s+\[( |x|X)\]\s+(.*)$/);
        if (chk) {
          const idx = i;
          const done = chk[1].toLowerCase() === 'x';
          items.push(
            <li key={i} className="check">
              <button
                type="button" role="checkbox" aria-checked={done} aria-label={chk[2]}
                onClick={() => onToggleLine?.(idx)} disabled={!onToggleLine}
                className={`mt-[3px] flex h-4 w-4 shrink-0 items-center justify-center rounded-[4px] border-2 text-[10px] leading-none ${done ? 'border-ink bg-ink text-bg' : 'border-muted'}`}
              >
                {done ? '✓' : ''}
              </button>
              <span className={done ? 'text-muted line-through' : ''}>{inline(chk[2])}</span>
            </li>
          );
        } else {
          items.push(<li key={i}>{inline(raw.replace(/^\s*([-*]|\d+\.)\s+/, ''))}</li>);
        }
        i++;
      }
      const List = ordered ? 'ol' : 'ul';
      out.push(<List key={out.length}>{items}</List>);
      continue;
    }
    if (!line.trim()) {
      flushPara();
      i++;
      continue;
    }
    para.push(line);
    i++;
  }
  flushPara();
  return <div className="md text-[0.95rem]">{out}</div>;
}
