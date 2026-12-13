import { frontModal } from './frontModal.js';
import { isCreating } from './ContentCommands.jsx';
import { commandTargetMode } from './commandTarget.js';

export const buttons = [
  ['search', 'i18n.search'], ['create', 'i18n.new'], ['selectAll', 'i18n.selectEntities'], ['edit', 'i18n.edit'],
  ['snapshot', 'i18n.snapshot'], ['relate', 'i18n.link']
];
export function readCommandStatus() {
  const modal = frontModal();
  const mode = commandTargetMode();
  const relate = modal?.matches('.content-relation-dialog') ?? false;
  const projection = modal?.matches('.map-projection') ?? false;
  return {
    host: modal || document.fullscreenElement || document.body,
    available: !modal || relate || projection,
    loading: projection && !modal.querySelector('.feature-overlay'),
    relationDialog: relate,
    stats: !modal && Boolean(document.querySelector(".statistics-grid")),
    trash: !modal && Boolean(document.querySelector("[data-recycle-bin]")),
    localSelection: [...document.querySelectorAll("[data-local-selection]")].some(node => !node.closest("[inert]") && node.checkVisibility()),
    mode,
    search: Boolean(document.querySelector('.unified-search')),
    create: isCreating(),
    edit: mode === 'edit' || document.body.hasAttribute('data-item-editing') ||
      Boolean(document.querySelector('[data-edit-active]')),
    relate: mode === 'relate' || relate
  };
}

export function disabledReason(id,status,selection) {
  if (!status.available) return 'modal';
  if (status.trash && !['search','selectAll','edit'].includes(id)) return 'trash';
  if (status.stats && !['search','create','edit'].includes(id)) return 'statistics';
  if (id==='relate' && selection?.canRelate===false) return 'selectionCannotRelate';
  if (id!=='snapshot' && status.loading) return 'mapLoading';
  if (id==='edit' && status.relationDialog) return 'relationDialog';
  return null;
}
