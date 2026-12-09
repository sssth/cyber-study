export function guideLibrary(source) {
  const library = new Map();
  for (const [,label,id] of source.matchAll(/^###\s+(.+?)\s*\[([\w-]+)\]\s*$/gm)) {
    library.set(id,{label:label.trim()});
  }
  return library;
}

