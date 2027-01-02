// 【系统：页·变形】几页，外壳从这里拿。先读 docs/系统.md。
/**
 * 带底栏的：Forms（/forms/:id，id 是 verb、adj）、FormOne（/form/:id，id 是 te）、FormsWords（/forms/:id/words）。
 * 占满屏、自己画 Task 的：FormsGo（/forms/:id/go）、FormGo（/form/:id/go，?rule= 自己从网址里拿）、FormsSay（/forms/:id/say）。
 * /forms/… 的几页要 of，/form/… 的要 id。编号不对的，页面自己写「找不到」
 */
export { Forms } from './Home';
export { FormOne } from './Form';
export { FormGo, FormsGo } from './Go';
export { FormsSay } from './Say';
export { FormsWords } from './Table';
