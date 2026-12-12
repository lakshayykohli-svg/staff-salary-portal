# Staff Salary & Advance Slip Management Portal — Full Specification

## 1. Project Overview
Build a fast, responsive, mobile-first internal web portal for managing staff **Salary Slips** and **Advance Slips** across **4 business outlets**:
1. **Pitampura**
2. **Paschim Vihar**
3. **Gurugram**
4. **Faridabad**

All slip files (images/PDFs) must be uploaded to and stored privately in **Google Drive** (organized automatically into folders) while being instantly searchable and viewable directly inside the portal.

---

## 2. Tech Stack (100% Free Tier Compatible)
- **Framework:** Next.js 15+ (App Router, TypeScript)
- **Styling:** Tailwind CSS + Lucide React icons (clean, high-contrast, mobile-first UI with touch-friendly buttons)
- **Database:** PostgreSQL (Neon) with **Prisma ORM**
- **Authentication:** Custom session auth using `bcryptjs` (password hashing) and `jose` (signed `HttpOnly`, `Secure`, `SameSite=Lax` JWT cookies)
- **File Storage:** Google Drive API v3 (`googleapis` npm package) using OAuth2 Refresh Token with the `https://www.googleapis.com/auth/drive.file` scope
- **Client Image Compression:** `browser-image-compression` (compresses uploaded images in browser to max `1600px` / `<= 400KB` before upload to ensure fast 4G uploads and stay under Vercel's 4.5MB serverless body limit)

---

## 3. Environment Variables (Already Present in `.env.local` — Do Not Overwrite)
Ensure `.env.local` is listed in `.gitignore`. The following keys are already configured:

    DATABASE_URL="postgresql://..."
    JWT_SECRET="..."
    MASTER_NAME="..."
    MASTER_USERNAME="..."
    MASTER_PASSWORD="..."
    GOOGLE_CLIENT_ID="..."
    GOOGLE_CLIENT_SECRET="..."
    GOOGLE_REFRESH_TOKEN="..."

Note: Do NOT require `GOOGLE_DRIVE_ROOT_FOLDER_ID`. Because this app uses the `drive.file` scope on a personal Gmail account, the app must automatically create and cache its own root folder (`Staff_Salary_Portal`) in Google Drive on first upload.

---

## 4. Database Schema (`prisma/schema.prisma` — PostgreSQL)

Create the following models:

1. **`PortalConfig`**
   - `key`: String (Primary Key, e.g., `"DRIVE_ROOT_FOLDER_ID"`)
   - `value`: String (Stores the auto-created `Staff_Salary_Portal` Google Drive folder ID)
   - `updatedAt`: DateTime

2. **`Outlet`**
   - `id`: String (CUID, Primary Key)
   - `name`: String (Unique — pre-seeded with `Pitampura`, `Paschim Vihar`, `Gurugram`, `Faridabad`)
   - `driveFolderId`: String? (Caches the outlet's Google Drive folder ID)
   - `createdAt`: DateTime

3. **`User`**
   - `id`: String (CUID, Primary Key)
   - `name`: String (Display name, e.g., `"Pitampura Manager"`)
   - `username`: String (Unique, lowercase, trimmed — no email required)
   - `passwordHash`: String (bcrypt hash)
   - `role`: Enum `Role` (`MASTER`, `OUTLET_USER`)
   - `isActive`: Boolean (Default `true` — setting to `false` immediately revokes access)
   - `createdAt`: DateTime
   - `updatedAt`: DateTime
   - Relations: `outlets` (many-to-many via `UserOutlet` join table so a user can be assigned 1 outlet or multiple outlets)

4. **`UserOutlet`**
   - `userId`: String (FK -> User, onDelete Cascade)
   - `outletId`: String (FK -> Outlet, onDelete Cascade)
   - Composite PK: `[userId, outletId]`

5. **`Employee`**
   - `id`: String (CUID, Primary Key)
   - `empCode`: String (e.g., `"08"`, `"104"`, `"EMP-12"`)
   - `name`: String (e.g., `"Manoj"`)
   - `outletId`: String (FK -> Outlet)
   - `driveFolderId`: String? (Caches the employee's Drive folder ID)
   - `salaryFolderId`: String? (Caches the employee's `Salary` subfolder ID)
   - `advanceFolderId`: String? (Caches the employee's `Advance` subfolder ID)
   - `isActive`: Boolean (Default `true`)
   - `createdAt`: DateTime
   - Unique Constraint: `@@unique([outletId, empCode])` (Prevents duplicate employee IDs within the same outlet)
   - Indexes: `@@index([outletId, name])` and `@@index([outletId, empCode])`

6. **`Slip`**
   - `id`: String (CUID, Primary Key)
   - `employeeId`: String (FK -> Employee, onDelete Cascade)
   - `outletId`: String (FK -> Outlet)
   - `type`: Enum `SlipType` (`SALARY`, `ADVANCE`)
   - `slipDate`: DateTime (The date selected by the user during upload)
   - `note`: String? (Optional short note/amount for quick reference)
   - `driveFileId`: String (Google Drive File ID)
   - `fileName`: String
   - `mimeType`: String (`image/jpeg`, `image/png`, `image/webp`, `application/pdf`)
   - `fileSize`: Int
   - `uploadedById`: String (FK -> User)
   - `createdAt`: DateTime
   - Indexes: `@@index([employeeId, slipDate(sort: Desc)])` and `@@index([outletId, type, slipDate(sort: Desc)])`

Include a `prisma/seed.ts` script that idempotently creates the 4 outlets (`Pitampura`, `Paschim Vihar`, `Gurugram`, `Faridabad`) and the initial `MASTER` user from `MASTER_NAME`, `MASTER_USERNAME`, and `MASTER_PASSWORD`.

---

## 5. Roles, Permissions & Security Rules (STRICT ENFORCEMENT)

### A. Authentication & Instant Access Revocation
- Login takes `username` + `password`.
- **Critical Security Rule:** Every protected API route and server component must verify BOTH the JWT signature AND query `User.isActive` (and assigned `outletIds`) from PostgreSQL.
- When the Master User clicks **"Revoke Access"** on any user, `isActive` is set to `false` in the database. That user's active session is immediately rejected (`401 Unauthorized` + cookie cleared + redirect to `/login`) on their very next request.

### B. Master User Capabilities (`role === 'MASTER'`)
1. **All-Outlet Access:** Can view, filter, and search employees and slips across all 4 outlets simultaneously or filter by a specific outlet pill (`All`, `Pitampura`, `Paschim Vihar`, `Gurugram`, `Faridabad`).
2. **User Management Panel (`/users`):**
   - **Create User:** Set Full Name, Username, Password, and check which Outlet(s) they have access to.
   - **Edit User:** Update name, reassign outlet permissions, or reset their password.
   - **Revoke / Restore Access:** One-click toggle to immediately revoke access (deactivate) or restore access. Allow permanent deletion only if the user has not uploaded any slips (otherwise keep soft-revoked to preserve audit logs).
3. **Employee & Slip Management:** Can create employees in any outlet, upload Salary/Advance slips, view complete date-wise history for any employee, view files inside the portal, and delete erroneous slips (which also trashes/deletes the file in Google Drive).

### C. Outlet User Capabilities (`role === 'OUTLET_USER'`)
1. **Strict Outlet Isolation:** Can ONLY view employees, create employees, upload slips, and view files belonging to their assigned outlet(s).
2. Every backend API (`GET/POST /api/employees`, `GET/POST /api/slips`, `GET /api/slips/[id]/file`) MUST verify that the requested `outletId` or record's `outletId` is inside the logged-in user's assigned outlets. If not, return `403 Forbidden`.
3. Cannot access `/users` or Master admin APIs.

---

## 6. Google Drive Integration Architecture (`lib/googleDrive.ts`)

### A. Authentication
- Use `google.auth.OAuth2(GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET)` with `setCredentials({ refresh_token: GOOGLE_REFRESH_TOKEN })`.

### B. Automatic Folder Hierarchy (`drive.file` Safe)
Organize uploaded files cleanly in Google Drive:

    Staff_Salary_Portal/
      ├── Pitampura/
      │     └── 08_Manoj/
      │           ├── Salary/
      │           │     └── 2026-12-01_Salary_08_Manoj.jpg
      │           └── Advance/
      │                 └── 2026-12-10_Advance_08_Manoj.pdf
      ├── Paschim Vihar/
      ├── Gurugram/
      └── Faridabad/

- **Auto Root Folder Creation:** Look up `DRIVE_ROOT_FOLDER_ID` in `PortalConfig`. If missing (or trashed/404 in Drive), search Drive for a non-trashed folder named `Staff_Salary_Portal` created by this app; if none exists, create it and save its ID in `PortalConfig`.
- **Folder ID Caching:** Cache `Outlet.driveFolderId`, `Employee.driveFolderId`, `Employee.salaryFolderId`, and `Employee.advanceFolderId` in PostgreSQL so repeat uploads need only **1 Google Drive API call**. If any cached folder returns 404, recreate it automatically and update PostgreSQL.

### C. Secure In-Portal File Viewing (Proxy Stream)
- Route: `GET /api/slips/[id]/file`
- Steps:
  1. Authenticate user & check `isActive`.
  2. Fetch `Slip` from PostgreSQL.
  3. Verify `user.role === 'MASTER'` OR `user.outletIds.includes(slip.outletId)`.
  4. Stream file bytes from Google Drive API (`drive.files.get({ fileId, alt: 'media' }, { responseType: 'stream' })`).
  5. Return response with `Content-Type: slip.mimeType`, `Content-Disposition: inline; filename="..."`, and `Cache-Control: private, max-age=86400`.
- Support optional `?download=1` query param to switch to `Content-Disposition: attachment` for the Download button.

---

## 7. API Routes Specification
- `POST /api/auth/login` — Validate username/password + `isActive === true`, set HttpOnly cookie.
- `POST /api/auth/logout` — Clear cookie.
- `GET /api/auth/me` — Return current user profile, role, and assigned outlets.
- `GET /api/outlets` — Return outlets accessible to the current user (all 4 for Master, assigned only for Outlet User).
- `GET /api/employees?search=&outletId=` — Instant search across `name`, `empCode`, or combined `"name empCode"` (case-insensitive). Returns employees with total salary/advance slip counts and latest slip date.
- `POST /api/employees` — Create employee (`name`, `empCode`, `outletId`). Enforces outlet access and unique `empCode` per outlet.
- `GET /api/employees/[id]` — Fetch employee details + complete list of slips ordered by `slipDate DESC, createdAt DESC`. Supports `?type=ALL|SALARY|ADVANCE` and `?month=YYYY-MM`.
- `POST /api/slips` — Accepts `multipart/form-data` (`employeeId`, `type` [`SALARY` | `ADVANCE`], `slipDate`, optional `note`, `file`). Validates file type (`image/jpeg`, `image/png`, `image/webp`, `application/pdf`) and max size (`4MB`). Uploads to Google Drive, saves metadata in PostgreSQL, returns created slip.
- `GET /api/slips/[id]/file` — Authenticated Google Drive proxy stream.
- `DELETE /api/slips/[id]` — (Master only, or uploader within 24h) Deletes slip record and moves file to trash in Google Drive.
- `GET /api/users` — (Master only) List all users with assigned outlets and active status.
- `POST /api/users` — (Master only) Create user (`name`, `username`, `password`, `outletIds[]`).
- `PATCH /api/users/[id]` — (Master only) Update `name`, `outletIds[]`, `isActive` (revoke/restore), or `password` (reset).

---

## 8. UI / UX Design & User Flows (Mobile-First)

### Design Principles
- **Speed First:** Searching an employee and uploading or viewing a slip must take **<= 3 taps**.
- **Mobile-First Layout:**
  - Sticky top header with app name, active outlet badge, and logout button.
  - Bottom navigation bar on mobile (`Employees`, `Add Staff`, and `Users` for Master only); clean left sidebar on desktop (`>= md`).
  - Large touch targets (`min-h-12`), clear color distinction between **Salary** (Emerald/Green badge) and **Advance** (Amber/Orange badge).
  - Clean, high-contrast light mode optimized for quick use on phones at shop counters.

### Screen 1: Login (`/login`)
- Minimal centered card with Username, Password (with show/hide eye toggle), and "Sign In" button.
- Clear error message for invalid credentials OR revoked access (`"Your access has been revoked. Contact Admin."`).

### Screen 2: Employee Directory / Home (`/`)
- **Outlet Filter Pills** (Master sees `All | Pitampura | Paschim Vihar | Gurugram | Faridabad`; Outlet User sees their assigned outlet badge).
- **Sticky Instant Search Bar:** Placeholder `"Search by Name or ID (e.g. Manoj or 08)..."`. Debounced (150ms) live filtering.
- **"+ Add Employee" Button / Floating Action Button:** Opens a fast modal/bottom sheet with Outlet selector (pre-selected if user has only 1 outlet), Employee Name (e.g., `Manoj`), and Employee ID (e.g., `08`). Submitting immediately opens that employee's profile so slips can be uploaded right away.
- **Employee Cards List:** Shows `Manoj` + prominent ID pill `#08`, Outlet tag (for Master), and slip summary (`12 Slips • Last: 10 Dec 2026`).

### Screen 3: Employee Detail, Upload & History (`/employees/[id]`)
- **Header:** Back button, `Manoj #08`, Outlet badge.
- **Primary Action Bar (2 Large Side-by-Side Buttons):**
  1. **"+ Upload Salary Slip"** (Green)
  2. **"+ Upload Advance Slip"** (Amber)
- **Upload Modal / Bottom Sheet** (opens pre-selected to Salary or Advance):
  - **Date Picker** (Defaults to today's date, easy calendar picker for backdated slips).
  - **File Upload Area:** Large tap target supporting camera photo, gallery image, or PDF (`accept="image/*,application/pdf"`). Shows live preview + automatic browser compression status for images.
  - Optional **Note / Amount** input (never required so uploads stay fast).
  - **Upload Button** with loading spinner, instant success toast, and automatic history refresh.
- **Complete History Section (Sorted by Date):**
  - Filter tabs: `All` | `Salary` | `Advance` + optional Month/Year filter.
  - Timeline/list showing each entry: prominent **Date** (`12 Dec 2026`), **Type Badge** (`Salary` / `Advance`), optional note, uploader name, and **"View Slip"** button.
  - **Clicking any Date / Row** opens the **In-Portal File Viewer Modal**:
    - Images: Full-screen responsive lightbox with zoom controls (`+` / `-` / `Reset`).
    - PDFs: Embedded responsive PDF viewer + "Open in New Tab" fallback for mobile browsers.
    - Top bar inside viewer displays Employee Name/ID, Slip Type, Date, **Download** button, and Close (`X`) button.

### Screen 4: Master User Management (`/users` — Master Only)
- Header with **"+ Create New User"** button.
- **Create User Modal:** Full Name, Username, Password (with show/hide toggle), and Outlet Access checkboxes (`Pitampura`, `Paschim Vihar`, `Gurugram`, `Faridabad`).
- **Users List:** Shows Name, Username, Assigned Outlet badges, and Status badge (`Active` in green / `Access Revoked` in red).
- **Quick Actions per User:** Edit Outlets / Reset Password button, plus **Revoke Access** (red) / **Restore Access** (green) toggle with confirmation dialog.

### Screen 5: Public Privacy Policy (`/privacy`)
- Simple public, unauthenticated page stating that this portal is an internal staff payroll slip management tool that stores uploaded files exclusively in the business owner's Google Drive using the `drive.file` scope (required so Google OAuth can be published to Production after Vercel deployment).

---

## 9. Non-Functional & Verification Requirements
- Show skeleton loaders while fetching data and friendly empty states (e.g., `"No slips uploaded yet for Manoj #08"`).
- Handle upload errors gracefully without clearing the selected date or file.
- After scaffolding and coding, run `npx prisma db push`, `npx prisma db seed`, and `npm run build` to fix any TypeScript or build errors, then start the local dev server so the user can test logging in and uploading a slip to Google Drive.