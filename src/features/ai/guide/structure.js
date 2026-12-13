import {featureCatalog,resolveSceneFeature} from '../../../scenes/featureBindings.js';
import {defaultPackage} from '../../../scenes/packages/scenePackage.js';
import {shelfViews} from '../../library/shelfViews.js';
import {translate as t} from '../../../i18n/index.js';

export function guideLive(ids,{foreground,scopeId,shortcuts}) {
  const live={};
  if(ids.includes('room.enter')) {
    const features=new Set(defaultPackage.models.map(resolveSceneFeature));
    live.sceneEntrances=featureCatalog.filter(f=>features.has(f.id)).map(f=>t(f.label));
  }
  if(ids.some(id=>id.startsWith('library.'))) {
    live.libraryViews=shelfViews.map(([,label])=>t(label));
    const shelf=foreground && /^display-shelf:(\d+)$/.exec(scopeId ?? '');
    if(shelf) live.currentShelf=t(shelfViews.find(([id])=>id===shelf[1])?.[1] ?? '');
  }
  if(ids.some(id=>id.startsWith('common.') || id==='room.settings')) {
    live.shortcuts=Object.fromEntries(['back','search','createContent','selectAll','snapshot','showOnGlobe','openAI']
      .map(id=>[id,shortcuts?.[id] ?? []]));
  }
  return live;
}
