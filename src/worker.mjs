import {plan} from './planner.mjs';
self.onmessage = event => self.postMessage(plan(event.data));
