// 【功能】
/**
 * 添加到主屏幕：首页的卡片、设置里的步骤。怎么认出是哪一种（way），在 src/install.ts：
 * safari 是 iPhone、iPad 的 Safari；share 是 iPhone、iPad 上别的浏览器；browser 是微信、LINE 这类 App 里打开的，iPhone、iPad 上认不出来的浏览器、老系统的 Chrome 也算它，一律先去 Safari；prompt 是安卓点一下就能装的；menu 是要自己开菜单的。
 * iPhone、iPad 从主屏幕打开，用的是另一份存储：已经有记录的，要先备份，添加完再恢复。安卓的 Chrome 是同一份，不提这两步。
 * 微信、LINE 里的记录跟浏览器的不是一份，哪种手机都要先备份。
 */
import type { Way } from '../install';
import { settings } from './settings';

type Device = 'iPhone' | 'iPad' | null;
const NAME = '添加到主屏幕', BACKUP = `先在设置里点「${settings.save}」，把备份文件存好`, RESTORE = `在设置里点「${settings.restore}」，选刚才的文件`;
const ADD = [`往下找「${NAME}」，日文界面是「ホーム画面に追加」`, '点右上角的「添加」，日文界面是「追加」'];

/** 每一种怎么添加，不算备份和恢复 */
const howOf = (device: Device): Record<Way, string[]> => ({
  safari: ['点分享按钮（方框加向上的箭头）。没看到的，先点「···」', ...ADD],
  share: ['点地址栏旁边的分享按钮（方框加向上的箭头）', ...ADD],
  browser: device
    ? ['点右上角或右下角的菜单，选「用 Safari 打开」或「在默认浏览器中打开」，日文界面是「Safari で開く」或「ブラウザで開く」', '菜单里没有的，复制网址，到 Safari 里打开', `在 Safari 里点「${NAME}」，照那里的步骤添加`]
    : ['点右上角或右下角的菜单，选「在浏览器打开」或「在默认浏览器中打开」，日文界面是「ブラウザで開く」', '菜单里没有的，复制网址，到浏览器里打开', `在浏览器里点「${NAME}」，照那里的步骤添加`],
  prompt: ['点「添加」', '在弹出的窗口里点「安装」，日文界面是「インストール」'],
  menu: ['点浏览器的菜单，一般是右上角的「⋮」', `选「${NAME}」或「安装应用」，日文界面是「ホーム画面に追加」或「アプリをインストール」`],
});

export const install = {
  title: NAME,
  /** 【提示】卡片标题下面一行。iPhone、iPad 上的 Safari 一周不打开，会清掉网站存的东西，从主屏幕打开的不会；安卓没有这回事，只说好处 */
  about: (way: Way, device: Device): string =>
    way === 'browser' ? `在这里打开的页面添加不了。先用${device ? ' Safari ' : '浏览器'}打开，再添加。`
      : device ? `一周不打开，${device} 会清除学习记录。添加以后从主屏幕打开，就不会清除。`
        : '从主屏幕直接打开，全屏显示。',
  /** 卡片上的按钮 */
  go: (way: Way): string => (way === 'prompt' ? '添加' : '查看步骤'),
  /** 步骤，一条一句。has：他已经有学习记录了 */
  steps: (way: Way, device: Device, has: boolean): string[] => {
    const move = has && (!!device || way === 'browser'), home = device || way !== 'browser';
    return [...(move ? [BACKUP] : []), ...howOf(device)[way], ...(home ? ['从主屏幕打开波波岛'] : []), ...(move ? [RESTORE] : [])];
  },
  /** 【提示】步骤最下面一句，只有 iPhone、iPad 上没有记录的人用 */
  note: '以后都从主屏幕打开。在浏览器里打开的是另一份学习记录，两边不会合在一起。',
};
