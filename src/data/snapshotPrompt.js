import { translate } from '../i18n/index.js';

export function snapshotPrompt(question, documents) {
  if (!documents.length) return question;
  return JSON.stringify({
    question: question.trim() || translate('i18n.snapshotDefaultTask'),
    snapshots: documents.map(({ name, text }) => ({ name, text }))
  });
}
