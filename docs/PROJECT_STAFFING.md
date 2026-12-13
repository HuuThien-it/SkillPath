# SkillPath V3.2 Project Staffing

Project Staffing dùng khung kỹ năng để lập nhu cầu cho dự án nội bộ, so sánh ứng viên và ghi nhận quyết định do HR thực hiện. Phần mở rộng liên quan AC-07, FR-04/09/10/14/15, UC-11/12/14/17. SRS và Mini SRS được đối chiếu qua ma trận truy vết trong repository. V3.2 bổ sung nghiệp vụ staffing theo đặc tả của đợt này. Cách tính gợi ý vị trí FR-13 và ngưỡng 70% giữ nguyên.

## Phân quyền

| Vai trò | Phạm vi |
| --- | --- |
| ADMIN | Dashboard tổng hợp doanh nghiệp. Danh sách phân bổ theo tên chỉ dành cho HR. |
| HR | Quản lý dự án, vai trò, yêu cầu, shortlist và phân công. Đọc ứng viên, lịch sử quyết định và dashboard. |
| MANAGER | Đọc dự án đã công bố cùng vai trò mở tuyển chọn. Lọc, xem lịch sử gần đây và đề xuất trong phạm vi phân công hiện tại. Theo dõi phân công của nhân viên thuộc phạm vi hiện tại. |
| EMPLOYEE | Đọc cơ hội đã công bố, so khớp cấp chính thức của chính mình và xem phân công cá nhân. Có liên kết đến Skill Gap và Roadmap. |

Danh tính lấy từ phiên JWT. Backend đối chiếu tài khoản và vai trò hiện hành. Phạm vi Manager dùng `manager_employee_scope`, cùng nguồn với Skill Matrix và Employee Directory. Việc chuyển Manager, phòng ban, vai trò hoặc khóa tài khoản có hiệu lực trên lần đọc tiếp theo. Đề xuất chỉ hiển thị khi người đề xuất vẫn có phạm vi hợp lệ. Phân công lịch sử vẫn tồn tại trên hồ sơ nhân viên.

## Dự án và nhu cầu

Dự án bắt đầu ở `DRAFT`. HR chuyển tuần tự `DRAFT → OPEN → IN_PROGRESS → COMPLETED` hoặc chuyển một dự án chưa kết thúc sang `CANCELLED`. Cả hai trạng thái cuối đều khóa chỉnh sửa. Ngày kết thúc dự kiến và việc đủ suất chỉ là dữ liệu theo dõi. HR bật công bố nội bộ riêng, hiệu lực ở `OPEN` và `IN_PROGRESS`. Một vai trò có cờ mở tuyển chọn riêng. Staffing bắt đầu khi dự án và vai trò đủ điều kiện. Mã dự án được chuẩn hóa chữ hoa và đặt ràng buộc duy nhất.

HR đặt tên, mô tả nhiệm vụ, 1–500 suất và thời gian nằm trong phạm vi dự án. Mỗi dự án giới hạn 50 vai trò. Mỗi vai trò có tối đa 200 kỹ năng duy nhất với cấp tối thiểu 1–5. Chọn mẫu vị trí chụp yêu cầu thành từng dòng `staffing_requirements` trong giao dịch lưu. Có thể chỉnh danh sách hiện tại hoặc chủ động chụp lại từ mẫu. Thay yêu cầu khi đã phân công cần xác nhận ảnh hưởng. API trả số phân công còn hiệu lực có cấp chính thức dưới yêu cầu mới. Thay đổi số suất và khoảng ngày phải chứa các cam kết hiện hành.

## Matching, workload và quyết định

Điểm phù hợp = số yêu cầu đạt / tổng yêu cầu × 100%. Một yêu cầu đạt khi cấp trong `employee_skills` lớn hơn hoặc bằng cấp tối thiểu. Ví dụ ba yêu cầu đạt trong bốn yêu cầu cho 75%. Mẫu số 0 trả điểm `null`. Thiếu bản ghi hiển thị “Chưa xác nhận”. Đề xuất ở mọi trạng thái, tự đánh giá, chứng chỉ và tiến độ học tập nằm ngoài nguồn đo.

SQL xếp theo tử số giảm dần vì mẫu số cố định cho một vai trò. Tiếp theo là tổng phần dương của cấp cần trừ cấp chính thức, tăng dần, rồi ID Employee tăng dần. Với bản ghi vắng, phép tính khoảng thiếu dùng 0 và chi tiết vẫn giữ cấp `null`. Điểm chỉ hỗ trợ quyết định phân công. Giao diện trình bày tử số, mẫu số, cấp từng kỹ năng, shortlist, đề xuất, phân công và kinh nghiệm gần đây có nguồn.

