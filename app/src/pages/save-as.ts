/** 把一份文件交出去。手机上出分享的那一页（发到新手机、存进「文件」），不行就让浏览器存。要在点击里直接叫。返回 true：存成了文件 */
export async function saveAs(blob: Blob, name: string): Promise<boolean> {
  const file = new File([blob], name, { type: blob.type });
  if (matchMedia('(pointer:coarse)').matches && navigator.canShare?.({ files: [file] })) try { await navigator.share({ files: [file] }); return false; } catch (e) { if ((e as Error).name === 'AbortError') return false; }
  const url = URL.createObjectURL(blob), a = document.createElement('a');
  a.href = url; a.download = name;
  document.body.append(a); a.click(); a.remove();
  // 手机上另存要等一会儿，晚一点再释放
  setTimeout(() => URL.revokeObjectURL(url), 60000);
  return true;
}
