Phần mềm Quản lý, Theo dõi Tình trạng Kỹ thuật
==============================================

## 📋 Giới thiệu

Đây là hệ thống quản lý trang bị kỹ thuật (nhân sự, vật tư, thiết bị, lịch sử bảo dưỡng...) được xây dựng dành cho các đơn vị quân sự và hành chính.

**Cấu trúc hệ thống:**
- **Backend (NestJS):** API server chạy trên port 8080
- **Frontend (React + Vite):** Admin dashboard chạy trên port 3000

---

## 🚀 Tính năng chính

### 🔐 Hệ thống xác thực
- ✅ Đăng nhập / Đăng xuất
- ✅ JWT Token (15 phút)
- ✅ Blacklist token khi logout
- ✅ Đổi mật khẩu
- ✅ Quên mật khẩu / Reset lại mật khẩu

### 👤 Quản lý người dùng (Admin/SuperAdmin)
- ✅ Tạo / Xóa / Chỉnh sửa người dùng
- ✅ Gán vai trò cho người dùng
- ✅ Khóa/Mở khóa tài khoản
- ✅ Tải lên avatar (JPEG/PNG, tối đa 2MB)
- ✅ Phân trang, lọc theo vai trò
- ✅ Xem thông tin chi tiết

### 👥 Quản lý vai trò & quyền hạn (SuperAdmin)
- ✅ Tạo / Xóa / Chỉnh sửa vai trò
- ✅ Gán quyền hạn cho vai trò
- ✅ Có sẵn 3 vai trò: **SUPER_ADMIN**, **ADMIN**, **USER**
- ✅ Danh sách 15 quyền hạn được seeded

### 📁 Danh mục đơn vị (Admin/SuperAdmin)
- ✅ Cấu trúc phân cấp: đơn vị cha-con tự động tạo mã
- ✅ Tự động tạo mã bằng cách kế thừa từ đơn vị cha
  - VD: Trung đoàn X (001) → Tiểu đoàn 1 (001.001) → Đại đội 1 (001.001.001)
- ✅ Chỉ huy, ghi chú cho mỗi đơn vị
- ✅ Nhập/Xuất JSON
- ✅ Không thể xóa đơn vị có đơn vị con

### 🛠️ Danh mục trang bị kỹ thuật (Tất cả người dùng)
- ✅ **3 loại trang bị:** TBN1, TBN2, Vật tư kỹ thuật
- ✅ Thông tin: tên, ký hiệu, phân cấp chất lượng, đơn vị quản lý
- ✅ **Lịch sử bảo dưỡng** (cho TBN1, TBN2):
  - Ngày thực hiện
  - Vật tư / linh kiện thay thế
  - Cấp thực hiện
  - Người thực hiện
  - Ghi chú
- ✅ Nhập/Xuất JSON/Excel

### 📚 Loại tài liệu (Admin)
- ✅ Tạo / Xóa / Chỉnh sửa loại tài liệu
- ✅ Phân trang

### 📄 Quản lý tài liệu (Tất cả người dùng)
- ✅ Tải lên: 1 hoặc nhiều tệp (tối đa 10, mỗi tệp 50MB)
- ✅ Tìm kiếm theo: tiêu đề, tác giả, loại tài liệu
- ✅ Tải xuống tệp
- ✅ Xóa tài liệu
- ✅ Xem kích thước, ngày tải lên

### 📊 Dashboard
- ✅ Thống kê tổng quan:
  - Tổng số người dùng
  - Tổng vai trò
  - Tổng tài liệu
  - Tổng trang bị kỹ thuật
  - Tổng đơn vị
- ✅ Danh sách người dùng gần đây (admin)

---

## 🏗️ Cài đặt & Chạy

### Yêu cầu
- Node.js 16+
- npm 8+

### Backend (NestJS)
```bash
cd BE
npm install
npm run seed         # (optional) Seed dữ liệu ban đầu
npm start            # Chạy trên http://localhost:8080
```

### Frontend (React + Vite)
```bash
cd ADMIN_FE
npm install
npm run dev          # Chạy trên http://localhost:3000
```

### Production Build
```bash
npm run build        # Tạo bản build tối ưu trong thư mục `dist/`
npm run preview      # Preview bản build
```

---

## 🗂️ Cấu trúc dự án Frontend

