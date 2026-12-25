import { createElement } from 'lwc';
import DeviceRecallLookup from 'c/deviceRecallLookup';

document.querySelector('main').appendChild(createElement('c-device-recall-lookup', { is: DeviceRecallLookup }));
