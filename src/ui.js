import { tr } from './i18n.js';

export function showAnalysisError(error, report = {}) {
    const previousFocus = document.activeElement;
    const dialog = document.createElement('dialog');
    dialog.className = 'si-error-dialog';
    dialog.setAttribute('aria-label', tr('Scene analysis failed'));
    dialog.innerHTML = '<h3></h3><p></p><details open><summary></summary><textarea readonly></textarea></details><div class="si-error-actions"><button type="button" class="menu_button si-copy-error"></button><button type="button" class="menu_button si-close-error"></button></div><small role="status"></small>';
    dialog.querySelector('h3').textContent = tr('Scene analysis failed');
    dialog.querySelector('p').textContent = error.message || String(error);
    dialog.querySelector('summary').textContent = tr('Diagnostic report');
    const text = dialog.querySelector('textarea');
    text.setAttribute('aria-label', tr('Diagnostic report'));
    text.value = JSON.stringify({ time: new Date().toISOString(), message: error.message || String(error), code: error.code, diagnostics: error.diagnostics, ...report }, null, 2);
    const copy = dialog.querySelector('.si-copy-error');
    copy.className = 'menu_button si-copy-error si-icon-button';
    copy.innerHTML = '<i class="fa-solid fa-copy" aria-hidden="true"></i>';
    copy.title = tr('Copy diagnostic report');
    copy.setAttribute('aria-label', copy.title);
    copy.addEventListener('click', async () => {
        try {
            await navigator.clipboard.writeText(text.value);
            dialog.querySelector('small').textContent = tr('Copied.');
        } catch {
            text.focus(); text.select();
            dialog.querySelector('small').textContent = tr('Copy unavailable. Select the report and copy it manually.');
        }
    });
    const close = dialog.querySelector('.si-close-error');
    close.className = 'menu_button si-close-error si-icon-button';
    close.innerHTML = '<i class="fa-solid fa-xmark" aria-hidden="true"></i>';
    close.title = tr('Close');
    close.setAttribute('aria-label', close.title);
    close.addEventListener('click', () => dialog.close());
    dialog.addEventListener('close', () => {
        dialog.remove();
        if (previousFocus?.isConnected) previousFocus.focus({ preventScroll: true });
    });
    document.body.append(dialog);
    dialog.showModal();
    close.focus();
    return dialog;
}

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
    let closed = false;
    return {
        update(message) { if (!cancelling) status.textContent = message; },
        close() {
            if (closed) return;
            closed = true;
            dialog.close();
            dialog.remove();
            if (previousFocus?.isConnected) previousFocus.focus({ preventScroll: true });
        },
    };
}
