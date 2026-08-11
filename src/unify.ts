/**
 * Hợp nhất số liệu quảng cáo từ năm kênh về một quy ước duy nhất.
 *
 * Đây là phần tốn công nhất và ít được nói tới nhất của một nền tảng quảng cáo
 * đa kênh. Mỗi kênh có API riêng, cấu trúc riêng, và — phần khó — **định nghĩa
 * riêng cho những khái niệm nghe giống hệt nhau**:
 *
 *   - "Ngày" của Meta chốt theo múi giờ tài khoản quảng cáo, không phải múi giờ
 *     doanh nghiệp. Cùng một khoảng thời gian có thể rơi vào hai ngày khác nhau
 *     trên hai kênh.
 *   - "Chuyển đổi" của mỗi kênh đếm theo cửa sổ quy kết riêng, và cả năm kênh
 *     đều nhận công cho cùng một đơn hàng.
 *   - Tiền tệ khác nhau, tỷ giá đổi theo ngày.
 *
 * Cộng thẳng số liệu từ năm kênh cho ra một con số **luôn lớn hơn sự thật**, và
 * ban giám đốc sẽ ra quyết định dựa trên nó.
 */

import type { Channel, RawMetric, UnifiedMetric } from './types.js';

/** Múi giờ doanh nghiệp — mọi báo cáo chốt theo đây. */
export const TZ_DOANH_NGHIEP = 7;

export class UnifyError extends Error {}

/**
 * Đổi ngày báo cáo của kênh sang ngày theo múi giờ doanh nghiệp.
 *
 * Kênh báo cáo theo múi giờ của nó; một ngày ở múi giờ −7 và một ngày ở múi giờ
 * +7 lệch nhau 14 tiếng. Không quy đổi thì số liệu của thứ Hai trên kênh này
 * nằm lẫn vào Chủ nhật của kênh kia, và mọi biểu đồ theo ngày đều sai lệch ở
 * ranh giới.
 *
 * Quy ước: lấy **giữa trưa** của ngày báo cáo theo múi giờ kênh làm mốc đại
 * diện, rồi đổi sang ngày ở múi giờ doanh nghiệp. Chọn giữa trưa thay vì nửa
 * đêm để một sai lệch vài giờ không đẩy cả ngày sang ngày bên cạnh.
 */
export function chuanHoaNgay(reportDate: string, tzKenh: number, tzDoanhNghiep = TZ_DOANH_NGHIEP): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(reportDate);
  if (!m) throw new UnifyError(`Ngày báo cáo không hợp lệ: ${reportDate}`);

  const [, y, mo, d] = m;
  const giuaTruaUtc = Date.UTC(+y, +mo - 1, +d, 12 - tzKenh);
  const theoDoanhNghiep = new Date(giuaTruaUtc + tzDoanhNghiep * 3_600_000);
  return theoDoanhNghiep.toISOString().slice(0, 10);
}

/**
 * Đổi tiền về VND.
 *
 * Tỷ giá là **tham số theo ngày**, không phải hằng số. Dùng một tỷ giá cố định
 * cho cả kỳ sẽ làm báo cáo tháng lệch dần và không đối chiếu được với sổ kế toán.
 */
export type BangTyGia = Record<string, number>;

export function doiSangVnd(amount: number, currency: string, tyGia: BangTyGia): number {
  const c = currency.toUpperCase();
  if (c === 'VND') return Math.round(amount);
  const r = tyGia[c];
  if (!r) throw new UnifyError(`Chưa có tỷ giá cho ${c} — không đoán, không mặc định 1.`);
  return Math.round(amount * r);
}

/**
 * Khoá định danh quảng cáo sau khi hợp nhất.
 *
 * Gắn tiền tố kênh vì mã quảng cáo chỉ duy nhất **trong phạm vi một kênh**.
 * Hai kênh hoàn toàn có thể cùng dùng mã `12345`, và gộp nhầm hai quảng cáo
 * khác nhau thành một là loại lỗi rất khó nhận ra từ báo cáo.
 */
export function khoaQuangCao(channel: Channel, externalAdId: string): string {
  return `${channel}:${externalAdId}`;
}

export function hopNhat(raw: RawMetric, tyGia: BangTyGia, tzDoanhNghiep = TZ_DOANH_NGHIEP): UnifiedMetric {
  return {
    channel: raw.channel,
    adId: khoaQuangCao(raw.channel, raw.externalAdId),
    date: chuanHoaNgay(raw.reportDate, raw.reportTzOffset, tzDoanhNghiep),
    spendVnd: doiSangVnd(raw.spend, raw.currency, tyGia),
    impressions: raw.impressions,
    clicks: raw.clicks,
    conversions: raw.conversions,
    revenueVnd: doiSangVnd(raw.revenue, raw.currency, tyGia),
  };
}

