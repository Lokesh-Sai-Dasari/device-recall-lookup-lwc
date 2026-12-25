# Results

Run on 2026-12-25 on a Windows 11 laptop with Node 24.19.0 and LWC 9.3.11.

`npm test`: 2 suites, 16 tests, all passed (Salesforce's `sfdx-lwc-jest` 8.0.2).

`npm run evaluate`:

| Measure | Value |
|---|---|
| Recall notices posted 2024-01-01 to 2026-12-24 | 9,409 |
| Different codes in them that could be device numbers | 111,981 |
| Random sample of those codes | 3,000 |
| ... that the FDA registry confirms are real devices | 2,231 |
| Device and notice pairs for those devices, any written form | 2,615 |
| Pairs found by an exact search for the 14-digit number | 2,486 (95.1%) |
| Devices for which the exact search misses at least one notice | 113 (5.1%) |
| Devices for which the exact search finds nothing | 109 (4.9%) |
| Of those, checked live through the component's own lookup | 25 checked, 25 found |

The registry check matters: about one random 12-digit lot number in ten passes the check digit by chance, so counting all candidates would have mixed lot numbers in with devices.

The sample is of devices that appear in notices. It says how often an exact search fails for a recalled device, not how many devices are recalled.

Browser check (Chrome, local preview, live service): a device with two notices showed both; a device without notices showed the "does not prove the device is safe" message; a number with a wrong check digit was refused.
