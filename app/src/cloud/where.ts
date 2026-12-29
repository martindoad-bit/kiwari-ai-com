/** 云在哪。别人部署自己的，只改这一行（另一头改 cloud/wrangler.jsonc 的 vars）。空着就是没有云 */
import { FLAGS } from '../flags';

const HOME = 'https://kiwari-cloud.martindoad.workers.dev';
/** 开关关着、没写地址：null，什么都不发 */
export const where = (): string | null => ((FLAGS.cloud as boolean) && HOME ? HOME : null);
