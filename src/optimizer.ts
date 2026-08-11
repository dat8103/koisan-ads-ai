/**
 * Bộ luật tối ưu quảng cáo.
 *
 * Đầu vào là trạng thái một quảng cáo, đầu ra là một **đề xuất chờ duyệt** —
 * không phải một hành động. Hệ thống không bao giờ tự tăng ngân sách hay tự tắt
 * quảng cáo; xem `approval.ts` và `docs/decisions.md` QĐ-01.
 *
 * Vì sao là bộ luật chứ không phải mô hình học máy: người duyệt phải **hiểu
 * được** vì sao hệ thống bảo tắt một quảng cáo đang tiêu tiền. "Mô hình chấm 0,3
 * điểm" không phải câu trả lời chấp nhận được khi giám đốc marketing hỏi. Bộ
 * luật cho ra câu giải thích bằng đúng ngôn ngữ mà người vận hành đang dùng.
 */

import type { AdSnapshot, Proposal } from './types.js';

export interface NguongToiUu {
  /** Tỷ lệ chi phí quảng cáo trên doanh thu mà doanh nghiệp chấp nhận được. */
  chiPhiTrenDoanhThuMucTieu: number;
  /** Vượt mức này thì phải tắt. */
  chiPhiTrenDoanhThuToiDa: number;
  /** Số ngày tối thiểu trước khi kết luận — dưới mức này dữ liệu chưa đủ. */
  soNgayToiThieu: number;
  /** Chi tối thiểu trước khi kết luận, tính bằng đồng. */
  chiToiThieuVnd: number;
  /** Mỗi lần tăng ngân sách tối đa bao nhiêu phần trăm. */
  buocTangToiDa: number;
  /** Trần ngân sách ngày cho một quảng cáo. */
  tranNganSachNgayVnd: number;
}

export const NGUONG_MAC_DINH: NguongToiUu = {
  chiPhiTrenDoanhThuMucTieu: 0.25,
  chiPhiTrenDoanhThuToiDa: 0.5,
  soNgayToiThieu: 3,
  chiToiThieuVnd: 500_000,
  buocTangToiDa: 0.3,
  tranNganSachNgayVnd: 5_000_000,
};

const vnd = (n: number) => `${Math.round(n).toLocaleString('vi-VN')}đ`;
const pct = (n: number) => `${Math.round(n * 1000) / 10}%`;

/** Tỷ lệ chi phí quảng cáo trên doanh thu. `null` khi chưa có doanh thu. */
export function chiPhiTrenDoanhThu(ad: AdSnapshot): number | null {
  if (ad.revenueVnd <= 0) return null;
  return ad.spendVnd / ad.revenueVnd;
}

/** Số đơn dùng để đánh giá: ưu tiên đơn đã đối soát, không có thì lấy số kênh báo. */
export function soDonDanhGia(ad: AdSnapshot): number {
  return ad.verifiedOrders ?? ad.orders;
}

/**
 * Đánh giá một quảng cáo.
 *
 * Thứ tự luật quan trọng: luật "chưa đủ dữ liệu" phải chạy **trước** mọi luật
 * khác. Kết luận từ một ngày chạy và hai trăm nghìn đồng là kết luận từ nhiễu,
 * và tắt một quảng cáo tốt vì nó khởi đầu chậm là sai lầm đắt hơn nhiều so với
 * việc để nó chạy thêm hai ngày.
 */
