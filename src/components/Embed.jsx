import { useMemo, useState } from 'react';
import { getEmbed } from '../lib/embed';
import Icon from './Icon';

export default function Embed({ item }) {
  const e = useMemo(() => getEmbed(item.url), [item.url]);
  const [on, setOn] = useState(false);
  if (!e) return null;

  if (e.kind === 'image')
    return <img src={e.src} alt={item.title || 'Gambar'} loading="lazy" referrerPolicy="no-referrer" className="max-h-[28rem] w-full rounded-[12px] border border-line bg-sunk object-contain" />;
  if (e.kind === 'video')
    return <video src={e.src} controls playsInline preload="metadata" className="w-full rounded-[12px] bg-ink" />;

  const portrait = e.ratio && e.ratio < 1;
  const box = e.ratio ? { aspectRatio: e.ratio } : { height: e.height };
  const wrap = portrait ? 'mx-auto w-full max-w-[22rem]' : 'w-full';

  if (!on) {
    const thumb = item.image || e.thumb;
    return (
      <div className={wrap}>
        <button
          type="button" onClick={() => setOn(true)} style={box}
          className="group relative flex w-full items-center justify-center overflow-hidden rounded-[12px] border border-line bg-sunk"
        >
          {thumb && <img src={thumb} alt="" loading="lazy" referrerPolicy="no-referrer" className="absolute inset-0 h-full w-full object-cover" onError={(ev) => (ev.currentTarget.style.display = 'none')} />}
          <span className="hl-solid relative inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-medium">
            <Icon name="play" size={14} fill />
            Tampilkan {e.provider} di sini
          </span>
        </button>
      </div>
    );
  }
  return (
    <div className={wrap}>
      <iframe
        src={e.src} title={`${e.provider}: ${item.title || item.url}`} style={box} loading="lazy"
        allow="autoplay; fullscreen; picture-in-picture; clipboard-write; encrypted-media"
        referrerPolicy="strict-origin-when-cross-origin"
        sandbox="allow-scripts allow-same-origin allow-popups allow-presentation allow-forms"
        className="w-full rounded-[12px] border border-line bg-surface"
      />
    </div>
  );
}