Khoảng ngày tính cả đầu và cuối. Hệ thống lấy các phân công `ACTIVE` giao với khoảng được xét, cộng tỷ lệ tại ngày bắt đầu và trừ tại ngày sau kết thúc. Mức phân bổ cao nhất là đỉnh của tổng chạy qua các mốc. Phân công mới được chấp nhận khi đỉnh đã ghi nhận cộng với tỷ lệ mới tối đa 100%. Khi sửa, loại phân công đang sửa khỏi phép tính trước khi cộng giá trị mới. Số đo giới hạn trong dữ liệu SkillPath. Nghỉ phép và lịch hệ thống ngoài chưa được nhập vào phép tính.

HR xem lại matching, quản lý shortlist rồi xác nhận bằng ngày tham gia và tỷ lệ 1–100%. Lần lưu kiểm tra lại tài khoản còn hoạt động, dự án và vai trò còn tuyển, suất còn lại, trùng người, workload và matching hiện tại. Nếu còn yêu cầu chưa đạt, HR ghi lý do ngoại lệ. Ràng buộc số suất, trùng người và workload tiếp tục áp dụng. `ACTIVE` và `COMPLETED` giữ suất, `CANCELLED` giải phóng suất. Chỉ một phân công chưa hủy được giữ cho mỗi nhân viên và vai trò. Cập nhật lưu nhật ký trạng thái trước/sau. Ngày hiện hành theo `Asia/Ho_Chi_Minh`.

## Lịch sử, dữ liệu và giao dịch

HR chốt phân công riêng bằng ngày bắt đầu và kết thúc thực tế. Khi chốt cả dự án, ứng viên đang hiệu lực dùng ngày bắt đầu đã ghi trong phân công và ngày kết thúc sớm hơn giữa ngày chốt dự án và ngày kết thúc của phân công. Phân công dự kiến bắt đầu sau ngày chốt cần được xử lý trước. Hủy dự án hủy các phân công còn hiệu lực trong cùng giao dịch. Bản ghi hoàn thành trước đó vẫn giữ nguồn và ngày gốc.

Migration `24_project_staffing.sql` thêm tám bảng InnoDB. `staffing_projects`, `staffing_roles`, `staffing_requirements` quản lý nhu cầu. `staffing_shortlist` và `staffing_proposals` ghi người thực hiện. `staffing_assignments` dùng FK tới tài khoản gốc, cùng chỉ mục theo Employee/trạng thái/ngày và ràng buộc một bản ghi giữ suất theo vai trò. `staffing_assignment_events` ghi người quyết định, thời điểm, lý do, snapshot trước/sau và matching tại lúc xác nhận. `staffing_project_history` có khóa chính là ID phân công, giữ tên dự án, vai trò và ngày thực tế.

Hồ sơ Employee và Employee Directory hiển thị bản ghi hệ thống với nguồn `STAFFING` và ID âm tách khỏi không gian ID tự khai báo. API tự khai báo chỉ nhận ID dương. People Search và Employee Directory tìm theo dự án đã ghi nhận trong phạm vi hiện hữu. Lọc theo công nghệ hoặc kỹ năng dự án tiếp tục dùng trường và liên kết có sẵn trong lịch sử tự khai. Khóa lịch sử và kiểm tra trạng thái terminal bảo đảm yêu cầu gửi lại giữ một bản ghi. Vai trò yêu cầu kỹ năng chưa phải xác nhận nhân viên đã thực hành kỹ năng đó. Vì vậy lịch sử Staffing hiện không tự gắn kỹ năng, và cấp chính thức tiếp tục do HR xác nhận qua luồng xét duyệt.

Giao dịch ghi `READ_COMMITTED` khóa hàng dự án trước, rồi khóa các tài khoản theo ID tăng dần, cùng thứ tự với `AdminAccounts`. Tài khoản người thao tác dùng khóa chia sẻ, tài khoản Employee đích dùng khóa ghi. Khóa dự án tuần tự hóa thay đổi trạng thái, vai trò và suất. Khóa Employee tuần tự hóa workload xuyên dự án và phối hợp với thao tác khóa tài khoản, chuyển phòng hoặc đổi Manager. Truy vấn kiểm tra lại phạm vi sau khi khóa. Phiên bản trên dự án, vai trò và phân công bảo vệ thao tác sửa từ trạng thái cũ. Vi phạm nghiệp vụ hoặc xung đột trả 409. Nhật ký, lịch sử và quyết định lưu trong cùng giao dịch.

## Kiến trúc, truy vấn và API

`ProjectController` và `StaffingController` điều phối hợp đồng REST. `ProjectService` thực thi vòng đời, yêu cầu và snapshot. `StaffingService` thực thi matching, shortlist, tải công việc và phân công. `ProjectRepository`, `CandidateRepository` và `StaffingRepository` giữ SQL. Skill Matrix và Staffing dùng chung `OfficialSkillLevels` để đọc cấp theo lô.

