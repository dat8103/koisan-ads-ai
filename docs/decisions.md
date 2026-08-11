# Nhật ký quyết định

---

## QĐ-01 · Hệ thống chỉ đề xuất, không tự thực thi

**Đã cân nhắc.** Cho tự động thực thi những đề xuất "an toàn" — ví dụ tắt quảng cáo không có đơn nào sau 7 ngày.

**Quyết định.** Mọi đề xuất đều qua người duyệt, không có ngoại lệ.

**Vì sao.** Không phải vì bộ luật yếu, mà vì **trách nhiệm**. Khi một quyết định làm mất tiền, phải có người giải thích được vì sao đã quyết như vậy. Một hệ thống tự tiêu tiền không cho ai câu trả lời đó.

Ngoài ra "không thể sai" chỉ đúng cho tới lần đầu tiên nó sai — và một quảng cáo bị tắt nhầm trong đợt cao điểm thì không lấy lại được doanh số của ngày hôm đó.

**Hệ quả lên thiết kế.** Đề xuất phải viết cho **người đọc**: lý do bằng ngôn ngữ nghiệp vụ, kèm các chỉ số cụ thể. Đề xuất mà người duyệt không hiểu thì họ chỉ có hai lựa chọn — bấm bừa hoặc bỏ qua — và cả hai đều làm hệ thống vô dụng.

---

## QĐ-02 · Bộ luật, không phải mô hình học máy

**Đã cân nhắc.** Huấn luyện mô hình chấm điểm quảng cáo từ dữ liệu lịch sử.

**Quyết định.** Bộ luật viết tay với ngưỡng cấu hình được.

**Vì sao.** Người duyệt phải hiểu được vì sao hệ thống bảo tắt một quảng cáo đang tiêu tiền. "Mô hình chấm 0,3 điểm" không phải câu trả lời chấp nhận được khi giám đốc marketing hỏi — và nếu người duyệt không tin thì họ sẽ bỏ qua toàn bộ hệ thống.

Thêm nữa: dữ liệu lịch sử của một doanh nghiệp không đủ nhiều để huấn luyện, và ngành thời trang đổi bộ sưu tập theo mùa nên dữ liệu cũ nhanh hết giá trị.

**Sẽ chọn khác nếu:** quy mô lên hàng nghìn quảng cáo và con người không còn đọc hết được — lúc đó tính giải thích được phải tìm bằng cách khác.

---

## QĐ-03 · Luật "chưa đủ dữ liệu" chạy trước mọi luật khác

**Quyết định.** Quảng cáo chưa chạy đủ số ngày hoặc chưa chi đủ mức tối thiểu thì luôn trả về "giữ nguyên", bất kể số liệu tệ tới đâu.

**Vì sao.** Kết luận từ một ngày chạy và hai trăm nghìn đồng là kết luận từ nhiễu. Quảng cáo mới cần thời gian để thuật toán phân phối của kênh học đối tượng; ngày đầu tiên gần như luôn tệ.

Tắt một quảng cáo tốt vì nó khởi đầu chậm là sai lầm đắt hơn nhiều so với việc để nó chạy thêm hai ngày.

---

## QĐ-04 · Tăng ngân sách theo bước 30%, không nhảy thẳng

**Bối cảnh.** Một quảng cáo đang rất hiệu quả — về lý thuyết nên tăng ngân sách mạnh.

**Quyết định.** Mỗi lần tăng tối đa 30%.

**Vì sao.** Thuật toán phân phối của các kênh học lại từ đầu khi ngân sách thay đổi lớn. Tăng gấp ba một quảng cáo đang tốt thường làm nó tệ đi trong vài ngày sau đó — và đến lúc đó thì tiền đã tiêu.

Đây là kiến thức vận hành, không suy ra được từ dữ liệu trong hệ thống. Nó phải nằm trong mã dưới dạng một hằng số có chú giải, nếu không người sau sẽ "tối ưu" nó đi.

---

## QĐ-05 · Ưu tiên đơn đã đối soát hơn số kênh báo

**Quyết định.** Khi có số đơn đã đối soát với hệ thống bán hàng thì dùng nó; không có mới lấy số kênh báo.

