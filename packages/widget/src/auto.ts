// The hosted script: registers the elements as soon as it loads and exposes window.ZaydenWidget.
import { configure, defineZaydenElements } from './elements.js';
import { createZayden } from '@askzayden/sdk';
import { VERSION } from './index.js';
defineZaydenElements();
export { configure, createZayden, defineZaydenElements, VERSION };
