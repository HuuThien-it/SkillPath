# SkillPath V3.2.1 — Release checkpoint ngày 13/12/2026

Worktree `F:\SkillPath_V3_WORK_NOTIFICATIONS`, nhánh `feature/skillpath-v3-work-notifications`, baseline `067952d343d6c6cd88bcb3741a1145a4c48a8aa0`. Dùng kết quả [Full System Audit](FULL_SYSTEM_AUDIT.md) làm baseline. Bảng test dưới đây ghi riêng phạm vi stabilization. Bản SRS và Mini SRS gốc chưa có trong worktree. Quy tắc dùng đối chiếu [truy vết SRS](SRS_TRACEABILITY.md), FR-05, FR-07/08, UC-05/06 và AC-05–07: Employee gửi được đề xuất, Manager xét duyệt trong scope và HR xác nhận cuối.

## Thay đổi cần review

| Hạng mục | Thay đổi |
| --- | --- |
| Tìm người | Account Management và Approval Queue dùng chuẩn PersonSearch cho tên, username, từ khóa một ký tự, Đ/đ và wildcard literal. Điều kiện nằm trong truy vấn trước COUNT và phân trang. Cùng chuẩn được dùng ở Manager Reports và Admin Audit, hai truy vấn cũ đã xác minh. |
| Khôi phục scope | Trạng thái giao dịch trước/sau quyết định được đọc từ `manager_employee_scope`. Scope mới cho phép gửi thông báo về từng đề xuất `PENDING_MANAGER`. Thao tác lặp không tạo occurrence mới. Quyết định của Manager và HR giữ nguyên bước, mức và lịch sử. |
| Tài khoản bị khóa | Work Center HR đọc assignment `ACTIVE` của tài khoản bị khóa và liên kết theo `assignmentId`. HR giữ quyền quyết định theo contract. Khóa chỉ thu hồi phiên và làm người dùng không còn đủ điều kiện được phân công mới. |
| Lịch sử Staffing | Event `CLOSED` dùng `actor_id=NULL`. UI hiển thị “Hệ thống” và lý do tiếng Việt. |
| Email nghiệp vụ | Đặt `SKILL_WORKFLOW_EMAIL_RECIPIENT` thành đúng một địa chỉ profile được chủ dự án cho phép. Khi cấu hình rỗng hoặc profile nằm ngoài địa chỉ này, email nghiệp vụ kết thúc `SKIPPED`. Kiểm tra áp dụng cho cả RabbitMQ và legacy. OTP có luồng riêng. |

### Messaging

Publisher chờ confirm/nack và kiểm tra return. Consumer xác minh recipient và trạng thái đối tượng, ghi xong mới ACK. Khóa `notification_id + channel` tách tiến độ từng kênh. Dispatch token và lease chặn confirm/consumer cũ của channel broker. Unique in-app chặn kết quả trùng khi redelivery. SMTP mơ hồ qua broker ở trạng thái `UNKNOWN` để đối soát. Legacy dùng chung bộ phân loại SMTP, chỉ retry lỗi tạm thời xác định được và lưu `UNKNOWN` khi kết quả gửi mơ hồ. Cả hai luồng chặn worker ghi kết quả khi lease hết hạn. Legacy kiểm tra active, role, scope, người nhận và phiên giao qua attempt.

Cửa sổ broker giao message trước khi publisher ghi confirm và redelivery sau khi consumer ghi DB được mô phỏng ở mức ChannelDeliveries/MySQL. Process-kill tại đúng ranh giới transport là **NOT RUN**. Tham chiếu [ma trận sự kiện](NOTIFICATION_EVENT_MATRIX.md).

## Migration 28 và nâng cấp localhost

Migration 28 là trigger bổ sung trên `staffing_proposals`. Ba trigger migration 27 nằm ở bảng nguồn và làm nhiệm vụ chuyển trạng thái. Trigger mới ghi event cùng transaction. Guard dựa trên `OLD.status` và `NEW.status` để loại lưu lặp, không backfill row cũ. FK cho phép actor null. API HR và UI hiển thị sự kiện. DML của quy trình duyệt Staffing giữ thứ tự khóa project/role rồi account rồi proposal. Các thay đổi ADMIN khóa account theo ID rồi cập nhật proposal qua trigger. Trigger chỉ chèn event và không đọc ngược role/account. Rủi ro tranh chấp bên ngoài các ca đã chạy cần được đo trên staging nếu tải nghiệp vụ cao.

| Tệp | Git blob hiện tại |
| --- | --- |
| 25 | `285fba6faecfa333dc8d71fc4940581b4588dccd` |
| 26 | `cd5f73e4c3cb43c30659f07f5f27f6f678e70247` |
| 27 | `0d1434dc6863774c02ece2af4d0e4e3d571e5f21` |
| 28 | `9f92935a13aa34da0d6e933e9e957fd8f0c422a4` |

Migration 01–24 trùng `origin/main` tại baseline. Ref `main` cục bộ đứng ở commit cũ hơn. Migration 25–27 giữ nguyên trong đợt stabilization. Cần chủ dự án xác nhận tệp 25–27 đã áp dụng trên localhost khớp bản phát hành, vì danh sách trigger hoặc schema hiện tại không chứng minh chính xác toàn bộ nội dung lịch sử.