/**
 * Gộp các dòng cùng (quảng cáo, ngày).
 *
 * Đồng bộ lại một khoảng ngày là chuyện thường xuyên — kênh cập nhật số liệu
 * muộn, hoặc người vận hành chạy lại để lấp lỗ hổng dữ liệu. Nếu cộng dồn thì
 * mỗi lần đồng bộ lại làm chi phí tăng gấp đôi.
 *
 * Nên **dòng sau ghi đè dòng trước** cho cùng một khoá, chứ không cộng vào.
 */
export function gopTheoNgay(rows: UnifiedMetric[]): UnifiedMetric[] {
  const map = new Map<string, UnifiedMetric>();
  for (const r of rows) map.set(`${r.adId}|${r.date}`, r);
  return [...map.values()].sort((a, b) => (a.date === b.date ? a.adId.localeCompare(b.adId) : a.date.localeCompare(b.date)));
}

// ─── Quy kết doanh thu ────────────────────────────────────────────────────

export interface DonHangThat {
  orderId: string;
  /** Kênh mà đơn được ghi nhận ở hệ thống bán hàng. */
  channel: Channel;
  revenueVnd: number;
  date: string;
}

export interface DoiSoat {
  channel: Channel;
  date: string;
  /** Doanh thu do kênh quảng cáo tự báo. */
  revenueKenhBao: number;
  /** Doanh thu đối soát từ hệ thống bán hàng. */
  revenueThat: number;
  /** Tỷ lệ kênh thổi phồng, > 1 nghĩa là kênh báo cao hơn thực tế. */
  heSoThoiPhong: number | null;
}

/**
 * Đối soát doanh thu kênh báo với đơn hàng thật.
 *
 * Đây là số liệu quan trọng nhất của cả hệ thống, và cũng là lý do nó tồn tại:
 * mọi kênh đều báo cáo đẹp về chính mình. Chỉ khi đặt cạnh đơn hàng thật trong
 * hệ thống bán hàng mới biết kênh nào thực sự mang tiền về.
 *
 * Hệ số thổi phồng thường lớn hơn 1 vì nhiều kênh cùng nhận công cho một đơn.
 * Con số đó không phải để "bắt lỗi" kênh — nó là hệ số hiệu chỉnh để so sánh
 * các kênh với nhau một cách công bằng.
 */
export function doiSoatDoanhThu(
  unified: UnifiedMetric[],
  donThat: DonHangThat[]
): DoiSoat[] {
  const kenhBao = new Map<string, number>();
  for (const u of unified) {
    const k = `${u.channel}|${u.date}`;
    kenhBao.set(k, (kenhBao.get(k) ?? 0) + u.revenueVnd);
  }

  const that = new Map<string, number>();
  for (const d of donThat) {
    const k = `${d.channel}|${d.date}`;
    that.set(k, (that.get(k) ?? 0) + d.revenueVnd);
  }

  const khoa = [...new Set([...kenhBao.keys(), ...that.keys()])].sort();
  return khoa.map((k) => {
    const [channel, date] = k.split('|') as [Channel, string];
    const bao = kenhBao.get(k) ?? 0;
    const thuc = that.get(k) ?? 0;
    return {
      channel, date,
      revenueKenhBao: bao,
      revenueThat: thuc,
      // Không có đơn thật thì không tính được hệ số — trả null thay vì chia cho 0
      // hoặc mặc định 1, vì cả hai đều là con số bịa.
      heSoThoiPhong: thuc > 0 ? Math.round((bao / thuc) * 100) / 100 : null,
    };
  });
}

/** Tổng hợp theo kênh cho màn hình tổng quan. */
export function tongHopTheoKenh(unified: UnifiedMetric[]) {
  const map = new Map<Channel, { spendVnd: number; revenueVnd: number; conversions: number; clicks: number; impressions: number }>();

  for (const u of unified) {
    const cur = map.get(u.channel) ?? { spendVnd: 0, revenueVnd: 0, conversions: 0, clicks: 0, impressions: 0 };
    cur.spendVnd += u.spendVnd;
    cur.revenueVnd += u.revenueVnd;
    cur.conversions += u.conversions;
    cur.clicks += u.clicks;
    cur.impressions += u.impressions;
    map.set(u.channel, cur);
  }

  return [...map.entries()]
    .map(([channel, v]) => ({
      channel,
      ...v,
      // ROAS: doanh thu trên mỗi đồng chi. Không có chi thì không có tỷ lệ.
      roas: v.spendVnd > 0 ? Math.round((v.revenueVnd / v.spendVnd) * 100) / 100 : null,
      cpa: v.conversions > 0 ? Math.round(v.spendVnd / v.conversions) : null,
    }))
    .sort((a, b) => b.spendVnd - a.spendVnd);
}
