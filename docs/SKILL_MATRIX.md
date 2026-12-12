# Skill Matrix V3.1

Skill Matrix quan sát năng lực do HR xác nhận, độ bao phủ theo ngưỡng, phụ thuộc vào một người và nhu cầu phát triển theo vị trí. Đây là phần mở rộng V3 liên quan đến FR-04 (cấp độ), FR-10/UC-08 (Skill Gap) và FR-15/UC-12 (tổng hợp năng lực). Tiêu chí của SRS đầy đủ và Mini SRS tiếp tục áp dụng cho chức năng gốc, kể cả ngưỡng gợi ý 70% của FR-13.

## Quyền và tình huống sử dụng

| Vai trò | Nghiệp vụ |
| --- | --- |
| ADMIN | Xem KPI và số liệu tổng hợp doanh nghiệp, lọc theo phòng ban, vị trí và kỹ năng. CSV tổng hợp. |
| HR | Xem ma trận toàn doanh nghiệp, mở hồ sơ theo quyền hiện tại, đánh giá đáp ứng vị trí và nhu cầu đào tạo, xuất chi tiết theo bộ lọc. |
| MANAGER | Dùng cùng ma trận trong phân công hiện hành, drill-down và CSV trong cùng phạm vi. |
| EMPLOYEE | Xem cấp chính thức của mình, chọn vị trí hoạt động, xem yêu cầu và khoảng thiếu trong Skill Gap và chuyển sang Roadmap. |

JWT dùng bộ xác thực tài khoản hiện hành. Repository xác nhận lại tài khoản hoạt động và vai trò theo subject. View `manager_employee_scope` áp dụng trước mọi phép tổng hợp. View kiểm tra Manager và Employee đang hoạt động, vai trò hiện tại và điều kiện cùng phòng ban. Hồ sơ chi tiết tiếp tục qua endpoint HR hoặc Manager hiện hành. Các request đọc được tính theo snapshot MySQL của request. Request sau đọc lại phạm vi và dữ liệu chính thức.

## Luồng và tính toán

1. `MatrixController` xác thực vai trò và tham số. `MatrixService` mở giao dịch đọc `REPEATABLE_READ`.
2. `MatrixRepository` tạo tập Employee đang hoạt động theo quyền, phòng ban, vị trí, tên và drill-down. Tập kỹ năng chọn từ danh mục đang hoạt động theo loại, tên, mã hoặc ID.
3. Query tập hợp đếm số cấp xác nhận và số cấp đạt của từng kỹ năng. Các cặp chi tiết chỉ được lấy cho trang hiện tại hoặc CSV có giới hạn. Mỗi ô chỉ đọc từ `employee_skills`. Đề xuất, bằng chứng và tiến độ học tập nằm ngoài nguồn cấp chính thức.
4. `MatrixCalculation` tính tỷ lệ, số dưới ngưỡng, số chưa xác nhận và cảnh báo. `MatrixCsv` mã hóa kết quả theo hình thức tương ứng với quyền. Angular nhận dữ liệu qua API service, dùng component bảng riêng và lưu bộ lọc, phân trang trong URL.

Bao phủ kỹ năng = số Employee đạt hoặc vượt ngưỡng / số Employee hợp lệ × 100. Ví dụ 12 người đạt trong 20 người cho 60%. Bao phủ chung = tổng cặp Employee–Skill đạt / (số Employee hợp lệ × số kỹ năng được lọc) × 100. Tỷ lệ hiển thị đến hai chữ số thập phân. Chưa xác nhận là ô trống trong CSV và khóa vắng trong map cấp chính thức. Số chưa xác nhận bằng headcount trừ số có cấp chính thức, dù dưới hay trên ngưỡng. Thiếu bản ghi thể hiện tình trạng xác nhận của hồ sơ. Mẫu số 0 trả `null`.

