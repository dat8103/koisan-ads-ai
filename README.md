# KOISAN Ads AI — nhân nghiệp vụ quảng cáo đa kênh

Nền tảng hợp nhất số liệu quảng cáo từ **Meta, Google Ads, Shopee, TikTok và Pancake** về một schema duy nhất, đối soát với đơn hàng thật, chấm hiệu quả từng chiến dịch và đề xuất điều chỉnh ngân sách để người vận hành duyệt.

Repo này công khai **nhân nghiệp vụ** (`src/`): hợp nhất và đối soát số liệu, bộ luật tối ưu, quy tắc tool-use của AI agent, quy trình duyệt phân cấp.

### ▶ Chạy thử ngay, không cần cài gì

**[dat8103.github.io/koisan-ads-ai](https://dat8103.github.io/koisan-ads-ai/)** — demo tương tác chạy thẳng trong trình duyệt (kể cả điện thoại).

Siết ngưỡng chi phí và xem đề xuất đổi theo, chạy thử bốn lượt AI agent để thấy nó bị chặn khi bịa số, đổi vai trò đăng nhập để xem hàng chờ duyệt thay đổi.

```bash
npm install
npm run demo     # một buổi sáng vận hành quảng cáo, in ra terminal
npm test         # 105 test
npm run serve    # mở bản demo web ở localhost
```

---

## Bối cảnh

| | |
|---|---|
| **Khách hàng** | KOISAN — thương hiệu thời trang bán đa kênh |
| **Vai trò của tôi** | Backend & AI Integration |
| **Thời gian** | 2025 · 6 tháng |
| **Quy mô** | 5 kênh bán · PostgreSQL 16 với 21 Flyway migration |

**Bài toán.** Doanh nghiệp chạy quảng cáo trên năm kênh cùng lúc. Mỗi kênh có bảng điều khiển riêng, và mỗi bảng đều báo cáo rất đẹp về chính nó. Không ai trả lời được câu hỏi đơn giản nhất: *tháng này kênh nào thực sự mang tiền về?*

## Bốn bài toán được giải trong repo này

### 1. Hợp nhất số liệu — [`src/unify.ts`](src/unify.ts)

Phần tốn công nhất và ít được nói tới nhất. Mỗi kênh có API riêng, cấu trúc riêng, và — phần khó — **định nghĩa riêng cho những khái niệm nghe giống hệt nhau**:

- **"Ngày"** của Meta chốt theo múi giờ tài khoản quảng cáo, không phải múi giờ doanh nghiệp. Một ngày ở múi −7 và một ngày ở múi +7 lệch nhau 14 tiếng; không quy đổi thì số liệu thứ Hai của kênh này nằm lẫn vào Chủ nhật của kênh kia.
- **"Chuyển đổi"** của mỗi kênh đếm theo cửa sổ quy kết riêng, và cả năm kênh đều nhận công cho cùng một đơn hàng.
- **Tiền tệ** khác nhau, tỷ giá đổi theo ngày.

Cộng thẳng số liệu từ năm kênh cho ra một con số **luôn lớn hơn sự thật**, và ban giám đốc sẽ ra quyết định dựa trên nó.

Ba chi tiết cài đặt đáng nói:

**Lấy giữa trưa làm mốc quy đổi ngày**, không phải nửa đêm — nửa đêm thì một sai lệch vài giờ đẩy cả ngày sang ngày bên cạnh.

**Đồng bộ lại không được cộng dồn.** Kênh cập nhật số liệu muộn, hoặc người vận hành chạy lại để lấp lỗ hổng dữ liệu — chuyện xảy ra thường xuyên. Dòng sau **ghi đè** dòng trước cho cùng khoá `(quảng cáo, ngày)`, chứ không cộng vào; nếu không thì mỗi lần đồng bộ lại làm chi phí báo cáo tăng gấp đôi.

**Mã quảng cáo phải gắn tiền tố kênh.** Mã chỉ duy nhất trong phạm vi một kênh; hai kênh hoàn toàn có thể cùng dùng `12345`, và gộp nhầm hai quảng cáo khác nhau thành một là loại lỗi rất khó nhận ra từ báo cáo.

**Đối soát** là số liệu quan trọng nhất và cũng là lý do hệ thống tồn tại: đặt doanh thu kênh tự báo cạnh đơn hàng thật trong hệ thống bán hàng. Hệ số thổi phồng thường lớn hơn 1 vì nhiều kênh cùng nhận công cho một đơn — con số đó không phải để "bắt lỗi" kênh, nó là **hệ số hiệu chỉnh** để so sánh các kênh một cách công bằng.

Khi không có đơn thật để đối chiếu, hàm trả `null` chứ không mặc định 1 — mặc định 1 là một con số bịa trông như dữ liệu.

### 2. Bộ luật tối ưu — [`src/optimizer.ts`](src/optimizer.ts)

Năm luật, xét theo thứ tự cố định:

| Luật | Điều kiện | Đề xuất |
|---|---|---|
| R0 | Chưa đủ ngày hoặc chưa đủ chi | giữ nguyên |
| R1 | Chi nhiều, không có đơn nào | tắt |
| R2 | Chi phí vượt trần % doanh thu | tắt |
| R3 | Trên mục tiêu, chưa tới trần | giảm ngân sách |
| R4 | Dưới mục tiêu | tăng ngân sách |

**Luật R0 phải chạy trước mọi luật khác.** Kết luận từ một ngày chạy và hai trăm nghìn đồng là kết luận từ nhiễu, và tắt một quảng cáo tốt vì nó khởi đầu chậm là sai lầm đắt hơn nhiều so với việc để nó chạy thêm hai ngày.

**Tăng ngân sách theo bước 30%, không nhảy thẳng.** Thuật toán phân phối của các kênh học lại từ đầu khi ngân sách thay đổi lớn — tăng gấp ba một quảng cáo đang tốt thường làm nó tệ đi trong vài ngày sau đó, và đến lúc đó thì tiền đã tiêu.

**Ưu tiên đơn đã đối soát hơn số kênh báo.** Một quảng cáo Meta báo 40 đơn nhưng đối soát ra 0 đơn thật thì vẫn phải tắt.

**Vì sao bộ luật chứ không phải mô hình học máy.** Người duyệt phải *hiểu được* vì sao hệ thống bảo tắt một quảng cáo đang tiêu tiền. "Mô hình chấm 0,3 điểm" không phải câu trả lời chấp nhận được khi giám đốc marketing hỏi. Bộ luật cho ra câu giải thích bằng đúng ngôn ngữ mà người vận hành đang dùng, kèm các chỉ số cụ thể dẫn tới kết luận.

### 3. AI agent theo tool-use — [`src/agent.ts`](src/agent.ts)

Vấn đề với việc để mô hình tự viết kế hoạch truyền thông: nó sẽ viết ra một bản nghe rất thuyết phục dựa trên **con số nó tự nghĩ ra**. Không phải vì mô hình cố tình bịa, mà vì nó không có cách nào biết tuần trước kênh nào chạy tốt — nên nó điền vào chỗ trống bằng thứ nghe hợp lý.

**Cách sửa không phải là dặn "đừng bịa số".** Cách sửa là không cho mô hình có cơ hội bịa:

1. Cấp cho nó **công cụ tra cứu số liệu thật**.
2. **Bắt buộc** phải gọi và nhận kết quả thành công trước khi được đề xuất — gọi rồi lỗi thì cũng như chưa gọi, vì nó vẫn không có số liệu trong tay.
3. **Từ chối** mọi mục trong kế hoạch không dẫn được chỉ số **có thật trong kết quả tra cứu**.

Chỉ số dẫn nguồn ở dạng khoá `<kênh>.<chỉ số>` để việc kiểm tra là phép so khớp chuỗi chính xác, không phải đoán ý.

**Toàn bộ công cụ đều chỉ đọc.** Agent không có công cụ nào thay đổi trạng thái hệ thống — không tăng ngân sách, không tắt quảng cáo, không đăng bài. Đây là ranh giới cố ý: một mô hình có thể sai, và sai với công cụ chỉ đọc thì cho ra một đề xuất tồi mà người duyệt sẽ bác; sai với công cụ ghi thì tiền đã tiêu mất rồi. Có test quét tên công cụ để chặn việc ai đó thêm nhầm một công cụ ghi.

Dồn quá nhiều ngân sách vào một kênh là **cảnh báo**, không phải lỗi — đôi khi đó đúng là quyết định hợp lý, và người duyệt cần được biết để cân nhắc chứ không bị hệ thống quyết thay.

### 4. Quy trình duyệt — [`src/approval.ts`](src/approval.ts)

Nguyên tắc xuyên suốt: **AI và bộ luật chỉ đề xuất, con người quyết định.** Không có đường nào để hệ thống tự tăng ngân sách hay tự tắt quảng cáo.

Lý do không phải vì mô hình yếu. Lý do là **trách nhiệm**: khi một quyết định làm mất tiền, phải có người chịu trách nhiệm và giải thích được vì sao đã quyết như vậy. Một hệ thống tự tiêu tiền không cho ai câu trả lời đó.

Điều đó cũng định hình cách viết đề xuất: mỗi đề xuất kèm lý do bằng ngôn ngữ nghiệp vụ và các chỉ số cụ thể. Đề xuất mà người duyệt không hiểu thì họ chỉ có hai lựa chọn — bấm bừa hoặc bỏ qua — và cả hai đều làm hệ thống vô dụng.

**Phân cấp theo mức tiền ảnh hưởng mỗi ngày.** Bắt giám đốc duyệt từng thay đổi nhỏ thì hàng chờ tắc và người ta sẽ duyệt hàng loạt mà không đọc — tệ hơn là không có quy trình duyệt.

**Tắt quảng cáo cũng là một thay đổi tiền** và phải qua đúng cấp duyệt: tắt nhầm một quảng cáo đang tốt cũng tốn kém như tăng nhầm một quảng cáo đang tệ.

Đề xuất có **hạn hiệu lực 48 giờ**: số liệu dẫn tới kết luận đã cũ hai ngày, mà tình hình quảng cáo thay đổi theo giờ.

Chốt chặn cuối: chỉ đề xuất **đã duyệt** mới đẩy lên kênh được — ngăn một lỗi lập trình đẩy thẳng đề xuất chờ duyệt lên Meta.

## Hạ tầng hệ thống thật

| Lớp | Công nghệ |
|---|---|
| Backend | Java 21 · Spring Boot 3.4 · PostgreSQL 16 (21 Flyway migration) |
| Tích hợp | Meta Graph API · Google Ads · Shopee · TikTok · Pancake — mỗi kênh một sync service riêng |
| AI | Claude theo tool-use pattern · fal.ai cho sinh ảnh |
| Realtime | WebSocket — cộng tác nhiều người trên cùng một media plan |
| Báo cáo | Apache POI |

Có viết riêng lớp bảo mật `SessionCookieAuthFilter` + `Pbkdf2PasswordVerifier` để kiểm soát vòng đời cookie và phiên làm việc cross-domain.

**Mỗi kênh một sync service riêng** thay vì một service dùng chung: API của chúng khác nhau hoàn toàn về xác thực, phân trang, giới hạn tần suất và cách báo lỗi. Gộp chung sẽ thành một khối `if channel ==` khổng lồ, và một kênh đổi API là phải kiểm thử lại cả năm.

Chi tiết: [`docs/architecture.md`](docs/architecture.md) · [`docs/decisions.md`](docs/decisions.md)

## Phạm vi công khai

**Có trong repo:** hợp nhất và đối soát số liệu đa kênh, bộ luật tối ưu ngân sách, quy tắc tool-use và kiểm định đầu ra agent, quy trình duyệt phân cấp — kèm 105 test và demo.

**Không có trong repo:** mã Spring Boot, client API của bất kỳ kênh nào, khoá truy cập, prompt production, schema database.

Mọi số liệu trong `demo/seed.ts` là **bịa hoàn toàn**. Không có dữ liệu quảng cáo thật của bất kỳ doanh nghiệp nào.

## Giấy phép

[MIT](LICENSE) cho phần mã trong repo này.
