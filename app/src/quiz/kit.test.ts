import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it, vi } from 'vitest';
import { common, quiz, vocab } from '../copy';
import { backOf, Bar, SetTag, StateTag } from './kit';

vi.mock('../ui', () => ({ Zh: ({ children }: { children: string }) => children }));
vi.mock('./kit.css', () => ({}));
const text = (x: Parameters<typeof renderToStaticMarkup>[0]) => renderToStaticMarkup(x).replace(/<[^>]*>/g, '');

it('过了日子还没复习的，写今天，不写负数', () => { expect(backOf(-4)).toBe(quiz.back(0)); expect(backOf(3)).toBe(quiz.back(3)); });
it('没学过的不出小签；学完了的写学完了，不写正在学', () => {
  expect(text(createElement(StateTag, { state: 'new' }))).toBe(''); expect(text(createElement(StateTag, { state: 'mastered' }))).toBe(common.names.known);
  expect(text(createElement(SetTag, {}))).toBe(''); expect(text(createElement(SetTag, { on: true }))).toBe(vocab.books.on); expect(text(createElement(SetTag, { on: true, done: true }))).toBe(vocab.books.done);
});
it('那一条：一共是 0 的，画成空的，不出 NaN', () => { expect(renderToStaticMarkup(createElement(Bar, { seen: 0, mastered: 0, all: 0 }))).not.toContain('NaN'); expect(renderToStaticMarkup(createElement(Bar, { seen: 30, mastered: 10, all: 40 }))).toContain('width:75%'); });
