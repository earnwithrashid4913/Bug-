/** ESM facade — canonical source is config.cjs (used by Telegram). */
import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const cjs = require('./config.cjs');
export default cjs;
