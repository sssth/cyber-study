const fs = require('node:fs');
const path = require('node:path');
const { randomUUID } = require('node:crypto');

function beginCall({ provider, model, employee, purpose }, directory = require('electron').app.getPath('userData')) {
  const id = randomUUID();
  const startedAt = new Date().toISOString();
  const folder = path.join(directory, 'ai', 'calls', startedAt.slice(0, 7));
  const file = path.join(folder, id + '.json');
  const record = {
    id, startedAt, finishedAt: null, employee: employee ?? null, purpose: purpose ?? 'chat',
    provider, model: model.trim(), status: 'pending', inputTokens: null, outputTokens: null,
    cacheReadTokens: null, cacheWriteTokens: null
  };
  function save() {
    const temp = file + '.tmp';
    try {
      fs.writeFileSync(temp, JSON.stringify(record) + '\n', { mode: 0o600 });
      fs.renameSync(temp, file);
    } finally {
      fs.rmSync(temp, { force: true });
    }
  }
  fs.mkdirSync(folder, { recursive: true });
  save();
  function count(key, value) {
    if (Number.isSafeInteger(value) && value >= 0) record[key] = value;
  }
  return {
    observe(usage, initial = false) {
      if (!usage) return;
      if (provider === 'claude') {
        count('cacheReadTokens', usage.cache_read_input_tokens);
        count('cacheWriteTokens', usage.cache_creation_input_tokens);
        if (Number.isSafeInteger(usage.input_tokens)) {
          count('inputTokens', usage.input_tokens + (record.cacheReadTokens ?? 0) + (record.cacheWriteTokens ?? 0));
        }
        if (!initial) count('outputTokens', usage.output_tokens);
      } else {
        count('inputTokens', usage.prompt_tokens);
        count('outputTokens', usage.completion_tokens);
        count('cacheReadTokens', usage.prompt_tokens_details?.cached_tokens ?? usage.prompt_cache_hit_tokens);
      }
    },
    finish(status) {
      record.status = status;
      record.finishedAt = new Date().toISOString();
      save();
    }
  };
}
module.exports = { beginCall };
