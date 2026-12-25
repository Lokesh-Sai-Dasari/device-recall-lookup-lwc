# device-recall-lookup-lwc

Someone on a support call is holding a medical device and wants to know whether it has been recalled. This is a Salesforce Lightning Web Component that answers from the page they already have open: scan the barcode or type the number, and it looks through the FDA's public recall notices and says what it found.

Built with AI pair-programming (Claude Code); I reviewed and ran it.

![The component in the local preview](docs/preview.png)

**Status:** the component passes its tests in Salesforce's own Jest toolkit and works in a normal browser against the live FDA service. It has not been deployed to a Salesforce org yet.

## Why a plain search is not enough

A barcode holds a 14-digit device number, but recall notices often drop the leading zeros, so `00643169873834` is written `643169873834`. Out of 2,231 recalled devices taken at random from notices posted since January 2024, an exact search for the 14-digit number finds **no notice at all for 109 of them (4.9%)**. The component searches every form in which the number may be written. All 25 of those missed devices that were checked against the live service were found.

## What it does

- **Reads barcodes** as printed, `(01)...(17)...(10)...`, as raw scanner output, or as a bare number. The last digit is a check digit, so any single mistyped digit is caught before anything is looked up.
- **Separates three answers:** the notice names this lot; the notice names the device, so read it; no notice was found. It never says that a device is safe, and it never shows "no notice" when the FDA service failed to answer.
- **Works in a Flow.** The component gives its answer to a Flow screen as `recallStatus`, so an admin can branch on it, for example to open a case, without code.

## Layout

| Path | What it is |
|---|---|
| `force-app/main/default/lwc/recallMatch` | The rules for reading and matching, in plain JavaScript |
| `force-app/main/default/lwc/deviceRecallLookup` | The component: template, styles, and settings for app pages, record pages and Flow screens |
| `force-app/main/default/cspTrustedSites` | The setting that lets the page call `api.fda.gov` |
| `preview/` | Runs the same component outside Salesforce |
| `evaluate.mjs` | The measurement described above |

## Run it

```bash
npm install
npm test                       # 16 tests, no network
npm run preview                # then open http://127.0.0.1:4173
npm run evaluate -- --smoke    # a small sample
npm run evaluate               # the numbers in RESULTS.md
```

To try it in an org, log in with the Salesforce CLI and run `sf project deploy start`. I have not run that step yet.

## Limits

It is a lookup aid and not medical advice. Notices are free text, so a lot written in an unusual way, or given as a range, will show as "read the notice". Numbers issued by agencies other than GS1 are not supported.

Data: openFDA device recalls and device registry, public, no key.
