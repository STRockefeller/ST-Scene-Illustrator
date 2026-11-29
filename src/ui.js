// Keep labels available to assistive technology and native hover tooltips.
export function compactButtons(root) {
    const icons = {
        'si-close': 'fa-xmark',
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