1. Chủ dự án chụp backup bằng quy trình hiện có, xác nhận schema đích đang ở 27 và kiểm tra tên trigger `staffing_proposal_on_closed` chưa tồn tại.
2. Chọn đúng schema trong MySQL Workbench, chạy migration 28 một lần bằng tài khoản migration có quyền `TRIGGER`. Kiểm tra định nghĩa trigger bằng `SHOW CREATE TRIGGER staffing_proposal_on_closed`.
3. Khởi động bản backend và frontend cùng checkout. Với dữ liệu demo chủ dự án kiểm soát, tạo proposal chờ, làm mất scope rồi khôi phục scope. Kiểm tra đúng một dòng `CLOSED` trong lịch sử và lịch sử vẫn giữ nguyên sau khôi phục.
4. Nếu phải quay lui trigger sau xác nhận, chủ dự án gỡ riêng `staffing_proposal_on_closed`. Các dòng audit đã ghi tiếp tục được giữ.

Toàn bộ nội dung tệp [migration 28](../db/28_staffing_proposal_closure_history.sql).

```sql
-- Apply once after 27 to the selected SkillPath schema.
-- Forward-only audit. Existing CLOSED rows have no trustworthy event time to backfill.
DELIMITER //
CREATE TRIGGER staffing_proposal_on_closed
AFTER UPDATE ON staffing_proposals
FOR EACH ROW
BEGIN
    IF OLD.status IN ('PENDING','UNDER_REVIEW') AND NEW.status='CLOSED' THEN
        INSERT INTO staffing_proposal_events (proposal_id,status,actor_id,reason)
        VALUES (NEW.id,'CLOSED',NULL,NEW.closure_reason);
    END IF;
END//
DELIMITER ;
```

## Final regression

| Kiểm tra | Trạng thái | Evidence |
| --- | --- | --- |
| Maven verify | PASS | 57 test, 0 fail, 0 error, 0 skip. Có unit legacy SMTP, MySQL fencing/dedup và RabbitMQ live transport. |
| Angular production | PASS | Initial bundle 378,74 kB. Estimated transfer 102,33 kB. |
| MySQL nâng cấp 27 → 28 | PASS | Schema `skillpath_release_qa_20261213` có ba trigger nguồn trước nâng cấp và đúng một trigger đích bổ sung sau nâng cấp. |
| API và lifecycle bị ảnh hưởng | PASS | E2E release search, scope, JWT, staffing và notification. SRS Completion và Project Staffing cũng qua trên API release 18095. |
| MySQL closure và rollback | PASS | Tám nhánh mất scope gồm khóa, đổi role, chuyển phòng ở hai phía, đổi và xóa phân công trực tiếp. Mỗi nhánh tạo đúng một event và toàn bộ trạng thái/event được hoàn tác khi rollback. |
| RabbitMQ live và SMTP capture | PASS | In-app và SMTP capture giao đúng người. Với địa chỉ ngoài danh sách, cùng sự kiện có EMAIL SKIPPED / OUTSIDE_WORKFLOW_ALLOWLIST và INAPP DONE. Replay trên JAR cuối PASS. Mẫu decision 118 ms, in-app và SMTP capture đều 2.120 ms. |
| Browser production | PASS | 15/15 ca tại 1440/768/360, 15 screenshot. Gõ và Enter gửi query đúng, focus, deep link Staffing, lịch sử Hệ thống và kiểm tra overflow. |
| Gmail workflow thật và fault injection giết process | NOT RUN | Tách khỏi localhost chính. Gmail cần một địa chỉ chủ dự án kiểm soát và xác nhận riêng. |
| npm Registry audit | BLOCKED | Automatic approval review trước đó từ chối gửi metadata package sang Registry. Chưa có kết quả scan phiên bản hiện tại. |

Snapshot có **138 đường dẫn**, gồm 77 file đã theo dõi và 61 file mới. Evidence, snapshot `git status` và diff stat nằm trong thư mục Git ignore `backend/target/release-qa`. [Danh sách tệp review](FULL_SYSTEM_AUDIT_FILES.md).

## UAT rút gọn

1. ADMIN tìm account cùng họ tên bằng username. HR và Manager tìm theo họ tên có hoặc không dấu. Thử Enter và lọc trên trang sau. Manager chỉ thấy nhân viên thuộc phạm vi.
2. Employee chưa có Manager gửi hai kỹ năng. ADMIN mở Work Center và phân công. Khóa rồi mở Manager, đổi role rồi khôi phục, chuyển phòng rồi đưa về. Kiểm tra đề xuất chờ ở đúng bước và không tăng số notification khi lưu lại cùng quyết định.
3. Tạo assignment và proposal chờ bằng tài khoản demo. Khóa Employee, kiểm tra phiên cũ bị từ chối và HR thấy deep link. Hủy assignment, xác nhận suất được giải phóng. Mở khóa và đối chiếu lịch sử.
4. Nếu chủ dự án quyết định nghiệm thu Gmail, chạy release QA với broker riêng và một event nghiệp vụ đã chọn. Cấu hình `SKILL_WORKFLOW_EMAIL_ENABLED=true`, `SKILL_WORKFLOW_EMAIL_RECIPIENT` bằng đúng địa chỉ profile cho phép, giữ recipient khác dưới SMTP capture hoặc ngoài allowlist. Xác nhận email và tắt lại flag sau nghiệm thu.

