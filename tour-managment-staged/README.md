# ATM — Student Educational Tour Management System

ATM is a full-stack, role-based application for coordinating educational tours across schools and travel companies. It implements the supplied requirements for student records, national/international document rules, visa checklists, trip registrations, gender-aware rooming, coach planning, payments, reports, document verification, and audit logs.

## Technology

- Frontend: React, Vite, Tailwind CSS
- Backend: Node.js, Express, JWT, Multer
- Database: MySQL 8+

## Project layout

```text
backend/             Express API and MySQL schema/seed logic
frontend/frontend/   React application
```

## Run locally

1. Install and start MySQL 8, then create the backend configuration:

   ```powershell
   Copy-Item backend/.env.example backend/.env
   ```

   Set `MYSQL_PASSWORD` (and any other MySQL settings) in `backend/.env`. The app creates the `student_tour_management` database and tables on its first start.

2. Start the API:

   ```powershell
   cd backend
   npm install
   npm run dev
   ```

3. In a second terminal, start the website:

   ```powershell
   cd frontend/frontend
   npm install
   npm run dev
   ```

4. Open http://localhost:5173. With demo seeding enabled, sign in as:

   ```text
   Email: admin@example.com
   Password: Admin@123
   ```

   Change these values in `backend/.env` before any non-demo deployment.

## Notes

- `backend/src/schema.js` contains the normalized MySQL schema corresponding to the ER diagram.
- `backend/src/server.js` applies JWT authentication and role-based permissions: Super Admin, School Admin/Teacher, and Travel Company.
- Student identity files are stored in the protected backend upload directory and are served only after authorization.
- National trips automatically require Aadhaar; international trips automatically require passport and visa documents/checklist items.
