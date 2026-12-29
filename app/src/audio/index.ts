/**
 * 播放和录音。
 * 全 App 只有一个声音：播放页的对话（play/deck.ts）、playOne、自己的录音共用一个 <audio>（engine.ts），后来的会停掉先来的。
 * 要在点击处理函数里直接调用 toggle / playOne，不要先 await，否则 iPhone 不让放。
 */
export { rateOf } from './timing';
export { PACES, rateNow, setPace, turnPace } from './pace';
export { BLOCKED, stopAll, stopOthers, wake } from './engine';
export { playOne, playPart, preload, useLoading, usePlaying, whyFailed } from './one';
export { useRecorder, type Recorder } from './recorder';
export { canSay, earOf, hush, readyToSay, say, useCanSay, useSaying } from './voice';
export { useDictation, type Dictation, type Hear } from './dictate';