## Backlog nghiệp vụ

| Mục | Lý do cần quyết định trước triển khai |
| --- | --- |
| Assessment Cycle snapshot và hoàn tất | Xác định rubric, tiêu chí đủ và cách xử lý khi đổi Manager giữa kỳ. |
| Chứng chỉ độc lập | Cần trạng thái xác minh, người phê duyệt và quy tắc hết hạn. |
| Hội đồng chuyên môn | Cần phân quyền, xung đột lợi ích, số phiếu và quyền quyết định cuối. |
| Chu kỳ định kỳ | Cần định nghĩa lịch, timezone, ngoại lệ và chống tạo trùng. |
| Advanced Matching | Cần thống nhất trọng số, minh bạch xếp hạng và ngoại lệ. |
| Training Management | Cần owner khóa học, ghi danh, kết quả và ngân sách đào tạo. |
| Talent Analytics | Cần định nghĩa chỉ số, phạm vi tổng hợp và bảo mật dữ liệu nhóm nhỏ. |
| AI Career Assistant/RAG | Cần chính sách dữ liệu, trích dẫn nguồn, kiểm duyệt và quyền truy cập theo tenant. |

## Readiness

Bản thay đổi dành cho source review và UAT theo evidence ở trên. Áp dụng lên localhost chính cần xác nhận migration 25–27 và chạy hướng dẫn nâng cấp. Các điều kiện release còn có npm audit hiện tại, UAT chủ dự án và nghiệm thu Gmail nếu bật email nghiệp vụ thật. Chi tiết thao tác đã chạy giới hạn ở các test ghi trong báo cáo.

## PR #17 — targeted source review

Review tại checkpoint `6ed5ad592b7aff0b38b5a0c865f906e7318125d9` của [PR #17](https://github.com/HuuThien-it/SkillPath/pull/17). Phạm vi gồm hai finding. Bản chạy GitHub xanh là checkpoint trước các chỉnh sửa review, còn xác minh ở đây chạy cục bộ trên QA.

| Finding | Nguyên nhân | Chỉnh sửa |
| --- | --- | --- |
| REV-01 — Locked Employee Assignment | `StaffingService.update()` dùng cùng kiểm tra Employee hoạt động như thao tác tạo mới. Angular chỉ dựa trên trạng thái ACTIVE và hiển thị form chỉnh sửa không giới hạn theo tài khoản. | HR có thể giảm allocation hoặc thu hẹp ngày, với version, workload và audit giữ trong transaction hiện hành. Trạng thái Employee được đọc sau khóa tài khoản hiện có. HR vẫn được hoàn thành hoặc hủy. Assignment mới và yêu cầu tăng cam kết khi tài khoản bị khóa bị từ chối. Angular hiển thị thao tác giảm/thu hẹp và các giới hạn tương ứng. [StaffingService](../backend/src/main/java/com/skilldevelopment/staffing/StaffingService.java) · [Assignment UI](../frontend/src/app/features/staffing/staffing-assignments.component.ts). |
| REV-02 — Stale Staffing Proposal Notification | Broker chỉ kiểm tra vai trò HR khi giao `STAFF_PROPOSAL_CREATED`. Worker legacy có khoảng trống tương tự với trạng thái yêu cầu hành động của đề xuất kỹ năng. | Khi giao, yêu cầu `PENDING` hoặc `UNDER_REVIEW` và cùng điều kiện hiệu lực với hàng chờ Staffing gồm dự án, vai trò, Employee, scope và suất. Lượt stale kết thúc `SKIPPED / INELIGIBLE_RECIPIENT`. Lịch sử thông báo đã giao giữ nguyên. Legacy kiểm tra trạng thái bước kỹ năng bằng cùng predicate với broker. [Proposal eligibility](../backend/src/main/java/com/skilldevelopment/staffing/StaffingProposalEligibility.java) · [Recipients](../backend/src/main/java/com/skilldevelopment/notification/NotificationRecipients.java) · [Legacy delivery](../backend/src/main/java/com/skilldevelopment/notification/NotificationDelivery.java). |

[Hợp đồng Staffing](PROJECT_STAFFING.md) yêu cầu Employee đang hoạt động khi tạo phân công mới, đồng thời quy định kiểm tra workload khi sửa và cho phép chốt phân công riêng. Giới hạn giảm cam kết khi khóa tương thích các điều kiện này. Scope Manager, điều kiện tạo mới và contract hoàn thành/hủy giữ nguyên.

[Ma trận kiểm thử và cách chạy lại](TEST_REPORT.md#pr-17--targeted-source-review). Evidence lưu trong `backend/target/pr17-qa`. Phần review chưa commit, push hoặc merge. Database chính và migration 01–28 giữ nguyên.
