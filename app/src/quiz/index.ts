/** 「答题」的门：别的系统只从这里拿 */
export { Run } from './Run';
/** 几页共用的零件。样子在 kit.css，跟着门一起来 */
export { backOf, Bar, Mute, QuietBtn, SetTag, StateTag, today, useDay } from './kit';
export { useSound, type Heard, type Sound } from './sound';
export { isQuiet, setQuiet, useQuiet } from './quiet';
export { BLANK, GROUP, type Grade, type Opt, type Q, type RunProps, type Saying } from './types';
