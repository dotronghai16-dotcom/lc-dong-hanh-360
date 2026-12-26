// ĐỌC TỆP NHÂN SỰ và so với tài khoản đang có. Tệp này chỉ tính, không ghi gì, không vẽ gì. Quy tắc lấy theo phần nhân sự của Vaxora mà anh Hải đã chốt.
import { bo } from './doc-tep.js';
const COT = { ho_ten: ['ten nhan vien', 'ho ten', 'ho va ten'], email: ['email', 'email dang nhap', 'email cong ty'], sdt: ['so dien thoai', 'sdt', 'dien thoai'], ma_nv: ['ma nv', 'ma nhan vien'], ma_ins: ['ma ins frt'], chuc_danh: ['chuc danh'], shop: ['ma shop', 'ma shop b1', 'ma cua hang'], ten_shop: ['cua hang', 'ten shop'], shop_them: ['ma shop quan ly them'], trang_thai: ['trang thai'], ket_thuc: ['ngay ket thuc frt', 'ngay nghi viec'], leader: ['ma leader'] };
const chu = v => String(v ?? '').replace(/\s+/g, ' ').trim(), ma5 = v => chu(v).replace(/\.0$/, '');
export const tenShopGon = t => chu(t).replace(/^(LC|VX)\s+(HNI|HN)\s+/i, '').split(',')[0].slice(0, 60);
export const VAI = { QUAN_LY: 'Quản lý', NHAN_VIEN: 'Nhân viên', BO: 'Bỏ qua' };
// Trưởng quản lý, Phó quản lý, Trưởng ca là Quản lý; bác sĩ, bảo vệ, giám đốc thì bỏ qua (Vaxora). Bác sĩ trưởng là Quản lý trung tâm tiêm (anh Hải, 26/12/2026).
export const vaiTheo = cd => { const t = bo(cd); return /bac si truong|quan ly|truong ca/.test(t) ? 'QUAN_LY' : /bac si|bao ve|giam doc/.test(t) ? 'BO' : 'NHAN_VIEN' };
export function docNhanSu(sheets) {
  let tot = null; // trang và dòng tiêu đề nhận ra được nhiều cột nhất, bắt buộc có họ tên và email
  for (const s of sheets) for (let i = 0; i < Math.min(15, s.bang.length); i++) { const H = [...(s.bang[i] || [])].map(bo), c = {}; for (const [k, ten] of Object.entries(COT)) { const j = H.flatMap((x, j) => ten.includes(x) ? [j] : []); if (j.length) c[k] = j }
    if (c.ho_ten && c.email && (!tot || Object.keys(c).length > Object.keys(tot.c).length)) tot = { c, i, s } }
  if (!tot) throw new Error('Không thấy cột Tên nhân viên và Email trong tệp. Kiểm tra lại đúng tệp nhân sự chưa.'); if (!tot.c.shop) throw new Error('Tệp thiếu cột Mã shop nên app không biết ai thuộc shop nào.'); if (!tot.c.chuc_danh) throw new Error('Tệp thiếu cột Chức danh nên app không xếp được quyền.');
  const dong = tot.s.bang.slice(tot.i + 1).map((d, k) => ({ d, so: tot.i + 2 + k })).filter(x => [...x.d].some(v => chu(v)));
  // Cùng một thông tin có nhiều cột (Mã shop, Mã shop B1): lấy cột nhiều dữ liệu nhất.
  const cot = Object.fromEntries(Object.entries(tot.c).map(([k, j]) => [k, j.map(x => [x, dong.filter(r => chu(r.d[x])).length]).sort((a, b) => b[1] - a[1])[0][0]])), lay = (r, k) => cot[k] == null ? '' : chu(r.d[cot[k]]);
  const ds = dong.map(r => { const o = { so: r.so }; for (const k of Object.keys(COT)) o[k] = lay(r, k); o.email = o.email.toLowerCase(); o.shop = ma5(o.shop); o.shop_them = o.shop_them.split(/[^0-9]+/).filter(Boolean); let s = o.sdt.replace(/[^\d]/g, '').replace(/^84(?=\d{9}$)/, '0'); if (/^[1-9]\d{8}$/.test(s)) s = '0' + s; o.sdt = /^0\d{9}$/.test(s) ? s : ''; return o }).filter(o => o.ho_ten || o.email);
  // Cả cột cùng một số thì đó là giá trị che, không phải số của ai.
  if (ds.length > 1 && new Set(ds.map(o => o.sdt)).size === 1) for (const o of ds) o.sdt = '';
  return { ds, trang: tot.s.ten, co: { shop_them: cot.shop_them != null, sdt: ds.some(o => o.sdt), ma_nv: cot.ma_nv != null } };
}
export const chucDanh = ds => { const m = new Map(); for (const o of ds) { const k = o.chuc_danh || 'Không ghi chức danh'; m.set(k, (m.get(k) || 0) + 1) } return [...m].sort((a, b) => b[1] - a[1]) };
// so(tệp, tài khoản đang có, shop trong app, quy tắc sửa tay {vai: {chức danh: vai}, rieng: {email: vai}, them: {email: [shop]}}) → từng người sẽ được làm gì.
export function soSanh(t, co, shops, sua = {}) {
  const tenS = new Map(shops.map(s => [s.id, s.ten])), theoMail = new Map(co.map(a => [a.email.toLowerCase(), a])), theoMa = new Map(co.filter(a => a.ma_nv && a.vai_tro !== 'ASM' && !a.xoa_luc).map(a => [a.ma_nv, a])), dem = new Map(); for (const o of t.ds) dem.set(o.email, (dem.get(o.email) || 0) + 1);
  const theoTk = new Map(t.ds.flatMap(o => [o.ma_nv, o.ma_ins].filter(Boolean).map(m => [m, o]))), phu = new Map(); // leader của người ở shop khác: gợi ý cho xem thêm shop đó
  for (const o of t.ds) { const l = o.leader && theoTk.get(o.leader); if (l && l !== o && o.shop && l.shop !== o.shop && tenS.has(o.shop)) { const m = phu.get(l.email) || {}; m[o.shop] = (m[o.shop] || 0) + 1; phu.set(l.email, m) } }
  const kq = t.ds.map(o => {
    // Chức danh vẫn như lần trước mà quyền đang khác quy tắc là do ASM đã đổi tay: giữ lại, không để tệp mới kéo về.
    const a = theoMail.get(o.email), cd = o.chuc_danh || 'Không ghi chức danh', tay = a && a.vai_tro !== 'ASM' && a.hoat_dong && a.chuc_danh === cd && vaiTheo(cd) !== a.vai_tro ? a.vai_tro : '', vai = sua.rieng?.[o.email] || sua.vai?.[cd] || tay || vaiTheo(cd), ng = { ...o, tk: a || null, vai, vi: [], doi: [], goi_y: Object.entries(phu.get(o.email) || {}).filter(([, n]) => n >= 2) }, xong = (loai, ...vi) => ({ ...ng, loai, vi: [...ng.vi, ...vi] });
    if (a?.vai_tro === 'ASM') return xong('BO', 'Tài khoản ASM, không đổi từ tệp'); const nghi = bo(o.trang_thai);
    if (o.ket_thuc || /nghi viec|da nghi|thoi viec/.test(nghi)) return xong('BO', 'Tệp ghi đã nghỉ việc'); if (vai === 'BO') return xong('BO', 'Chức danh này không dùng app');
    if (o.ho_ten.length < 2) return xong('LOI', 'Thiếu họ tên'); if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(o.email)) return xong('LOI', o.email ? 'Email không đúng dạng' : 'Thiếu email, chưa tạo được tài khoản'); if (dem.get(o.email) > 1) return xong('LOI', 'Email này nằm ở hai dòng của tệp');
    if (!o.shop) return xong('LOI', 'Thiếu mã shop'); if (!tenS.has(o.shop)) return { ...xong('LOI', 'Shop này chưa có trong app'), shop_la: true }; const m = o.ma_nv && theoMa.get(o.ma_nv); if (!a && m) return xong('LOI', `Mã nhân viên này đang dùng email ${m.email}`);
    ng.tam_nghi = /nghi/.test(nghi) ? o.trang_thai : ''; ng.them = vai !== 'QUAN_LY' ? [] : [...new Set(sua.them?.[o.email] || (t.co.shop_them ? o.shop_them : (a?.ql_shop || []).filter(s => s !== a.id_shop)))].filter(s => s !== o.shop && tenS.has(s)).sort();
    if (!a) ng.can_mk = true; if (!a) return xong('TAO', ng.tam_nghi ? `Đang ${ng.tam_nghi.toLowerCase()}, đánh dấu nếu muốn tạo luôn` : 'Tạo tài khoản và mật khẩu');
    ng.can_mk = a.da_dang_nhap === false || !!a.xoa_luc; if (!a.hoat_dong) ng.doi.push(a.xoa_luc ? 'Lấy lại tài khoản đã xoá, cấp mật khẩu mới' : 'Mở lại tài khoản đang khoá'); if (ng.can_mk && !a.xoa_luc) ng.doi.push('Chưa có mật khẩu, app sẽ cấp'); if (a.id_shop !== o.shop) ng.doi.push(`Chuyển từ ${tenS.get(a.id_shop) || a.id_shop}${a.viec_mo ? `, ${a.viec_mo} khách đang giữ trở về hàng chờ` : ''}`); if (a.vai_tro !== vai) ng.doi.push(`Quyền ${VAI[a.vai_tro]} thành ${VAI[vai]}`);
    const cu = a.vai_tro === 'QUAN_LY' ? a.ql_shop.filter(s => s !== a.id_shop).sort() : []; if (vai === 'QUAN_LY' && String(cu) !== String(ng.them)) ng.doi.push(ng.them.length ? 'Quản lý thêm ' + ng.them.map(s => tenS.get(s)).join(', ') : 'Bỏ các shop quản lý thêm'); if (a.ho_ten !== o.ho_ten) ng.doi.push(`Tên cũ ${a.ho_ten}`);
    if (o.chuc_danh && (a.chuc_danh || '') !== o.chuc_danh) ng.doi.push('Cập nhật chức danh'); if (o.sdt && a.sdt !== o.sdt) ng.doi.push('Cập nhật số điện thoại'); if (o.ma_nv && a.ma_nv !== o.ma_nv) ng.doi.push('Cập nhật mã nhân viên');
    return ng.doi.length ? xong('SUA', ...ng.doi) : xong('GIU', tay && tay === vai ? 'Không có gì đổi, giữ quyền đã đổi tay' : 'Không có gì đổi');
  });
  // Người đang dùng app mà tệp không có, hoặc tệp xếp vào Bỏ qua: chỉ nêu ra, không tự khoá.
  const trong = new Map(kq.map(o => [o.email, o])), vang = co.filter(a => a.vai_tro !== 'ASM' && a.hoat_dong && (!trong.has(a.email.toLowerCase()) || trong.get(a.email.toLowerCase()).loai === 'BO')).map(a => ({ ...a, vi: trong.get(a.email.toLowerCase())?.vi[0] || 'Không có trong tệp' }));
  const la = new Map(); for (const o of kq) if (o.shop_la) { const x = la.get(o.shop) || { id: o.shop, ten: tenShopGon(o.ten_shop), loai: /^VX/i.test(o.ten_shop) ? 'TIEM_CHUNG' : 'NHA_THUOC', n: 0 }; x.n++; la.set(o.shop, x) }
  return { kq, vang, shop_la: [...la.values()] };
}
// Shop nào sau khi làm vẫn chưa có Quản lý (tính cả shop được giao quản lý thêm).
export const thieuQL = (co, shops, sap = []) => { const m = new Map(co.filter(a => a.hoat_dong && a.vai_tro !== 'ASM').map(a => [a.email.toLowerCase(), a.vai_tro === 'QUAN_LY' ? [a.id_shop, ...a.ql_shop] : []])); for (const o of sap) m.set(o.email, o.vai === 'QUAN_LY' ? [o.shop, ...o.them] : []); const du = new Set([...m.values()].flat()); return shops.filter(s => !du.has(s.id)) };
// Mật khẩu 10 ký tự, bỏ các ký tự dễ nhìn nhầm (0 O o 1 l I), luôn có chữ hoa, chữ thường và số.
export function matKhau() { const C = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789', L = 256 - 256 % C.length; for (;;) { let s = ''; while (s.length < 10) for (const b of crypto.getRandomValues(new Uint8Array(16))) if (b < L && s.length < 10) s += C[b % C.length]; if (/[A-Z]/.test(s) && /[a-z]/.test(s) && /\d/.test(s)) return s } }
export const tinGui = (a, mk, dc, shop) => `Chào ${a.ho_ten}, đây là tài khoản LC Đồng Hành 360${shop ? ` (${shop})` : ''}.\nĐường dẫn: ${dc}\nEmail: ${a.email}\nMật khẩu: ${mk}\nMuốn đổi mật khẩu thì vào app, bấm Tài khoản. ASM xem được mật khẩu này nên đừng dùng chung với mật khẩu riêng, và đừng gửi cho ai khác.`;