Cảnh báo chỉ áp dụng khi người dùng lọc tên hoặc mã kỹ năng, chọn loại hoặc chọn ID. Với headcount dương, 0 người đạt nghĩa là chưa có ai được xác nhận đáp ứng ngưỡng, 1 người đạt nghĩa là phụ thuộc một người. Từ 2 người đạt thuộc nhóm còn lại. Phạm vi 0 người tắt cảnh báo. Danh sách kỹ năng thiếu hụt xếp từ ít người đạt, giữ thứ tự tên và ID khi bằng nhau. Phân trang cột chỉ giới hạn phần hiển thị. KPI và danh sách thiếu hụt dùng mọi cột đã lọc.

Đáp ứng theo vị trí dùng các yêu cầu trong `position_skill_requirements` của vị trí hiện tại đang hoạt động. Mỗi cặp Employee–yêu cầu đạt khi cấp chính thức lớn hơn hoặc bằng cấp yêu cầu. Mẫu số vị trí là tổng yêu cầu trên mỗi Employee hoặc tổng cặp yêu cầu trên phạm vi phân tích. Employee thiếu vị trí, vị trí ngừng hoạt động hoặc thiếu khung năng lực được loại khỏi mẫu số. Khoảng thiếu là phần dương của cấp yêu cầu trừ cấp chính thức. Chỉ số này dùng khung vị trí đầy đủ của các Employee đã lọc. Bộ lọc cột và ngưỡng phân tích chung áp dụng cho chỉ số bao phủ kỹ năng. Danh mục `skill_courses` gợi ý khóa đang hoạt động khớp kỹ năng và cấp yêu cầu. Top 10 phòng ban, kỹ năng và khóa học làm nổi bật nhu cầu theo vị trí.

## API, giao diện và giới hạn

Xem [API](API_DOCUMENTATION.md#skill-matrix-v31). HR, Manager và ADMIN mở `/skill-matrix`. EMPLOYEE có thể dùng `/positions?view=matrix` hoặc nút chuyển chế độ trong Skill Gap. Phần cá nhân dùng kết quả `PositionService`, `/api/my/skills` và chú giải taxonomy hiện hành. Hồ sơ HR/Manager, HR Training, Manager Development và Career Roadmap dùng các route hiện có.

Trang Employee mặc định 25, tối đa 100. Chế độ chi tiết vị trí tối đa 25 Employee với khung vị trí tối đa 200 yêu cầu theo hợp đồng quản trị. Giới hạn cột 30 mỗi trang, tối đa 500 kỹ năng trong phân tích. Tên và ID là thứ tự ổn định. Kế hoạch truy vấn và số đo xem [Test Report](TEST_REPORT.md). Dùng dữ liệu sẵn có và index hiện hành trong migration 01–23.

CSV có BOM UTF-8, header tiếng Việt, ngắt dòng CRLF và escape trường có dấu phẩy, dấu ngoặc kép hoặc xuống dòng. Trường bắt đầu bằng ký tự điều khiển hoặc tiền tố công thức được thêm dấu nháy đơn. HR và Manager xuất dạng một hàng mỗi Employee, một cột mỗi kỹ năng. ADMIN xuất một hàng mỗi kỹ năng và kèm mẫu số, ngưỡng, số đạt và số chưa xác nhận. Vượt giới hạn trả thông báo để thu hẹp phạm vi. Response đặt `Cache-Control: no-store`.

## Điểm tích hợp

Project Staffing V3.2 có thể dùng cùng tập ứng viên còn hiệu lực và truy xuất cấp chính thức theo lô, sau đó kết hợp với lịch sử dự án và tín hiệu khả dụng của module mới. Talent Analytics V3.5 có thể dùng các tử số và mẫu số hiện hành làm chỉ số đọc và xác định riêng quy tắc lưu snapshot khi có yêu cầu.


V3.2.1 bổ sung gợi ý phòng ban và vị trí từ `GET /api/skill-matrix/filter-options` theo phạm vi đang có. KPI rủi ro trình bày trạng thái dài bằng cỡ chữ nội dung.
