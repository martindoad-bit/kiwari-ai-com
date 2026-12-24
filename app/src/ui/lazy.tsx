/** 晚一点才读的页面、弹层：第一次打开 App 不用等它们的脚本。读过以后跟平常的组件一样，当场就有 */
import { useEffect, useState, type ComponentProps, type ComponentType } from 'react';
import { common } from '../copy';
import { Failed, Loading, toast } from '.';

/** 一包里有好几个组件。got：读好了的 */
type Any = ComponentType<any>; // eslint-disable-line @typescript-eslint/no-explicit-any
export interface Pack<M> { get(): Promise<M>; got: M | null }
export const packOf = <M,>(load: () => Promise<M>): Pack<M> => { const p: Pack<M> = { got: null, get: () => load().then((m) => (p.got = m)) }; return p; };

function usePack<M extends Record<K, Any>, K extends string>(from: Pack<M>, name: K, lost: () => void): Any | null {
  // 开着的时候不换：换了里面的样子就丢了
  const [C, set] = useState<Any | null>(() => from.got?.[name] ?? null);
  useEffect(() => { if (C) return; let on = true; from.get().then((m) => { if (on) set(() => m[name]); }, () => { if (on) lost(); }); return () => { on = false; }; }, [C]); // eslint-disable-line react-hooks/exhaustive-deps
  return C;
}
/** 一整页：读着写「加载中」，读不到给「再试一次」 */
export function lazyPage<M extends Record<K, Any>, K extends string>(from: Pack<M>, name: K): ComponentType<ComponentProps<M[K]>> {
  return function Page(p: ComponentProps<M[K]>) {
    const [bad, setBad] = useState(false), C = usePack(from, name, () => setBad(true));
    // 读失败过的脚本，浏览器有时不肯再读，刷新最稳
    return C ? <C {...p} /> : <main className="page">{bad ? <Failed retry={() => location.reload()} /> : <Loading />}</main>;
  };
}
/** 弹层：读到之前什么都不出；读不到说一声，关掉 */
export function lazySheet<M extends Record<K, Any>, K extends string>(from: Pack<M>, name: K): ComponentType<ComponentProps<M[K]>> {
  return function Later(p: ComponentProps<M[K]>) {
    const C = usePack(from, name, () => { toast(common.failed); (p as { onClose(): void }).onClose(); });
    return C ? <C {...p} /> : null;
  };
}
