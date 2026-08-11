/**
 * Demo web — nối giao diện với ĐÚNG các module trong `src/`.
 * Không có bản sao logic nào ở đây.
 */

import {
  hopNhat, gopTheoNgay, chuanHoaNgay, doiSoatDoanhThu, tongHopTheoKenh,
  danhGiaDanhMuc, tienTietKiemUocTinh, NGUONG_MAC_DINH,
  chayAgent, chiSoCoThatTu, CONG_CU, phanBoNganSach,
  mucAnhHuongVnd, capDuyetCanThiet, hangChoCua, thongKeHangCho, danhDauDaThucThi, duyet,
  type MediaPlanItem, type NguongToiUu, type ProposalRecord, type ToolCall, type ToolResult,
} from '../src/index.js';
import { DANH_MUC, DON_THAT, NOW, SO_LIEU_THO, TY_GIA } from '../demo/seed.js';

const REPO = 'https://github.com/dat8103/koisan-ads-ai';

const $ = <T extends HTMLElement = HTMLElement>(s: string) => document.querySelector(s) as T;
const $$ = (s: string) => [...document.querySelectorAll(s)] as HTMLElement[];
const esc = (s: unknown) =>
  String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
const vnd = (n: number) => `${Math.round(n).toLocaleString('vi-VN')}đ`;

for (const a of ['#repo-link', '#foot-repo']) $<HTMLAnchorElement>(a).href = REPO;

for (const btn of $$('nav.tabs button')) {
  btn.addEventListener('click', () => {
    $$('nav.tabs button').forEach((b) => b.setAttribute('aria-selected', String(b === btn)));
    $$('section.panel').forEach((p) => p.classList.toggle('active', p.id === `tab-${btn.dataset.tab}`));
    window.scrollTo({ top: 0, behavior: 'smooth' });
  });
}

const stat = (label: string, value: string, sub: string) =>
  `<div class="card" style="margin:0"><div class="hint" style="margin:0 0 3px">${esc(label)}</div>
    <div style="font-size:24px;font-weight:700;letter-spacing:-.02em">${value}</div>
    <div class="hint" style="margin:3px 0 0">${sub}</div></div>`;

// ═══ TAB 1 — HỢP NHẤT ═════════════════════════════════════════════════════

$('#tz-tbl').innerHTML =
  `<thead><tr><th>Kênh</th><th>Ngày kênh báo</th><th class="num">Múi giờ</th><th class="num">Chi tiêu</th><th>Ngày doanh nghiệp</th></tr></thead><tbody>` +
  SO_LIEU_THO.map((r) => {
    const chuan = chuanHoaNgay(r.reportDate, r.reportTzOffset);
    const doi = chuan !== r.reportDate;
    return `<tr>
      <td>${esc(r.channel)}</td>
      <td class="num">${esc(r.reportDate)}</td>
      <td class="num">${r.reportTzOffset >= 0 ? '+' : ''}${r.reportTzOffset}</td>
      <td class="num">${r.spend.toLocaleString('vi-VN')} ${esc(r.currency)}</td>
      <td class="num">${doi ? `<span class="pill warn">${esc(chuan)}</span>` : esc(chuan)}</td></tr>`;
  }).join('') +
  '</tbody>';

const unified = gopTheoNgay(SO_LIEU_THO.map((r) => hopNhat(r, TY_GIA)));

let lanDongBo = 1;
$('#btn-sync').addEventListener('click', () => {
  lanDongBo++;
  let rows = unified;
  for (let i = 1; i < lanDongBo; i++) rows = gopTheoNgay([...rows, ...SO_LIEU_THO.map((r) => hopNhat(r, TY_GIA))]);
  const tong = rows.reduce((s, r) => s + r.spendVnd, 0);
  const tongGoc = unified.reduce((s, r) => s + r.spendVnd, 0);
  $('#sync-out').innerHTML = `
    <div class="row"><span class="k">Số lần chạy đồng bộ</span><span class="v">${lanDongBo}</span></div>
    <div class="row"><span class="k">Số dòng</span><span class="v">${rows.length}</span></div>
    <div class="row total"><span class="k">Tổng chi tiêu</span><span class="v">${vnd(tong)}</span></div>
    <p class="hint" style="margin:10px 0 0">${tong === tongGoc
      ? '<span class="pill ok">không nhân đôi</span> — dòng sau ghi đè dòng trước cho cùng khoá (quảng cáo, ngày), không cộng dồn.'
      : '<span class="pill danger">đã nhân đôi</span>'}</p>`;
});

