import { createElement, type ComponentType } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { common, settings } from '../copy';
import { install } from '../copy/install';
import type { Device, Way } from '../install';

const now = vi.hoisted(() => ({ way: null as Way | null, device: null as Device, closed: false, days: {} as Record<string, unknown> }));
vi.mock('../install', () => ({ useInstall: () => now, closeInstall: () => {}, askInstall: async () => false }));
vi.mock('../store', async (load) => ({ ...(await load<object>()), getLearn: () => ({ days: now.days }) }));
const { default: InstallHint, InstallHelp, InstallSteps } = await import('./InstallHint');

const draw = (c: ComponentType) => renderToStaticMarkup(createElement(c));
const steps = (way: Way, device: Device) => renderToStaticMarkup(createElement(InstallSteps, { way, device, onClose: () => {} }));
/** 去掉标签，只看字 */
const text = (html: string) => html.replace(/<[^>]*>/g, '');
const ALL: [Way, Device][] = [['safari', 'iPhone'], ['safari', 'iPad'], ['share', 'iPhone'], ['browser', 'iPhone'], ['browser', null], ['prompt', null], ['menu', null]];
beforeEach(() => { Object.assign(now, { way: null, device: null, closed: false, days: {} }); });

describe('首页的卡片、「我的」里的一行', () => {
  it.each(ALL)('%s %s：头一次打开两样都出，关了只剩那一行', (way, device) => {
    Object.assign(now, { way, device });
    const card = draw(InstallHint);
    for (const s of [install.title, install.about(way, device), install.go(way)]) expect(text(card)).toContain(s);
    expect(card).toContain(`aria-label="${common.close}"`);
    expect(card, '一屏一个深绿按钮，首页已经有了').not.toContain('primary');
    expect(text(draw(InstallHelp))).toBe(install.title);
    now.closed = true;
    expect(draw(InstallHint)).toBe('');
    expect(text(draw(InstallHelp))).toBe(install.title);
  });
  it('电脑上、已经添加的：都不出', () => { expect(draw(InstallHint) + draw(InstallHelp)).toBe(''); });
});

describe('步骤', () => {
  it.each(ALL)('%s %s：有没有记录，步骤都对得上', (way, device) => {
    for (const has of [false, true]) {
      now.days = has ? { 20000: {} } : {};
      const html = steps(way, device), list = install.steps(way, device, has);
      expect(html.match(/<li>/g)).toHaveLength(list.length);
      for (const s of list) expect(text(html)).toContain(s);
      expect(text(html).includes(install.note), '那一句只给 iPhone、iPad 上没有记录的').toBe(!!device && !has);
      const first = /<li>(.*?)<\/li>/s.exec(html)![1], move = has && (!!device || way === 'browser');
      expect(first.includes('href="#/settings"'), '要备份的，第一步底下给去设置的按钮').toBe(move);
      expect(list[0].includes(settings.save), '文案的第一步真的是备份').toBe(move);
      expect(html.split('href="#/settings"')).toHaveLength(move ? 2 : 1);
    }
  });
});
