import {displayShelves} from './sceneShelfArrangement.js';

export const shelfViews = [
  ['all', 'i18n.allBooks'],
  ...displayShelves.map(({ label }, index) => [String(index), label ?? String(index + 1)]),
  ['excerpts', 'i18n.excerptsAndAnnotations']
];

