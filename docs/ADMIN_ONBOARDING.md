# Tiếp nhận nhân viên

Sau khi tạo Employee ở **Quản lý tài khoản**, chọn **Tiếp tục xếp phòng và phân công**. Hệ thống mở đúng Employee bằng ID. Có thể hoàn thành từng bước riêng. Work Center vẫn theo dõi hồ sơ khi còn thiếu phòng ban hoặc Manager hợp lệ.

Tại **Phân công Manager**, nhập một phần họ tên hoặc username ngay trong ô **Nhân viên**. MySQL tìm trên tập phù hợp trước phân trang, bỏ qua hoa thường và dấu. Cả Đ và đ được quy về d. Kết quả hiển thị username để phân biệt tên trùng. Combobox này cũng dùng ở **Quản lý phòng ban** khi thêm hoặc chuyển thành viên.

Khi Employee chưa xếp phòng, chọn phòng ban hoạt động và xác nhận. Trang tải lại hồ sơ và danh sách Manager. ADMIN phải chọn Manager và lưu. Nếu phòng ban chưa có Manager đủ điều kiện, kiểm tra phòng ban và trạng thái tài khoản Manager từ các liên kết trên trang.

Backend xác minh JWT ADMIN, khóa các tài khoản theo thứ tự hiện hành và kiểm tra vai trò, trạng thái, phòng ban cùng snapshot. Quyết định lặp lại là thao tác idempotent. Lưu thành công ghi audit và Outbox trong cùng giao dịch. Manager mới và Manager cũ nhận thông báo chung về thay đổi danh sách quản lý. Quan hệ `manager_employee_scope` và trigger đóng đề xuất trong migration 27 tiếp tục áp dụng.

Kiểm thử sử dụng `scripts/test-admin-onboarding-qa.mjs` trên backend QA 18091 và `scripts/test-admin-onboarding-browser-qa.mjs` trên Angular QA 14211. Cả hai dùng tài khoản tổng hợp. Ảnh lưu trong `backend/target/admin-onboarding-evidence`.