Candidate query tạo tập Employee hợp lệ, tổng hợp điểm trong SQL, xếp hạng và phân trang ở server. Các truy vấn cấp chính thức, workload và ba kinh nghiệm gần nhất chỉ đọc theo tập ID của trang. Các API đọc nhiều bước dùng snapshot `REPEATABLE_READ`. Điều kiện phân trang và thứ tự ổn định được nêu trong [tài liệu API](API_DOCUMENTATION.md#project-staffing-v32).

Dashboard lấy số liệu từ dự án `OPEN` và `IN_PROGRESS`. Tỷ lệ đáp ứng dùng tổng suất hợp lệ đã phân công chia tổng suất cần. Mẫu số 0 trả `null`. Kỹ năng có nhu cầu cao tính theo suất thiếu của các vai trò yêu cầu kỹ năng đó. Danh sách rủi ro lấy dự án còn thiếu suất. Danh sách tải cao cho HR xếp theo tổng tỷ lệ phân bổ hiệu lực hôm nay. Chỉ số này độc lập với Match Score và Skill Coverage.

Tìm kiếm tại `/staffing/assignments` bổ sung FR-14, UC-11 và C-03 theo tiêu chí V3.2.1. Backend tìm chuỗi con trong họ tên và tên đăng nhập, bao gồm một ký tự, bằng collation MySQL 8 `utf8mb4_0900_ai_ci` và quy đổi Đ/đ về d. Mẫu tìm kiếm được bind bằng tham số. Các bộ lọc dự án, phòng ban hiện tại của nhân viên, vai trò dự án, trạng thái, giao khoảng ngày và tỷ lệ phân bổ áp dụng trước khi đếm và phân trang. Bộ lọc tổng phân bổ cộng các phân công ACTIVE giao với ngày tham chiếu, kể cả ngoài dự án đang lọc. Danh mục lọc chỉ lấy từ dữ liệu phân công trong quyền hiện tại. Employee tiếp tục dùng `/staffing/me`.

Angular dùng API service, model riêng và route lazy-loaded. Trang dự án có tổng quan, nhu cầu, ứng viên hoặc tự đối chiếu, phân công và lịch sử theo quyền. Các đường dẫn gồm `/staffing/projects`, `/staffing/projects/:id` cho HR, Manager và Employee, `/staffing/dashboard` cho ADMIN và HR, `/staffing/assignments` cho HR và Manager, và `/staffing/me` cho Employee. Tham chiếu [Royal Violet](DESIGN_SYSTEM.md#project-staffing-v32) và [báo cáo QA](TEST_REPORT.md#project-staffing-v32).

V3.3 có thể định phiên bản chính sách matching và cập nhật đồng thời phần xếp hạng SQL, giải thích chi tiết và snapshot quyết định. Nếu bổ sung thông báo, giao dịch Staffing có thể ghi sự kiện outbox cho phân công mới và thay đổi trạng thái. Worker hiện hữu cần kiểm tra lại người nhận theo quyền trước khi gửi. Email Staffing nằm ngoài bàn giao V3.2.


### Đề xuất V3.2.1

HR xử lý đề xuất tập trung qua `/staffing/proposals`. Manager xem lịch sử đề xuất trong phạm vi hiện hành qua `/staffing/my-proposals`. Luồng ghi quyết định và phân công cùng giao dịch được mô tả trong [Staffing Proposals](STAFFING_PROPOSALS.md).


### Rà soát tìm kiếm và bộ lọc

| Màn hình | Hành vi trong V3.2.1 |
| --- | --- |
| Quản lý tài khoản | API tìm kiếm tài khoản đã có phân trang và bộ lọc vai trò/trạng thái. |
| Hồ sơ nhân viên | Directory lọc theo tên và các điều kiện hồ sơ, dự án hoặc chứng chỉ tùy quyền. |
| Phân công Manager | Dùng quan hệ quản lý trực tiếp hiện hành. Migration 27 bổ sung tác động đến đề xuất khi đổi phạm vi. |
| People Search | Dùng truy vấn tên và bộ lọc kỹ năng, vị trí, chứng chỉ, lịch sử theo phạm vi hiện hành. |
| Skill Matrix | Bổ sung gợi ý phòng ban/vị trí theo phạm vi người xem. |
| Dự án | Danh sách dùng tìm tên hoặc mã dự án và lọc trạng thái. |
| Candidate Matching | Danh sách ứng viên dùng lọc tên theo vai trò dự án và điểm kỹ năng đã xác nhận. |
| Đề xuất nhân sự | Tìm tập trung theo nhân viên, username, Manager, dự án hoặc vai trò. |
| Phân công nhân sự | Tìm không dấu trong họ tên/username bằng collation rõ ràng, hỗ trợ một ký tự. Các bộ lọc phối hợp chạy trước phân trang. |

## Advanced Matching V3.3

Trang Ứng viên hỗ trợ xếp hạng theo nguồn cấp chính thức, trọng số, kỹ năng bắt buộc và workload theo cửa sổ ngày. API ứng viên và điểm Staffing hiện hành vẫn dùng công thức cũ. HR có thể sửa policy bằng version vai trò và so sánh ứng viên trước khi quyết định. Manager so sánh trong scope và gửi đề xuất. HR là vai trò xác nhận phân công. Một lần phân công mới ghi snapshot kết quả vào event ASSIGNED. [Luồng và giới hạn V3.3](ADVANCED_MATCHING.md).