$('#recon-tbl').innerHTML =
  `<thead><tr><th>Kênh</th><th class="num">Kênh tự báo</th><th class="num">Đối soát thật</th><th class="num">Hệ số</th></tr></thead><tbody>` +
  doiSoatDoanhThu(unified, DON_THAT).map((d) => {
    const hs = d.heSoThoiPhong;
    const cls = hs === null ? '' : hs > 1.5 ? 'danger' : hs > 1.15 ? 'warn' : 'ok';
    return `<tr>
      <td>${esc(d.channel)}</td>
      <td class="num">${vnd(d.revenueKenhBao)}</td>
      <td class="num">${vnd(d.revenueThat)}</td>
      <td class="num">${hs === null ? '—' : `<span class="pill ${cls}">×${hs}</span>`}</td></tr>`;
  }).join('') +
  '</tbody>';

$('#sum-tbl').innerHTML =
  `<thead><tr><th>Kênh</th><th class="num">Chi tiêu</th><th class="num">Doanh thu</th><th class="num">ROAS</th><th class="num">CPA</th></tr></thead><tbody>` +
  tongHopTheoKenh(unified).map((t) => `<tr>
    <td>${esc(t.channel)}</td>
    <td class="num">${vnd(t.spendVnd)}</td>
    <td class="num">${vnd(t.revenueVnd)}</td>
    <td class="num">${t.roas ?? '—'}</td>
    <td class="num">${t.cpa === null ? '—' : vnd(t.cpa)}</td></tr>`).join('') +
  '</tbody>';

// ═══ TAB 2 — BỘ LUẬT ══════════════════════════════════════════════════════

const theoId = new Map(DANH_MUC.map((a) => [a.adId, a]));

function nguongHienTai(): NguongToiUu {
  return {
    ...NGUONG_MAC_DINH,
    chiPhiTrenDoanhThuMucTieu: Number($<HTMLInputElement>('#target').value) / 100,
    chiPhiTrenDoanhThuToiDa: Number($<HTMLInputElement>('#max').value) / 100,
    soNgayToiThieu: Number($<HTMLInputElement>('#mindays').value),
  };
}

const MAU_HANH_DONG: Record<string, string> = { pause: 'danger', reduce: 'warn', scale: 'ok', keep: '' };

function renderRules() {
  const n = nguongHienTai();
  $('#target-label').textContent = `${Math.round(n.chiPhiTrenDoanhThuMucTieu * 100)}%`;
  $('#max-label').textContent = `${Math.round(n.chiPhiTrenDoanhThuToiDa * 100)}%`;
  $('#days-label').textContent = String(n.soNgayToiThieu);

  const props = danhGiaDanhMuc(DANH_MUC, n);
  const tatVaGiam = props.filter((p) => p.action === 'pause' || p.action === 'reduce').length;

  $('#saving-out').innerHTML =
    `<div class="grid2">` +
    stat('Đề xuất tắt / giảm', String(tatVaGiam), `trên ${DANH_MUC.length} quảng cáo`) +
    stat('Tiết kiệm ước tính', vnd(tienTietKiemUocTinh(DANH_MUC, props)), 'mỗi ngày, nếu duyệt hết') +
    `</div>`;

  $('#props-out').innerHTML = props.map((p) => {
    const a = theoId.get(p.adId)!;
    return `<div style="padding:12px 0;border-top:1px solid var(--border)">
      <div class="row" style="border:0;padding:0 0 6px">
        <span class="k" style="color:var(--fg);font-weight:600">${esc(a.name)}</span>
        <span class="v"><span class="pill ${MAU_HANH_DONG[p.action]}">${esc(p.action)}</span></span></div>
      <p class="hint" style="margin:0 0 6px">${esc(p.reason)}</p>
      <p class="hint" style="margin:0;font-size:12px">luật <code>${esc(p.ruleId)}</code> · ${
        p.evidence.map((e) => `${esc(e.metric)}: <b>${esc(e.value)}</b>`).join(' · ')
      }</p>
    </div>`;
  }).join('');
}
for (const id of ['#target', '#max', '#mindays']) $(id).addEventListener('input', renderRules);

