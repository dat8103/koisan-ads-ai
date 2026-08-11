import { describe, it, expect } from 'vitest';
import {
  chuyenDuoc, mucAnhHuongVnd, capDuyetCanThiet, duocDuyet, daHetHan,
  duyet, tuChoi, danhDauDaThucThi, hangChoCua, thongKeHangCho,
  ApprovalError, CAP_DUYET, HAN_HIEU_LUC_GIO,
} from '../src/approval.js';
import type { ProposalRecord } from '../src/types.js';

const NOW = new Date('2026-03-10T09:00:00.000Z');
const gioTruoc = (n: number) => new Date(NOW.getTime() - n * 3_600_000).toISOString();

const rec = (over: Partial<ProposalRecord> = {}): ProposalRecord => ({
  id: 'P1', adId: 'meta:1', action: 'scale', newDailyBudgetVnd: 1_300_000,
  reason: 'Hiệu quả tốt', evidence: [{ metric: 'ROAS', value: '4' }],
  ruleId: 'R4', priority: 70, status: 'pending', createdAt: gioTruoc(1),
  ...over,
});

const nv = { userId: 'u-nv', vai_tro: 'nhan_vien_ads' };
const tn = { userId: 'u-tn', vai_tro: 'truong_nhom' };
const gd = { userId: 'u-gd', vai_tro: 'giam_doc' };

describe('mucAnhHuongVnd', () => {
  it('tăng ngân sách: phần chênh lệch', () => {
    expect(mucAnhHuongVnd(rec({ action: 'scale', newDailyBudgetVnd: 1_300_000 }), 1_000_000)).toBe(300_000);
  });

  it('giảm ngân sách: phần cắt đi', () => {
    expect(mucAnhHuongVnd(rec({ action: 'reduce', newDailyBudgetVnd: 700_000 }), 1_000_000)).toBe(300_000);
  });

  it('TẮT quảng cáo cũng là thay đổi tiền — toàn bộ ngân sách ngày', () => {
    // Tắt nhầm một quảng cáo đang tốt cũng tốn kém như tăng nhầm một quảng cáo tệ.
    expect(mucAnhHuongVnd(rec({ action: 'pause' }), 2_000_000)).toBe(2_000_000);
  });

  it('giữ nguyên thì không ảnh hưởng tiền', () => {
    expect(mucAnhHuongVnd(rec({ action: 'keep' }), 1_000_000)).toBe(0);
  });
});

describe('phân cấp duyệt', () => {
  it('mức nhỏ do nhân viên duyệt', () => {
    expect(capDuyetCanThiet(500_000).vai_tro).toBe('nhan_vien_ads');
  });
  it('mức vừa lên trưởng nhóm', () => {
    expect(capDuyetCanThiet(3_000_000).vai_tro).toBe('truong_nhom');
  });
  it('mức lớn lên giám đốc', () => {
    expect(capDuyetCanThiet(50_000_000).vai_tro).toBe('giam_doc');
  });
  it('giám đốc không có trần', () => {
    expect(CAP_DUYET.at(-1)!.tranVnd).toBe(Infinity);
  });
});

describe('duocDuyet', () => {
  it('nhân viên duyệt được thay đổi nhỏ', () => {
    expect(duocDuyet(rec(), nv, 1_000_000).duoc).toBe(true);
  });

  it('vượt hạn mức thì chỉ ra cấp cần thiết', () => {
    const r = duocDuyet(rec({ action: 'pause' }), nv, 3_000_000);
    expect(r.duoc).toBe(false);
    expect(r.capCanThiet).toBe('truong_nhom');
  });

  it('KHÔNG được tự duyệt đề xuất mình tạo', () => {
    const r = duocDuyet(rec(), tn, 1_000_000, tn.userId);
    expect(r.duoc).toBe(false);
    expect(r.lyDo).toContain('tự duyệt');
  });

  it('vai trò lạ không duyệt được', () => {
    expect(duocDuyet(rec(), { userId: 'x', vai_tro: 'thuc_tap' }, 100_000).duoc).toBe(false);
  });

  it('đề xuất đã duyệt rồi thì không duyệt lại', () => {
    expect(duocDuyet(rec({ status: 'approved' }), gd, 1_000_000).duoc).toBe(false);
  });
});