```
ADMIN_FE/
├── src/
│   ├── main.tsx                    # Entry point
│   ├── App.tsx                     # Routing
│   ├── api/                        # API services
│   │   ├── axios.ts               # Axios instance + interceptors
│   │   ├── auth.api.ts
│   │   ├── users.api.ts
│   │   ├── roles.api.ts
│   │   ├── permissions.api.ts
│   │   ├── document-types.api.ts
│   │   ├── documents.api.ts
│   │   └── local.service.ts       # localStorage CRUD service
│   ├── types/                      # TypeScript types
│   ├── stores/                     # Zustand state management
│   ├── utils/                      # Utility functions
│   ├── layouts/                    # MainLayout, AuthLayout
│   └── pages/
│       ├── auth/
│       │   ├── LoginPage.tsx
│       │   └── ChangePasswordPage.tsx
│       ├── dashboard/              # DashboardPage.tsx
│       ├── users/                  # Users management pages
│       ├── roles/                  # Roles management pages
│       ├── permissions/            # Permissions view
│       ├── document-types/         # Document types CRUD
│       ├── documents/              # Document management
│       ├── units/                  # Unit management (hierarchical)
│       └── equipment/              # Equipment management + maintenance history
├── index.html
├── package.json
├── vite.config.ts
├── tsconfig.json
└── .env
```

---

## 🔑 Vai trò & Quyền hạn

### 3 Vai trò chính
1. **SUPER_ADMIN**
   - Tất cả quyền
   - Quản lý người dùng, vai trò, quyền hạn
   - Quản lý danh mục đơn vị
   - Quản lý tài liệu

2. **ADMIN**
   - Quản lý người dùng
   - Quản lý danh mục đơn vị
   - Quản lý loại tài liệu
   - Quản lý tài liệu
   - Xem trang bị

3. **USER**
   - Xem tài liệu
   - Xem trang bị kỹ thuật

### 15 Quyền hạn (Permissions)
- `CREATE_USER`, `UPDATE_USER`, `DELETE_USER`, `VIEW_USER`, `BLOCK_USER`
- `ASSIGN_ROLE`
- `CREATE_UNIT`, `UPDATE_UNIT`, `DELETE_UNIT`, `DELETE_ALL_UNITS`, `VIEW_UNIT`
- `CREATE_ROLE`, `UPDATE_ROLE`, `DELETE_ROLE`, `VIEW_ROLE`

---

## 💾 Lưu trữ dữ liệu

### Backend (Base de dữ liệu)
- **Database:** PostgreSQL (cấu hình trong `.env` của BE)
- **Entities:** User, Role, Permission, UserRole, RolePermission, Document, DocumentType, Blacklist

### Frontend (localStorage)
- **Units:** Lưu trong browser localStorage với key `ql-units`
- **Equipment:** Lưu trong browser localStorage với key `ql-equipment`
- **Auth:** Token và user info lưu trong `ql-auth-storage`

---

## 🔐 Bảo mật

- **JWT Token:** 15 phút expiry, không có refresh token endpoint
- **Password:** Hashed với bcrypt (10 salt rounds)
- **CORS:** Cho phép tất cả origins (có thể cấu hình)
- **Token Blacklist:** Logout sẽ blacklist JWT `jti`
- **Auto-logout:** Khi token hết hạn, tự động redirect tới login

---

## 🛠️ Teknoloji sử dụng

### Backend
- **Framework:** NestJS
- **Database:** PostgreSQL + TypeORM
- **Auth:** JWT + Passport
- **File Upload:** Multer

### Frontend
- **Framework:** React 18
- **Build Tool:** Vite
- **Package Manager:** npm
- **UI Library:** Ant Design 5
- **State Management:** Zustand
- **API Client:** Axios
- **Data Fetching:** @tanstack/react-query
- **Routing:** React Router v6
- **Form:** Ant Design Form + React Hook Form
- **Date:** dayjs
- **Excel:** xlsx
- **TypeScript:** Full type safety

---

## 📝 Hướng dẫn sử dụng

### 1. Tài khoản mặc định
Sau khi seed dữ liệu (run `npm run seed` ở BE), bạn sẽ có:
- Email: `admin@example.com`
- Password: `Admin@123` (hay theo như seed)

### 2. Tạo người dùng mới
1. Đăng nhập với tài khoản SUPER_ADMIN
2. Vào **Quản lý người dùng**
3. Nhấn **Tạo người dùng**
4. Nhập email, password, họ tên
5. Nhấn **Tạo mới**
6. Gán vai trò bằng nút **Gán vai trò**