// ═══ TAB 3 — AGENT ════════════════════════════════════════════════════════

$('#tools-tbl').innerHTML =
  `<thead><tr><th>Công cụ</th><th>Mô tả</th><th>Tham số</th></tr></thead><tbody>` +
  CONG_CU.map((t) => `<tr>
    <td style="font-family:var(--mono);font-size:11px">${esc(t.name)}</td>
    <td style="font-size:12px">${esc(t.description)}</td>
    <td style="font-size:12px;color:var(--fg-muted)">${t.requiredArgs.length ? esc(t.requiredArgs.join(', ')) : '—'}</td></tr>`).join('') +
  '</tbody>';

const duLieuKenh = tongHopTheoKenh(unified).map((t) => ({
  channel: t.channel, spendVnd: t.spendVnd, revenueVnd: t.revenueVnd, roas: t.roas, cpa: t.cpa,
}));
const chayCongCu = async (c: ToolCall): Promise<ToolResult> => ({ tool: c.tool, ok: true, data: duLieuKenh });
const traDu: ToolCall[] = [
  { tool: 'get_channel_summary', args: { from: '2026-03-01', to: '2026-03-10' } },
  { tool: 'get_ad_performance', args: { from: '2026-03-01', to: '2026-03-10' } },
];

const TINH_HUONG: Array<{ calls: ToolCall[]; plan: MediaPlanItem[] }> = [
  {
    calls: [{ tool: 'get_brand_dna', args: {} }],
    plan: [{ channel: 'meta', budgetShare: 1, rationale: 'Meta luôn hiệu quả nhất', citedMetrics: [] }],
  },
  {
    calls: traDu,
    plan: [
      { channel: 'shopee', budgetShare: 0.6, rationale: 'ROAS tốt nhất', citedMetrics: ['shopee.roas'] },
      { channel: 'meta', budgetShare: 0.4, rationale: 'Tỷ lệ chuyển đổi tuần trước cao', citedMetrics: ['meta.conversion_rate_tuan_truoc'] },
    ],
  },
  {
    calls: traDu,
    plan: [
      { channel: 'shopee', budgetShare: 0.45, rationale: 'ROAS cao nhất trong 5 kênh', citedMetrics: ['shopee.roas', 'shopee.spendVnd'] },
      { channel: 'meta', budgetShare: 0.35, rationale: 'Quy mô lớn, ROAS vẫn trên ngưỡng', citedMetrics: ['meta.roas'] },
      { channel: 'tiktok', budgetShare: 0.2, rationale: 'Giữ để thử nghiệm nhóm khách trẻ', citedMetrics: ['tiktok.roas'] },
    ],
  },
  {
    calls: traDu,
    plan: [
      { channel: 'shopee', budgetShare: 0.9, rationale: 'ROAS cao nhất, dồn hết vào đây', citedMetrics: ['shopee.roas'] },
      { channel: 'meta', budgetShare: 0.1, rationale: 'Giữ tối thiểu', citedMetrics: ['meta.roas'] },
    ],
  },
];

async function renderAgent() {
  const i = Number($<HTMLSelectElement>('#agent-case').value);
  const th = TINH_HUONG[i];
  const r = await chayAgent(th.calls, chayCongCu, async () => th.plan);

  const phanBo = r.chapNhan
    ? `<p class="hint" style="margin:14px 0 6px;color:var(--fg);font-weight:600">Phân bổ 100 triệu theo kế hoạch</p>` +
      phanBoNganSach(r.keHoach, 100_000_000)
        .map((b) => `<div class="row"><span class="k">${esc(b.channel)}</span><span class="v">${vnd(b.vnd)}</span></div>`)
        .join('')
    : '';

  $('#agent-out').innerHTML = `
    <div class="row"><span class="k">Kết quả</span><span class="v"><span class="pill ${r.chapNhan ? 'ok' : 'danger'}">${r.chapNhan ? 'CHẤP NHẬN' : 'BỊ CHẶN'}</span></span></div>
    <div class="row"><span class="k">Công cụ đã tra thành công</span><span class="v">${r.daTraCuu.length ? esc(r.daTraCuu.join(', ')) : '—'}</span></div>
    ${r.kiemDinh.loi.map((l) => `<p class="hint" style="margin:10px 0 0;color:var(--danger)">${esc(l)}</p>`).join('')}
    ${r.kiemDinh.canhBao.map((w) => `<p class="hint" style="margin:10px 0 0;color:var(--warn)">Cảnh báo: ${esc(w)}</p>`).join('')}
    ${phanBo}`;
}
$('#agent-case').addEventListener('change', () => { void renderAgent(); });