describe('hết hạn — số liệu cũ thì không hành động', () => {
  it('đề xuất mới thì còn hạn', () => {
    expect(daHetHan(rec({ createdAt: gioTruoc(2) }), NOW)).toBe(false);
  });

  it('quá hạn hiệu lực thì hết', () => {
    expect(daHetHan(rec({ createdAt: gioTruoc(HAN_HIEU_LUC_GIO + 1) }), NOW)).toBe(true);
  });

  it('ngày hỏng coi như hết hạn, không đoán', () => {
    expect(daHetHan(rec({ createdAt: 'không-phải-ngày' }), NOW)).toBe(true);
  });

  it('duyệt đề xuất quá hạn thì nó chuyển sang expired chứ không approved', () => {
    const r = duyet(rec({ createdAt: gioTruoc(100) }), gd, 1_000_000, NOW);
    expect(r.status).toBe('expired');
  });
});

describe('duyệt và từ chối', () => {
  it('duyệt ghi lại người duyệt và thời điểm', () => {
    const r = duyet(rec(), tn, 1_000_000, NOW, 'ok tăng thử');
    expect(r.status).toBe('approved');
    expect(r.reviewedBy).toBe('u-tn');
    expect(r.note).toBe('ok tăng thử');
  });

  it('không đủ quyền thì ném lỗi', () => {
    expect(() => duyet(rec({ action: 'pause' }), nv, 10_000_000, NOW)).toThrow(ApprovalError);
  });

  it('từ chối cũng ghi lại người quyết định', () => {
    const r = tuChoi(rec(), tn, NOW, 'sản phẩm sắp hết hàng');
    expect(r.status).toBe('rejected');
    expect(r.reviewedBy).toBe('u-tn');
  });

  it('không từ chối được đề xuất đã duyệt', () => {
    expect(() => tuChoi(rec({ status: 'approved' }), tn, NOW)).toThrow(ApprovalError);
  });
});

describe('thực thi — chốt chặn cuối', () => {
  it('chỉ đề xuất ĐÃ DUYỆT mới thực thi được', () => {
    const daDuyet = duyet(rec(), tn, 1_000_000, NOW);
    expect(danhDauDaThucThi(daDuyet, NOW).status).toBe('executed');
  });

  it('đề xuất chờ duyệt KHÔNG đẩy thẳng lên kênh được', () => {
    // Chốt chặn ngăn một lỗi lập trình đẩy đề xuất chưa duyệt lên Meta.
    expect(() => danhDauDaThucThi(rec(), NOW)).toThrow(/đã duyệt mới thực thi/);
  });

  it('đề xuất bị từ chối cũng không thực thi được', () => {
    expect(() => danhDauDaThucThi(rec({ status: 'rejected' }), NOW)).toThrow(ApprovalError);
  });

  it('không thực thi hai lần', () => {
    expect(() => danhDauDaThucThi(rec({ status: 'executed' }), NOW)).toThrow(ApprovalError);
  });
});

describe('chuyenDuoc — máy trạng thái', () => {
  it('trạng thái cuối không quay lại được', () => {
    for (const s of ['rejected', 'executed', 'expired'] as const) {
      expect(chuyenDuoc(s, 'pending')).toBe(false);
      expect(chuyenDuoc(s, 'approved')).toBe(false);
    }
  });
});

describe('hangChoCua', () => {
  const nganSach = { 'meta:1': 500_000, 'meta:2': 8_000_000 };

  it('mỗi cấp chỉ thấy đề xuất trong hạn mức của mình', () => {
    const list = [
      rec({ id: 'nho', adId: 'meta:1', action: 'pause' }),
      rec({ id: 'lon', adId: 'meta:2', action: 'pause' }),
    ];
    expect(hangChoCua(list, nv, nganSach, NOW).map((r) => r.id)).toEqual(['nho']);
    expect(hangChoCua(list, gd, nganSach, NOW).map((r) => r.id).sort()).toEqual(['lon', 'nho']);
  });

  it('bỏ qua đề xuất đã hết hạn', () => {
    const list = [rec({ id: 'cu', adId: 'meta:1', createdAt: gioTruoc(100) })];
    expect(hangChoCua(list, gd, nganSach, NOW)).toHaveLength(0);
  });

  it('xếp đề xuất khẩn lên trước', () => {
    const list = [
      rec({ id: 'thap', adId: 'meta:1', priority: 10 }),
      rec({ id: 'cao', adId: 'meta:1', priority: 100 }),
    ];
    expect(hangChoCua(list, gd, nganSach, NOW)[0].id).toBe('cao');
  });
});

describe('thongKeHangCho', () => {
  it('tách đề xuất còn hạn khỏi đề xuất quá hạn', () => {
    const r = thongKeHangCho([
      rec({ createdAt: gioTruoc(1) }),
      rec({ createdAt: gioTruoc(100) }),
      rec({ status: 'executed' }),
    ], NOW);
    expect(r.cho_duyet).toBe(1);
    expect(r.het_han).toBe(1);
    expect(r.da_thuc_thi).toBe(1);
  });
});
