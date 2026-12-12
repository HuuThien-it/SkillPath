# Ma trận sự kiện thông báo

`K` là tên kind. Với mỗi dòng nhận sự kiện, event key có dạng `K:occurrence:recipientId` cho workflow và `K:userId:occurrence` cho thay đổi tài khoản. Đề xuất chuyển giao dùng occurrence gồm ID đề xuất và ID lượt thay đổi phân công. Trùng key và trùng kênh được xử lý idempotent. Trạng thái được ghi độc lập cho in-app và email. Email nghiệp vụ yêu cầu cờ cấu hình và địa chỉ hợp lệ.

| Kind | Module và trigger | Người nhận / scope | Occurrence | In-app | Email QA nếu bật | Deep link |
| --- | --- | --- | --- | --- | --- | --- |
| SUBMITTED | Employee gửi đề xuất hoặc ADMIN chuyển giao hàng chờ | Manager đang quản lý | Request ID, thêm mã chuyển giao khi cần | Có | Có | /approvals?requestId |
| MANAGER_APPROVED | Manager đánh giá đồng ý, yêu cầu lên HR | HR đang hoạt động | manager-Request ID | Có | Có | /approvals?requestId |
| MANAGER_REVIEWED | Manager hoàn thành đánh giá đồng ý | Employee của đề xuất | Review ID | Có | Có | /my-skills?requestId |
| REJECTED | Manager hoặc HR từ chối | Employee của đề xuất | Bước và Request ID | Có | Có | /my-skills?requestId |
| CONFIRMED | HR xác nhận và lưu cấp chính thức | Employee của đề xuất | hr-Request ID | Có | Có | /my-skills?requestId |
| EVIDENCE_REQUESTED | Yêu cầu bổ sung minh chứng | Employee của đề xuất | Review ID | Có | Có | /my-skills?requestId |
| RESUBMITTED_MANAGER | Employee gửi minh chứng mới cho bước Manager | Manager đang quản lý | Review ID | Có | Có | /approvals?requestId |
| RESUBMITTED_HR | Employee gửi minh chứng mới cho bước HR | HR đang hoạt động | Review ID | Có | Có | /approvals?requestId |
| CYCLE_REMINDER | Job nhắc chu kỳ trong cửa sổ hợp lệ | Employee thành viên chưa có đánh giá | Cycle ID và Employee ID | Có | Có | /assessment-cycles/mine?cycleId |
| CYCLE_ASSIGNED | HR tạo chu kỳ và thành viên | Employee trong snapshot | Cycle ID | Có | Có | /assessment-cycles/mine?cycleId |
| POSITION_MATCH | Đủ ngưỡng FR-13 sau thay đổi cấp chính thức hoặc vị trí | Employee phù hợp hiện hành | Position ID | Có | Có | /job-recommendations |
| STAFF_PROPOSAL_CREATED | Manager gửi đề xuất Staffing hợp lệ | HR | Proposal ID | Có | Có | /staffing/proposals?proposalId |
| STAFF_PROPOSAL_RESULT | HR xử lý đề xuất | Manager của đề xuất, còn scope | Proposal ID và version | Có | Có | /staffing/my-proposals?proposalId |
| STAFF_SHORTLIST | HR thêm vào danh sách cân nhắc | Manager của đề xuất, còn scope | Proposal ID | Có | — | /staffing/my-proposals?proposalId |
| STAFF_ASSIGN_CREATED | HR phân công | Employee và Manager đang quản lý | Assignment ID và version | Có | Có | /staffing/me hoặc /staffing/assignments?assignmentId |
| STAFF_ASSIGN_UPDATED | HR sửa | Employee và Manager đang quản lý | Assignment ID và version | Có | Có | Như phân công mới |
| STAFF_ASSIGN_CANCELLED | HR hủy | Employee và Manager đang quản lý | Assignment ID và version | Có | Có | Như phân công mới |
| STAFF_ASSIGN_COMPLETED | HR hoàn thành | Employee và Manager đang quản lý | Assignment ID và version | Có | Có | Như phân công mới |
| ORG_MANAGER_CHANGED | ADMIN đổi Manager của Employee | Employee liên quan | Mã lượt gán | Có | — | /profile |
| ORG_MANAGER_RESPONSIBILITY | ADMIN đổi Manager của Employee | Manager cũ/mới còn hoạt động và đúng role, nội dung tổng quát | Mã lượt gán | Có | — | /manager/employees |
| ORG_DEPARTMENT_CHANGED | ADMIN chuyển phòng | Tài khoản bị chuyển | Mã lượt chuyển | Có | — | /profile |
| SECURITY_SESSIONS_REVOKED | ADMIN thu hồi phiên | Tài khoản mục tiêu | Phiên bản mới | Có | — | /profile |

Publisher thử tối đa 6 lần theo backoff MySQL. Retry giao email tối đa 4 lần với lỗi có thể xác định là tạm thời. Kết quả giao là `DONE`, `SKIPPED`, `FAILED` hoặc `UNKNOWN`. Consumer xác thực schema version/token, tải lại quyền, chặn replay đã xử lý và ACK sau bước giao bền. Envelope hỏng được đưa vào DLQ. Worker legacy giới hạn ở hàng LEGACY, và broker có thể nhập hàng legacy PENDING khi bật workflow email. Hàng đã gửi hoặc kết quả mơ hồ được bảo toàn để đối soát.

Deep link email trỏ vào trung tâm thông báo tại URL đã cấu hình. Nội dung email không dùng tài nguyên bên ngoài và có MIME text/plain. Khi người nhận mất scope, danh sách và số chưa đọc áp dụng scope hiện hành. Việc thu hồi quyền không xóa lịch sử nghiệp vụ.
