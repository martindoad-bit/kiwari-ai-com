/** 「出题」的门：别的系统只从这里拿，不伸进里面的文件。只转出规则（.ts），页面（.tsx）不从这里走；这个文件夹里的文件也不从这里拿，免得绕圈 */
export { lineQuiz } from './after';
export { detailsOf, type Detail } from './detail';
export { kindFor, kindsLeft, kindsOf, optionsFor, softerOf, type Kind, type Quiz, type QuizOpt } from './kinds';
export { shuffle } from './options';
export { lineAt, pairOf } from './pairs';
export { replyRound, stepFor, unitsFor, type Reply } from './reply';
export { sayPickOf, turnPickOf, type TurnPick } from './turn-pick';
export { wordQuiz, type WordOpt } from './word-quiz';
