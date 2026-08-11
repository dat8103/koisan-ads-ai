/**
 * AI agent theo tool-use pattern.
 *
 * Vấn đề với việc để mô hình tự viết kế hoạch truyền thông: nó sẽ viết ra một
 * bản nghe rất thuyết phục dựa trên **con số nó tự nghĩ ra**. Không phải vì mô
 * hình cố tình bịa, mà vì nó không có cách nào biết tuần trước kênh nào chạy
 * tốt — nên nó điền vào chỗ trống bằng thứ nghe hợp lý.
 *
 * Cách sửa không phải là dặn "đừng bịa số". Cách sửa là **không cho mô hình có
 * cơ hội bịa**: cấp cho nó công cụ tra cứu số liệu thật, và **từ chối** mọi đề
 * xuất không dẫn được nguồn số liệu đã tra.
 *
 * Module này giữ phần quy tắc của cơ chế đó: định nghĩa công cụ, kiểm tra agent
 * đã tra cứu trước khi kết luận, và kiểm định đầu ra có cấu trúc.
 */

import type { Channel, MediaPlanItem, ToolCall, ToolName, ToolResult } from './types.js';

export class AgentError extends Error {}

/** Mô tả công cụ để đưa vào định nghĩa tool cho mô hình. */
export interface ToolSpec {
  name: ToolName;
  description: string;
  requiredArgs: string[];
}

/**
 * Bộ công cụ agent được dùng.
 *
 * Toàn bộ là **chỉ đọc**. Agent không có công cụ nào thay đổi trạng thái hệ
 * thống — không tăng ngân sách, không tắt quảng cáo, không đăng bài. Đề xuất đi
 * qua quy trình duyệt của con người (xem `approval.ts`).
 *
 * Đây là ranh giới cố ý: một mô hình có thể sai, và sai với công cụ chỉ đọc thì
 * cho ra một đề xuất tồi mà người duyệt sẽ bác. Sai với công cụ ghi thì tiền đã
 * tiêu mất rồi.
 */
export const CONG_CU: ToolSpec[] = [
  {
    name: 'get_ad_performance',
    description: 'Số liệu hiệu quả của các quảng cáo trong một khoảng ngày: chi phí, doanh thu, đơn hàng, CTR.',
    requiredArgs: ['from', 'to'],
  },
  {
    name: 'get_channel_summary',
    description: 'Tổng hợp theo kênh: chi phí, doanh thu, ROAS, CPA — đã hợp nhất về VND và múi giờ doanh nghiệp.',
    requiredArgs: ['from', 'to'],
  },
  {
    name: 'get_product_stock',
    description: 'Tồn kho theo mã hàng. Cần trước khi đề xuất đẩy ngân sách cho một sản phẩm.',
    requiredArgs: ['skus'],
  },
  {
    name: 'get_brand_dna',
    description: 'Tài liệu định vị thương hiệu: tông giọng, đối tượng, những điều không được nói.',
    requiredArgs: [],
  },
];

/** Công cụ bắt buộc phải gọi trước khi được phép đề xuất kế hoạch. */
export const CONG_CU_BAT_BUOC: ToolName[] = ['get_channel_summary', 'get_ad_performance'];

export function kiemDinhLoiGoi(call: ToolCall): { hopLe: boolean; loi?: string } {
  const spec = CONG_CU.find((t) => t.name === call.tool);
  if (!spec) return { hopLe: false, loi: `Công cụ không tồn tại: ${call.tool}` };

  const thieu = spec.requiredArgs.filter((a) => call.args[a] === undefined || call.args[a] === '');
  if (thieu.length) return { hopLe: false, loi: `Thiếu tham số: ${thieu.join(', ')}` };

  return { hopLe: true };
}

/**
 * Kiểm tra agent đã tra cứu đủ trước khi kết luận.
 *
 * Đây là chốt chặn chính chống nội dung suy đoán. Mô hình phải gọi công cụ và
 * **nhận kết quả thành công** — gọi rồi lỗi thì cũng như chưa gọi, vì nó vẫn
 * không có số liệu trong tay.
 */
export function daTraCuuDu(results: ToolResult[]): { du: boolean; thieu: ToolName[] } {
  const thanhCong = new Set(results.filter((r) => r.ok).map((r) => r.tool));
  const thieu = CONG_CU_BAT_BUOC.filter((t) => !thanhCong.has(t));
  return { du: thieu.length === 0, thieu };
}

// ─── Kiểm định kế hoạch truyền thông ──────────────────────────────────────

export interface KetQuaKiemDinh {
  hopLe: boolean;
  loi: string[];
  canhBao: string[];
}

/** Dung sai khi cộng tỷ trọng — tránh bắt lỗi sai số dấu phẩy động. */
const DUNG_SAI = 1e-6;

/**
 * Kiểm định bản kế hoạch mô hình trả về.
 *
 * Ba nhóm ràng buộc, và nhóm thứ ba là nhóm quan trọng nhất:
 *
 *   1. **Cấu trúc** — tỷ trọng cộng lại bằng 1, không âm, không trùng kênh.
 *   2. **Nội dung** — mỗi mục phải có lý do.
 *   3. **Dẫn nguồn** — mỗi mục phải trích ít nhất một chỉ số **có thật trong
 *      kết quả tra cứu**. Một mục không dẫn được nguồn là một mục mô hình tự
 *      nghĩ ra, và nó phải bị chặn ngay tại đây chứ không phải để người duyệt
 *      phát hiện.
 */
