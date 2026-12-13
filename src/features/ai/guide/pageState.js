import { buttons, disabledReason, readCommandStatus } from '../../../ui/commandStatus.js';
import { getScope, getSearchCount } from '../../../search/searchStore.js';
import { parseQuery } from '../../../search/logicQuery.js';
import { fieldCommand, scopeFields } from '../../../search/queryFields.js';
import { currentResultInput } from '../../../results/activeResults.js';
import { collectEntities } from '../../../resultApplications/captureSnapshot.js';
import { getSelection, bulkMinimum } from '../../../entities/entitySelection.js';
import { sharedFields } from '../../../entities/bulkFields.js';

// Never serialize the store, scope id (which can contain a record id), or DOM.
function searchState(scope) {
  const {query='',filters={},expression} = scope.state;
  const allowed = new Set(scopeFields(scope, filters).flatMap(field=>[field.key,fieldCommand(field)]));
  const fields = parseQuery(query,scope.relatedSearch).fields.filter(key=>allowed.has(key));
  const active = Object.keys(filters).filter(key=>filters[key] != null && filters[key] !== '');
  const names = (scope.filters ?? []).map(field=>field.key).filter(key=>active.includes(key));
  return {
    searchHits:getSearchCount(scope.id) ?? undefined,
    hasFilter:Boolean(expression || query.trim() || active.length),
    filterFields:[...new Set([...names,...fields])]
  };
}

function featureState(values={}) {
  const state={};
  for(const key of ['playing','hasTrack','pickingBooks','arrangingShelf','pagedReading','allBookSettings','showCompleted'])
    if(typeof values[key]==='boolean') state[key]=values[key];
  for(const key of ['localSelected','pendingBooks','photoCount','unlocatedPhotos','mismatchedCharacters','remainingCharacters'])
    if(Number.isSafeInteger(values[key]) && values[key]>=0) state[key]=values[key];
  if(['sequential','repeat','shuffle'].includes(values.playbackMode)) state.playbackMode=values.playbackMode;
  return state;
}

export function readGuideState(page,scopeId) {
  const status=readCommandStatus();
  const modal=status.host.matches('dialog:modal');
  const selection=getSelection();
  const toolbar=status.host.querySelector('.command-toolbar');
  const state={
    modal, fullscreen:Boolean(document.fullscreenElement),
    toolbarVisible:Boolean(toolbar?.checkVisibility({visibilityProperty:true})),
    toolbarExpanded:toolbar ? !toolbar.querySelector('#page-command-buttons')?.hidden : undefined,
    searchOpen:status.search, creating:status.create, editing:status.edit,
    editorOpen:Boolean(document.querySelector('.edit-sidebar[open], .edit-sidebar:not(dialog)')),
    bulkEditing:Boolean(document.querySelector('[data-bulk-editor][open], [data-bulk-editor]:not(dialog)')),
    disabledCommands:Object.fromEntries(buttons.map(([id])=>[id,disabledReason(id,status,selection)]).filter(([,reason])=>reason))
  };
  if(page==='dialog'||page==='ai-settings'||(modal && !scopeId)) return state;
  const scope=scopeId && getScope(scopeId);
  if(scope && scope.enabled!==false) Object.assign(state,searchState(scope));
  const source=currentResultInput('snapshot');
  if(!source || source.scopeId!==scopeId) return state;
  state.loading=Boolean(source.loading);
  state.detail=Boolean(source.detail);
  if(source.loading) return state;
  Object.assign(state,featureState(source.guideState?.()));
  if(source.blocked || source.plain) return state;
  state.resultCount=source.matches.length;
  state.snapshotCount=collectEntities(source).entities.length;
  if(!source.selectVisible && !source.checkboxPicker && !source.searchSelectAll && !source.detail) {
    const picked=selection?.scopeId===scopeId ? selection : null;
    state.selectableCount=source.applications?.selectAll ?
      collectEntities({...source,entities:source.applications.selectAll}).entities.length : state.snapshotCount;
    state.selectedCount=picked?.items.length ?? 0;
    state.allSelected=Boolean(picked && picked.items.length===state.selectableCount);
    state.bulkMinimum=bulkMinimum;
    if(picked) state.sharedFields=sharedFields(picked.items).map(field=>field.key);
  }
  return state;
}
