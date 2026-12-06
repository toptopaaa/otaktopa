/**
 * Deteksi link yang bisa di-embed. Return null kalau tidak ada.
 * { kind: 'iframe' | 'image' | 'video', provider, src, ratio?, height?, thumb? }
 */
function secs(t) {
  if (!t) return 0;
  if (/^\d+$/.test(t)) return Number(t);
  const m = t.match(/(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s)?/);
  return m ? (+m[1] || 0) * 3600 + (+m[2] || 0) * 60 + (+m[3] || 0) : 0;
}

function youtube(id, u, vertical = false) {
  const start = secs(u.searchParams.get('t') || u.searchParams.get('start'));
  return {
    kind: 'iframe',
    provider: 'YouTube',
    src: `https://www.youtube-nocookie.com/embed/${id}?rel=0${start ? `&start=${start}` : ''}`,
    ratio: vertical ? 9 / 16 : 16 / 9,
    thumb: `https://i.ytimg.com/vi/${id}/hqdefault.jpg`,
  };
}

export function getEmbed(rawUrl) {
  let u;
  try {
    u = new URL(rawUrl);
  } catch {
    return null;
  }
  const host = u.hostname.replace(/^(www|m)\./, '');
  const path = u.pathname;
  let m;

  // YouTube
  if (host === 'youtu.be') {
    const id = path.slice(1).split('/')[0];
    if (id) return youtube(id, u);
  }
  if (host === 'youtube.com' || host === 'music.youtube.com') {
    if (path === '/watch' && u.searchParams.get('v')) return youtube(u.searchParams.get('v'), u);
    if ((m = path.match(/^\/(shorts|embed|live|v)\/([\w-]{6,})/))) return youtube(m[2], u, m[1] === 'shorts');
    if (path === '/playlist' && u.searchParams.get('list'))
      return { kind: 'iframe', provider: 'YouTube', src: `https://www.youtube-nocookie.com/embed/videoseries?list=${encodeURIComponent(u.searchParams.get('list'))}`, ratio: 16 / 9 };
  }

  // Vimeo
  if (host === 'vimeo.com' && (m = path.match(/^\/(\d+)/)))
    return { kind: 'iframe', provider: 'Vimeo', src: `https://player.vimeo.com/video/${m[1]}`, ratio: 16 / 9 };

  // Spotify
  if (host === 'open.spotify.com' && (m = path.match(/^\/(?:intl-[a-z-]+\/)?(track|album|playlist|episode|show|artist)\/(\w+)/)))
    return { kind: 'iframe', provider: 'Spotify', src: `https://open.spotify.com/embed/${m[1]}/${m[2]}`, height: m[1] === 'track' || m[1] === 'episode' ? 152 : 352 };

  // SoundCloud
  if (host === 'soundcloud.com' && path.split('/').filter(Boolean).length >= 2)
    return { kind: 'iframe', provider: 'SoundCloud', src: `https://w.soundcloud.com/player/?url=${encodeURIComponent(u.href)}&visual=true`, height: 300 };

  // Google Maps (tanpa API key)
  if (host === 'maps.google.com' || ((host === 'google.com' || host.endsWith('.google.com')) && path.startsWith('/maps'))) {
    let q = u.searchParams.get('q') || u.searchParams.get('query');
    if (!q && (m = path.match(/\/maps\/place\/([^/]+)/))) q = decodeURIComponent(m[1].replace(/\+/g, ' '));
    if (!q && (m = path.match(/@(-?\d+\.\d+),(-?\d+\.\d+)/))) q = `${m[1]},${m[2]}`;
    if (q) return { kind: 'iframe', provider: 'Google Maps', src: `https://maps.google.com/maps?q=${encodeURIComponent(q)}&output=embed`, ratio: 4 / 3 };
  }

  // Google Docs / Sheets / Slides / Drive
  if (host === 'docs.google.com' && (m = path.match(/^\/(document|spreadsheets|presentation)\/d\/([\w-]+)/)))
    return { kind: 'iframe', provider: 'Google ' + { document: 'Docs', spreadsheets: 'Sheets', presentation: 'Slides' }[m[1]], src: `https://docs.google.com/${m[1]}/d/${m[2]}/${m[1] === 'presentation' ? 'embed' : 'preview'}`, height: 560 };
  if (host === 'drive.google.com' && (m = path.match(/^\/file\/d\/([\w-]+)/)))
    return { kind: 'iframe', provider: 'Google Drive', src: `https://drive.google.com/file/d/${m[1]}/preview`, height: 560 };

  // Figma
  if (host === 'figma.com' && /^\/(file|design|proto|board)\//.test(path))
    return { kind: 'iframe', provider: 'Figma', src: `https://www.figma.com/embed?embed_host=otak-kedua&url=${encodeURIComponent(u.href)}`, ratio: 4 / 3 };

  // Loom
  if (host === 'loom.com' && (m = path.match(/^\/share\/(\w+)/)))
    return { kind: 'iframe', provider: 'Loom', src: `https://www.loom.com/embed/${m[1]}`, ratio: 16 / 9 };

  // Instagram
  if (host === 'instagram.com' && (m = path.match(/^\/(p|reel)\/([\w-]+)/)))
    return { kind: 'iframe', provider: 'Instagram', src: `https://www.instagram.com/${m[1]}/${m[2]}/embed`, height: 620 };

  // CodePen
  if (host === 'codepen.io' && (m = path.match(/^\/([\w-]+)\/(?:pen|full)\/(\w+)/)))
    return { kind: 'iframe', provider: 'CodePen', src: `https://codepen.io/${m[1]}/embed/${m[2]}?default-tab=result`, height: 400 };

  // File langsung
  if (/\.(png|jpe?g|gif|webp|avif|svg)$/i.test(path)) return { kind: 'image', provider: 'Gambar', src: u.href, thumb: u.href };
  if (/\.(mp4|webm|mov)$/i.test(path)) return { kind: 'video', provider: 'Video', src: u.href };
  if (/\.pdf$/i.test(path)) return { kind: 'iframe', provider: 'PDF', src: u.href, height: 600 };

  return null;
}
