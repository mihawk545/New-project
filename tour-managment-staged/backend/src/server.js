const fs = require("fs");
const path = require("path");

require("dotenv").config({ path: path.join(__dirname, "..", ".env") });

const bcrypt = require("bcryptjs");
const cookieParser = require("cookie-parser");
const cors = require("cors");
const express = require("express");
const helmet = require("helmet");
const jwt = require("jsonwebtoken");
const morgan = require("morgan");
const multer = require("multer");
const { v4: uuidv4 } = require("uuid");

const { initSchema } = require("./schema");
const { seedAdmin, seedDemoData } = require("./seed");
const { placeholders, query, transaction } = require("./db");

const ROLE_SUPER = "super_admin";
const ROLE_SCHOOL = "school_admin";
const ROLE_TRAVEL = "travel_company";
const VALID_ROLES = new Set([ROLE_SUPER, ROLE_SCHOOL, ROLE_TRAVEL]);

const JWT_SECRET = process.env.JWT_SECRET || "development-secret";
const JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN || "7d";
const PORT = Number(process.env.PORT || 8000);
const uploadRoot = path.resolve(__dirname, "..", process.env.UPLOAD_DIR || "uploads/documents");
const maxUploadBytes = Number(process.env.MAX_UPLOAD_MB || 10) * 1024 * 1024;
const allowedExts = new Set(["pdf", "jpg", "jpeg", "png", "webp"]);
const mimeTypes = {
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
  pdf: "application/pdf",
};

fs.mkdirSync(uploadRoot, { recursive: true });

const app = express();
const api = express.Router();

app.use(helmet({ crossOriginResourcePolicy: false }));
app.use(express.json({ limit: "2mb" }));
app.use(cookieParser());
app.use(morgan(process.env.NODE_ENV === "production" ? "combined" : "dev"));

const configuredOrigins = (process.env.CORS_ORIGINS || "*")
  .split(",")
  .map((origin) => origin.trim())
  .filter(Boolean);

app.use(
  cors({
    credentials: true,
    origin(origin, callback) {
      if (!origin || configuredOrigins.includes("*") || configuredOrigins.includes(origin)) {
        callback(null, true);
        return;
      }
      callback(new Error("CORS origin not allowed"));
    },
  }),
);

