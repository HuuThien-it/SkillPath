# Avatar SkillPath

ADMIN, HR, MANAGER và EMPLOYEE có thể chọn ảnh, xem trước vùng cắt giữa 1:1, lưu, thay và xóa ảnh từ Hồ sơ cá nhân. Ảnh được cập nhật trong header và các màn hình đang mở bằng trạng thái làm mới chung. Component hiển thị initials trong khi chờ hoặc khi ảnh chưa tồn tại, lỗi hoặc nằm ngoài quyền đọc.

## Dữ liệu ảnh

- Chấp nhận JPEG và PNG theo nội dung giải mã. Tệp đầu vào tối đa 5 MiB, mỗi chiều tối đa 4096 pixel và tối đa 12 triệu pixel.
- Backend kiểm tra kích thước từ header trước khi giải mã. Ảnh được cắt giữa, giảm kích thước và mã hóa JPEG. Bản hồ sơ tối đa 512 × 512 và 256 KiB. Thumbnail tối đa 96 × 96 và 16 KiB. Metadata nguồn bị loại khi ghi hình đã xử lý.
- Migration 30 tạo `user_avatars`, khóa chính và khóa ngoại theo tài khoản. Verify migration 01–29 trước khi áp dụng 30 bằng tài khoản được cấp DDL trên schema mục tiêu. Nếu tên schema hoặc account app khác mặc định, sửa phần cấp quyền tại bước triển khai như các migration trước.
- Ảnh hồ sơ được đọc dưới dạng JPEG. Thumbnail được Base64 hóa riêng trong phản hồi thumbnail theo lô tối đa 24 ID. API hồ sơ và danh sách nhân sự vẫn chỉ gửi dữ liệu nghiệp vụ.
- Component gọi thumbnail khi sắp hiển thị, gom theo phiên, chỉ giữ object URL trong component và thu hồi URL khi đổi dữ liệu hoặc rời màn hình. Hai API đọc phản hồi với `Cache-Control: no-store`.

## Quyền

| Người đọc | Thumbnail | Ghi/xóa |
| --- | --- | --- |
| ADMIN | Tài khoản thuộc dữ liệu quản trị tài khoản | Chính mình |
| HR | Chính mình và các tài khoản EMPLOYEE trong Directory HR | Chính mình |
| MANAGER | Chính mình và EMPLOYEE thuộc `manager_employee_scope` hiện hành | Chính mình |
| EMPLOYEE | Chính mình | Chính mình |

Endpoint ghi khóa dòng tài khoản đang hoạt động rồi cập nhật hoặc xóa trong một giao dịch. Hai lần cập nhật cùng tài khoản được tuần tự hóa theo khóa, với ảnh hoàn chỉnh từ lần ghi cuối. Xóa hai lần trả cùng kết quả. Upload nhận tệp từ tài khoản đã xác thực và quyền của JWT. Google Login tiếp tục xác thực theo hồ sơ email hiện hành. Quyền xem thumbnail độc lập với thuật toán Matching.

## Giới hạn hiện hành

Preview cắt giữa tự động. JPEG xoay theo thẻ EXIF có thể hiển thị hướng khác giữa preview trình duyệt và Java decoder. Định dạng WebP cần thêm trình giải mã backend. Thông báo hiện có dùng icon loại sự kiện vì API chưa có định danh tác nhân dành cho hiển thị avatar.

[Contract API](API_DOCUMENTATION.md#avatar-v331) · [Kiểm thử](TEST_REPORT.md).
