# Architecture & Project Structure

## 🏗️ Tổng quan kiến trúc

```
┌──────────────────────────────────────────────────────────────┐
│                   ADMIN_FE (React + Vite)                    │
│  ┌─────────────┐  ┌──────────┐  ┌────────────┐  ┌──────────┐ │
│  │ Pages       │  │ API      │  │ State      │  │ Utils    │ │
│  │ (Components)│  │ Services │  │ (Zustand)  │  │ Helpers  │ │
│  └─────────────┘  └──────────┘  └────────────┘  └──────────┘ │
│         │              │              │             │         │
│         └──────────────┴──────────────┴─────────────┘         │
│                       │                                       │
│                   Axios (HTTP)                                │
│                   Bearer JWT                                   │
│                       │                                       │
└───────────────────────┼───────────────────────────────────────┘
                        │
                   (Port 3000)
                        │
           ┌────────────┴────────────┐
           │                         │
      CORS + JSON                REST API
           │                         │
           └────────────┬────────────┘
                        │
┌───────────────────────┼─────────────────────────────────────┐
│              Backend (BE - NestJS)                          │
│                   (Port 8080)                               │
│                                                             │
│  ┌──────────────┐  ┌──────────────┐  ┌─────────────────┐  │
│  │ Controllers  │  │ Services     │  │ Database (PG)   │  │
│  │ - Auth       │  │ - Auth       │  │ - Users         │  │
│  │ - Users      │  │ - Users      │  │ - Roles         │  │
│  │ - Roles      │  │ - Roles      │  │ - Permissions   │  │
│  │ - Documents  │  │ - Documents  │  │ - Documents     │  │
│  │ - etc        │  │ - etc        │  │ - Blacklist(JWT)│  │
│  └──────────────┘  └──────────────┘  └─────────────────┘  │
│                                                             │
│  ┌──────────────────────────────────────────────────────┐  │
│  │ TypeORM Entities & Relations                         │  │
│  │ (User ←→ Role ←→ Permission) ←→ UserRole, RolePerms  │  │
│  └──────────────────────────────────────────────────────┘  │
│                                                             │
│  ┌──────────────┐  ┌─────────────────────────────────┐     │
│  │ File Storage │  │ Utilities                       │     │
│  │ ./uploads/   │  │ - JWT Strategy & Guards         │     │
│  │ - avatar/    │  │ - Permission Decorators         │     │
│  │ - doc/       │  │ - Interceptors                  │     │
│  └──────────────┘  └─────────────────────────────────┘     │
│                                                             │
└─────────────────────────────────────────────────────────────┘
```

---

## 🎯 Data Flow

### Login Flow
```
1. User enters email + password → LoginPage
2. POST /auth/login
   ├─ Validate credentials
   ├─ Hash password comparison (bcrypt)
   ├─ Generate JWT token (expires 15 min)
   └─ Return { accessToken }
3. Store token in Zustand + localStorage
4. GET /auth/profile
   ├─ Extract JWT from header
   ├─ Validate JWT + check blacklist
   └─ Return user object
5. Store user in Zustand + localStorage
6. Redirect to /dashboard
```

### API Request Flow (with Auth)
```
1. User triggers API call (e.g., getUsers)
2. API service calls apiClient.get('/users/...')
3. Axios Request Interceptor:
   ├─ Get token from Zustand
   └─ Add header: Authorization: Bearer <token>
4. NestJS Backend receives:
   ├─ JwtStrategy extracts token
   ├─ Validates JWT signature
   ├─ Checks jti in Blacklist table
   ├─ Guards check @Roles() decorators
   └─ Executes controller method
5. Response (success) → Axios Response Interceptor
6. Component receives data + renders UI
```

### Logout Flow
```
1. User clicks Logout
2. POST /auth/logout
   ├─ Extract jti from JWT
   ├─ Insert into Blacklist table
   └─ Return success
3. Clear Zustand auth state
4. Clear localStorage
5. Redirect to /login
6. Next login: blacklist is checked, old JWT rejected
```

---

## 🔐 Security Implementation

### JWT Token Structure
```json
{
  "id": "user-uuid",
  "email": "user@example.com",
  "roles": ["ADMIN", "USER"],
  "jti": "random-uuid",
  "iat": 1234567890,
  "exp": 1234571490   /* 15 minutes later */
}
```

### Password Security
- Hashed with bcrypt (10 salt rounds)
- Never stored in JWT payload
- Always compared server-side

### Token Blacklist Strategy
- On logout: store JWT's `jti` in `Blacklist` table
- On every request: check if `jti` is in blacklist
- Prevents reuse of invalidated tokens
- Stores expiration time for cleanup