function asyncHandler(fn) {
  return (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
}

function httpError(status, message) {
  const error = new Error(message);
  error.status = status;
  return error;
}

function publicUser(user) {
  if (!user) return null;
  const { PasswordHash, ...safe } = user;
  return safe;
}

function cleanDate(value) {
  return value || null;
}

function cleanString(value, fallback = "") {
  if (value === undefined || value === null) return fallback;
  return String(value).trim();
}

function cleanNumber(value, fallback = null) {
  if (value === undefined || value === null || value === "") return fallback;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function cleanBool(value, fallback = false) {
  if (value === undefined || value === null || value === "") return fallback;
  if (typeof value === "boolean") return value;
  if (typeof value === "number") return value !== 0;
  return ["true", "1", "yes", "on"].includes(String(value).toLowerCase());
}

function signToken(user) {
  return jwt.sign(
    {
      sub: String(user.UserId),
      email: user.Email,
      role: user.Role,
      type: "access",
    },
    JWT_SECRET,
    { expiresIn: JWT_EXPIRES_IN },
  );
}

async function auth(req, res, next) {
  try {
    let token = req.cookies.access_token;
    const authHeader = req.get("Authorization") || "";
    if (!token && authHeader.startsWith("Bearer ")) token = authHeader.slice(7);
    if (!token) throw httpError(401, "Not authenticated");

    let payload;
    try {
      payload = jwt.verify(token, JWT_SECRET);
    } catch (error) {
      throw httpError(401, error.name === "TokenExpiredError" ? "Token expired" : "Invalid token");
    }

    const users = await query("SELECT * FROM users WHERE UserId = ? LIMIT 1", [Number(payload.sub)]);
    if (!users.length || !users[0].Status) throw httpError(401, "User not found or inactive");
    req.user = users[0];
    next();
  } catch (error) {
    next(error);
  }
}

function requireRoles(...roles) {
  return (req, res, next) => {
    if (!req.user) {
      next(httpError(401, "Not authenticated"));
      return;
    }
    if (roles.length && !roles.includes(req.user.Role)) {
      next(httpError(403, "Insufficient permissions"));
      return;
    }
    next();
  };
}

async function audit(user, entityName, entityId, action, details = {}) {
  try {
    await query(
      `INSERT INTO audit_logs (UserId, EntityName, EntityId, Action, Details)
       VALUES (?, ?, ?, ?, ?)`,
      [user?.UserId || null, entityName, entityId == null ? null : String(entityId), action, JSON.stringify(details)],
    );
  } catch (error) {
    console.warn("Audit log failed:", error.message);
  }
}

async function getScopedStudent(studentId, user) {
  const rows = await query("SELECT * FROM students WHERE StudentId = ? LIMIT 1", [studentId]);
  if (!rows.length) throw httpError(404, "Student not found");
  const student = rows[0];
  if (user.Role === ROLE_SCHOOL && student.SchoolId !== user.SchoolId) {
    throw httpError(403, "Student belongs to another school");
  }
  return student;
}

async function getRegistration(regId) {
  const rows = await query("SELECT * FROM student_trips WHERE StudentTripId = ? LIMIT 1", [regId]);
  if (!rows.length) throw httpError(404, "Registration not found");
  return rows[0];
}

async function ensureRegistrationScope(regId, user) {
  const registration = await getRegistration(regId);
  if (user.Role === ROLE_SCHOOL) {
    const student = await getScopedStudent(registration.StudentId, user);
    if (!student) throw httpError(403, "Not allowed");
  }
  return registration;
}

async function ensureDefaultTripDocuments(tripId, tripType) {
  const docs =
    tripType === "International"
      ? [
          ["Passport", true, "Primary identity document required for international trips."],
          ["Visa", true, "Visa or group visa document required for international travel."],
          ["Parent Consent", true, "Signed parent or guardian consent."],
          ["Insurance", true, "Travel insurance certificate."],
          ["Photograph", true, "Recent passport-size photographs."],
        ]
      : [
          ["Aadhaar Card", true, "Primary identity document required for national trips."],
          ["Parent Consent", true, "Signed parent or guardian consent."],
        ];

  for (const [DocumentType, Mandatory, Description] of docs) {
    await query(
      `INSERT INTO trip_required_documents (TripId, DocumentType, Mandatory, Description)
       SELECT ?, ?, ?, ?
       WHERE NOT EXISTS (
         SELECT 1 FROM trip_required_documents WHERE TripId = ? AND DocumentType = ?
       )`,
      [tripId, DocumentType, Mandatory, Description, tripId, DocumentType],
    );
  }

  if (tripType === "International") {
    const checklist = [
      ["Passport", "Valid passport with minimum required validity.", true],
      ["Photograph", "Recent passport-size photograph.", true],
      ["Visa Application Form", "Completed visa form for group submission.", true],
      ["Parent Consent", "Consent signed by parent or guardian.", true],
      ["Birth Certificate", "Required where applicable for minors.", false],
      ["Insurance", "Travel insurance certificate.", true],
      ["School Letter", "School letter or NOC for the group.", true],
    ];
    for (const [DocumentName, Description, Mandatory] of checklist) {
      await query(
        `INSERT INTO visa_document_checklist (TripId, DocumentName, Description, Mandatory, Status)
         SELECT ?, ?, ?, ?, 'Pending'
         WHERE NOT EXISTS (
           SELECT 1 FROM visa_document_checklist WHERE TripId = ? AND DocumentName = ?
         )`,
        [tripId, DocumentName, Description, Mandatory, tripId, DocumentName],
      );
    }
  }
}

function buildStudentWhere(user, schoolId) {
  const where = [];
  const params = [];
  if (user.Role === ROLE_SCHOOL) {
    where.push("st.SchoolId = ?");
    params.push(user.SchoolId);
  } else if (schoolId) {
    where.push("st.SchoolId = ?");
    params.push(schoolId);
  }
  return { where: where.length ? `WHERE ${where.join(" AND ")}` : "", params };
}

async function registrationsForTrip(tripId, user) {
  const params = [tripId];
  let schoolClause = "";
  if (user.Role === ROLE_SCHOOL) {
    schoolClause = "AND st.SchoolId = ?";
    params.push(user.SchoolId);
  }

  const regs = await query(
    `SELECT r.*
     FROM student_trips r
     JOIN students st ON st.StudentId = r.StudentId
     WHERE r.TripId = ? ${schoolClause}
     ORDER BY r.StudentTripId`,
    params,
  );
  return regs;
}

api.get(
  "/",
  asyncHandler(async (req, res) => {
    res.json({ message: "Student Educational Tour Management API" });
  }),
);

api.post(
  "/auth/login",
  asyncHandler(async (req, res) => {
    const email = cleanString(req.body.email || req.body.Email).toLowerCase();
    const password = String(req.body.password || req.body.Password || "");
    if (!email || !password) throw httpError(400, "Email and password are required");

    const users = await query("SELECT * FROM users WHERE Email = ? LIMIT 1", [email]);
    if (!users.length || !users[0].Status) throw httpError(401, "Invalid email or password");
    const user = users[0];
    const valid = await bcrypt.compare(password, user.PasswordHash);
    if (!valid) throw httpError(401, "Invalid email or password");

    const token = signToken(user);
    res.cookie("access_token", token, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      maxAge: 7 * 24 * 60 * 60 * 1000,
    });
    res.json({ token, user: publicUser(user) });
  }),
);

api.get(
  "/auth/me",
  auth,
  asyncHandler(async (req, res) => {
    res.json(publicUser(req.user));
  }),
);

api.post(
  "/auth/logout",
  auth,
  asyncHandler(async (req, res) => {
    res.clearCookie("access_token");
    res.json({ message: "Logged out" });
  }),
);

api.get(
  "/schools",
  auth,
  requireRoles(ROLE_SUPER, ROLE_SCHOOL, ROLE_TRAVEL),
  asyncHandler(async (req, res) => {
    const params = [];
    let where = "";
    if (req.user.Role === ROLE_SCHOOL) {
      where = "WHERE s.SchoolId = ?";
      params.push(req.user.SchoolId);
    }
    const schools = await query(
      `SELECT s.*,
        (SELECT COUNT(*) FROM students st WHERE st.SchoolId = s.SchoolId) AS StudentCount,
        (SELECT COUNT(*) FROM users u WHERE u.SchoolId = s.SchoolId) AS UserCount
       FROM schools s
       ${where}
       ORDER BY s.SchoolId`,
      params,
    );
    res.json(schools);
  }),
);

api.post(
  "/schools",
  auth,
  requireRoles(ROLE_SUPER),
  asyncHandler(async (req, res) => {
    const body = req.body;
    if (!cleanString(body.SchoolName)) throw httpError(400, "SchoolName is required");
    const result = await query(
      `INSERT INTO schools (SchoolName, Address, City, State, Country, Phone, Email, PrincipalName, Status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        cleanString(body.SchoolName),
        cleanString(body.Address),
        cleanString(body.City),
        cleanString(body.State),
        cleanString(body.Country, "India"),
        cleanString(body.Phone),
        cleanString(body.Email),
        cleanString(body.PrincipalName),
        cleanBool(body.Status, true),
      ],
    );
    await audit(req.user, "School", result.insertId, "create", body);
    const schools = await query("SELECT * FROM schools WHERE SchoolId = ?", [result.insertId]);
    res.status(201).json(schools[0]);
  }),
);

api.put(
  "/schools/:school_id",
  auth,
  requireRoles(ROLE_SUPER),
  asyncHandler(async (req, res) => {
    const schoolId = Number(req.params.school_id);
    const body = req.body;
    const result = await query(
      `UPDATE schools
       SET SchoolName = ?, Address = ?, City = ?, State = ?, Country = ?, Phone = ?, Email = ?,
           PrincipalName = ?, Status = ?
       WHERE SchoolId = ?`,
      [
        cleanString(body.SchoolName),
        cleanString(body.Address),
        cleanString(body.City),
        cleanString(body.State),
        cleanString(body.Country, "India"),
        cleanString(body.Phone),
        cleanString(body.Email),
        cleanString(body.PrincipalName),
        cleanBool(body.Status, true),
        schoolId,
      ],
    );
    if (!result.affectedRows) throw httpError(404, "School not found");
    await audit(req.user, "School", schoolId, "update", body);
    const schools = await query("SELECT * FROM schools WHERE SchoolId = ?", [schoolId]);
    res.json(schools[0]);
  }),
);

api.get(
  "/users",
  auth,
  requireRoles(ROLE_SUPER),
  asyncHandler(async (req, res) => {
    const users = await query(
      `SELECT u.UserId, u.SchoolId, u.Name, u.Email, u.Role, u.Status, u.CreatedDate, s.SchoolName
       FROM users u
       LEFT JOIN schools s ON s.SchoolId = u.SchoolId
       ORDER BY u.UserId`,
    );
    res.json(users);
  }),
);

api.post(
  "/users",
  auth,
  requireRoles(ROLE_SUPER),
  asyncHandler(async (req, res) => {
    const body = req.body;
    const email = cleanString(body.Email).toLowerCase();
    if (!email || !cleanString(body.Name) || !cleanString(body.Password)) {
      throw httpError(400, "Name, Email and Password are required");
    }
    if (!VALID_ROLES.has(body.Role)) throw httpError(400, "Invalid role");
    if (body.Role === ROLE_SCHOOL) {
      const schoolId = cleanNumber(body.SchoolId);
      if (!schoolId) throw httpError(400, "Valid SchoolId required for school users");
      const schools = await query("SELECT SchoolId FROM schools WHERE SchoolId = ?", [schoolId]);
      if (!schools.length) throw httpError(400, "Valid SchoolId required for school users");
    }
    const exists = await query("SELECT UserId FROM users WHERE Email = ?", [email]);
    if (exists.length) throw httpError(400, "Email already registered");
    const result = await query(
      `INSERT INTO users (SchoolId, Name, Email, PasswordHash, Role, Status)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [
        body.Role === ROLE_SCHOOL ? cleanNumber(body.SchoolId) : null,
        cleanString(body.Name),
        email,
        await bcrypt.hash(String(body.Password), 12),
        body.Role,
        cleanBool(body.Status, true),
      ],
    );
    await audit(req.user, "User", result.insertId, "create", { Email: email, Role: body.Role });
    const users = await query("SELECT * FROM users WHERE UserId = ?", [result.insertId]);
    res.status(201).json(publicUser(users[0]));
  }),
);

api.put(
  "/users/:user_id/status",
  auth,
  requireRoles(ROLE_SUPER),
  asyncHandler(async (req, res) => {
    const userId = Number(req.params.user_id);
    const users = await query("SELECT UserId, Status FROM users WHERE UserId = ?", [userId]);
    if (!users.length) throw httpError(404, "User not found");
    const nextStatus = !users[0].Status;
    await query("UPDATE users SET Status = ? WHERE UserId = ?", [nextStatus, userId]);
    await audit(req.user, "User", userId, "status", { Status: nextStatus });
    res.json({ UserId: userId, Status: nextStatus });
  }),
);

api.get(
  "/travel-companies",
  auth,
  requireRoles(ROLE_SUPER, ROLE_SCHOOL, ROLE_TRAVEL),
  asyncHandler(async (req, res) => {
    const companies = await query(
      `SELECT c.*,
        (SELECT COUNT(*) FROM trips t WHERE t.TravelCompanyId = c.TravelCompanyId) AS TripCount
       FROM travel_companies c
       ORDER BY c.TravelCompanyId`,
    );
    res.json(companies);
  }),
);

api.post(
  "/travel-companies",
  auth,
  requireRoles(ROLE_SUPER),
  asyncHandler(async (req, res) => {
    const body = req.body;
    if (!cleanString(body.CompanyName)) throw httpError(400, "CompanyName is required");
    const result = await query(
      `INSERT INTO travel_companies (CompanyName, ContactPerson, Phone, Email, Status)
       VALUES (?, ?, ?, ?, ?)`,
      [
        cleanString(body.CompanyName),
        cleanString(body.ContactPerson),
        cleanString(body.Phone),
        cleanString(body.Email),
        cleanBool(body.Status, true),
      ],
    );
    await audit(req.user, "TravelCompany", result.insertId, "create", body);
    const companies = await query("SELECT * FROM travel_companies WHERE TravelCompanyId = ?", [result.insertId]);
    res.status(201).json(companies[0]);
  }),
);

api.get(
  "/students",
  auth,
  asyncHandler(async (req, res) => {
    const schoolId = cleanNumber(req.query.school_id || req.query.SchoolId);
    const { where, params } = buildStudentWhere(req.user, schoolId);
    const students = await query(
      `SELECT st.*, s.SchoolName,
        (SELECT COUNT(*) FROM student_documents d WHERE d.StudentId = st.StudentId AND d.Status = TRUE) AS DocumentCount,
        (SELECT COUNT(*) FROM student_trips r WHERE r.StudentId = st.StudentId) AS TripCount
       FROM students st
       JOIN schools s ON s.SchoolId = st.SchoolId
       ${where}
       ORDER BY st.StudentId`,
      params,
    );
    res.json(students);
  }),
);

api.post(
  "/students",
  auth,
  requireRoles(ROLE_SUPER, ROLE_SCHOOL),
  asyncHandler(async (req, res) => {
    const body = req.body;
    const schoolId = req.user.Role === ROLE_SCHOOL ? req.user.SchoolId : cleanNumber(body.SchoolId);
    if (!schoolId) throw httpError(400, "Valid school is required");
    const schools = await query("SELECT SchoolId FROM schools WHERE SchoolId = ?", [schoolId]);
    if (!schools.length) throw httpError(400, "Valid school is required");
    if (!cleanString(body.AdmissionNo) || !cleanString(body.FirstName) || !cleanString(body.LastName)) {
      throw httpError(400, "AdmissionNo, FirstName and LastName are required");
    }

    const duplicate = await query(
      "SELECT StudentId FROM students WHERE SchoolId = ? AND AdmissionNo = ?",
      [schoolId, cleanString(body.AdmissionNo)],
    );
    if (duplicate.length) throw httpError(400, "Admission number already exists in this school");

    const result = await query(
      `INSERT INTO students
        (SchoolId, AdmissionNo, FirstName, LastName, DOB, Gender, Grade, Section, FatherName, MotherName,
         Mobile, Email, Address, BloodGroup, Nationality, EmergencyContact, Status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        schoolId,
        cleanString(body.AdmissionNo),
        cleanString(body.FirstName),
        cleanString(body.LastName),
        cleanDate(body.DOB),
        cleanString(body.Gender),
        cleanString(body.Grade),
        cleanString(body.Section),
        cleanString(body.FatherName),
        cleanString(body.MotherName),
        cleanString(body.Mobile),
        cleanString(body.Email),
        cleanString(body.Address),
        cleanString(body.BloodGroup),
        cleanString(body.Nationality, "Indian"),
        cleanString(body.EmergencyContact),
        cleanBool(body.Status, true),
      ],
    );
    await audit(req.user, "Student", result.insertId, "create", { SchoolId: schoolId });
    const students = await query("SELECT * FROM students WHERE StudentId = ?", [result.insertId]);
    res.status(201).json(students[0]);
  }),
);

api.get(
  "/students/:student_id",
  auth,
  asyncHandler(async (req, res) => {
    const studentId = Number(req.params.student_id);
    const student = await getScopedStudent(studentId, req.user);
    const schools = await query("SELECT SchoolName FROM schools WHERE SchoolId = ?", [student.SchoolId]);
    student.SchoolName = schools[0]?.SchoolName || "";

    const trips = await query(
      `SELECT r.*, t.TripName, t.Destination, t.TripType, t.StartDate
       FROM student_trips r
       JOIN trips t ON t.TripId = r.TripId
       WHERE r.StudentId = ?
       ORDER BY r.RegistrationDate DESC, r.StudentTripId DESC`,
      [studentId],
    );
    const documents = await query("SELECT * FROM student_documents WHERE StudentId = ? ORDER BY DocumentId DESC", [
      studentId,
    ]);
    student.Trips = trips;
    student.Documents = documents;
    res.json(student);
  }),
);

api.put(
  "/students/:student_id",
  auth,
  requireRoles(ROLE_SUPER, ROLE_SCHOOL),
  asyncHandler(async (req, res) => {
    const studentId = Number(req.params.student_id);
    await getScopedStudent(studentId, req.user);
    const body = req.body;
    const schoolId = req.user.Role === ROLE_SCHOOL ? req.user.SchoolId : cleanNumber(body.SchoolId);
    if (!schoolId) throw httpError(400, "Valid school is required");
    await query(
      `UPDATE students
       SET SchoolId = ?, AdmissionNo = ?, FirstName = ?, LastName = ?, DOB = ?, Gender = ?, Grade = ?,
           Section = ?, FatherName = ?, MotherName = ?, Mobile = ?, Email = ?, Address = ?, BloodGroup = ?,
           Nationality = ?, EmergencyContact = ?, Status = ?
       WHERE StudentId = ?`,
      [
        schoolId,
        cleanString(body.AdmissionNo),
        cleanString(body.FirstName),
        cleanString(body.LastName),
        cleanDate(body.DOB),
        cleanString(body.Gender),
        cleanString(body.Grade),
        cleanString(body.Section),
        cleanString(body.FatherName),
        cleanString(body.MotherName),
        cleanString(body.Mobile),
        cleanString(body.Email),
        cleanString(body.Address),
        cleanString(body.BloodGroup),
        cleanString(body.Nationality, "Indian"),
        cleanString(body.EmergencyContact),
        cleanBool(body.Status, true),
        studentId,
      ],
    );
    await audit(req.user, "Student", studentId, "update", body);
    const students = await query("SELECT * FROM students WHERE StudentId = ?", [studentId]);
    res.json(students[0]);
  }),
);

const storage = multer.diskStorage({
  destination(req, file, cb) {
    const studentDir = path.join(uploadRoot, String(req.params.student_id));
    fs.mkdirSync(studentDir, { recursive: true });
    cb(null, studentDir);
  },
  filename(req, file, cb) {
    const ext = path.extname(file.originalname).toLowerCase();
    cb(null, `${uuidv4()}${ext}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: maxUploadBytes },
  fileFilter(req, file, cb) {
    const ext = path.extname(file.originalname).slice(1).toLowerCase();
    if (!allowedExts.has(ext)) {
      cb(httpError(400, "Only PDF, JPG, PNG and WEBP files are allowed"));
      return;
    }
    cb(null, true);
  },
});

api.post(
  "/students/:student_id/documents",
  auth,
  requireRoles(ROLE_SUPER, ROLE_SCHOOL),
  asyncHandler(async (req, res, next) => {
    await getScopedStudent(Number(req.params.student_id), req.user);
    next();
  }),
  upload.single("file"),
  asyncHandler(async (req, res) => {
    if (!req.file) throw httpError(400, "File is required");
    const studentId = Number(req.params.student_id);
    const ext = path.extname(req.file.originalname).slice(1).toLowerCase();
    const fileUrl = path.relative(uploadRoot, req.file.path).split(path.sep).join("/");
    const result = await query(
      `INSERT INTO student_documents
        (StudentId, DocumentType, DocumentNumber, IssueDate, ExpiryDate, Country, FileURL, FileName,
         ContentType, VerificationStatus, Status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'Pending', TRUE)`,
      [
        studentId,
        cleanString(req.body.DocumentType),
        cleanString(req.body.DocumentNumber),
        cleanDate(req.body.IssueDate),
        cleanDate(req.body.ExpiryDate),
        cleanString(req.body.Country),
        fileUrl,
        req.file.originalname,
        mimeTypes[ext] || req.file.mimetype || "application/octet-stream",
      ],
    );
    await audit(req.user, "StudentDocument", result.insertId, "upload", { StudentId: studentId });
    const docs = await query("SELECT * FROM student_documents WHERE DocumentId = ?", [result.insertId]);
    res.status(201).json(docs[0]);
  }),
);

api.get(
  "/students/:student_id/documents",
  auth,
  asyncHandler(async (req, res) => {
    const studentId = Number(req.params.student_id);
    await getScopedStudent(studentId, req.user);
    const docs = await query("SELECT * FROM student_documents WHERE StudentId = ? ORDER BY DocumentId DESC", [
      studentId,
    ]);
    res.json(docs);
  }),
);

api.put(
  "/documents/:document_id/verify",
  auth,
  requireRoles(ROLE_SUPER, ROLE_TRAVEL),
  asyncHandler(async (req, res) => {
    const documentId = Number(req.params.document_id);
    const status = cleanString(req.body.VerificationStatus);
    if (!["Pending", "Verified", "Rejected"].includes(status)) {
      throw httpError(400, "Invalid verification status");
    }
    const result = await query("UPDATE student_documents SET VerificationStatus = ? WHERE DocumentId = ?", [
      status,
      documentId,
    ]);
    if (!result.affectedRows) throw httpError(404, "Document not found");
    await audit(req.user, "StudentDocument", documentId, "verify", { VerificationStatus: status });
    const docs = await query("SELECT * FROM student_documents WHERE DocumentId = ?", [documentId]);
    res.json(docs[0]);
  }),
);

api.delete(
  "/documents/:document_id",
  auth,
  requireRoles(ROLE_SUPER, ROLE_SCHOOL),
  asyncHandler(async (req, res) => {
    const documentId = Number(req.params.document_id);
    const docs = await query("SELECT * FROM student_documents WHERE DocumentId = ?", [documentId]);
    if (!docs.length) throw httpError(404, "Document not found");
    if (req.user.Role === ROLE_SCHOOL) await getScopedStudent(docs[0].StudentId, req.user);
    await query("UPDATE student_documents SET Status = FALSE WHERE DocumentId = ?", [documentId]);
    await audit(req.user, "StudentDocument", documentId, "remove", {});
    res.json({ message: "Document removed" });
  }),
);

api.get(
  "/documents/:document_id/file",
  auth,
  asyncHandler(async (req, res) => {
    const documentId = Number(req.params.document_id);
    const docs = await query("SELECT * FROM student_documents WHERE DocumentId = ? AND Status = TRUE", [
      documentId,
    ]);
    if (!docs.length) throw httpError(404, "Document not found");
    if (req.user.Role === ROLE_SCHOOL) await getScopedStudent(docs[0].StudentId, req.user);
    const absolutePath = path.resolve(uploadRoot, docs[0].FileURL);
    if (!absolutePath.startsWith(uploadRoot) || !fs.existsSync(absolutePath)) {
      throw httpError(404, "File not found in storage");
    }
    res.type(docs[0].ContentType || "application/octet-stream");
    res.sendFile(absolutePath);
  }),
);

api.get(
  "/trips",
  auth,
  asyncHandler(async (req, res) => {
    const trips = await query(
      `SELECT t.*, c.CompanyName
       FROM trips t
       LEFT JOIN travel_companies c ON c.TravelCompanyId = t.TravelCompanyId
       ORDER BY t.TripId DESC`,
    );
    for (const trip of trips) {
      const regs = await registrationsForTrip(trip.TripId, req.user);
      trip.RegisteredCount = regs.length;
      if (!regs.length) {
        trip.Collected = 0;
        trip.TotalAmount = 0;
        continue;
      }
      const ids = regs.map((reg) => reg.StudentTripId);
      const payments = await query(
        `SELECT COALESCE(SUM(PaidAmount), 0) AS Collected, COALESCE(SUM(Amount), 0) AS TotalAmount
         FROM payments
         WHERE StudentTripId IN (${placeholders(ids)})`,
        ids,
      );
      trip.Collected = payments[0].Collected;
      trip.TotalAmount = payments[0].TotalAmount;
    }
    res.json(trips);
  }),
);

api.post(
  "/trips",
  auth,
  requireRoles(ROLE_SUPER, ROLE_TRAVEL),
  asyncHandler(async (req, res) => {
    const body = req.body;
    const tripType = cleanString(body.TripType);
    if (!["National", "International"].includes(tripType)) {
      throw httpError(400, "TripType must be National or International");
    }
    if (!cleanString(body.TripName) || !cleanString(body.Destination) || !body.StartDate || !body.EndDate) {
      throw httpError(400, "TripName, Destination, StartDate and EndDate are required");
    }
    const result = await query(
      `INSERT INTO trips
        (TravelCompanyId, TripName, TripType, Destination, Country, StartDate, EndDate, Status, CoachCapacity, RoomCapacity)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        cleanNumber(body.TravelCompanyId),
        cleanString(body.TripName),
        tripType,
        cleanString(body.Destination),
        cleanString(body.Country, tripType === "National" ? "India" : ""),
        body.StartDate,
        body.EndDate,
        cleanString(body.Status, "Upcoming"),
        cleanNumber(body.CoachCapacity, 40),
        cleanNumber(body.RoomCapacity, 4),
      ],
    );
    await ensureDefaultTripDocuments(result.insertId, tripType);
    await audit(req.user, "Trip", result.insertId, "create", { TripType: tripType });
    const trips = await query("SELECT * FROM trips WHERE TripId = ?", [result.insertId]);
    res.status(201).json(trips[0]);
  }),
);

api.get(
  "/trips/:trip_id",
  auth,
  asyncHandler(async (req, res) => {
    const tripId = Number(req.params.trip_id);
    const trips = await query(
      `SELECT t.*, c.CompanyName
       FROM trips t
       LEFT JOIN travel_companies c ON c.TravelCompanyId = t.TravelCompanyId
       WHERE t.TripId = ?`,
      [tripId],
    );
    if (!trips.length) throw httpError(404, "Trip not found");
    res.json(trips[0]);
  }),
);

api.put(
  "/trips/:trip_id",
  auth,
  requireRoles(ROLE_SUPER, ROLE_TRAVEL),
  asyncHandler(async (req, res) => {
    const tripId = Number(req.params.trip_id);
    const body = req.body;
    const tripType = cleanString(body.TripType);
    if (!["National", "International"].includes(tripType)) {
      throw httpError(400, "TripType must be National or International");
    }
    const result = await query(
      `UPDATE trips
       SET TravelCompanyId = ?, TripName = ?, TripType = ?, Destination = ?, Country = ?, StartDate = ?,
           EndDate = ?, Status = ?, CoachCapacity = ?, RoomCapacity = ?
       WHERE TripId = ?`,
      [
        cleanNumber(body.TravelCompanyId),
        cleanString(body.TripName),
        tripType,
        cleanString(body.Destination),
        cleanString(body.Country, tripType === "National" ? "India" : ""),
        body.StartDate,
        body.EndDate,
        cleanString(body.Status, "Upcoming"),
        cleanNumber(body.CoachCapacity, 40),
        cleanNumber(body.RoomCapacity, 4),
        tripId,
      ],
    );
    if (!result.affectedRows) throw httpError(404, "Trip not found");
    await ensureDefaultTripDocuments(tripId, tripType);
    await audit(req.user, "Trip", tripId, "update", body);
    const trips = await query("SELECT * FROM trips WHERE TripId = ?", [tripId]);
    res.json(trips[0]);
  }),
);

api.get(
  "/trips/:trip_id/registrations",
  auth,
  asyncHandler(async (req, res) => {
    const tripId = Number(req.params.trip_id);
    const params = [tripId];
    let schoolClause = "";
    if (req.user.Role === ROLE_SCHOOL) {
      schoolClause = "AND st.SchoolId = ?";
      params.push(req.user.SchoolId);
    }
    const regs = await query(
      `SELECT r.*, st.AdmissionNo, st.FirstName, st.LastName, st.Gender, st.Grade, st.Section,
              st.SchoolId, s.SchoolName
       FROM student_trips r
       JOIN students st ON st.StudentId = r.StudentId
       JOIN schools s ON s.SchoolId = st.SchoolId
       WHERE r.TripId = ? ${schoolClause}
       ORDER BY r.StudentTripId`,
      params,
    );
    const regIds = regs.map((reg) => reg.StudentTripId);
    const prefMap = new Map();
    const payMap = new Map();
    if (regIds.length) {
      const prefs = await query(
        `SELECT * FROM student_travel_preferences WHERE StudentTripId IN (${placeholders(regIds)})`,
        regIds,
      );
      prefs.forEach((pref) => prefMap.set(pref.StudentTripId, pref));
      const pays = await query(`SELECT * FROM payments WHERE StudentTripId IN (${placeholders(regIds)})`, regIds);
      pays.forEach((payment) => payMap.set(payment.StudentTripId, payment));
    }
    const enriched = regs.map((reg) => {
      const payment = payMap.get(reg.StudentTripId) || null;
      return {
        ...reg,
        StudentName: `${reg.FirstName || ""} ${reg.LastName || ""}`.trim(),
        Preference: prefMap.get(reg.StudentTripId) || null,
        Payment: payment,
        PaymentStatus: payment?.Status || "Not Created",
      };
    });
    res.json(enriched);
  }),
);

api.post(
  "/trips/:trip_id/registrations",
  auth,
  requireRoles(ROLE_SUPER, ROLE_SCHOOL),
  asyncHandler(async (req, res) => {
    const tripId = Number(req.params.trip_id);
    const studentId = cleanNumber(req.body.StudentId);
    if (!studentId) throw httpError(400, "StudentId is required");
    const trips = await query("SELECT * FROM trips WHERE TripId = ?", [tripId]);
    if (!trips.length) throw httpError(404, "Trip not found");
    await getScopedStudent(studentId, req.user);
    const duplicate = await query("SELECT StudentTripId FROM student_trips WHERE TripId = ? AND StudentId = ?", [
      tripId,
      studentId,
    ]);
    if (duplicate.length) throw httpError(400, "Student already registered for this trip");
    const today = new Date().toISOString().slice(0, 10);
    const result = await query(
      `INSERT INTO student_trips (StudentId, TripId, RegistrationDate, TravelStatus, MedicalApproved, ParentConsent, Remarks)
       VALUES (?, ?, ?, 'Registered', FALSE, FALSE, ?)`,
      [studentId, tripId, today, cleanString(req.body.Remarks)],
    );
    await audit(req.user, "StudentTrip", result.insertId, "register", { StudentId: studentId, TripId: tripId });
    const regs = await query("SELECT * FROM student_trips WHERE StudentTripId = ?", [result.insertId]);
    res.status(201).json(regs[0]);
  }),
);

api.put(
  "/registrations/:reg_id",
  auth,
  requireRoles(ROLE_SUPER, ROLE_SCHOOL, ROLE_TRAVEL),
  asyncHandler(async (req, res) => {
    const regId = Number(req.params.reg_id);
    await ensureRegistrationScope(regId, req.user);
    const body = req.body;
    const fields = [];
    const params = [];
    if (body.TravelStatus !== undefined) {
      fields.push("TravelStatus = ?");
      params.push(cleanString(body.TravelStatus));
    }
    if (body.MedicalApproved !== undefined) {
      fields.push("MedicalApproved = ?");
      params.push(cleanBool(body.MedicalApproved));
    }
    if (body.ParentConsent !== undefined) {
      fields.push("ParentConsent = ?");
      params.push(cleanBool(body.ParentConsent));
    }
    if (body.Remarks !== undefined) {
      fields.push("Remarks = ?");
      params.push(cleanString(body.Remarks));
    }
    if (fields.length) {
      params.push(regId);
      await query(`UPDATE student_trips SET ${fields.join(", ")} WHERE StudentTripId = ?`, params);
      await audit(req.user, "StudentTrip", regId, "update", body);
    }
    const regs = await query("SELECT * FROM student_trips WHERE StudentTripId = ?", [regId]);
    res.json(regs[0]);
  }),
);

api.delete(
  "/registrations/:reg_id",
  auth,
  requireRoles(ROLE_SUPER, ROLE_SCHOOL),
  asyncHandler(async (req, res) => {
    const regId = Number(req.params.reg_id);
    await ensureRegistrationScope(regId, req.user);
    await query("DELETE FROM student_trips WHERE StudentTripId = ?", [regId]);
    await audit(req.user, "StudentTrip", regId, "delete", {});
    res.json({ message: "Registration removed" });
  }),
);

api.put(
  "/registrations/:reg_id/preferences",
  auth,
  requireRoles(ROLE_SUPER, ROLE_SCHOOL),
  asyncHandler(async (req, res) => {
    const regId = Number(req.params.reg_id);
    await ensureRegistrationScope(regId, req.user);
    const body = req.body;
    await query(
      `INSERT INTO student_travel_preferences
        (StudentTripId, MealPreference, FoodAllergies, MedicalAllergies, EmergencyContactName,
         EmergencyContactRelation, EmergencyContactPhone, Remarks)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE
         MealPreference = VALUES(MealPreference),
         FoodAllergies = VALUES(FoodAllergies),
         MedicalAllergies = VALUES(MedicalAllergies),
         EmergencyContactName = VALUES(EmergencyContactName),
         EmergencyContactRelation = VALUES(EmergencyContactRelation),
         EmergencyContactPhone = VALUES(EmergencyContactPhone),
         Remarks = VALUES(Remarks)`,
      [
        regId,
        cleanString(body.MealPreference),
        cleanString(body.FoodAllergies),
        cleanString(body.MedicalAllergies),
        cleanString(body.EmergencyContactName),
        cleanString(body.EmergencyContactRelation),
        cleanString(body.EmergencyContactPhone),
        cleanString(body.Remarks),
      ],
    );
    await audit(req.user, "StudentTravelPreference", regId, "upsert", {});
    const prefs = await query("SELECT * FROM student_travel_preferences WHERE StudentTripId = ?", [regId]);
    res.json(prefs[0]);
  }),
);

api.get(
  "/trips/:trip_id/required-documents",
  auth,
  asyncHandler(async (req, res) => {
    const docs = await query(
      "SELECT * FROM trip_required_documents WHERE TripId = ? ORDER BY RequiredDocumentId",
      [Number(req.params.trip_id)],
    );
    res.json(docs);
  }),
);

api.post(
  "/trips/:trip_id/required-documents",
  auth,
  requireRoles(ROLE_SUPER, ROLE_TRAVEL),
  asyncHandler(async (req, res) => {
    const tripId = Number(req.params.trip_id);
    const body = req.body;
    if (!cleanString(body.DocumentType)) throw httpError(400, "DocumentType is required");
    const result = await query(
      `INSERT INTO trip_required_documents (TripId, DocumentType, Mandatory, Description)
       VALUES (?, ?, ?, ?)`,
      [tripId, cleanString(body.DocumentType), cleanBool(body.Mandatory, true), cleanString(body.Description)],
    );
    await audit(req.user, "TripRequiredDocument", result.insertId, "create", { TripId: tripId });
    const docs = await query("SELECT * FROM trip_required_documents WHERE RequiredDocumentId = ?", [result.insertId]);
    res.status(201).json(docs[0]);
  }),
);

api.delete(
  "/required-documents/:doc_id",
  auth,
  requireRoles(ROLE_SUPER, ROLE_TRAVEL),
  asyncHandler(async (req, res) => {
    const docId = Number(req.params.doc_id);
    await query("DELETE FROM trip_required_documents WHERE RequiredDocumentId = ?", [docId]);
    await audit(req.user, "TripRequiredDocument", docId, "delete", {});
    res.json({ message: "Removed" });
  }),
);

api.get(
  "/trips/:trip_id/visa-checklist",
  auth,
  asyncHandler(async (req, res) => {
    const rows = await query("SELECT * FROM visa_document_checklist WHERE TripId = ? ORDER BY ChecklistId", [
      Number(req.params.trip_id),
    ]);
    res.json(rows);
  }),
);

api.post(
  "/trips/:trip_id/visa-checklist",
  auth,
  requireRoles(ROLE_SUPER, ROLE_TRAVEL),
  asyncHandler(async (req, res) => {
    const tripId = Number(req.params.trip_id);
    const body = req.body;
    if (!cleanString(body.DocumentName)) throw httpError(400, "DocumentName is required");
    const result = await query(
      `INSERT INTO visa_document_checklist (TripId, DocumentName, Description, Mandatory, Status)
       VALUES (?, ?, ?, ?, ?)`,
      [
        tripId,
        cleanString(body.DocumentName),
        cleanString(body.Description),
        cleanBool(body.Mandatory, true),
        cleanString(body.Status, "Pending"),
      ],
    );
    await audit(req.user, "VisaDocumentChecklist", result.insertId, "create", { TripId: tripId });
    const rows = await query("SELECT * FROM visa_document_checklist WHERE ChecklistId = ?", [result.insertId]);
    res.status(201).json(rows[0]);
  }),
);

api.put(
  "/visa-checklist/:item_id",
  auth,
  requireRoles(ROLE_SUPER, ROLE_TRAVEL),
  asyncHandler(async (req, res) => {
    const itemId = Number(req.params.item_id);
    const body = req.body;
    const result = await query(
      `UPDATE visa_document_checklist
       SET DocumentName = ?, Description = ?, Mandatory = ?, Status = ?
       WHERE ChecklistId = ?`,
      [
        cleanString(body.DocumentName),
        cleanString(body.Description),
        cleanBool(body.Mandatory, true),
        cleanString(body.Status, "Pending"),
        itemId,
      ],
    );
    if (!result.affectedRows) throw httpError(404, "Checklist item not found");
    await audit(req.user, "VisaDocumentChecklist", itemId, "update", body);
    const rows = await query("SELECT * FROM visa_document_checklist WHERE ChecklistId = ?", [itemId]);
    res.json(rows[0]);
  }),
);

api.delete(
  "/visa-checklist/:item_id",
  auth,
  requireRoles(ROLE_SUPER, ROLE_TRAVEL),
  asyncHandler(async (req, res) => {
    const itemId = Number(req.params.item_id);
    await query("DELETE FROM visa_document_checklist WHERE ChecklistId = ?", [itemId]);
    await audit(req.user, "VisaDocumentChecklist", itemId, "delete", {});
    res.json({ message: "Removed" });
  }),
);

api.get(
  "/trips/:trip_id/rooms",
  auth,
  asyncHandler(async (req, res) => {
    const tripId = Number(req.params.trip_id);
    const rooms = await query("SELECT * FROM rooms WHERE TripId = ? ORDER BY RoomId", [tripId]);
    if (!rooms.length) {
      res.json([]);
      return;
    }
    const roomIds = rooms.map((room) => room.RoomId);
    const members = await query(
      `SELECT rm.*, st.Gender, CONCAT(st.FirstName, ' ', st.LastName) AS StudentName
       FROM room_members rm
       LEFT JOIN student_trips r ON r.StudentTripId = rm.StudentTripId
       LEFT JOIN students st ON st.StudentId = r.StudentId
       WHERE rm.RoomId IN (${placeholders(roomIds)})
       ORDER BY rm.RoomMemberId`,
      roomIds,
    );
    const memberMap = new Map();
    members.forEach((member) => {
      if (!memberMap.has(member.RoomId)) memberMap.set(member.RoomId, []);
      memberMap.get(member.RoomId).push(member);
    });
    rooms.forEach((room) => {
      room.Members = memberMap.get(room.RoomId) || [];
      room.Occupied = room.Members.length;
    });
    res.json(rooms);
  }),
);

api.post(
  "/trips/:trip_id/rooms",
  auth,
  requireRoles(ROLE_SUPER, ROLE_TRAVEL),
  asyncHandler(async (req, res) => {
    const tripId = Number(req.params.trip_id);
    const body = req.body;
    if (!cleanString(body.RoomNumber)) throw httpError(400, "RoomNumber is required");
    const capacity = cleanNumber(body.Capacity, 4);
    if (capacity < 1) throw httpError(400, "Capacity must be at least 1");
    const result = await query(
      `INSERT INTO rooms (TripId, RoomNumber, RoomType, Capacity, Gender, Status)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [
        tripId,
        cleanString(body.RoomNumber),
        cleanString(body.RoomType, "Quad"),
        capacity,
        cleanString(body.Gender),
        cleanString(body.Status, "Available"),
      ],
    );
    await audit(req.user, "Room", result.insertId, "create", { TripId: tripId });
    const rooms = await query("SELECT * FROM rooms WHERE RoomId = ?", [result.insertId]);
    res.status(201).json(rooms[0]);
  }),
);

api.delete(
  "/rooms/:room_id",
  auth,
  requireRoles(ROLE_SUPER, ROLE_TRAVEL),
  asyncHandler(async (req, res) => {
    const roomId = Number(req.params.room_id);
    await query("DELETE FROM rooms WHERE RoomId = ?", [roomId]);
    await audit(req.user, "Room", roomId, "delete", {});
    res.json({ message: "Room removed" });
  }),
);

api.post(
  "/rooms/:room_id/members",
  auth,
  requireRoles(ROLE_SUPER, ROLE_TRAVEL),
  asyncHandler(async (req, res) => {
    const roomId = Number(req.params.room_id);
    const studentTripId = cleanNumber(req.body.StudentTripId);
    if (!studentTripId) throw httpError(400, "StudentTripId is required");
    const rooms = await query("SELECT * FROM rooms WHERE RoomId = ?", [roomId]);
    if (!rooms.length) throw httpError(404, "Room not found");
    const room = rooms[0];
    const countRows = await query("SELECT COUNT(*) AS Count FROM room_members WHERE RoomId = ?", [roomId]);
    if (countRows[0].Count >= room.Capacity) throw httpError(400, `Room is full (capacity ${room.Capacity})`);

    const regs = await query(
      `SELECT r.*, st.Gender
       FROM student_trips r
       JOIN students st ON st.StudentId = r.StudentId
       WHERE r.StudentTripId = ?`,
      [studentTripId],
    );
    if (!regs.length) throw httpError(404, "Registration not found");
    if (regs[0].TripId !== room.TripId) throw httpError(400, "Registration belongs to a different trip");
    if (req.body.MemberType === "Student" || !req.body.MemberType) {
      if (["Male", "Female"].includes(room.Gender) && regs[0].Gender !== room.Gender) {
        throw httpError(400, `Room is reserved for ${room.Gender} students`);
      }
    }

    const existing = await query(
      "SELECT RoomMemberId FROM room_members WHERE StudentTripId = ? AND MemberType = ?",
      [studentTripId, cleanString(req.body.MemberType, "Student")],
    );
    if (existing.length) throw httpError(400, "Student already assigned to another room");

    const result = await query(
      `INSERT INTO room_members (RoomId, StudentTripId, MemberType)
       VALUES (?, ?, ?)`,
      [roomId, studentTripId, cleanString(req.body.MemberType, "Student")],
    );
    await audit(req.user, "RoomMember", result.insertId, "assign", { RoomId: roomId, StudentTripId: studentTripId });
    const rows = await query("SELECT * FROM room_members WHERE RoomMemberId = ?", [result.insertId]);
    res.status(201).json(rows[0]);
  }),
);

api.delete(
  "/room-members/:member_id",
  auth,
  requireRoles(ROLE_SUPER, ROLE_TRAVEL),
  asyncHandler(async (req, res) => {
    const memberId = Number(req.params.member_id);
    await query("DELETE FROM room_members WHERE RoomMemberId = ?", [memberId]);
    await audit(req.user, "RoomMember", memberId, "delete", {});
    res.json({ message: "Member removed" });
  }),
);

api.get(
  "/trips/:trip_id/rooming-summary",
  auth,
  asyncHandler(async (req, res) => {
    const tripId = Number(req.params.trip_id);
    const trips = await query("SELECT * FROM trips WHERE TripId = ?", [tripId]);
    if (!trips.length) throw httpError(404, "Trip not found");
    const trip = trips[0];
    const genders = await query(
      `SELECT st.Gender, COUNT(*) AS Count
       FROM student_trips r
       JOIN students st ON st.StudentId = r.StudentId
       WHERE r.TripId = ?
       GROUP BY st.Gender`,
      [tripId],
    );
    const counts = Object.fromEntries(genders.map((row) => [row.Gender || "Other", row.Count]));
    const males = counts.Male || 0;
    const females = counts.Female || 0;
    const totalRegs = genders.reduce((sum, row) => sum + row.Count, 0);
    const others = Math.max(totalRegs - males - females, 0);
    const roomCap = Math.max(Number(trip.RoomCapacity || 4), 1);
    const coachCap = Math.max(Number(trip.CoachCapacity || 40), 1);
    const staffRows = await query("SELECT COUNT(*) AS Count FROM trip_staff WHERE TripId = ?", [tripId]);
    const roomRows = await query("SELECT RoomId FROM rooms WHERE TripId = ?", [tripId]);
    const roomsCreated = roomRows.length;
    let assigned = 0;
    if (roomsCreated) {
      const roomIds = roomRows.map((room) => room.RoomId);
      const assignedRows = await query(
        `SELECT COUNT(*) AS Count FROM room_members WHERE RoomId IN (${placeholders(roomIds)})`,
        roomIds,
      );
      assigned = assignedRows[0].Count;
    }
    const maleRooms = Math.ceil(males / roomCap);
    const femaleRooms = Math.ceil(females / roomCap);
    const otherRooms = Math.ceil(others / roomCap);
    res.json({
      TotalTravelers: totalRegs,
      Males: males,
      Females: females,
      Others: others,
      StaffCount: staffRows[0].Count,
      RoomCapacity: roomCap,
      SuggestedRoomsMale: maleRooms,
      SuggestedRoomsFemale: femaleRooms,
      SuggestedRoomsOther: otherRooms,
      SuggestedRooms: maleRooms + femaleRooms + otherRooms,
      CoachCapacity: coachCap,
      SuggestedCoaches: Math.ceil((totalRegs + staffRows[0].Count) / coachCap),
      RoomsCreated: roomsCreated,
      StudentsAssigned: assigned,
      StudentsUnassigned: Math.max(totalRegs - assigned, 0),
    });
  }),
);

api.get(
  "/trips/:trip_id/transport",
  auth,
  asyncHandler(async (req, res) => {
    const rows = await query("SELECT * FROM transport WHERE TripId = ? ORDER BY TransportId", [
      Number(req.params.trip_id),
    ]);
    res.json(rows);
  }),
);

api.post(
  "/trips/:trip_id/transport",
  auth,
  requireRoles(ROLE_SUPER, ROLE_TRAVEL),
  asyncHandler(async (req, res) => {
    const tripId = Number(req.params.trip_id);
    const body = req.body;
    if (!cleanString(body.VehicleType)) throw httpError(400, "VehicleType is required");
    const result = await query(
      `INSERT INTO transport (TripId, VehicleType, Capacity, NumberOfVehicles, DriverName, DriverContact, Remarks)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        tripId,
        cleanString(body.VehicleType),
        cleanNumber(body.Capacity, 40),
        cleanNumber(body.NumberOfVehicles, 1),
        cleanString(body.DriverName),
        cleanString(body.DriverContact),
        cleanString(body.Remarks),
      ],
    );
    await audit(req.user, "Transport", result.insertId, "create", { TripId: tripId });
    const rows = await query("SELECT * FROM transport WHERE TransportId = ?", [result.insertId]);
    res.status(201).json(rows[0]);
  }),
);

api.put(
  "/transport/:transport_id",
  auth,
  requireRoles(ROLE_SUPER, ROLE_TRAVEL),
  asyncHandler(async (req, res) => {
    const transportId = Number(req.params.transport_id);
    const body = req.body;
    const result = await query(
      `UPDATE transport
       SET VehicleType = ?, Capacity = ?, NumberOfVehicles = ?, DriverName = ?, DriverContact = ?, Remarks = ?
       WHERE TransportId = ?`,
      [
        cleanString(body.VehicleType),
        cleanNumber(body.Capacity, 40),
        cleanNumber(body.NumberOfVehicles, 1),
        cleanString(body.DriverName),
        cleanString(body.DriverContact),
        cleanString(body.Remarks),
        transportId,
      ],
    );
    if (!result.affectedRows) throw httpError(404, "Transport not found");
    await audit(req.user, "Transport", transportId, "update", body);
    const rows = await query("SELECT * FROM transport WHERE TransportId = ?", [transportId]);
    res.json(rows[0]);
  }),
);

api.delete(
  "/transport/:transport_id",
  auth,
  requireRoles(ROLE_SUPER, ROLE_TRAVEL),
  asyncHandler(async (req, res) => {
    const transportId = Number(req.params.transport_id);
    await query("DELETE FROM transport WHERE TransportId = ?", [transportId]);
    await audit(req.user, "Transport", transportId, "delete", {});
    res.json({ message: "Removed" });
  }),
);

api.get(
  "/trips/:trip_id/staff",
  auth,
  asyncHandler(async (req, res) => {
    const rows = await query("SELECT * FROM trip_staff WHERE TripId = ? ORDER BY TripStaffId", [
      Number(req.params.trip_id),
    ]);
    res.json(rows);
  }),
);

api.post(
  "/trips/:trip_id/staff",
  auth,
  requireRoles(ROLE_SUPER, ROLE_TRAVEL, ROLE_SCHOOL),
  asyncHandler(async (req, res) => {
    const tripId = Number(req.params.trip_id);
    const body = req.body;
    if (!cleanString(body.StaffName)) throw httpError(400, "StaffName is required");
    const result = await query(
      `INSERT INTO trip_staff (TripId, StaffName, StaffType, Phone, Email, Remarks)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [
        tripId,
        cleanString(body.StaffName),
        cleanString(body.StaffType, "Teacher"),
        cleanString(body.Phone),
        cleanString(body.Email),
        cleanString(body.Remarks),
      ],
    );
    await audit(req.user, "TripStaff", result.insertId, "create", { TripId: tripId });
    const rows = await query("SELECT * FROM trip_staff WHERE TripStaffId = ?", [result.insertId]);
    res.status(201).json(rows[0]);
  }),
);

api.delete(
  "/trip-staff/:staff_id",
  auth,
  requireRoles(ROLE_SUPER, ROLE_TRAVEL),
  asyncHandler(async (req, res) => {
    const staffId = Number(req.params.staff_id);
    await query("DELETE FROM trip_staff WHERE TripStaffId = ?", [staffId]);
    await audit(req.user, "TripStaff", staffId, "delete", {});
    res.json({ message: "Removed" });
  }),
);

async function scopedRegistrationIdsForPayments(user, tripId) {
  const params = [];
  const clauses = [];
  if (tripId) {
    clauses.push("r.TripId = ?");
    params.push(tripId);
  }
  if (user.Role === ROLE_SCHOOL) {
    clauses.push("st.SchoolId = ?");
    params.push(user.SchoolId);
  }
  const where = clauses.length ? `WHERE ${clauses.join(" AND ")}` : "";
  const rows = await query(
    `SELECT r.StudentTripId
     FROM student_trips r
     JOIN students st ON st.StudentId = r.StudentId
     ${where}`,
    params,
  );
  return rows.map((row) => row.StudentTripId);
}

api.get(
  "/payments",
  auth,
  asyncHandler(async (req, res) => {
    const tripId = cleanNumber(req.query.trip_id || req.query.TripId);
    const regIds = await scopedRegistrationIdsForPayments(req.user, tripId);
    if (!regIds.length) {
      res.json([]);
      return;
    }
    const payments = await query(
      `SELECT p.*, r.StudentId, r.TripId, t.TripName, st.SchoolId, st.AdmissionNo,
              CONCAT(st.FirstName, ' ', st.LastName) AS StudentName
       FROM payments p
       JOIN student_trips r ON r.StudentTripId = p.StudentTripId
       JOIN students st ON st.StudentId = r.StudentId
       JOIN trips t ON t.TripId = r.TripId
       WHERE p.StudentTripId IN (${placeholders(regIds)})
       ORDER BY p.PaymentId DESC`,
      regIds,
    );
    res.json(payments);
  }),
);

api.post(
  "/payments",
  auth,
  requireRoles(ROLE_SUPER),
  asyncHandler(async (req, res) => {
    const body = req.body;
    const studentTripId = cleanNumber(body.StudentTripId);
    if (!studentTripId) throw httpError(400, "StudentTripId is required");
    await getRegistration(studentTripId);
    const exists = await query("SELECT PaymentId FROM payments WHERE StudentTripId = ?", [studentTripId]);
    if (exists.length) throw httpError(400, "Payment record already exists for this registration");
    const amount = cleanNumber(body.Amount, 0);
    const paid = cleanNumber(body.PaidAmount, 0);
    const result = await query(
      `INSERT INTO payments
        (StudentTripId, Amount, PaidAmount, Balance, PaymentDate, PaymentMethod, ReceiptNo, Status, UpdatedBy)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        studentTripId,
        amount,
        paid,
        Number((amount - paid).toFixed(2)),
        cleanDate(body.PaymentDate) || new Date().toISOString().slice(0, 10),
        cleanString(body.PaymentMethod, "Bank Transfer"),
        cleanString(body.ReceiptNo),
        cleanString(body.Status, paid >= amount ? "Paid" : paid > 0 ? "Partial" : "Pending"),
        req.user.UserId,
      ],
    );
    await audit(req.user, "Payment", result.insertId, "create", { StudentTripId: studentTripId });
    const rows = await query("SELECT * FROM payments WHERE PaymentId = ?", [result.insertId]);
    res.status(201).json(rows[0]);
  }),
);

api.put(
  "/payments/:payment_id",
  auth,
  requireRoles(ROLE_SUPER),
  asyncHandler(async (req, res) => {
    const paymentId = Number(req.params.payment_id);
    const payments = await query("SELECT * FROM payments WHERE PaymentId = ?", [paymentId]);
    if (!payments.length) throw httpError(404, "Payment not found");
    const payment = payments[0];
    const body = req.body;
    const amount = body.Amount === undefined ? payment.Amount : cleanNumber(body.Amount, payment.Amount);
    const paid = body.PaidAmount === undefined ? payment.PaidAmount : cleanNumber(body.PaidAmount, payment.PaidAmount);
    const result = await query(
      `UPDATE payments
       SET Amount = ?, PaidAmount = ?, Balance = ?, PaymentDate = ?, PaymentMethod = ?, ReceiptNo = ?,
           Status = ?, UpdatedBy = ?, UpdatedDate = CURRENT_TIMESTAMP
       WHERE PaymentId = ?`,
      [
        amount,
        paid,
        Number((amount - paid).toFixed(2)),
        body.PaymentDate === undefined ? payment.PaymentDate : cleanDate(body.PaymentDate),
        body.PaymentMethod === undefined ? payment.PaymentMethod : cleanString(body.PaymentMethod),
        body.ReceiptNo === undefined ? payment.ReceiptNo : cleanString(body.ReceiptNo),
        body.Status === undefined ? payment.Status : cleanString(body.Status),
        req.user.UserId,
        paymentId,
      ],
    );
    if (!result.affectedRows) throw httpError(404, "Payment not found");
    await audit(req.user, "Payment", paymentId, "update", body);
    const rows = await query("SELECT * FROM payments WHERE PaymentId = ?", [paymentId]);
    res.json(rows[0]);
  }),
);

api.get(
  "/dashboard/stats",
  auth,
  asyncHandler(async (req, res) => {
    const schoolClause = req.user.Role === ROLE_SCHOOL ? "WHERE st.SchoolId = ?" : "";
    const schoolParams = req.user.Role === ROLE_SCHOOL ? [req.user.SchoolId] : [];
    const students = await query(`SELECT st.* FROM students st ${schoolClause}`, schoolParams);
    const studentIds = students.map((student) => student.StudentId);
    const trips = await query("SELECT * FROM trips ORDER BY StartDate");
    let regs = [];
    if (studentIds.length) {
      regs = await query(
        `SELECT * FROM student_trips WHERE StudentId IN (${placeholders(studentIds)})`,
        studentIds,
      );
    }
    const regIds = regs.map((reg) => reg.StudentTripId);
    let payments = [];
    if (regIds.length) {
      payments = await query(`SELECT * FROM payments WHERE StudentTripId IN (${placeholders(regIds)})`, regIds);
    }
    const pendingDocs = studentIds.length
      ? (
          await query(
            `SELECT COUNT(*) AS Count FROM student_documents
             WHERE StudentId IN (${placeholders(studentIds)}) AND VerificationStatus = 'Pending' AND Status = TRUE`,
            studentIds,
          )
        )[0].Count
      : 0;

    const tripMap = new Map(trips.map((trip) => [trip.TripId, trip]));
    const perTrip = new Map();
    regs.forEach((reg) => {
      const trip = tripMap.get(reg.TripId);
      if (!trip) return;
      if (!perTrip.has(reg.TripId)) {
        perTrip.set(reg.TripId, {
          TripId: reg.TripId,
          TripName: trip.TripName,
          TripType: trip.TripType,
          Registrations: 0,
          Collected: 0,
          Total: 0,
        });
      }
      perTrip.get(reg.TripId).Registrations += 1;
    });
    const regMap = new Map(regs.map((reg) => [reg.StudentTripId, reg]));
    payments.forEach((payment) => {
      const reg = regMap.get(payment.StudentTripId);
      const entry = reg ? perTrip.get(reg.TripId) : null;
      if (!entry) return;
      entry.Collected += Number(payment.PaidAmount || 0);
      entry.Total += Number(payment.Amount || 0);
    });

    const payStatus = new Map();
    payments.forEach((payment) => {
      payStatus.set(payment.Status, (payStatus.get(payment.Status) || 0) + 1);
    });

    const recentDocuments = studentIds.length
      ? await query(
          `SELECT d.*, CONCAT(st.FirstName, ' ', st.LastName) AS StudentName
           FROM student_documents d
           JOIN students st ON st.StudentId = d.StudentId
           WHERE d.StudentId IN (${placeholders(studentIds)}) AND d.Status = TRUE
           ORDER BY d.UploadedDate DESC
           LIMIT 6`,
          studentIds,
        )
      : [];

    const upcomingTrips = trips
      .filter((trip) => ["Upcoming", "Open"].includes(trip.Status))
      .sort((a, b) => String(a.StartDate).localeCompare(String(b.StartDate)))
      .slice(0, 5);

    res.json({
      TotalSchools: (await query("SELECT COUNT(*) AS Count FROM schools"))[0].Count,
      TotalStudents: students.length,
      TotalTrips: trips.length,
      ActiveTrips: trips.filter((trip) => ["Upcoming", "Open"].includes(trip.Status)).length,
      NationalTrips: trips.filter((trip) => trip.TripType === "National").length,
      InternationalTrips: trips.filter((trip) => trip.TripType === "International").length,
      TotalRegistrations: regs.length,
      TotalCollected: payments.reduce((sum, payment) => sum + Number(payment.PaidAmount || 0), 0),
      TotalBilled: payments.reduce((sum, payment) => sum + Number(payment.Amount || 0), 0),
      PendingDocuments: pendingDocs,
      PerTrip: Array.from(perTrip.values()),
      PaymentStatus: Array.from(payStatus.entries()).map(([Status, Count]) => ({ Status, Count })),
      UpcomingTrips: upcomingTrips,
      RecentDocuments: recentDocuments,
    });
  }),
);

api.get(
  "/reports/summary",
  auth,
  requireRoles(ROLE_SUPER, ROLE_SCHOOL),
  asyncHandler(async (req, res) => {
    const studentWhere = req.user.Role === ROLE_SCHOOL ? "WHERE st.SchoolId = ?" : "";
    const studentParams = req.user.Role === ROLE_SCHOOL ? [req.user.SchoolId] : [];
    const students = await query(`SELECT st.* FROM students st ${studentWhere}`, studentParams);
    const studentIds = students.map((student) => student.StudentId);
    const trips = await query("SELECT * FROM trips ORDER BY StartDate DESC");
    if (!studentIds.length) {
      res.json(trips.map((trip) => ({ ...trip, Registrations: 0, Males: 0, Females: 0 })));
      return;
    }
    const regs = await query(
      `SELECT r.*, st.Gender, st.StudentId
       FROM student_trips r
       JOIN students st ON st.StudentId = r.StudentId
       WHERE r.StudentId IN (${placeholders(studentIds)})`,
      studentIds,
    );
    const regIds = regs.map((reg) => reg.StudentTripId);
    const payments = regIds.length
      ? await query(`SELECT * FROM payments WHERE StudentTripId IN (${placeholders(regIds)})`, regIds)
      : [];
    const docs = await query(
      `SELECT * FROM student_documents WHERE StudentId IN (${placeholders(studentIds)}) AND Status = TRUE`,
      studentIds,
    );
    const paymentByReg = new Map(payments.map((payment) => [payment.StudentTripId, payment]));

    const rows = trips.map((trip) => {
      const tripRegs = regs.filter((reg) => reg.TripId === trip.TripId);
      const tripStudentIds = new Set(tripRegs.map((reg) => reg.StudentId));
      const tripDocs = docs.filter((doc) => tripStudentIds.has(doc.StudentId));
      const tripPayments = tripRegs
        .map((reg) => paymentByReg.get(reg.StudentTripId))
        .filter(Boolean);
      return {
        TripId: trip.TripId,
        TripName: trip.TripName,
        TripType: trip.TripType,
        Destination: trip.Destination,
        StartDate: trip.StartDate,
        EndDate: trip.EndDate,
        Status: trip.Status,
        Registrations: tripRegs.length,
        Males: tripRegs.filter((reg) => reg.Gender === "Male").length,
        Females: tripRegs.filter((reg) => reg.Gender === "Female").length,
        TotalBilled: tripPayments.reduce((sum, payment) => sum + Number(payment.Amount || 0), 0),
        TotalCollected: tripPayments.reduce((sum, payment) => sum + Number(payment.PaidAmount || 0), 0),
        Outstanding: tripPayments.reduce((sum, payment) => sum + Number(payment.Balance || 0), 0),
        DocsVerified: tripDocs.filter((doc) => doc.VerificationStatus === "Verified").length,
        DocsPending: tripDocs.filter((doc) => doc.VerificationStatus === "Pending").length,
        DocsRejected: tripDocs.filter((doc) => doc.VerificationStatus === "Rejected").length,
      };
    });
    res.json(rows);
  }),
);

app.use("/api", api);

app.use((req, res) => {
  res.status(404).json({ detail: "Not found" });
});

app.use((error, req, res, next) => {
  if (error instanceof multer.MulterError && error.code === "LIMIT_FILE_SIZE") {
    res.status(400).json({ detail: `File size must be under ${process.env.MAX_UPLOAD_MB || 10}MB` });
    return;
  }
  if (error.code === "ER_DUP_ENTRY") {
    res.status(400).json({ detail: "Duplicate record" });
    return;
  }
  const status = error.status || 500;
  const detail = status >= 500 ? "Server error" : error.message;
  if (status >= 500) console.error(error);
  res.status(status).json({ detail });
});

async function start() {
  await initSchema();
  await seedAdmin();
  await seedDemoData();
  app.listen(PORT, () => {
    console.log(`Student Educational Tour API listening on http://localhost:${PORT}`);
  });
}

if (require.main === module) {
  start().catch((error) => {
    console.error("Failed to start API:", error);
    process.exit(1);
  });
}

module.exports = app;