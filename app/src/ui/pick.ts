/** 能点的一块里，台词还要能选中复制：选了字就不当成点击。 */
let before: Node | null = null;
if (typeof document !== 'undefined') document.addEventListener('pointerdown', () => { const s = getSelection(); before = s && !s.isCollapsed ? s.anchorNode : null; }, true);

/** 这一下是在选字，或者是来取消刚才选中的。用键盘按的不算 */
export function picking(e: { currentTarget: Element; detail: number }): boolean {
  if (!e.detail) return false;
  const s = getSelection(), box = e.currentTarget;
  return (!!before && box.contains(before)) || (!!s && !s.isCollapsed && !!s.anchorNode && box.contains(s.anchorNode));
}