### CORS & Headers
```typescript
origin: true,  // Accept all origins (configurable)
credentials: true,
methods: 'GET, HEAD, PUT, PATCH, POST, DELETE, OPTIONS',
headers: 'Content-Type, Accept, Authorization'
```

---

## 📁 Frontend File Organization

### API Layer (`src/api/`)
```typescript
// Each file = 1 resource
- auth.api.ts       → /auth endpoints
- users.api.ts      → /users endpoints
- roles.api.ts      → /roles endpoints
- document-types.api.ts
- documents.api.ts
- local.service.ts  → Browser localStorage (Units, Equipment)
- axios.ts          → Configured axios client + interceptors
```

**Pattern:**
```typescript
export const resourceApi = {
  listAll: (params) => apiClient.get('/resource', { params }),
  create: (data) => apiClient.post('/resource', data),
  update: (id, data) => apiClient.put(`/resource/${id}`, data),
  delete: (id) => apiClient.delete(`/resource/${id}`),
};
```

### State Management (`src/stores/`)
- **Zustand:** Lightweight, persistent auth store
- **Key:** `ql-auth-storage`
- **Stores:** `{ token, user, isAuthenticated }`
- **Persisted:** Survives page refresh

### Components Structure
```
pages/
├── auth/
│   ├── LoginPage.tsx          # @Public route, form validation
│   └── ChangePasswordPage.tsx # Protected, requires JWT
├── dashboard/
│   └── DashboardPage.tsx      # Stats cards, recent users table
├── users/
│   ├── index.tsx              # Main table, filters, pagination
│   ├── UserFormModal.tsx       # Create/Edit form modal
│   └── AssignRoleModal.tsx     # Role assignment modal
├── roles/                      # Similar structure
├── permissions/
├── document-types/
├── documents/
│   ├── index.tsx              # Search, filter, upload
│   └── DocumentUploadModal.tsx # File upload, metadata form
├── units/                      # Hierarchical tree (localStorage)
└── equipment/                  # CRUD + maintenance history
    └── MaintenanceHistoryModal.tsx
```

### Utils & Helpers
```typescript
formatFileSize()      → 1234567 → "1.23 MB"
formatDate()          → "2026-03-26T..." → "26/03/2026"
getUserDisplayName()  → { firstName, lastName, email } → "Nguyễn Văn A"
getUserRoleNames()    → userRoles[] → ["ADMIN", "USER"]
exportAsJson()        → data → download JSON file
```

---

## 🗄️ Database Schema (Backend)

### Main Entities
```sql
Users
├── id (UUID, PK)
├── email (unique)
├── password (bcrypt)
├── firstName, lastName (optional)
├── avatarUrl (path to file)
├── blocked (boolean)
├── lastLogin (timestamp)
└── refreshToken (for future use)

Roles
├── id (UUID, PK)
├── name (unique)
└── description

Permissions
├── id (UUID, PK)
├── name (unique)
└── description

UserRole (many-to-many)
├── id (UUID, PK)
├── userId (FK → Users)
└── roleId (FK → Roles)

RolePermission (many-to-many)
├── id (UUID, PK)
├── roleId (FK → Roles)
└── permissionId (FK → Permissions)

Documents
├── id (UUID, PK)
├── title, author (optional)
├── filename (random name)
├── originalName (user uploaded name)
├── path (file system path)
├── size, mimetype
└── documentTypeId (FK)

DocumentType
├── id (int, auto-increment)
├── name (unique)
└── description

Blacklist (JWT Tokens)
├── id (UUID, PK)
├── token (JWT jti string, unique)
└── expiredAt (timestamp for cleanup)
```

### Constraints
- `UserRole`: Unique constraint on (userId, roleId) — prevent duplicates
- `RolePermission`: Unique on (roleId, permissionId)
- CASCADE delete: removing role removes all UserRole & RolePermission records

---

## 💾 localStorage Keys (Frontend)

| Key | Type | Purpose | Persists |
|-----|------|---------|----------|
| `ql-auth-storage` | JSON | { token, user, isAuthenticated } | Yes (survival page refresh) |
| `ql-units` | JSON Array | All units (hierarchical) | Yes |
| `ql-equipment` | JSON Array | All equipment + maintenance | Yes |

### localStorage JSON Examples

**Units:**
```json
[
  {
    "id": "uuid-1",
    "code": "001",
    "name": "Trung đoàn X",
    "parentId": null,
    "level": 0,
    "commander": "Đại tá Nguyễn",
    "createdAt": "2026-03-26T..."
  },
  {
    "id": "uuid-2",
    "code": "001.001",
    "name": "Tiểu đoàn 1",
    "parentId": "uuid-1",
    "level": 1,
    "commander": "Thượng tá Trần",
    "createdAt": "2026-03-26T..."
  }
]
```

