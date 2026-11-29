import { tr } from './i18n.js';

// Keep labels available to assistive technology and native hover tooltips.
export function compactButtons(root) {
    const icons = {
        'si-close': 'fa-xmark',
        'si-edit-subject': 'fa-user-pen',
        'si-reanalyze': 'fa-rotate-right',
        'si-cancel-job': 'fa-stop',
        'si-reset': 'fa-arrow-rotate-left',
        'si-save-state': 'fa-floppy-disk',
    };
    root?.querySelectorAll('button.menu_button').forEach(button => {
        if (button.classList.contains('si-icon-button')) return;
        const label = button.textContent.trim() || button.title;
        let icon = button.querySelector('i');
        if (!icon) {
            const entry = Object.entries(icons).find(([name]) => button.classList.contains(name));
            if (!entry) return;
            icon = document.createElement('i');
            icon.className = `fa-solid ${entry[1]}`;
        }
        icon.setAttribute('aria-hidden', 'true');
        button.replaceChildren(icon);
        button.type = 'button';
        button.title = label;
        button.setAttribute('aria-label', label);
        button.classList.add('si-icon-button');
    });
}


// A native modal keeps mouse and keyboard focus out of the underlying app.
export function showBusyIndicator(message, onCancel) {
    const previousFocus = document.activeElement;
    const dialog = document.createElement('dialog');
    dialog.className = 'si-busy-dialog';
    dialog.setAttribute('aria-labelledby', 'si-busy-title');
    dialog.setAttribute('aria-describedby', 'si-busy-message');
    dialog.innerHTML = `<div class="si-busy-spinner" aria-hidden="true"></div><h3 id="si-busy-title"></h3><p id="si-busy-message" role="status" aria-live="polite"></p><button type="button" class="menu_button si-busy-cancel si-icon-button"></button>`;
    dialog.querySelector('h3').textContent = tr('Working…');
    const status = dialog.querySelector('p');
    status.textContent = message;
    const cancel = dialog.querySelector('button');
    cancel.innerHTML = '<i class="fa-solid fa-stop" aria-hidden="true"></i>';
    cancel.title = tr('Cancel task');
    cancel.setAttribute('aria-label', tr('Cancel task'));
    let cancelling = false;
    const requestCancel = () => {
        if (cancelling) return;
        cancelling = true;
        cancel.disabled = true;
        status.textContent = tr('Canceling… Waiting for the current request to finish.');
        onCancel?.();
    };
    cancel.addEventListener('click', requestCancel);
    dialog.addEventListener('cancel', event => { event.preventDefault(); requestCancel(); });
    document.body.append(dialog);
    dialog.showModal();
    return {
        update(message) { if (!cancelling) status.textContent = message; },
        close() {
            dialog.close();
            dialog.remove();
            if (previousFocus?.isConnected) previousFocus.focus({ preventScroll: true });
        },
    };
}
