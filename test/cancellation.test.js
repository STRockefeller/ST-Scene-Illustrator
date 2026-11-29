import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFile } from 'node:fs/promises';
import { waitWithAbort } from '../src/cancellation.js';

const source = await readFile(new URL('../index.js', import.meta.url), 'utf8');
const candidateFunction = source.slice(source.indexOf('async function generateOneCandidate('), source.indexOf('function renderCandidates('));

test('cancel settles an unresponsive request without waiting for its response', async () => {
    const controller = new AbortController();
    let rejectLate;
    const pending = new Promise((resolve, reject) => { rejectLate = reject; });
    const result = waitWithAbort(pending, controller.signal);
    controller.abort();
    await assert.rejects(result, { name: 'AbortError' });
    rejectLate(new Error('late backend failure'));
    await new Promise(resolve => setImmediate(resolve));
});

test('already canceled requests and normal failures settle correctly', async () => {
    const controller = new AbortController();
    controller.abort();
    await assert.rejects(waitWithAbort(Promise.reject(new Error('late')), controller.signal), { name: 'AbortError' });
    await assert.rejects(waitWithAbort(Promise.reject(new Error('backend failed')), new AbortController().signal), /backend failed/);
    assert.equal(await waitWithAbort(Promise.resolve('image'), new AbortController().signal), 'image');
});

test('image cancellation reaches each official slash controller and ignores late images', async () => {
    const job = { controller: new AbortController(), cancelled: false };
    const calls = [];
    class SlashController {
        abort(reason, quiet) { this.aborted = true; this.quiet = quiet; }
    }
    const globals = { DOMException, waitWithAbort, SlashCommandAbortController: SlashController,
        activeJob: job, buildImagineCommand: () => '/imagine prompt', tr: text => text,
        getContext: () => ({ executeSlashCommandsWithOptions(command, options) {
            return new Promise(resolve => calls.push({ options, resolve }));
        } }),
    };
    vm.createContext(globals);
    vm.runInContext(candidateFunction, globals);
    const first = globals.generateOneCandidate({}, job);
    const second = globals.generateOneCandidate({}, job);
    job.cancelled = true;
    job.controller.abort();
    await assert.rejects(first, { name: 'AbortError' });
    await assert.rejects(second, { name: 'AbortError' });
    assert.equal(calls.length, 2);
    for (const call of calls) {
        assert.equal(call.options.abortController.aborted, true);
        assert.equal(call.options.abortController.quiet, true);
        call.resolve({ pipe: 'late.png' });
    }
    await assert.rejects(globals.generateOneCandidate({}, job), { name: 'AbortError' });
    assert.equal(calls.length, 2);
});
