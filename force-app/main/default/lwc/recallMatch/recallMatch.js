/** The rules for reading a device barcode and matching it to FDA recall notices. No Salesforce code in here. */

const API = 'https://api.fda.gov/device/recall.json';
const FIXED = { '01': 14, 11: 6, 17: 6 }; // device number, made on, use by
const NAMES = { '01': 'deviceNumber', 10: 'lot', 21: 'serial', 17: 'useBy' };

export const STATUS = { NONE: 'NO_NOTICE_FOUND', LOT: 'LOT_IS_NAMED', CHECK: 'CHECK_THE_NOTICE' };

/** The last digit of a GS1 number is computed from the others, so typing mistakes can be caught. */
export function isValidGtin(code) {
    if (!/^\d{14}$/.test(code)) return false;
    const digits = [...code].map(Number);
    const check = digits.pop();
    const sum = digits.reverse().reduce((total, digit, i) => total + digit * (i % 2 === 0 ? 3 : 1), 0);
    return (10 - (sum % 10)) % 10 === check;
}

/**
 * Reads what a person types or a scanner sends:
 *   00850001096294                                    just the device number
 *   (01)00850001096294(17)270101(10)A12               as printed under the barcode
 *   01008500010962941727010110A12<GS>21S9            raw scanner output, GS ends a field of open length
 */
export function parseBarcode(input) {
    const text = (input || '').trim();
    const found = {};
    if (/^\d{11,14}$/.test(text)) {
        found.deviceNumber = text.padStart(14, '0');
    } else if (text.startsWith('(')) {
        for (const [, id, value] of text.matchAll(/\((\d{2})\)([^()]+)/g)) {
            if (NAMES[id]) found[NAMES[id]] = value.trim();
        }
    } else {
        let rest = text.replace(/^\]\w\d/, '').replace(/^\u001d/, '');
        while (/^(01|10|11|17|21)/.test(rest)) {
            const id = rest.slice(0, 2);
            const end = FIXED[id] ? 2 + FIXED[id] : (rest.indexOf('\u001d') + 1 || rest.length + 1) - 1;
            if (NAMES[id]) found[NAMES[id]] = rest.slice(2, end);
            rest = rest.slice(end).replace(/^\u001d/, '');
        }
    }
    if (!isValidGtin(found.deviceNumber || '')) {
        throw new Error('This is not a valid device number. Check it against the label and try again.');
    }
    return found;
}

/** Recall notices often drop the leading zeros, so 00643169873834 also appears as 643169873834. */
export function writtenForms(deviceNumber) {
    const forms = [deviceNumber];
    let short = deviceNumber;
    while (short.startsWith('0') && short.length > 11) {
        short = short.slice(1);
        forms.push(short);
    }
    return forms;
}

export function searchUrl(deviceNumber, limit = 25) {
    const terms = writtenForms(deviceNumber).map((form) => `code_info:"${form}"`);
    // openFDA reads a plus sign between terms as OR.
    return `${API}?search=${terms.map(encodeURIComponent).join('+')}&sort=event_date_posted:desc&limit=${limit}`;
}

/** True if the code stands alone in the text, and is not a piece of a longer code. */
export function mentions(text, code) {
    const safe = code.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return new RegExp(`(?<![A-Za-z0-9])${safe}(?![A-Za-z0-9])`, 'i').test(text || '');
}

export function judge(notices, lot) {
    if (notices.length === 0) return STATUS.NONE;
    return lot && notices.some((notice) => mentions(notice.code_info, lot)) ? STATUS.LOT : STATUS.CHECK;
}

export async function findNotices(deviceNumber, fetcher = fetch) {
    const reply = await fetcher(searchUrl(deviceNumber));
    if (reply.status === 404) return []; // openFDA answers 404 when nothing matches
    if (!reply.ok) throw new Error('The FDA service did not answer. Try again, or check fda.gov by hand.');
    return (await reply.json()).results;
}
