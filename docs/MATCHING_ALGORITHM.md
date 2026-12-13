# Thuật toán matching V3.3

## Đầu vào

Mỗi yêu cầu có skill ID, cấp tối thiểu `r` từ 1–5, trọng số nguyên dương `w` từ 1–100 và loại bắt buộc hoặc ưu tiên. Cấp `a` lấy từ `employee_skills`. Khi chưa xác nhận, API hiển thị cấp null và phép tính dùng 0. Đề xuất đang chờ, chứng chỉ, tự đánh giá và lịch sử dự án không xác nhận kỹ năng.

| Chỉ số | Công thức |
| --- | --- |
| Điểm Staffing hiện hành | `100 × số yêu cầu đạt / số yêu cầu` |
| Weighted coverage | `100 × Σ(w nếu a ≥ r) / Σ(w)` |
| Weighted attainment | `100 × Σ(w × min(a/r,1)) / Σ(w)` |
| Skill deficit | `max(r − a, 0)` trên từng kỹ năng |
| Mandatory gaps | Các yêu cầu bắt buộc có deficit dương |

Định dạng điểm hiển thị làm tròn hai chữ số thập phân. SQL xếp theo tử số nguyên vì mọi ứng viên cùng vai trò có chung mẫu số. Attainment dùng đơn vị 60, chia hết cho mọi cấp tối thiểu 1–5. Vai trò rỗng trả null cho ba tỷ lệ.

### Ví dụ tính tay

Java yêu cầu cấp 4, trọng số 3, bắt buộc. Spring yêu cầu cấp 3, trọng số 1, ưu tiên. Employee có Java 4 và Spring 2.

- Điểm Staffing là `1/2 × 100 = 50%`.
- Weighted coverage là `3/4 × 100 = 75%`.
- Weighted attainment là `(3 + 2/3)/4 × 100 = 91,67%` khi hiển thị.
- Thiếu Spring một cấp. Java đạt yêu cầu bắt buộc. Nếu Spring chưa có cấp chính thức, phần đó đóng góp 0 và hiển thị “Chưa xác nhận”.

## Xếp hạng

1. Có điều kiện phân công về trạng thái vai trò, suất và trùng người. Khi đủ ngày và tỷ lệ, kiểm tra thêm đỉnh workload.
2. Đạt toàn bộ kỹ năng bắt buộc.
3. Weighted coverage giảm dần.
4. Weighted attainment giảm dần.
5. Số phân công liên quan đã hoàn thành giảm dần.
6. Employee ID tăng dần để ổn định kết quả qua các trang.

Scope và filter chạy trước rank/count/phân trang. Không lấy tổng hợp nhiều yếu tố thành một điểm duy nhất. Skill gap, kinh nghiệm và workload mang ý nghĩa riêng. Khi thiếu cửa sổ, API trả `NOT_EVALUATED` cho người có điều kiện cấu trúc phù hợp.

## Workload và kinh nghiệm

Ngày bắt đầu và kết thúc tính cả hai đầu. Phân công ACTIVE giao nhau được cắt theo cửa sổ, cộng allocation ở ngày đầu và trừ vào ngày sau ngày cuối. Đỉnh là mức cộng dồn cao nhất. Dung lượng còn lại là `max(100 − peak, 0)`. Hai mốc trùng ngày được cộng trước khi tính đỉnh. Request chỉ lọc availability khi cung cấp đủ ba đầu vào. Transaction ghi sử dụng Workload hiện hành và kiểm tra lại trên account đã khóa giao dịch.

Kinh nghiệm dùng assignment hoàn thành cùng role ID hoặc cùng Position Framework ID đã lưu trong snapshot phân công trước đó. Nguồn Staffing và tự khai được hiển thị riêng. Thiếu mapping hoặc không có snapshot chỉ cho phép hiển thị thông tin nguồn. Tên dự án, thuộc tính cá nhân và kỹ năng tự khai không làm thay đổi xếp hạng.

## Quyết định và giới hạn

Thiếu kỹ năng bắt buộc là cảnh báo và cần lý do khi HR dùng ngoại lệ. Logic lý do cũ với mọi yêu cầu chưa đạt vẫn được giữ. Ngoại lệ không cho bỏ qua quyền, tài khoản, trùng người, suất, trạng thái tuyển và workload. Matching không tự phân công, phát thông báo do tính lại, xác nhận skill hoặc ghi danh.

Công thức `weighted-v1` dùng cho Staffing V3.3. FR-13 tiếp tục dùng số yêu cầu đạt chia tổng số yêu cầu, ngưỡng 70% trước làm tròn. Đỉnh workload chỉ phản ánh dữ liệu phân công nội bộ.
