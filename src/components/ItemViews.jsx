import { getEmbed } from '../lib/embed';
import { relTime } from '../lib/util';
import { useStore } from '../lib/store';
import Icon from './Icon';
import { Checkbox, Favicon, TagChip, Thumb } from './ui';

function Tags({ tags }) {
  if (!tags?.length) return null;
  return (
    <div className="flex flex-wrap gap-1.5">
      {tags.slice(0, 4).map((t) => <TagChip key={t} tag={t} />)}
      {tags.length > 4 && <span className="text-xs text-muted">+{tags.length - 4}</span>}
    </div>
  );
}

/** Tombol judul yang meluas menutupi seluruh kartu (stretched link): satu tab-stop per kartu. */
function Open({ item, children, className = '' }) {
  const open = useStore((s) => s.openItem);
  return (
    <button type="button" onClick={() => open(item.id)} className={`text-left after:absolute after:inset-0 after:content-[''] ${className}`}>
      {children}
    </button>
  );
}

function PinButton({ item }) {
  const toggle = useStore((s) => s.togglePin);
  const pinned = !!item.pinned;
  return (
    <button
      type="button" onClick={() => toggle(item.id)} aria-pressed={pinned}
      aria-label={pinned ? 'Lepas sematan' : 'Sematkan'} title={pinned ? 'Lepas sematan' : 'Sematkan'}
      className={`relative z-10 inline-flex h-8 w-8 items-center justify-center rounded-full ${
        pinned ? 'hl-solid' : 'bg-surface/90 text-ink opacity-0 focus-visible:opacity-100 group-hover:opacity-100 max-md:hidden'
      }`}
    >
      <Icon name="pin" size={15} fill={pinned} />
    </button>
  );
}

export function LinkCard({ item }) {
  const emb = getEmbed(item.url);
  return (
    <article className="group relative flex flex-col overflow-hidden rounded-[14px] border border-line bg-surface">
      <div className="relative">
        <Thumb item={item} />
        {emb && emb.kind !== 'image' && (
          <span className="absolute bottom-2 left-2 inline-flex items-center gap-1 rounded-full bg-ink/85 px-2 py-0.5 text-xs text-bg">
            <Icon name="play" size={10} fill /> {emb.provider}
          </span>
        )}
        <div className="absolute right-2 top-2"><PinButton item={item} /></div>
      </div>
      <div className="flex flex-1 flex-col gap-1.5 p-3">
        <h3 className="font-display text-[1.02rem] font-semibold leading-snug">
          <Open item={item} className="line-clamp-2">{item.title || item.url}</Open>
          {item._pending ? <span className="sr-only">, memuat preview</span> : null}
        </h3>
        {item.desc && <p className="line-clamp-2 text-sm text-muted">{item.desc}</p>}
        <div className="mt-auto flex items-center gap-2 pt-1 text-xs text-muted">
          <Favicon item={item} size={14} />
          <span className="truncate">{item.site}</span>
          <span className="ml-auto shrink-0">{item._pending ? 'memuat…' : relTime(item.created)}</span>
        </div>
        <Tags tags={item.tags} />
      </div>
    </article>
  );
}

export function NoteCard({ item }) {
  return (
    <article className="group relative flex flex-col gap-2 self-start rounded-[14px] border border-line bg-sunk p-4">
      <div className="absolute right-2 top-2"><PinButton item={item} /></div>
      <h3 className="pr-8 font-display text-[1.02rem] font-semibold leading-snug">
        <Open item={item} className="line-clamp-2">{item.title || 'Tanpa judul'}</Open>
      </h3>
      {item.content && <p className="line-clamp-4 whitespace-pre-line text-sm text-muted">{item.content}</p>}
      <div className="mt-auto flex items-center justify-between gap-2 pt-1 text-xs text-muted">
        <Icon name="note" size={14} />
        <span>{relTime(item.created)}</span>
      </div>
      <Tags tags={item.tags} />
    </article>
  );
}

export function TaskCard({ item }) {
  const toggle = useStore((s) => s.toggleDone);
  return (
    <article className="relative flex items-start gap-3 self-start rounded-[14px] border border-line bg-surface p-3.5">
      <span className="relative z-10 mt-0.5"><Checkbox checked={item.done} onChange={() => toggle(item.id)} label={`Tandai selesai: ${item.title}`} /></span>
      <div className="min-w-0 flex-1">
        <h3 className={`font-display font-semibold leading-snug ${item.done ? 'text-muted line-through' : ''}`}>
          <Open item={item} className="line-clamp-3">{item.title || 'Tanpa judul'}</Open>
        </h3>
        <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs text-muted">
          <span>{relTime(item.created)}</span>
          <Tags tags={item.tags} />
        </div>
      </div>
    </article>
  );
}

export function ItemCard({ item }) {
  if (item.type === 'link') return <LinkCard item={item} />;
  if (item.type === 'task') return <TaskCard item={item} />;
  return <NoteCard item={item} />;
}

/** Baris ringkas: dipakai di kotak masuk, daftar tugas, dan layout daftar. */
export function ItemRow({ item }) {
  const toggle = useStore((s) => s.toggleDone);
  const sub = item.type === 'link' ? item.site : item.type === 'note' ? item.content.split('\n')[0] : '';
  return (
    <div className="relative flex items-center gap-3 px-3 py-2.5">
      {item.type === 'task' ? (
        <span className="relative z-10"><Checkbox checked={item.done} onChange={() => toggle(item.id)} label={`Tandai selesai: ${item.title}`} /></span>
      ) : item.type === 'link' ? (
        <Favicon item={item} size={20} />
      ) : (
        <Icon name="note" size={20} className="text-muted" />
      )}
      <div className="min-w-0 flex-1">
        <Open item={item} className={`block w-full truncate font-medium ${item.done ? 'text-muted line-through' : ''}`}>
          {item.title || item.url || 'Tanpa judul'}
        </Open>
        {sub && <p className="truncate text-xs text-muted">{sub}</p>}
      </div>
      <span className="shrink-0 text-xs text-muted max-sm:hidden">{relTime(item.created)}</span>
    </div>
  );
}

export function ItemList({ items }) {
  return (
    <div className="divide-y divide-line overflow-hidden rounded-[14px] border border-line bg-surface">
      {items.map((i) => <ItemRow key={i.id} item={i} />)}
    </div>
  );
}

export function ItemGrid({ items, layout = 'grid', cols = 'sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4' }) {
  if (layout === 'list') return <ItemList items={items} />;
  return (
    <div className={`grid grid-cols-1 gap-4 ${cols}`}>
      {items.map((i) => <ItemCard key={i.id} item={i} />)}
    </div>
  );
}
