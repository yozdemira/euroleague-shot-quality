import './.config/jest-setup';
import { setImmediate } from 'timers';

Object.assign(global, { setImmediate });
