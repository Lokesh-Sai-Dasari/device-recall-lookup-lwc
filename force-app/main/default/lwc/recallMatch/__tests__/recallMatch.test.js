import { parseBarcode, isValidGtin, writtenForms, searchUrl, mentions, judge, findNotices, STATUS } from 'c/recallMatch';

const DEVICE = '00643169873834';

describe('reading a barcode', () => {
    it('accepts the printed form, the raw scanner form and a bare number', () => {
        const full = { deviceNumber: DEVICE, useBy: '270101', lot: 'A12', serial: 'S9' };
        expect(parseBarcode(`(01)${DEVICE}(17)270101(10)A12(21)S9`)).toEqual(full);
        expect(parseBarcode(`]d201${DEVICE}1727010110A12\u001d21S9`)).toEqual(full);
        expect(parseBarcode(' 643169873834 ')).toEqual({ deviceNumber: DEVICE });
    });

    it.each(['', 'hello', '00643169873835', '(10)A12', '123'])('refuses %p', (text) => {
        expect(() => parseBarcode(text)).toThrow('not a valid device number');
    });

    it('catches every single wrong digit', () => {
        for (let place = 0; place < 14; place++) {
            for (let digit = 0; digit < 10; digit++) {
                if (String(digit) !== DEVICE[place]) {
                    expect(isValidGtin(DEVICE.slice(0, place) + digit + DEVICE.slice(place + 1))).toBe(false);
                }
            }
        }
    });
});

describe('matching notices', () => {
    it('searches every way the number may be written, and never strips a digit that is not zero', () => {
        expect(writtenForms(DEVICE)).toEqual([DEVICE, '0643169873834', '643169873834']);
        expect(writtenForms('10850001096291')).toEqual(['10850001096291']);
        expect(searchUrl(DEVICE)).toContain('code_info%3A%22643169873834%22');
    });

    it('does not confuse a lot with part of a longer lot', () => {
        expect(mentions('Lots: A123, B7', 'A12')).toBe(false);
        expect(mentions('Lots: a12, B7', 'A12')).toBe(true);
        expect(mentions('Lots: A.2', 'A12')).toBe(false);
    });

    it('says the lot is named only when it is', () => {
        const notices = [{ code_info: `UDI ${DEVICE}, lots A12 A13` }];
        expect(judge([], 'A12')).toBe(STATUS.NONE);
        expect(judge(notices, 'A12')).toBe(STATUS.LOT);
        expect(judge(notices, 'Z9')).toBe(STATUS.CHECK);
        expect(judge(notices, undefined)).toBe(STATUS.CHECK);
    });

    it('treats 404 as no notices, but any other failure as an error', async () => {
        await expect(findNotices(DEVICE, async () => ({ status: 404 }))).resolves.toEqual([]);
        await expect(findNotices(DEVICE, async () => ({ status: 500, ok: false }))).rejects.toThrow('did not answer');
    });
});
