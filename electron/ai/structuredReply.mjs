// Accept exactly one object, optionally wrapped in a single Markdown code fence.
// Each employee still validates its own fields before acting on the result.
export function parseStructuredReply(content) {
  if (typeof content !== 'string') throw new TypeError('Expected a JSON response');
  const text = content.trim();
  const fence = /^```(?:json)?\s*([\s\S]*?)\s*```$/i.exec(text);
  const value = JSON.parse(fence ? fence[1] : text);
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new TypeError('Expected a JSON object');
  }
  return value;
}
