/**
 * vv2.js — compatibility entry. Same privacy-safe behavior as vv.js:
 * normal quoted media can be re-sent; view-once media is never bypassed.
 */
import vv from './vv.js';

export default {
  name: 'vv2',
  aliases: ['viewonce2', 'getvv2'],
  description: 'Re-send quoted normal media. View-once media stays private.',
  run: async (context) => vv.run(context),
};
