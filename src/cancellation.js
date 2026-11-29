// Settle the UI promptly even if an integration ignores cancellation or never replies.
// Keep handlers on the underlying promise so late failures cannot become unhandled.
export function waitWithAbort(promise, signal) {
    return new Promise((resolve, reject) => {
        const abort = () => reject(new DOMException('Cancelled', 'AbortError'));
        if (signal?.aborted) { Promise.resolve(promise).catch(() => {}); abort(); return; }
        signal?.addEventListener('abort', abort, { once: true });
        Promise.resolve(promise).then(resolve, reject).finally(() => signal?.removeEventListener('abort', abort));
    });
}
