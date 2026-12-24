import { packOf } from '../ui/lazy';

/** 晚读的两包。里面有什么看 more-tabs.ts、more-work.ts */
export const tabs = packOf(() => import('./more-tabs')), work = packOf(() => import('./more-work'));