**Vì sao.** Một quảng cáo Meta báo 40 đơn nhưng đối soát ra 0 đơn thật thì vẫn phải tắt. Tin số kênh báo nghĩa là để một quảng cáo lỗ tiếp tục chạy vì nó khai báo đẹp.

---

## QĐ-06 · Không có tỷ giá thì báo lỗi, không mặc định 1

**Quyết định.** Gặp tiền tệ chưa có tỷ giá thì ném lỗi.

**Vì sao.** Mặc định 1 sẽ biến 100 EUR thành 100đ, và con số đó chìm vào báo cáo mà không ai nhận ra. Một lỗi ồn ào lúc đồng bộ thì sửa trong 5 phút; một con số sai trong báo cáo tháng thì không ai tìm ra.

Cùng nguyên tắc: hệ số thổi phồng trả `null` khi không có đơn thật, chứ không trả 1.

---

## QĐ-07 · Đồng bộ lại ghi đè, không cộng dồn

**Bối cảnh.** Kênh cập nhật số liệu muộn; người vận hành chạy lại để lấp lỗ hổng dữ liệu. Đồng bộ lại một khoảng ngày là chuyện thường xuyên.

**Quyết định.** Khoá `(quảng cáo, ngày)`, dòng sau ghi đè dòng trước.

**Vì sao.** Cộng dồn thì mỗi lần đồng bộ lại làm chi phí báo cáo tăng gấp đôi — và không ai nhận ra ngay, vì con số vẫn "trông hợp lý".

**Tính chất bắt buộc.** Đồng bộ lại phải cho kết quả giống hệt lần đầu. Có test cho điều này.

---

## QĐ-08 · Mã quảng cáo gắn tiền tố kênh

**Quyết định.** Định danh sau hợp nhất là `<kênh>:<mã gốc>`.

**Vì sao.** Mã quảng cáo chỉ duy nhất trong phạm vi một kênh. Hai kênh hoàn toàn có thể cùng dùng `12345`, và gộp nhầm hai quảng cáo khác nhau thành một là loại lỗi rất khó nhận ra từ báo cáo — số liệu vẫn có, chỉ là sai.

---

## QĐ-09 · Quy đổi ngày lấy mốc giữa trưa

**Bối cảnh.** Kênh báo cáo theo múi giờ của nó; cần quy về múi giờ doanh nghiệp.

**Đã cân nhắc.** Lấy nửa đêm của ngày báo cáo làm mốc.

**Quyết định.** Lấy giữa trưa.

**Vì sao.** Với mốc nửa đêm, một lệch múi giờ vài tiếng đủ đẩy cả ngày sang ngày bên cạnh. Giữa trưa cho biên an toàn 12 tiếng mỗi phía, nên chỉ những kênh lệch múi giờ thật sự lớn mới đổi ngày — và đó đúng là trường hợp phải đổi.

---

## QĐ-10 · Agent chỉ có công cụ đọc

**Quyết định.** Bộ công cụ của agent không có bất kỳ công cụ nào thay đổi trạng thái hệ thống.

**Vì sao.** Một mô hình có thể sai. Sai với công cụ chỉ đọc thì cho ra một đề xuất tồi mà người duyệt sẽ bác; sai với công cụ ghi thì tiền đã tiêu mất rồi.

**Bảo vệ.** Có test quét tên mọi công cụ, chặn các động từ mang nghĩa ghi (`update`, `create`, `delete`, `pause`, `post`…). Nó tồn tại vì thêm một công cụ tiện tay là việc rất dễ làm khi đang vội, và hậu quả thì không lộ ra ngay.

---

## QĐ-11 · Bắt buộc tra cứu trước khi đề xuất

**Bối cảnh.** Mô hình sẽ viết ra kế hoạch nghe rất thuyết phục dựa trên con số nó tự nghĩ ra.

**Đã cân nhắc.** Thêm câu "chỉ dùng số liệu thật, đừng bịa" vào prompt hệ thống.