### 3. Quản lý đơn vị phân cấp
1. Vào **Danh mục đơn vị**
2. Nhấn **Thêm đơn vị gốc** (level 0)
3. Mã sẽ tự động là `001`, `002`, ...
4. Chọn đơn vị, nhấn **+** để thêm đơn vị con
5. Mã tự động thành `001.001`, `001.002`, ...

### 4. Đăng ký trang bị
1. Vào **Danh mục trang bị**
2. Nhấn **Thêm trang bị**
3. Chọn loại (TBN1, TBN2, Vật tư)
4. Chọn đơn vị quản lý
5. Nhấn **Thêm mới**

### 5. Thêm lịch sử bảo dưỡng
1. Vào **Danh mục trang bị**
2. Nhấn nút **Lịch sử** (icon hoạt động) ở trang bị TBN1 hoặc TBN2
3. Nhập: ngày, vật tư, cấp, người thực hiện
4. Nhấn **Thêm**

### 6. Tải lên tài liệu
1. Vào **Quản lý tài liệu**
2. Nhấn **Tải lên tài liệu**
3. Kéo thả hoặc chọn tệp (tối đa 10 tệp, 50MB mỗi cái)
4. Nhập thông tin: tiêu đề, tác giả, loại tài liệu (optional)
5. Nhấn **Tải lên**

---

## 🐛 Xử lý sự cố

### Lỗi CORS
- Kiểm tra `CORS` config trong BE `main.ts`
- Đảm bảo frontend URL được phép

### Token hết hạn
- Access token là 15 phút
- Khi hết hạn, bạn sẽ bị redirect tới trang login
- Đăng nhập lại

### localStorage không đồng bộ
- Units/Equipment được lưu trên browser
- Mỗi browser là một "instance" riêng
- Có thể xuất/nhập JSON để đồng bộ dữ liệu

### Lỗi upload
- Kiểm tra kích thước tệp (max 50MB)
- Kiểm tra MIME type
- Avatar: JPEG/PNG, max 2MB

---

## 📚 API Endpoints

Xem file [BE/README.md](../BE/README.md) để danh sách đầy đủ các API endpoints.

### Auth
- `POST /auth/login`
- `POST /auth/logout`
- `GET /auth/profile`
- `PUT /auth/change-password`

### Users
- `GET /users/list-all-user`
- `POST /users/create-user`
- `PUT /users/update-user`
- `DELETE /users/delete-user`
- `PATCH /users/block-user`
- `POST /users/assign-role`
- `POST /users/upload-avatar`

### Roles & Permissions
- `GET /roles/list-all-role`
- `POST /roles/create-role`
- `PUT /roles/update-role/:roleId`
- `DELETE /roles/delete-role/:roleId`
- `GET /permissions/list-all-permission`

### Documents
- `GET /documents`
- `POST /documents/upload`
- `POST /documents/upload-multiple`
- `GET /documents/:id/download`
- `DELETE /documents/:id`

### Document Types
- `GET /document-types`
- `POST /document-types`
- `GET /document-types/:id`
- `PATCH /document-types/:id`
- `DELETE /document-types/:id`

---

## 🎨 Giao diện

- **Color Scheme:** Xanh đậm (#1a3a6b)
- **Component Library:** Ant Design 5
- **Layout:** Sidebar + Top header
- **Responsive:** Tương thích mobile, tablet, desktop

---

## 🚀 Mở rộng trong tương lai

- [ ] Kết nối Units & Equipment API với Backend (thay thế localStorage)
- [ ] Audit Log: Lịch sử thao tác người dùng
- [ ] Khóa dữ liệu sau khi báo cáo
- [ ] Import/Export Excel cho Units & Equipment
- [ ] Báo cáo nâng cao (PDF, biểu đồ)
- [ ] Multi-language support (Vietnamese + English)
- [ ] Dark mode
- [ ] 2FA (Two-Factor Authentication)
- [ ] Role-based printing/export reports

---

## 📞 Hỗ trợ

Nếu gặp vấn đề:
1. Kiểm tra console (F12 DevTools)
2. Xem Network tab để debug API calls
3. Check BE logs (terminal nơi chạy `npm start`)
4. Xóa localStorage: `localStorage.clear()`

---

## 📄 License

Internal use only — Military/Government purposes

---

**Phiên bản:** 1.0.0  
**Cập nhật lần cuối:** 26/03/2026
