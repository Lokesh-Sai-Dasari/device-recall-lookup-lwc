import { LightningElement, api } from 'lwc';
import { FlowAttributeChangeEvent } from 'lightning/flowSupport';
import { parseBarcode, findNotices, judge, STATUS } from 'c/recallMatch';

const MESSAGES = {
    [STATUS.LOT]: 'A recall notice names this device and this lot. Do not use it until someone has read the notice.',
    [STATUS.CHECK]: 'A recall notice names this device. Read the notice to see whether your lot is affected.',
    [STATUS.NONE]: 'No recall notice names this device number. This does not prove the device is safe to use.'
};

export default class DeviceRecallLookup extends LightningElement {
    /** Set by a Flow or a page to fill in the barcode. */
    @api barcode = '';
    /** Read by a Flow, which can then branch, for example to open a case. */
    @api recallStatus;

    notices = [];
    error = '';
    loading = false;
    latest = 0;

    get message() {
        return this.recallStatus ? MESSAGES[this.recallStatus] : '';
    }

    get messageClass() {
        const theme = { [STATUS.LOT]: 'error', [STATUS.CHECK]: 'warning', [STATUS.NONE]: 'info' }[this.recallStatus];
        return `slds-notify slds-notify_alert slds-alert_${theme} result ${theme}`;
    }

    get rows() {
        return this.notices.map((notice) => ({
            key: notice.cfres_id,
            product: notice.product_description,
            firm: notice.recalling_firm,
            reason: notice.reason_for_recall,
            posted: notice.event_date_posted,
            state: notice.recall_status,
            link: `https://www.accessdata.fda.gov/scripts/cdrh/cfdocs/cfRES/res.cfm?id=${encodeURIComponent(notice.cfres_id)}`
        }));
    }

    handleSubmit(event) {
        event.preventDefault();
        this.barcode = this.template.querySelector('input').value;
        return this.lookUp();
    }

    async lookUp() {
        const request = ++this.latest; // an older, slower answer must not replace a newer one
        this.setStatus(undefined);
        this.notices = [];
        this.error = '';
        this.loading = true;
        try {
            const { deviceNumber, lot } = parseBarcode(this.barcode);
            const notices = await findNotices(deviceNumber);
            if (request !== this.latest) return;
            this.notices = notices;
            this.setStatus(judge(notices, lot));
        } catch (problem) {
            if (request === this.latest) this.error = problem.message;
        } finally {
            if (request === this.latest) this.loading = false;
        }
    }

    setStatus(status) {
        this.recallStatus = status;
        this.dispatchEvent(new FlowAttributeChangeEvent('recallStatus', status));
    }
}
