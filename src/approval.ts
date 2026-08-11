/**
 * Quy trình duyệt đề xuất.
 *
 * Nguyên tắc xuyên suốt hệ thống: **AI và bộ luật chỉ đề xuất, con người quyết
 * định.** Không có đường nào để hệ thống tự tăng ngân sách hay tự tắt quảng
 * cáo.
 *
 * Lý do không phải vì mô hình yếu. Lý do là **trách nhiệm**: khi một quyết định
 * làm mất tiền, phải có người chịu trách nhiệm và giải thích được vì sao đã
 * quyết như vậy. Một hệ thống tự tiêu tiền không cho ai câu trả lời đó.
 *
 * Điều đó cũng định hình cách viết đề xuất: mỗi đề xuất phải kèm lý do bằng
 * ngôn ngữ nghiệp vụ và các chỉ số cụ thể dẫn tới kết luận. Đề xuất mà người
 * duyệt không hiểu thì họ chỉ có hai lựa chọn — bấm bừa hoặc bỏ qua — và cả hai
 * đều làm hệ thống vô dụng.
 */

import type { Proposal, ProposalRecord, ProposalStatus } from './types.js';

export class ApprovalError extends Error {}

/** Đề xuất quá hạn này thì hết hiệu lực — số liệu đã cũ. */
export const HAN_HIEU_LUC_GIO = 48;

/**
 * Ngưỡng phân cấp duyệt theo số tiền ảnh hưởng mỗi ngày.
 *
 * Bắt giám đốc duyệt từng thay đổi nhỏ thì hàng chờ tắc và người ta sẽ duyệt
 * hàng loạt mà không đọc — tệ hơn là không có quy trình duyệt. Phân cấp giữ cho
 * người ở mỗi cấp chỉ nhìn số lượng đề xuất mà họ đọc nổi.
 */
export interface CapDuyet {
  vai_tro: string;
  /** Mức ảnh hưởng tối đa mỗi ngày mà cấp này duyệt được. */
  tranVnd: number;
}

export const CAP_DUYET: CapDuyet[] = [
  { vai_tro: 'nhan_vien_ads', tranVnd: 1_000_000 },
  { vai_tro: 'truong_nhom', tranVnd: 5_000_000 },
  { vai_tro: 'giam_doc', tranVnd: Infinity },
];

const CHUYEN_HOP_LE: Record<ProposalStatus, ProposalStatus[]> = {
  pending: ['approved', 'rejected', 'expired'],
  approved: ['executed'],
  rejected: [],
  executed: [],
  expired: [],
};

export function chuyenDuoc(tu: ProposalStatus, den: ProposalStatus): boolean {
  return CHUYEN_HOP_LE[tu]?.includes(den) ?? false;
}

/**
 * Mức tiền một đề xuất ảnh hưởng mỗi ngày.
 *
 * Tắt quảng cáo cũng là một thay đổi tiền: nó cắt đi toàn bộ ngân sách ngày,
 * và tắt nhầm một quảng cáo đang tốt cũng tốn kém như tăng nhầm một quảng cáo
 * đang tệ. Nên `pause` cũng phải qua đúng cấp duyệt, không được coi là "an toàn
 * vì chỉ dừng chi".
 */
export function mucAnhHuongVnd(p: Proposal, nganSachHienTaiVnd: number): number {
  switch (p.action) {
    case 'pause': return nganSachHienTaiVnd;
    case 'scale': return Math.max(0, (p.newDailyBudgetVnd ?? nganSachHienTaiVnd) - nganSachHienTaiVnd);
    case 'reduce': return Math.max(0, nganSachHienTaiVnd - (p.newDailyBudgetVnd ?? nganSachHienTaiVnd));
    case 'keep': return 0;
  }
}

export function capDuyetCanThiet(mucAnhHuong: number): CapDuyet {
  return CAP_DUYET.find((c) => mucAnhHuong <= c.tranVnd) ?? CAP_DUYET[CAP_DUYET.length - 1];
}

export interface NguoiDuyet {
  userId: string;
  vai_tro: string;
}

export interface KetQuaDuyet {
  duoc: boolean;
  lyDo?: string;
  capCanThiet?: string;
}

/**
 * Kiểm tra một người có duyệt được đề xuất này không.
 *
 * Người tạo đề xuất **không được tự duyệt**. Trong hệ thống này đề xuất do máy
 * sinh nên tình huống đó hiếm, nhưng người vận hành cũng tạo đề xuất tay được —
 * và nguyên tắc bốn mắt phải áp cho mọi đường vào, không chỉ đường phổ biến.
 */
