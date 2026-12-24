/** 把一份文件交给浏览器存。要在点击里直接叫 */
export function saveAs(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob), a = document.createElement('a');
  a.href = url; a.download = name;
  document.body.append(a); a.click(); a.remove();
  // 手机上另存要等一会儿，晚一点再释放
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}
