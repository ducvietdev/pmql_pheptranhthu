# HƯỚNG DẪN CÀI ĐẶT & CHẠY

## 📌 Điều kiện chuẩn bị

- **Node.js** 16+ (khuyên 18+)
- **npm** 8+
- **PostgreSQL** 12+ (cho Backend)
- **Git** (optional)
- **Postman** hoặc **Thunder Client** (optional, để test API)

---

## 🔧 Backend Setup (NestJS)

### 1. Điều chỉnh cấu hình database
Tạo file `.env` trong thư mục `BE/`:

```env
DATABASE_URL=postgresql://username:password@localhost:5432/ql_trang_bi
JWT_SECRET=your_super_secret_jwt_key_here_at_least_32_chars_long
PORT=8080
NODE_ENV=development
```

### 2. Khởi tạo database
```bash
cd BE
npm install

# Tạo/migrate database schema (TypeORM)
npm run typeorm -- migration:run

# Hoặc nếu bạn muốn tạo lại từ đầu:
# npm run typeorm -- schema:drop
# npm run typeorm -- migration:run
# npm run seed
```

### 3. Chạy Backend
```bash
# Development mode (với hot-reload)
npm run start:dev

# Production mode
npm run build
npm start
```

Backend sẽ chạy tại: **http://localhost:8080**
- Swagger UI tại: http://localhost:8080/api

---

## 🎨 Frontend Setup (React + Vite)

### 1. Cài đặt dependencies
```bash
cd ADMIN_FE
npm install
```

### 2. Cấu hình API endpoint
Tạo file `.env` trong thư mục `ADMIN_FE/`:

```env
VITE_API_URL=http://localhost:8080
```

### 3. Chạy Frontend (Development)
```bash
npm run dev
```

Frontend sẽ chạy tại: **http://localhost:3000**

Truy nhập vào:
```
http://localhost:3000
```

### 4. Production Build
```bash
npm run build     # Tạo bundle tối ưu → dist/
npm run preview   # Preview bản build
```

---

## 🧪 Test ứng dụng

### 1. Đăng nhập
- **Email:** `admin@example.com` (nếu đã seed)
- **Password:** `Admin@123` (hoặc theo seed setup)

### 2. Các test case chính

#### Test User Management
1. Đi tới **Quản lý người dùng**
2. Tạo người dùng mới
3. Chỉnh sửa thông tin
4. Gán vai trò
5. Tải lên avatar
6. Khóa/Mở khóa tài khoản
7. Xóa người dùng

#### Test Unit Management
1. Tạo đơn vị gốc → mã: 001
2. Thêm đơn vị con → mã: 001.001
3. Kiểm tra mã tự động tăng: 001.002, 001.003,...
4. Xuất JSON và nhập lại

#### Test Equipment Management
1. Tạo trang bị TBN1
2. Thêm lịch sử bảo dưỡng
3. Chỉnh sửa phân cấp chất lượng
4. Xuất Excel và JSON

#### Test Document Management
1. Tải lên 1-3 tài liệu (PDF, Word, Excel)
2. Tìm kiếm theo tiêu đề, tác giả
3. Lọc theo loại tài liệu
4. Tải xuống
5. Xóa tài liệu

---

## 🛠️ Troubleshooting

### Vấn đề: "Cannot find module 'axios'"
**Giải pháp:**
```bash
cd ADMIN_FE
npm install
npm install axios
```

### Vấn đề: "ECONNREFUSED 127.0.0.1:8080"
**Giải pháp:**
1. Kiểm tra Backend có đang chạy không: `http://localhost:8080`
2. Kiểm tra port 8080 trong file `.env` của BE
3. Restart Backend: `Ctrl+C` → `npm run start:dev`

### Vấn đề: "port 3000 is already in use"
**Giải pháp:**
```bash
# Thay đổi port trong vite.config.ts:
server: { port: 3001 }

# Hoặc tìm và kill process:
netstat -ano | findstr :3000
taskkill /PID <PID> /F
```

### Vấn đề: "Cannot POST /auth/login"
**Giải pháp:**
1. Kiểm tra VITE_API_URL trong `.env` của FE
2. Kiểm tra BE port có đúng không
3. Restart cả BE và FE

### Vấn đề: Browser localStorage bị xóa
**Giải pháp:**
1. Data Units và Equipment được lưu ở browser localStorage
2. Mở DevTools (F12) → Application → Local Storage
3. Export dữ liệu trước khi xóa

---

## 🔐 Seed dữ liệu ban đầu (Optional)

### Backend seed
```bash
cd BE
npm run seed
```

Điều này sẽ tạo:
- 15 Permissions (quyền hạn)
- 3 Roles: SUPER_ADMIN, ADMIN, USER
- 1 admin user: `admin@example.com`

### Frontend seed (Tự động)
Units và Equipment được create bằng tay qua UI.

---

## 📊 Database schema

### Các bảng chính (Backend)
1. **users** - Người dùng
2. **roles** - Vai trò
3. **permissions** - Quyền hạn
4. **user_role** - Quan hệ user-role (many-to-many)
5. **role_permission** - Quan hệ role-permission (many-to-many)
6. **documents** - Tài liệu
7. **document_types** - Loại tài liệu
8. **blacklist** - Token blacklist (logout)

### localStorage keys (Frontend)
- `ql-auth-storage` - Auth state (token, user)
- `ql-units` - Danh sách đơn vị (JSON)
- `ql-equipment` - Danh sách trang bị + lịch sử (JSON)

---

## ▶️ Quick Start (Tóm tắt)

### Terminal 1 - Backend
```bash
cd d:\DEVELOPER\QLTheoDoiTinhTrangKyThuat\BE
npm install
# Tạo file .env với DATABASE_URL và JWT_SECRET
npm run start:dev
# Chạy server trên port 8080
```

### Terminal 2 - Frontend
```bash
cd d:\DEVELOPER\QLTheoDoiTinhTrangKyThuat\ADMIN_FE
npm install
npm run dev
# Chạy dev server trên port 3000
```

### Browser
```
http://localhost:3000
Email: admin@example.com (sau khi seed)
Password: Admin@123
```

---

## 📝 Ghi chú quan trọng

1. **JWT Token:** 15 phút expiry → tự động logout nếu không hoạt động
2. **Documents:** Lưu trên đĩa cứng tại `./BE/uploads/doc/`
3. **Avatar:** Lưu tại `./BE/uploads/avatar/`
4. **Units/Equipment:** Chỉ lưu trên browser (localStorage), chưa có backend
5. **CORS:** Header Authorization: `Bearer <token>`

---

## 🚀 Deploy (Production)

### Build Frontend
```bash
cd ADMIN_FE
npm run build
# Tạo folder dist/ với bundle tối ưu
```

### Build Backend
```bash
cd BE
npm run build
npm start
```

### Deploy Frontend (Nginx)
```nginx
server {
    listen 80;
    server_name your-domain.com;
    
    root /path/to/ADMIN_FE/dist;
    
    location / {
        try_files $uri $uri/ /index.html;
    }
    
    location /api {
        proxy_pass http://localhost:8080;
    }
}
```

---

## 📞 Cần giúp?

Kiểm tra:
1. Browser DevTools (F12) → Console tab → có error không
2. Network tab → API calls có success không
3. Backend logs → Terminal window

❌ **Không xóa node_modules** — chỉ làm mất thời gian, hãy dùng `npm install` lại
✅ **Restart services** nếu thay đổi `.env`

---

**Version:** 1.0.0 | **Updated:** 26/03/2026