export function duocDuyet(
  rec: ProposalRecord,
  nguoi: NguoiDuyet,
  nganSachHienTaiVnd: number,
  nguoiTao?: string
): KetQuaDuyet {
  if (rec.status !== 'pending') {
    return { duoc: false, lyDo: `Đề xuất đang ở trạng thái "${rec.status}", không duyệt được.` };
  }
  if (nguoiTao && nguoiTao === nguoi.userId) {
    return { duoc: false, lyDo: 'Không được tự duyệt đề xuất do chính mình tạo.' };
  }

  const anhHuong = mucAnhHuongVnd(rec, nganSachHienTaiVnd);
  const can = capDuyetCanThiet(anhHuong);
  const cua = CAP_DUYET.find((c) => c.vai_tro === nguoi.vai_tro);

  if (!cua) return { duoc: false, lyDo: `Vai trò "${nguoi.vai_tro}" không có quyền duyệt.` };
  if (anhHuong > cua.tranVnd) {
    return {
      duoc: false,
      lyDo: `Đề xuất ảnh hưởng ${Math.round(anhHuong).toLocaleString('vi-VN')}đ/ngày, vượt hạn mức của ${nguoi.vai_tro}.`,
      capCanThiet: can.vai_tro,
    };
  }
  return { duoc: true, capCanThiet: can.vai_tro };
}

/** Đề xuất đã quá hạn hiệu lực chưa. */
export function daHetHan(rec: ProposalRecord, now = new Date(), hanGio = HAN_HIEU_LUC_GIO): boolean {
  const t = Date.parse(rec.createdAt);
  if (!Number.isFinite(t)) return true; // ngày hỏng thì coi như hết hạn, không đoán
  return now.getTime() - t > hanGio * 3_600_000;
}

/**
 * Duyệt một đề xuất.
 *
 * Chặn đề xuất quá hạn: số liệu dẫn tới kết luận đã cũ hai ngày, và tình hình
 * quảng cáo thay đổi theo giờ. Duyệt một đề xuất cũ nghĩa là hành động dựa trên
 * một bức tranh không còn đúng.
 */
export function duyet(
  rec: ProposalRecord,
  nguoi: NguoiDuyet,
  nganSachHienTaiVnd: number,
  now = new Date(),
  note?: string
): ProposalRecord {
  if (daHetHan(rec, now)) {
    return { ...rec, status: 'expired', reviewedAt: now.toISOString() };
  }
  const kt = duocDuyet(rec, nguoi, nganSachHienTaiVnd);
  if (!kt.duoc) throw new ApprovalError(kt.lyDo ?? 'Không duyệt được.');

  return {
    ...rec,
    status: 'approved',
    reviewedBy: nguoi.userId,
    reviewedAt: now.toISOString(),
    note,
  };
}

export function tuChoi(rec: ProposalRecord, nguoi: NguoiDuyet, now = new Date(), note?: string): ProposalRecord {
  if (!chuyenDuoc(rec.status, 'rejected')) {
    throw new ApprovalError(`Không thể chuyển ${rec.status} → rejected`);
  }
  return { ...rec, status: 'rejected', reviewedBy: nguoi.userId, reviewedAt: now.toISOString(), note };
}

/**
 * Đánh dấu đã thực thi lên kênh quảng cáo.
 *
 * Chỉ đề xuất **đã duyệt** mới thực thi được — đây là chốt chặn cuối ngăn việc
 * một lỗi lập trình đẩy thẳng đề xuất chờ duyệt lên Meta.
 */
export function danhDauDaThucThi(rec: ProposalRecord, now = new Date()): ProposalRecord {
  if (!chuyenDuoc(rec.status, 'executed')) {
    throw new ApprovalError(`Chỉ đề xuất đã duyệt mới thực thi được. Trạng thái hiện tại: ${rec.status}`);
  }
  return { ...rec, status: 'executed', reviewedAt: rec.reviewedAt ?? now.toISOString() };
}

/** Hàng chờ của một người: chỉ đề xuất còn hạn và trong hạn mức của họ. */
export function hangChoCua(
  recs: ProposalRecord[],
  nguoi: NguoiDuyet,
  nganSachTheoAd: Record<string, number>,
  now = new Date()
): ProposalRecord[] {
  return recs
    .filter((r) => r.status === 'pending' && !daHetHan(r, now))
    .filter((r) => duocDuyet(r, nguoi, nganSachTheoAd[r.adId] ?? 0).duoc)
    .sort((a, b) => b.priority - a.priority);
}

export function thongKeHangCho(recs: ProposalRecord[], now = new Date()) {
  const dem = (s: ProposalStatus) => recs.filter((r) => r.status === s).length;
  return {
    tong: recs.length,
    cho_duyet: recs.filter((r) => r.status === 'pending' && !daHetHan(r, now)).length,
    het_han: recs.filter((r) => r.status === 'pending' && daHetHan(r, now)).length + dem('expired'),
    da_duyet: dem('approved'),
    tu_choi: dem('rejected'),
    da_thuc_thi: dem('executed'),
  };
}
