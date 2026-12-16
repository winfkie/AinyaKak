/**
 * Cookie sesi yang "dihapus" karena penyegaran token gagal tidak boleh diteruskan
 * ke browser: token bisa sudah dirotasi oleh request lain, dan menghapus cookie
 * membuat user ter-logout acak. Sign-out sungguhan dilakukan lewat klien browser.
 */
export function isSessionDeletion(value: string, options?: { maxAge?: number }): boolean {
  if (value) return false;
  return options?.maxAge === 0 || options?.maxAge === undefined;
}
