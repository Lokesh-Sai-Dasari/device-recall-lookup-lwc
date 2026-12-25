import { createElement } from 'lwc';
import DeviceRecallLookup from 'c/deviceRecallLookup';

const DEVICE = '00643169873834';
const NOTICE = { cfres_id: '1', product_description: 'Pump', recalling_firm: 'Maker', reason_for_recall: 'Leaks',
    event_date_posted: '2026-01-02', recall_status: 'Open', code_info: `${DEVICE} lot A12` };
const settle = () => new Promise((done) => setTimeout(done));
const answer = (results) => ({ ok: true, status: 200, json: async () => ({ results }) });

function show() {
    const element = createElement('c-device-recall-lookup', { is: DeviceRecallLookup });
    document.body.appendChild(element);
    const page = element.shadowRoot;
    return { element, page, submit(text) {
        page.querySelector('input').value = text;
        page.querySelector('form').dispatchEvent(new CustomEvent('submit', { cancelable: true }));
    } };
}

afterEach(() => { document.body.replaceChildren(); jest.restoreAllMocks(); });

it('warns when the lot is named, lists the notice and tells the Flow', async () => {
    global.fetch = jest.fn().mockResolvedValue(answer([NOTICE]));
    const { element, page, submit } = show();
    const flow = jest.fn();
    element.addEventListener('lightning__flowattributechange', flow);
    submit(`(01)${DEVICE}(10)A12`);
    await settle();
    expect(page.querySelector('.result').textContent).toContain('Do not use it');
    expect(page.querySelectorAll('.notice')).toHaveLength(1);
    expect(element.recallStatus).toBe('LOT_IS_NAMED');
    expect(flow).toHaveBeenCalledTimes(2); // cleared, then set
});

it('never calls a device safe because nothing was found', async () => {
    global.fetch = jest.fn().mockResolvedValue({ ok: false, status: 404 });
    const { page, submit } = show();
    submit(DEVICE);
    await settle();
    expect(page.querySelector('.result').textContent).toContain('does not prove');
});

it('shows an error and no result when the service is down', async () => {
    global.fetch = jest.fn().mockResolvedValue({ ok: false, status: 503 });
    const { element, page, submit } = show();
    submit(DEVICE);
    await settle();
    expect(page.querySelector('[role=alert]').textContent).toContain('did not answer');
    expect(page.querySelector('.result')).toBeNull();
    expect(element.recallStatus).toBeUndefined();
});

it('does not ask the FDA about a mistyped number', async () => {
    global.fetch = jest.fn();
    const { page, submit } = show();
    submit('00643169873835');
    await settle();
    expect(global.fetch).not.toHaveBeenCalled();
    expect(page.querySelector('[role=alert]')).not.toBeNull();
});

it('ignores a slow answer to an earlier question', async () => {
    let finishFirst;
    global.fetch = jest.fn()
        .mockReturnValueOnce(new Promise((done) => { finishFirst = done; }))
        .mockResolvedValueOnce({ ok: false, status: 404 });
    const { element, submit } = show();
    submit(DEVICE);
    submit('00850001096294');
    await settle();
    finishFirst(answer([NOTICE]));
    await settle();
    expect(element.recallStatus).toBe('NO_NOTICE_FOUND');
});
