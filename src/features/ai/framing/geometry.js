export function cropFromReply(reply, aspect, ratio) {
  if (Object.keys(reply).length === 1 && reply.skip === 'subject_not_found') return null;
  const {centerX, centerY, zoom} = reply;
  if (Object.keys(reply).length !== 3 || ![centerX, centerY, zoom].every(Number.isFinite) ||
      centerX < 0 || centerX > 1 || centerY < 0 || centerY > 1 || zoom < 1 || zoom > 4)
    throw Error('无效的取景参数');
  const width = Math.min(100, 100 * ratio / aspect) / zoom;
  const height = Math.min(100, 100 * aspect / ratio) / zoom;
  const edge = (center, length) => Math.max(0, Math.min(100-length, center*100-length/2));
  return {left:edge(centerX,width), top:edge(centerY,height), width, height};
}
