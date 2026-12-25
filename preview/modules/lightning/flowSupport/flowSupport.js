/** Stands in for Salesforce's own module when the component runs outside Salesforce. */
export class FlowAttributeChangeEvent extends CustomEvent {
    constructor(attributeName, attributeValue) {
        super('lightning__flowattributechange', { composed: true, bubbles: true, detail: { attributeName, attributeValue } });
    }
}