export function kiemDinhKeHoach(
  plan: MediaPlanItem[],
  chiSoCoThat: string[]
): KetQuaKiemDinh {
  const loi: string[] = [];
  const canhBao: string[] = [];

  if (!plan.length) {
    return { hopLe: false, loi: ['Kế hoạch rỗng.'], canhBao };
  }

  const tong = plan.reduce((s, p) => s + p.budgetShare, 0);
  if (Math.abs(tong - 1) > DUNG_SAI) {
    loi.push(`Tổng tỷ trọng ngân sách là ${Math.round(tong * 1000) / 1000}, phải bằng 1.`);
  }

  const kenh = plan.map((p) => p.channel);
  if (new Set(kenh).size !== kenh.length) loi.push('Có kênh xuất hiện nhiều lần.');

  const coThat = new Set(chiSoCoThat);

  for (const p of plan) {
    if (p.budgetShare < 0) loi.push(`Kênh ${p.channel} có tỷ trọng âm.`);
    if (!p.rationale?.trim()) loi.push(`Kênh ${p.channel} không có lý do.`);

    if (!p.citedMetrics?.length) {
      loi.push(`Kênh ${p.channel} không dẫn nguồn số liệu nào — đề xuất suy đoán, không chấp nhận.`);
      continue;
    }
    const bia = p.citedMetrics.filter((m) => !coThat.has(m));
    if (bia.length) {
      loi.push(`Kênh ${p.channel} dẫn chỉ số không có trong dữ liệu đã tra: ${bia.join(', ')}.`);
    }
    // Dồn quá nhiều vào một kênh là rủi ro tập trung, nhưng không phải lỗi —
    // đôi khi đó đúng là quyết định hợp lý. Cảnh báo để người duyệt cân nhắc.
    if (p.budgetShare > 0.7) {
      canhBao.push(`Kênh ${p.channel} chiếm ${Math.round(p.budgetShare * 100)}% ngân sách — rủi ro tập trung.`);
    }
  }

  return { hopLe: loi.length === 0, loi, canhBao };
}

/**
 * Rút danh sách chỉ số có thật từ kết quả tra cứu.
 *
 * Dạng khoá `<kênh>.<chỉ số>` để mô hình trích dẫn được cụ thể, và để việc kiểm
 * tra là phép so khớp chuỗi chính xác chứ không phải đoán ý.
 */
export function chiSoCoThatTu(results: ToolResult[]): string[] {
  const out = new Set<string>();
  for (const r of results) {
    if (!r.ok || !Array.isArray(r.data)) continue;
    for (const row of r.data as Array<Record<string, unknown>>) {
      const ch = row.channel;
      if (typeof ch !== 'string') continue;
      for (const k of Object.keys(row)) {
        if (k !== 'channel' && row[k] !== null && row[k] !== undefined) out.add(`${ch}.${k}`);
      }
    }
  }
  return [...out].sort();
}

/**
 * Toàn bộ vòng đời một lượt agent, ở dạng thuần.
 *
 * `chayCongCu` được tiêm từ ngoài — nhờ đó test được toàn bộ luồng mà không cần
 * cơ sở dữ liệu, và phần logic không phụ thuộc vào việc số liệu đến từ đâu.
 */
export interface KetQuaAgent {
  keHoach: MediaPlanItem[];
  daTraCuu: ToolName[];
  kiemDinh: KetQuaKiemDinh;
  /** Đề xuất được chấp nhận chưa — chỉ khi tra đủ VÀ kiểm định sạch. */
  chapNhan: boolean;
}

export async function chayAgent(
  calls: ToolCall[],
  chayCongCu: (call: ToolCall) => Promise<ToolResult>,
  sinhKeHoach: (results: ToolResult[]) => Promise<MediaPlanItem[]>
): Promise<KetQuaAgent> {
  const results: ToolResult[] = [];

  for (const c of calls) {
    const kd = kiemDinhLoiGoi(c);
    if (!kd.hopLe) {
      results.push({ tool: c.tool, ok: false, error: kd.loi });
      continue;
    }
    results.push(await chayCongCu(c));
  }

  const { du, thieu } = daTraCuuDu(results);
  if (!du) {
    return {
      keHoach: [],
      daTraCuu: results.filter((r) => r.ok).map((r) => r.tool),
      kiemDinh: {
        hopLe: false,
        loi: [`Chưa tra cứu đủ dữ liệu trước khi đề xuất. Còn thiếu: ${thieu.join(', ')}.`],
        canhBao: [],
      },
      chapNhan: false,
    };
  }

  const keHoach = await sinhKeHoach(results);
  const kiemDinh = kiemDinhKeHoach(keHoach, chiSoCoThatTu(results));

  return {
    keHoach,
    daTraCuu: results.filter((r) => r.ok).map((r) => r.tool),
    kiemDinh,
    chapNhan: kiemDinh.hopLe,
  };
}

/** Phân bổ ngân sách thực tế từ tỷ trọng, làm tròn về đơn vị nghìn đồng. */
export function phanBoNganSach(plan: MediaPlanItem[], tongVnd: number): Array<{ channel: Channel; vnd: number }> {
  const raw = plan.map((p) => ({ channel: p.channel, vnd: Math.round((p.budgetShare * tongVnd) / 1000) * 1000 }));
  // Dồn phần lệch do làm tròn vào kênh lớn nhất, để tổng khớp đúng con số duyệt.
  const lech = tongVnd - raw.reduce((s, r) => s + r.vnd, 0);
  if (lech !== 0 && raw.length) {
    const i = raw.reduce((best, r, idx, arr) => (r.vnd > arr[best].vnd ? idx : best), 0);
    raw[i] = { ...raw[i], vnd: raw[i].vnd + lech };
  }
  return raw;
}