$('#metrics-out').textContent = chiSoCoThatTu([{ tool: 'get_channel_summary', ok: true, data: duLieuKenh }]).join('\n');

// ═══ TAB 4 — DUYỆT ════════════════════════════════════════════════════════

const nganSachTheoAd = Object.fromEntries(DANH_MUC.map((a) => [a.adId, a.dailyBudgetVnd]));

function hoSoDeXuat(): ProposalRecord[] {
  return danhGiaDanhMuc(DANH_MUC, nguongHienTai())
    .filter((p) => p.action !== 'keep')
    .map((p, i) => ({ ...p, id: `P${i + 1}`, status: 'pending' as const, createdAt: NOW.toISOString() }));
}

function renderQueue() {
  const vai_tro = $<HTMLSelectElement>('#role').value;
  const nguoi = { userId: `u-${vai_tro}`, vai_tro };
  const all = hoSoDeXuat();
  const cua = hangChoCua(all, nguoi, nganSachTheoAd, NOW);
  const tk = thongKeHangCho(all, NOW);

  $('#queue-summary').innerHTML =
    `<div class="grid2">` +
    stat('Tổng đề xuất chờ', String(tk.cho_duyet), 'toàn hệ thống') +
    stat('Bạn duyệt được', String(cua.length), `trong hạn mức của ${vai_tro}`) +
    `</div>`;

  $('#queue-tbl').innerHTML =
    `<thead><tr><th>Đề xuất</th><th class="num">Ảnh hưởng/ngày</th><th>Cấp cần</th><th></th></tr></thead><tbody>` +
    all.map((r) => {
      const a = theoId.get(r.adId)!;
      const anhHuong = mucAnhHuongVnd(r, a.dailyBudgetVnd);
      const can = capDuyetCanThiet(anhHuong).vai_tro;
      const duocXem = cua.some((x) => x.id === r.id);
      return `<tr style="${duocXem ? '' : 'opacity:.45'}">
        <td><span class="pill ${MAU_HANH_DONG[r.action]}">${esc(r.action)}</span> ${esc(a.name)}</td>
        <td class="num">${vnd(anhHuong)}</td>
        <td style="font-size:12px">${esc(can)}</td>
        <td>${duocXem ? '<span class="pill ok">duyệt được</span>' : '<span class="pill">vượt hạn mức</span>'}</td></tr>`;
    }).join('') +
    '</tbody>';
}
$('#role').addEventListener('change', renderQueue);

$('#btn-exec').addEventListener('click', () => {
  const r = hoSoDeXuat()[0];
  if (!r) { $('#exec-out').innerHTML = '<p class="hint" style="margin:0">Không có đề xuất nào.</p>'; return; }
  let html = '';
  try {
    danhDauDaThucThi(r, NOW);
    html = '<span class="pill danger">LỌT — đề xuất chưa duyệt đã lên kênh</span>';
  } catch (e) {
    html = `<div class="row"><span class="k">Đẩy đề xuất chờ duyệt</span><span class="v"><span class="pill ok">bị chặn</span></span></div>
      <p class="hint" style="margin:10px 0 0">${esc((e as Error).message)}</p>`;
  }
  // Duyệt rồi thử lại
  const a = theoId.get(r.adId)!;
  const daDuyet = duyet(r, { userId: 'u-gd', vai_tro: 'giam_doc' }, a.dailyBudgetVnd, NOW, 'Đồng ý');
  const thucThi = danhDauDaThucThi(daDuyet, NOW);
  html += `<div class="row" style="margin-top:10px"><span class="k">Sau khi giám đốc duyệt</span>
    <span class="v"><span class="pill ok">${esc(thucThi.status)}</span></span></div>
    <p class="hint" style="margin:10px 0 0">Ghi lại người duyệt <code>${esc(daDuyet.reviewedBy ?? '')}</code> và thời điểm — khi cần truy trách nhiệm thì có câu trả lời.</p>`;
  $('#exec-out').innerHTML = html;
});

renderRules();
void renderAgent();
renderQueue();
