// node evaluate.mjs [--smoke]
// How many recall notices would an exact search for the 14-digit number miss? Uses the component's own rules.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { isValidGtin, writtenForms, findNotices } from './force-app/main/default/lwc/recallMatch/recallMatch.js';

const smoke = process.argv.includes('--smoke');
const SAMPLE = smoke ? 100 : 3000;
const LIVE = smoke ? 3 : 25;
const PERIOD = 'event_date_posted:[2024-01-01+TO+2026-12-24]';
const api = async (path) => {
    const reply = await fetch(`https://api.fda.gov/device/${path}`);
    if (reply.status === 404) return { results: [], meta: { results: { total: 0 } } };
    if (!reply.ok) throw new Error(`${reply.status} for ${path}`);
    return reply.json();
};
const saved = async (name, make) => {
    mkdirSync('data', { recursive: true });
    const path = `data/${name}.json`;
    if (!existsSync(path)) writeFileSync(path, JSON.stringify(await make()));
    return JSON.parse(readFileSync(path, 'utf8'));
};

const notices = await saved('notices', async () => {
    const all = [];
    for (let total = 1; all.length < total;) {
        const page = await api(`recall.json?search=${PERIOD}&sort=product_res_number.exact:asc&limit=1000&skip=${all.length}`);
        total = page.meta.results.total;
        all.push(...page.results.map(({ cfres_id, code_info }) => ({ cfres_id, code_info })));
    }
    return all;
});

// Every code of 11 to 14 digits in a notice, by the exact form in which it is written.
const byForm = new Map();
for (const { cfres_id, code_info } of notices) {
    for (const [form] of (code_info || '').matchAll(/(?<![A-Za-z0-9])\d{11,14}(?![A-Za-z0-9])/g)) {
        if (!byForm.has(form)) byForm.set(form, new Set());
        byForm.get(form).add(cfres_id);
    }
}
const candidates = [...new Set([...byForm.keys()].map((form) => form.padStart(14, '0')).filter(isValidGtin))].sort();

// A repeatable random sample (mulberry32).
let seed = 2026;
const random = () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
for (let i = candidates.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [candidates[i], candidates[j]] = [candidates[j], candidates[i]];
}
const sample = candidates.slice(0, SAMPLE);

// A lot number can look like a device number by chance, so keep only numbers that the FDA registry knows.
const known = new Set(await saved(`registry_${SAMPLE}`, async () => {
    const found = [];
    for (let i = 0; i < sample.length; i += 50) {
        const terms = sample.slice(i, i + 50).map((n) => `identifiers.id:%22${n}%22`).join('+');
        const page = await api(`udi.json?search=${terms}&limit=1000`);
        found.push(...page.results.flatMap((device) => device.identifiers.map((entry) => entry.id)));
        await new Promise((done) => setTimeout(done, 300)); // the public limit is 240 requests a minute
    }
    return found;
}));
const devices = sample.filter((number) => known.has(number));

let pairs = 0, pairsExact = 0, missedSome = 0, missedAll = 0;
for (const number of devices) {
    const exact = byForm.get(number)?.size ?? 0;
    const all = new Set(writtenForms(number).flatMap((form) => [...(byForm.get(form) ?? [])])).size;
    pairs += all;
    pairsExact += exact;
    if (exact < all) missedSome++;
    if (exact === 0) missedAll++;
}

// Does the real service agree? Take devices that an exact search misses completely, and look them up live.
const hard = devices.filter((number) => !byForm.has(number)).slice(0, LIVE);
let live = 0;
for (const number of hard) if ((await findNotices(number)).length > 0) live++;

const result = { notices: notices.length, candidates: candidates.length, sampled: sample.length,
    devices_in_registry: devices.length, device_notice_pairs: pairs, found_by_exact_search: pairsExact,
    devices_missing_a_notice: missedSome, devices_missed_completely: missedAll,
    live_checked: hard.length, live_found: live };
mkdirSync('out', { recursive: true });
writeFileSync(`out/${smoke ? 'smoke' : 'metrics'}.json`, JSON.stringify(result, null, 2));
console.log(result);