export function danhGia(ad: AdSnapshot, nguong: NguongToiUu = NGUONG_MAC_DINH): Proposal {
  const ctr = ad.impressions > 0 ? ad.clicks / ad.impressions : 0;
  const tyLe = chiPhiTrenDoanhThu(ad);
  const donHang = soDonDanhGia(ad);

  const evidence = [
    { metric: 'Đã chi', value: vnd(ad.spendVnd) },
    { metric: 'Doanh thu', value: vnd(ad.revenueVnd) },
    { metric: 'Số đơn', value: String(donHang) },
    { metric: 'Số ngày chạy', value: String(ad.daysRunning) },
    { metric: 'Chi phí / doanh thu', value: tyLe === null ? 'chưa có doanh thu' : pct(tyLe) },
    { metric: 'CTR', value: pct(ctr) },
  ];

  // ── Luật 0: chưa đủ dữ liệu để kết luận ────────────────────────────────
  if (ad.daysRunning < nguong.soNgayToiThieu || ad.spendVnd < nguong.chiToiThieuVnd) {
    return {
      adId: ad.adId, action: 'keep', ruleId: 'R0-chua-du-du-lieu', priority: 0,
      reason: `Mới chạy ${ad.daysRunning} ngày, đã chi ${vnd(ad.spendVnd)} — chưa đủ dữ liệu để kết luận. Cần tối thiểu ${nguong.soNgayToiThieu} ngày và ${vnd(nguong.chiToiThieuVnd)}.`,
      evidence,
    };
  }

  // ── Luật 1: chi nhiều mà không có đơn nào ──────────────────────────────
  if (donHang === 0) {
    return {
      adId: ad.adId, action: 'pause', ruleId: 'R1-khong-co-don', priority: 100,
      reason: `Đã chi ${vnd(ad.spendVnd)} qua ${ad.daysRunning} ngày mà không có đơn nào. Tắt để dừng lỗ.`,
      evidence,
    };
  }

  // ── Luật 2: vượt trần chi phí ──────────────────────────────────────────
  if (tyLe !== null && tyLe > nguong.chiPhiTrenDoanhThuToiDa) {
    return {
      adId: ad.adId, action: 'pause', ruleId: 'R2-vuot-tran-chi-phi', priority: 90,
      reason: `Chi phí quảng cáo chiếm ${pct(tyLe)} doanh thu, vượt trần ${pct(nguong.chiPhiTrenDoanhThuToiDa)}. Bán càng nhiều càng lỗ.`,
      evidence,
    };
  }

  // ── Luật 3: trên mục tiêu nhưng chưa vượt trần → giảm ngân sách ────────
  if (tyLe !== null && tyLe > nguong.chiPhiTrenDoanhThuMucTieu) {
    const moi = Math.round(ad.dailyBudgetVnd * 0.7);
    return {
      adId: ad.adId, action: 'reduce', newDailyBudgetVnd: moi, ruleId: 'R3-tren-muc-tieu', priority: 60,
      reason: `Chi phí chiếm ${pct(tyLe)} doanh thu, trên mục tiêu ${pct(nguong.chiPhiTrenDoanhThuMucTieu)} nhưng chưa tới trần. Giảm ngân sách còn ${vnd(moi)} để theo dõi thêm thay vì tắt hẳn.`,
      evidence,
    };
  }

  // ── Luật 4: hiệu quả tốt → tăng ngân sách ──────────────────────────────
  if (tyLe !== null && tyLe <= nguong.chiPhiTrenDoanhThuMucTieu) {
    if (ad.dailyBudgetVnd >= nguong.tranNganSachNgayVnd) {
      return {
        adId: ad.adId, action: 'keep', ruleId: 'R4b-cham-tran-ngan-sach', priority: 20,
        reason: `Hiệu quả tốt (${pct(tyLe)}) nhưng ngân sách đã chạm trần ${vnd(nguong.tranNganSachNgayVnd)}. Muốn tăng nữa thì phải nâng trần.`,
        evidence,
      };
    }
    const moi = Math.min(
      nguong.tranNganSachNgayVnd,
      Math.round(ad.dailyBudgetVnd * (1 + nguong.buocTangToiDa))
    );
    return {
      adId: ad.adId, action: 'scale', newDailyBudgetVnd: moi, ruleId: 'R4-hieu-qua-tot', priority: 70,
      reason: `Chi phí chỉ chiếm ${pct(tyLe)} doanh thu, dưới mục tiêu ${pct(nguong.chiPhiTrenDoanhThuMucTieu)}. Tăng ngân sách lên ${vnd(moi)} (+${pct(nguong.buocTangToiDa)}).`,
      evidence,
    };
  }

  return {
    adId: ad.adId, action: 'keep', ruleId: 'R5-giu-nguyen', priority: 10,
    reason: 'Không luật nào kích hoạt — giữ nguyên và theo dõi tiếp.',
    evidence,
  };
}

/**
 * Vì sao tăng ngân sách theo bước thay vì nhảy thẳng lên mức tối ưu.
 *
 * Thuật toán phân phối của các kênh quảng cáo học lại từ đầu khi ngân sách thay
 * đổi lớn — tăng gấp ba một quảng cáo đang tốt thường làm nó tệ đi trong vài
 * ngày sau đó, và đến lúc đó thì tiền đã tiêu. Bước 30% giữ cho hệ thống phân
 * phối không bị sốc.
 */
export function nganSachDeXuat(hienTai: number, nguong: NguongToiUu = NGUONG_MAC_DINH): number {
  return Math.min(nguong.tranNganSachNgayVnd, Math.round(hienTai * (1 + nguong.buocTangToiDa)));
}

/** Đánh giá cả danh mục, xếp theo mức khẩn. */
export function danhGiaDanhMuc(ads: AdSnapshot[], nguong: NguongToiUu = NGUONG_MAC_DINH): Proposal[] {
  return ads
    .map((a) => danhGia(a, nguong))
    .sort((a, b) => (b.priority !== a.priority ? b.priority - a.priority : a.adId.localeCompare(b.adId)));
}

/** Tổng tiền tiết kiệm được nếu duyệt hết đề xuất tắt và giảm. */
export function tienTietKiemUocTinh(ads: AdSnapshot[], proposals: Proposal[]): number {
  const theoId = new Map(ads.map((a) => [a.adId, a]));
  return proposals.reduce((s, p) => {
    const ad = theoId.get(p.adId);
    if (!ad) return s;
    if (p.action === 'pause') return s + ad.dailyBudgetVnd;
    if (p.action === 'reduce') return s + Math.max(0, ad.dailyBudgetVnd - (p.newDailyBudgetVnd ?? ad.dailyBudgetVnd));
    return s;
  }, 0);
}
