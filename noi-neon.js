// NỐI NEON: gọi hàm qua Data API bằng thẻ 15 phút giữ trong bộ nhớ trang. Đăng nhập theo nơi đặt trang:
// - Cloudflare: qua /auth cùng tên miền, phiên nằm trong cookie HttpOnly.
// - GitHub Pages: gọi thẳng Neon Auth, đi hai đường cùng lúc. Cookie của Neon (Chrome giữ được) và mã phiên gửi kèm trong header, giữ ở localStorage như supabase-js và Vaxora đang làm (cho Safari, vốn chặn cookie khác tên miền).
import { NEON } from './cau-hinh.js';
const THANG = /^https:/.test(NEON.dangNhap), KHOA = 'lc360_phien'; let the = null, het = 0, dangLay = null;
const phien = { lay: () => { try { return localStorage.getItem(KHOA) } catch { return null } }, dat: v => { try { v ? localStorage.setItem(KHOA, v) : localStorage.removeItem(KHOA) } catch {} } };
const goiAuth = async (duong, than) => {
  const h = than ? { 'content-type': 'application/json' } : {}, ma = THANG && phien.lay(); if (ma) h.authorization = 'Bearer ' + ma;
  const r = await fetch(`${NEON.dangNhap}/${duong}`, { method: than ? 'POST' : 'GET', headers: h, body: than && JSON.stringify(than), credentials: THANG ? 'include' : 'same-origin', cache: 'no-store' });
  const d = await r.json().catch(() => null); if (!r.ok) throw Object.assign(new Error(d?.message || `Máy chủ đăng nhập báo lỗi ${r.status}`), { ma: d?.code || '', so: r.status }); return { d, r } };
const doc = t => JSON.parse(atob(t.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')));
const layThe = moi => { if (!moi && the && Date.now() < het) return the;
  return dangLay ??= (async () => { const { d, r } = await goiAuth('get-session'); if (THANG && !d?.session) phien.dat(null); the = d?.session ? r.headers.get('set-auth-jwt') : null; if (the) { const c = doc(the); het = Date.now() + (c.exp - c.iat - 60) * 1000 } return the })().finally(() => { dangLay = null }) };
export const coPhien = async () => !!(await layThe(true));
export async function vao(email, mk) { phien.dat(null); try { const { d, r } = await goiAuth('sign-in/email', { email, password: mk }); if (THANG) phien.dat(r.headers.get('set-auth-token') || d?.token) } catch (e) { throw new Error(e.so === 401 ? 'Email hoặc mật khẩu không đúng.' : e.so === 429 ? 'Thử quá nhiều lần. Chờ một phút rồi đăng nhập lại.' : e.ma === 'EMAIL_NOT_VERIFIED' ? 'Email chưa được xác nhận.' : e.message) } if (!await coPhien()) throw new Error('Đăng nhập được nhưng trình duyệt không giữ phiên. Kiểm tra cài đặt cookie.') }
// Đặt mật khẩu lần đầu hoặc quên mật khẩu: Neon gửi mã tới email, người dùng tự đặt mật khẩu mới. Máy chủ trả lời giống nhau dù email có tài khoản hay không.
export async function guiMa(email) { try { await goiAuth('email-otp/request-password-reset', { email }) } catch (e) { if (e.so !== 404) throw loiMa(e); await goiAuth('forget-password/email-otp', { email }).catch(x => { throw loiMa(x) }) } }
export async function datLai(email, ma, mk) { try { await goiAuth('email-otp/reset-password', { email, otp: ma, password: mk }) } catch (e) { throw loiMa(e) } }
// Đang đăng nhập thì tự đổi được, phải gõ đúng mật khẩu đang dùng.
export async function doiMk(cu, moi) { try { await goiAuth('change-password', { currentPassword: cu, newPassword: moi }) } catch (e) { throw new Error(e.ma === 'INVALID_PASSWORD' ? 'Mật khẩu đang dùng không đúng.' : e.so === 404 ? 'Máy chủ chưa mở cách đổi này. Đăng xuất rồi bấm Đặt mật khẩu lần đầu hoặc quên mật khẩu.' : loiMa(e).message) } }
const loiMa = e => new Error(e.so === 429 || e.ma === 'TOO_MANY_ATTEMPTS' ? 'Thử quá nhiều lần. Chờ vài phút rồi bấm Gửi mã lại.' : e.ma === 'OTP_EXPIRED' ? 'Mã đã hết hạn. Bấm Gửi mã lại.' : e.ma === 'INVALID_OTP' || e.ma === 'USER_NOT_FOUND' ? 'Mã không đúng hoặc đã hết hạn.' : /^PASSWORD_TOO/.test(e.ma) ? 'Mật khẩu phải từ 8 đến 128 ký tự.' : e.message);
export async function ra() { the = null; try { await goiAuth('sign-out', {}) } finally { phien.dat(null) } }
export async function rpc(ham, tham) {
  const gui = t => fetch(`${NEON.duLieu}/rpc/${ham}`, { method: 'POST', headers: { 'content-type': 'application/json', authorization: 'Bearer ' + t }, body: JSON.stringify(tham) });
  let t = await layThe(); if (!t) throw new Error('HET_PHIEN: Phiên đăng nhập đã hết. Tải lại trang để đăng nhập.'); let r = await gui(t);
  if (r.status === 401) { t = await layThe(true); if (!t) throw new Error('HET_PHIEN: Phiên đăng nhập đã hết. Tải lại trang để đăng nhập.'); r = await gui(t) }
  if (r.status === 402) throw new Error('HET_HAN_MUC: Máy chủ đã dùng hết hạn mức tháng của gói miễn phí nên tạm dừng. Báo ASM nâng gói hoặc chờ kỳ sau.');
  const chu = await r.text(); let d = null; try { d = chu ? JSON.parse(chu) : null } catch {} if (!r.ok) throw new Error(d?.message || `Máy chủ dữ liệu báo lỗi ${r.status}`); return d;
}
// ASM (đã được đặt làm admin trong Auth) tạo tài khoản đăng nhập hoặc đặt lại mật khẩu cho nhân viên. Trả về mã người dùng.
export async function datMatKhau(uid, email, ten, mk) {
  try {
    if (!uid) try { return (await goiAuth('admin/create-user', { email, name: ten, password: mk, role: 'user' })).d.user.id } catch (e) { if (!/ALREADY_EXISTS/.test(e.ma)) throw e; // lần trước tạo dở dang: tìm lại đúng email rồi dùng tiếp
      const { d } = await goiAuth('admin/list-users?' + new URLSearchParams({ searchField: 'email', searchValue: email, limit: 20 })); uid = d.users.find(u => u.email.toLowerCase() === email.toLowerCase())?.id; if (!uid) throw e }
    await goiAuth('admin/set-user-password', { userId: uid, newPassword: mk }); return uid;
  } catch (e) { throw new Error(e.so === 403 || e.so === 401 ? 'KHONG_CO_QUYEN: Tài khoản ASM chưa được đặt làm admin trong mục Auth của Neon, nên chưa tạo được mật khẩu cho người khác.' : e.so === 429 ? 'CHO_CHUT: Máy chủ đăng nhập đang bận, thử lại sau ít giây.' : e.message) }
}