**Equipment:**
```json
[
  {
    "id": "uuid-eq-1",
    "name": "Súng trường M16",
    "symbol": "AR-15",
    "category": "TBN1",
    "qualityLevel": "Loại 1",
    "unitId": "uuid-1",
    "quantity": 50,
    "maintenanceHistory": [
      {
        "id": "uuid-maint",
        "date": "2026-03-20T...",
        "materials": "Dầu súng",
        "level": "Tiểu đoàn",
        "performer": "Trần Văn B",
        "notes": "Bảo dưỡng định kỳ"
      }
    ],
    "createdAt": "2026-03-26T..."
  }
]
```

---

## 🔄 Request/Response Cycle

### Success Case ✅
```
Frontend (React)
    │
    ├─ API Call: usersApi.listAll({ page: 1, pageSize: 10 })
    │
    ├─ Axios Request
    │  └─ header: Authorization: Bearer <token>
    │
    ├─ Network → Backend (NestJS)
    │
    ├─ Backend Processing
    │  ├─ JwtStrategy.validate() → extracts & validates JWT
    │  ├─ Blacklist check → jti not in blacklist ✓
    │  ├─ @Roles(['ADMIN']) guard → user has role ✓
    │  ├─ UsersService.findAll() → query DB
    │  └─ Response: { data: [...], total: 100, page: 1, pageSize: 10 }
    │
    └─ Frontend: useQuery → success → render table
```

### Error Cases ❌

**Case 1: Invalid/Expired JWT**
```
Backend rejects: 401 Unauthorized
└─ Axios interceptor catches 401
   └─ useAuthStore.clearAuth()
   └─ window.location.replace('/login')
```

**Case 2: User lacks permission**
```
Backend rejects: 403 Forbidden
└─ Component shows error message
└─ User stays on page
```

**Case 3: Network error**
```
Axios catch
└─ Component shows: "Network error — please try again"
└─ User can retry
```

---

## 🛠️ Development Workflow

### Adding a new Feature

1. **Backend:**
   - Create Entity (if needed)
   - Create Service method
   - Add Controller endpoint
   - Add @Roles/@Permissions guards if needed

2. **Database:**
   - Create TypeORM migration
   - Run migration: `npm run typeorm -- migration:run`

3. **Frontend Types:**
   - Add TypeScript type to `src/types/index.ts`
   - Add API service method to `src/api/resource.api.ts`

4. **Frontend Component:**
   - Create page component: `src/pages/feature/`
   - Use `useQuery` for fetching
   - Add form modal for CRUD

5. **Routing:**
   - Add route to `src/App.tsx`
   - Add menu item to `src/layouts/MainLayout.tsx`

---

## 📊 Query Performance

### React Query Caching
```typescript
// queryKey → cache key
// staleTime → how long data stays fresh (30s default)
// retry → retry failed requests (1 time default)

useQuery({
  queryKey: ['users', page, pageSize],  // Unique ID
  queryFn: () => usersApi.listAll(...), // Fetch function
  staleTime: 30_000,                     // 30 seconds
});

// Invalidate (refetch):
queryClient.invalidateQueries({
  queryKey: ['users']  // All 'users' queries refetch
});
```

### Pagination Strategy
```typescript
// Load on demand (not infinite scroll)
pagination={{
  current: page,
  pageSize,
  total,
  onChange: (p, ps) => { setPage(p); setPageSize(ps); }
}}
```

---

## 🚀 Performance Optimizations

1. **Code Splitting:** Lazy-loaded pages via React.lazy()
2. **Bundle Size:** ~450KB gzipped (Ant Design is large)
3. **Image Optimization:** Avatar URLs lazy-loaded
4. **localStorage:** Prevents re-login on page refresh
5. **React Query:** Automatic caching & background refetch

---

## 🔍 Debugging Tips

### Browser DevTools
```javascript
// Terminal in DevTools Console:
localStorage.getItem('ql-auth-storage')         // View auth state
JSON.parse(localStorage.getItem('ql-units'))    // View units
zustand_store_name                              // Access store directly (if exposed)
```

### Network Tab (F12)
- Check request headers: `Authorization: Bearer ...`
- Check response status: 200, 401, 403, 500, etc.
- Check response body: `{ data, message }` format

### Backend Logs
```bash
# Terminal where `npm run start:dev` running:
[Nest] 12345 - 03/26/2026 10:30:45    LOG [NestFactory] Application initialized
```

---

## 📝 Notes

- **Token lifetime:** 15 min (set in BE `auth.service.ts`)
- **File upload:** Max 50MB per doc, 2MB per avatar
- **Units/Equipment:** localStorage is single-browser only (no sync between tabs)
- **CORS:** Allows all origins in dev (restrictive in production)
- **Refresh token:** Field exists but endpoint not implemented

---

**Document Version:** 1.0.0  
**Last Updated:** 26/03/2026
