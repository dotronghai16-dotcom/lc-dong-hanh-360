// MỘT LỚP GỌI DUY NHẤT: goi('f_ten', {p_tham_so: ...}). Chạy thử thì tới Postgres trong trình duyệt, chạy thật thì tới Supabase hoặc Neon. Cùng một bộ SQL.
import { SUPABASE, NEON, THU } from './cau-hinh.js';
let may, sb, nn, nguoi = null; export let dsVai = [];
export const maYC = () => 'yc' + (crypto.randomUUID?.().replace(/-/g, '') ?? Date.now().toString(36) + Math.random().toString(36).slice(2, 12));
export class Loi extends Error { constructor(m) { const i = m.match(/^([A-Z_]{4,}): (.*)$/s); super(i ? i[2] : m); this.ma = i?.[1] || 'LOI' } }
const dich = e => { const m = String(e?.message || e); return new Loi(/failed to fetch|network|load failed/i.test(m) ? 'MAT_MANG: Mất kết nối. Dữ liệu vừa nhập vẫn còn trên màn hình, thử lại sau ít giây.' : /timeout|canceling statement/i.test(m) ? 'QUA_LAU: Việc này chạy quá lâu nên máy chủ đã dừng. Thử lại với tệp nhỏ hơn.' : m) };

export async function moKetNoi(bao) {
  if (THU) { const m = await import('./chay-thu.js'); may = await m.moChayThu(bao); dsVai = m.VAI; nguoi = dsVai[0].uid; return true }
  if (NEON.duLieu) { nn = await import('./noi-neon.js'); return nn.coPhien() }
  await new Promise((ok, hong) => { const s = document.createElement('script'); s.src = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.49.4/dist/umd/supabase.min.js'; s.onload = ok; s.onerror = () => hong(new Loi('Không tải được thư viện kết nối.')); document.head.append(s) });
  sb = window.supabase.createClient(SUPABASE.url, SUPABASE.khoa); const { data } = await sb.auth.getSession(); return !!data.session;
}
export async function dangNhap(email, mk) { if (nn) return nn.vao(email, mk).catch(e => { throw dich(e) }); const { error } = await sb.auth.signInWithPassword({ email, password: mk }); if (error) throw new Loi(/invalid login/i.test(error.message) ? 'Email hoặc mật khẩu không đúng.' : error.message) }
export async function boPhien() { try { if (nn) await nn.ra(); if (sb) await sb.auth.signOut() } catch (e) { console.info(e) } }
// Máy ở shop dùng chung: đăng xuất thì bỏ luôn màn đang mở, người vào sau bắt đầu từ màn chính của mình.
export async function dangXuat() { await boPhien(); history.replaceState(null, '', location.pathname + location.search); location.reload() }
export const doiVai = uid => { nguoi = uid }; export const vaiDang = () => nguoi;
let hang = Promise.resolve();
export async function goi(ham, tham = {}) {
  if (!/^f_[a-z_]+$/.test(ham)) throw new Loi('Tên hàm sai');
  if (nn) try { return await nn.rpc(ham, tham) } catch (e) { throw dich(e) }
  if (sb) { const { data, error } = await sb.rpc(ham, tham); if (error) throw dich(error); return data }
  // chạy thử: máy dữ liệu nằm ngay trong trang, nên nhường một nhịp giữa hai lượt để màn hình kịp vẽ và nhận bấm
  const ks = Object.keys(tham), uid = nguoi, lam = () => may.transaction(async tx => {
    await tx.query("select set_config('request.jwt.claims',$1,true)", [JSON.stringify({ sub: uid })]); await tx.exec('set local role authenticated');
    return (await tx.query(`select public.${ham}(${ks.map((k, i) => `${k} => $${i + 1}`).join(', ')}) x`, ks.map(k => tham[k]))).rows[0].x });
  const kq = hang.then(() => new Promise(r => setTimeout(r))).then(lam); hang = kq.catch(() => {}); try { return JSON.parse(JSON.stringify(await kq)) } catch (e) { throw dich(e) }
}
// Tính lại theo từng phần để mỗi lượt gọi ngắn: chuẩn bị, từng shop, cuối cùng là mua kèm.
export async function tinhLai(bao = () => {}) {
  const goiPhan = p => goi('f_tinh_lai', { p_req: maYC(), p_phan: p }), { phan } = await goiPhan('CHUAN_BI'); let khach = 0, i = 0;
  for (const p of phan) { bao(`Đang tính shop ${++i}/${phan.length}`); khach += (await goiPhan(p)).khach } bao('Đang tìm mua kèm'); await goiPhan('NET');
  i = 0; for (const p of phan) { bao(`Đang chấm điểm cơ hội ${++i}/${phan.length}`); await goiPhan('HUONG:' + p) }
  i = 0; for (const p of phan) { bao(`Đang so thói quen mua ${++i}/${phan.length}`); await goiPhan('DOI:' + p) }
  i = 0; for (const p of phan) { bao(`Đang xếp nhu cầu của khách ${++i}/${phan.length}`); await goi('f_nhu_cau_tinh', { p_shop: p, p_req: maYC() }) } return { khach };
}
// Chỉ đường Neon cho ASM đặt mật khẩu ngay trong app (bản chạy thử giả lập bước này). Supabase phải tạo người dùng ở trang quản trị.
export const DAT_MK = THU || !!NEON.duLieu;
export const guiMa = email => nn.guiMa(email).catch(e => { throw dich(e) }), datLai = (email, ma, mk) => nn.datLai(email, ma, mk).catch(e => { throw dich(e) });
// Đặt trên máy chủ đăng nhập trước, xong mới cất bản ASM xem được, để không bao giờ hiện một mật khẩu chưa có hiệu lực.
export async function datMatKhau(tk, mk) { let uid = tk.uid; try { uid = nn ? await nn.datMatKhau(tk.uid, tk.email, tk.ten, mk) : uid || crypto.randomUUID() } catch (e) { throw dich(e) } if (!tk.uid) await goi('f_tk_noi', { p_ma: tk.ma_tk, p_uid: uid, p_req: maYC() }); await goi('f_mk_luu', { p_ma: tk.ma_tk, p_mk: mk, p_req: maYC() }) }
// Người dùng tự đổi. Bước cất cho ASM lỗi thì mật khẩu mới vẫn dùng được, chỉ là ASM chưa thấy.
export const catMk = mk => goi('f_mk_toi', { p_mk: mk, p_req: maYC() }).catch(e => console.info('chưa cất được cho ASM: ' + e.message));
export async function doiMatKhau(cu, moi) { if (nn) try { await nn.doiMk(cu, moi) } catch (e) { throw dich(e) } await catMk(moi) }
