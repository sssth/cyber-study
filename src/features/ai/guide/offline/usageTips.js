// Only level-three page headings and their single-line bullets are executable content.
export function parseUsageTips(source) {
  const pages = new Map();
  let entries;
  for (const line of source.split(/\r?\n/)) {
    if (line.startsWith('#')) {
      const id = /^###\s+.*\[([\w-]+)\]\s*$/.exec(line)?.[1];
      entries = id ? [] : null;
      if (id) pages.set(id, entries);
    } else if (entries && line.startsWith('- ')) {
      const body = line.slice(2);
      const scope = entries === pages.get('global') && /^\[([\w -]+)\]\s+/.exec(body);
      const content = body.slice(scope ? scope[0].length : 0);
      const binding = /^\{([\w.,-]+)\}\s+/.exec(content);
      const [zh, en] = content.slice(binding?.[0].length ?? 0).split(' || ').map(value => value.trim());
      if (!zh) continue;
      const tip = { 'zh-CN': zh, en: en || zh };
      if (binding) tip.topics = binding[1].split(',');
      if (scope) tip.pages = scope[1].trim().split(/ +/);
      entries.push(tip);
    }
  }
  return pages;
}

export function sharedTips(pages, page) {
  return (pages.get('global') || []).filter(tip => !tip.pages || tip.pages.includes(page));
}

export function canFlipTips(pages, page) {
  const local = pages.get(page);
  return Boolean(local && local.length + sharedTips(pages, page).length > 1);
}

export function usageTipAt(pages, page, step) {
  const local = pages.get(page);
  if (!local) return null;
  const intro = Math.min(6, local.length);
  if (step < intro) return local[step];

  const global = sharedTips(pages, page);
  const index = step - intro;
  if (local.length < 2) return global[index % global.length] ?? local[0] ?? null;

  // Finish the first pass before replaying. Longer pages retire the first three basics.
  const start = local.length >= 6 ? 3 : 1;
  const count = local.length - start;
  const groupSize = Math.min(2, count) + 1;
  if (global.length && index % groupSize === 0) {
    return global[Math.floor(index / groupSize) % global.length];
  }
  const skipped = global.length ? Math.floor(index / groupSize) + 1 : 0;
  return local[start + (intro - start + index - skipped) % count];
}