**Quyết định.** Chặn ở tầng mã: chưa gọi đủ công cụ bắt buộc **và nhận kết quả thành công** thì không chạy tới bước sinh kế hoạch.

**Vì sao.** Dặn dò trong prompt là một gợi ý, không phải một ràng buộc — mô hình tuân thủ phần lớn thời gian, và "phần lớn" không đủ khi đầu ra dùng để phân bổ ngân sách hàng trăm triệu.

**Chi tiết.** Gọi công cụ rồi lỗi cũng tính là chưa gọi: mô hình vẫn không có số liệu trong tay, nên vẫn sẽ điền vào chỗ trống.

---

## QĐ-12 · Từ chối đề xuất không dẫn được nguồn

**Quyết định.** Mỗi mục trong kế hoạch phải trích ít nhất một chỉ số **có thật trong kết quả tra cứu**. Trích chỉ số không tồn tại thì cả kế hoạch bị chặn.

**Vì sao.** Đây là chốt chặn bắt được trường hợp mô hình đã tra cứu nhưng vẫn bịa — nó tra `roas` rồi viện dẫn `conversion_rate_tuan_truoc`, một chỉ số nghe rất hợp lý mà không ai đo. Người duyệt sẽ không phát hiện ra; chỉ phép so khớp chuỗi mới phát hiện được.

**Chi tiết.** Chỉ số ở dạng khoá `<kênh>.<chỉ số>` để việc kiểm tra là so khớp chính xác chứ không phải đoán ý. Giá trị `null` không được đưa vào danh sách chỉ số có thật — chỉ số không tính được thì không dẫn được.

---

## QĐ-13 · Tập trung ngân sách là cảnh báo, không phải lỗi

**Bối cảnh.** Agent đề xuất dồn 90% ngân sách vào một kênh.

**Quyết định.** Cho qua nhưng gắn cảnh báo.

**Vì sao.** Đôi khi đó đúng là quyết định hợp lý — một kênh vượt trội hẳn thì dồn vào là đúng. Người duyệt cần được biết để cân nhắc, chứ không bị hệ thống quyết thay bằng một quy tắc cứng.

Ranh giới giữa "lỗi" và "cảnh báo" ở đây là: lỗi = chắc chắn sai (bịa số, tỷ trọng không cộng thành 1); cảnh báo = có thể đúng nhưng cần người nhìn.

---

## QĐ-14 · Tắt quảng cáo cũng phải qua đúng cấp duyệt

**Đã cân nhắc.** Coi `pause` là hành động an toàn, cho duyệt ở cấp thấp nhất — dù sao nó cũng chỉ dừng chi tiền.

**Quyết định.** Mức ảnh hưởng của `pause` là **toàn bộ ngân sách ngày**, và nó xác định cấp duyệt như mọi hành động khác.

**Vì sao.** Tắt nhầm một quảng cáo đang tốt cũng tốn kém như tăng nhầm một quảng cáo đang tệ — chỉ là chi phí ở dạng doanh thu mất đi thay vì tiền chi ra, nên khó thấy hơn.

---

## QĐ-15 · Đề xuất hết hiệu lực sau 48 giờ

**Quyết định.** Đề xuất quá hạn thì chuyển `expired`, không duyệt được nữa.

**Vì sao.** Số liệu dẫn tới kết luận đã cũ hai ngày, mà tình hình quảng cáo thay đổi theo giờ. Duyệt một đề xuất cũ nghĩa là hành động dựa trên một bức tranh không còn đúng.

**Chi tiết.** Ngày tạo hỏng cũng coi như hết hạn — không đoán, vì đoán sai ở đây nghĩa là cho phép một hành động dựa trên dữ liệu không xác định.

---

## QĐ-16 · Người tạo đề xuất không được tự duyệt

**Quyết định.** Nguyên tắc bốn mắt, áp cho mọi đường vào.

**Vì sao.** Trong hệ thống này phần lớn đề xuất do máy sinh nên tình huống này hiếm. Nhưng người vận hành cũng tạo đề xuất tay được, và một nguyên tắc kiểm soát chỉ có giá trị khi nó không có lỗ hổng — kể cả lỗ hổng ở đường ít dùng.
