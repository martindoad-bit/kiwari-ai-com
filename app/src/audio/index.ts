/**
 * 播放和录音。
 * 全 App 只有一个声音：playOne、整段对话、自己的录音共用一个 <audio>（engine.ts），后来的会停掉先来的。
 * 要在点击处理函数里直接调用 toggle / playOne，不要先 await，否则 iPhone 不让放。
 */
export { rateOf } from './timing';
export { useClipPlayer, type ClipPlayer } from './clipPlayer';
export { BLOCKED, stopAll, wake } from './engine';
export { playOne, preload, useLoading, usePlaying, whyFailed } from './one';
export { useRecorder, type Recorder } from './recorder';
export { useStream, type Stream, type StreamItem } from './stream';
export { say, useCanSay, useDictation, type Dictation } from './voice';
