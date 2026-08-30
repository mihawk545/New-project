const { query } = require("./db");

const statements = [
  `CREATE TABLE IF NOT EXISTS schools (
    SchoolId INT AUTO_INCREMENT PRIMARY KEY,
    SchoolName VARCHAR(255) NOT NULL,
    Address TEXT NULL,
    City VARCHAR(120) NULL,
    State VARCHAR(120) NULL,
    Country VARCHAR(120) DEFAULT 'India',
    Phone VARCHAR(80) NULL,
    Email VARCHAR(255) NULL,
    PrincipalName VARCHAR(255) NULL,
    Status BOOLEAN DEFAULT TRUE,
    CreatedDate DATETIME DEFAULT CURRENT_TIMESTAMP
  ) ENGINE=InnoDB`,

  `CREATE TABLE IF NOT EXISTS travel_companies (
    TravelCompanyId INT AUTO_INCREMENT PRIMARY KEY,
    CompanyName VARCHAR(255) NOT NULL,
    ContactPerson VARCHAR(255) NULL,
    Phone VARCHAR(80) NULL,
    Email VARCHAR(255) NULL,
    Status BOOLEAN DEFAULT TRUE,
    CreatedDate DATETIME DEFAULT CURRENT_TIMESTAMP
  ) ENGINE=InnoDB`,

  `CREATE TABLE IF NOT EXISTS users (
    UserId INT AUTO_INCREMENT PRIMARY KEY,
    SchoolId INT NULL,
    Name VARCHAR(255) NOT NULL,
    Email VARCHAR(255) NOT NULL UNIQUE,
    PasswordHash VARCHAR(255) NOT NULL,
    Role VARCHAR(40) NOT NULL,
    Status BOOLEAN DEFAULT TRUE,
    CreatedDate DATETIME DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_users_school FOREIGN KEY (SchoolId) REFERENCES schools(SchoolId) ON DELETE SET NULL
  ) ENGINE=InnoDB`,

  `CREATE TABLE IF NOT EXISTS students (
    StudentId INT AUTO_INCREMENT PRIMARY KEY,
    SchoolId INT NOT NULL,
    AdmissionNo VARCHAR(80) NOT NULL,
    FirstName VARCHAR(160) NOT NULL,
    LastName VARCHAR(160) NOT NULL,
    DOB DATE NULL,
    Gender VARCHAR(20) NULL,
    Grade VARCHAR(40) NULL,
    Section VARCHAR(40) NULL,
    FatherName VARCHAR(255) NULL,
    MotherName VARCHAR(255) NULL,
    Mobile VARCHAR(80) NULL,
    Email VARCHAR(255) NULL,
    Address TEXT NULL,
    BloodGroup VARCHAR(20) NULL,
    Nationality VARCHAR(100) DEFAULT 'Indian',
    EmergencyContact VARCHAR(120) NULL,
    Status BOOLEAN DEFAULT TRUE,
    CreatedDate DATETIME DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY uq_student_school_admission (SchoolId, AdmissionNo),
    CONSTRAINT fk_students_school FOREIGN KEY (SchoolId) REFERENCES schools(SchoolId) ON DELETE RESTRICT
  ) ENGINE=InnoDB`,

  `CREATE TABLE IF NOT EXISTS student_documents (
    DocumentId INT AUTO_INCREMENT PRIMARY KEY,
    StudentId INT NOT NULL,
    DocumentType VARCHAR(120) NOT NULL,
    DocumentNumber VARCHAR(160) NULL,
    IssueDate DATE NULL,
    ExpiryDate DATE NULL,
    Country VARCHAR(120) NULL,
    FileURL VARCHAR(600) NOT NULL,
    FileName VARCHAR(255) NOT NULL,
    ContentType VARCHAR(160) NULL,
    VerificationStatus VARCHAR(40) DEFAULT 'Pending',
    Status BOOLEAN DEFAULT TRUE,
    UploadedDate DATETIME DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_documents_student FOREIGN KEY (StudentId) REFERENCES students(StudentId) ON DELETE CASCADE
  ) ENGINE=InnoDB`,

  `CREATE TABLE IF NOT EXISTS trips (
    TripId INT AUTO_INCREMENT PRIMARY KEY,
    TravelCompanyId INT NULL,
    TripName VARCHAR(255) NOT NULL,
    TripType VARCHAR(40) NOT NULL,
    Destination VARCHAR(255) NOT NULL,
    Country VARCHAR(120) DEFAULT 'India',
    StartDate DATE NOT NULL,
    EndDate DATE NOT NULL,
    Status VARCHAR(40) DEFAULT 'Upcoming',
    CoachCapacity INT DEFAULT 40,
    RoomCapacity INT DEFAULT 4,
    CreatedDate DATETIME DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_trips_company FOREIGN KEY (TravelCompanyId) REFERENCES travel_companies(TravelCompanyId) ON DELETE SET NULL
  ) ENGINE=InnoDB`,

  `CREATE TABLE IF NOT EXISTS student_trips (
    StudentTripId INT AUTO_INCREMENT PRIMARY KEY,
    StudentId INT NOT NULL,
    TripId INT NOT NULL,
    RegistrationDate DATE NOT NULL,
    TravelStatus VARCHAR(60) DEFAULT 'Registered',
    MedicalApproved BOOLEAN DEFAULT FALSE,
    ParentConsent BOOLEAN DEFAULT FALSE,
    Remarks TEXT NULL,
    UNIQUE KEY uq_student_trip (StudentId, TripId),
    CONSTRAINT fk_student_trips_student FOREIGN KEY (StudentId) REFERENCES students(StudentId) ON DELETE CASCADE,
    CONSTRAINT fk_student_trips_trip FOREIGN KEY (TripId) REFERENCES trips(TripId) ON DELETE CASCADE
  ) ENGINE=InnoDB`,

  `CREATE TABLE IF NOT EXISTS student_travel_preferences (
    PreferenceId INT AUTO_INCREMENT PRIMARY KEY,
    StudentTripId INT NOT NULL UNIQUE,
    MealPreference VARCHAR(80) NULL,
    FoodAllergies TEXT NULL,
    MedicalAllergies TEXT NULL,
    EmergencyContactName VARCHAR(255) NULL,
    EmergencyContactRelation VARCHAR(120) NULL,
    EmergencyContactPhone VARCHAR(80) NULL,
    Remarks TEXT NULL,
    CONSTRAINT fk_preferences_registration FOREIGN KEY (StudentTripId) REFERENCES student_trips(StudentTripId) ON DELETE CASCADE
  ) ENGINE=InnoDB`,

  `CREATE TABLE IF NOT EXISTS trip_required_documents (
    RequiredDocumentId INT AUTO_INCREMENT PRIMARY KEY,
    TripId INT NOT NULL,
    DocumentType VARCHAR(120) NOT NULL,
    Mandatory BOOLEAN DEFAULT TRUE,
    Description TEXT NULL,
    CONSTRAINT fk_required_docs_trip FOREIGN KEY (TripId) REFERENCES trips(TripId) ON DELETE CASCADE
  ) ENGINE=InnoDB`,

  `CREATE TABLE IF NOT EXISTS visa_document_checklist (
    ChecklistId INT AUTO_INCREMENT PRIMARY KEY,
    TripId INT NOT NULL,
    DocumentName VARCHAR(255) NOT NULL,
    Description TEXT NULL,
    Mandatory BOOLEAN DEFAULT TRUE,
    Status VARCHAR(40) DEFAULT 'Pending',
    CreatedDate DATETIME DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_visa_checklist_trip FOREIGN KEY (TripId) REFERENCES trips(TripId) ON DELETE CASCADE
  ) ENGINE=InnoDB`,

  `CREATE TABLE IF NOT EXISTS rooms (
    RoomId INT AUTO_INCREMENT PRIMARY KEY,
    TripId INT NOT NULL,
    RoomNumber VARCHAR(80) NOT NULL,
    RoomType VARCHAR(80) DEFAULT 'Quad',
    Capacity INT NOT NULL DEFAULT 4,
    Gender VARCHAR(20) NULL,
    Status VARCHAR(40) DEFAULT 'Available',
    CONSTRAINT fk_rooms_trip FOREIGN KEY (TripId) REFERENCES trips(TripId) ON DELETE CASCADE
  ) ENGINE=InnoDB`,

  `CREATE TABLE IF NOT EXISTS room_members (
    RoomMemberId INT AUTO_INCREMENT PRIMARY KEY,
    RoomId INT NOT NULL,
    StudentTripId INT NOT NULL,
    MemberType VARCHAR(80) DEFAULT 'Student',
    AssignedDate DATETIME DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY uq_room_member_registration_type (StudentTripId, MemberType),
    CONSTRAINT fk_room_members_room FOREIGN KEY (RoomId) REFERENCES rooms(RoomId) ON DELETE CASCADE,
    CONSTRAINT fk_room_members_registration FOREIGN KEY (StudentTripId) REFERENCES student_trips(StudentTripId) ON DELETE CASCADE
  ) ENGINE=InnoDB`,

  `CREATE TABLE IF NOT EXISTS transport (
    TransportId INT AUTO_INCREMENT PRIMARY KEY,
    TripId INT NOT NULL,
    VehicleType VARCHAR(160) NOT NULL,
    Capacity INT NOT NULL,
    NumberOfVehicles INT DEFAULT 1,
    DriverName VARCHAR(255) NULL,
    DriverContact VARCHAR(80) NULL,
    Remarks TEXT NULL,
    CONSTRAINT fk_transport_trip FOREIGN KEY (TripId) REFERENCES trips(TripId) ON DELETE CASCADE
  ) ENGINE=InnoDB`,

  `CREATE TABLE IF NOT EXISTS trip_staff (
    TripStaffId INT AUTO_INCREMENT PRIMARY KEY,
    TripId INT NOT NULL,
    StaffName VARCHAR(255) NOT NULL,
    StaffType VARCHAR(100) DEFAULT 'Teacher',
    Phone VARCHAR(80) NULL,
    Email VARCHAR(255) NULL,
    Remarks TEXT NULL,
    CONSTRAINT fk_trip_staff_trip FOREIGN KEY (TripId) REFERENCES trips(TripId) ON DELETE CASCADE
  ) ENGINE=InnoDB`,

  `CREATE TABLE IF NOT EXISTS payments (
    PaymentId INT AUTO_INCREMENT PRIMARY KEY,
    StudentTripId INT NOT NULL UNIQUE,
    Amount DECIMAL(12,2) NOT NULL DEFAULT 0,
    PaidAmount DECIMAL(12,2) NOT NULL DEFAULT 0,
    Balance DECIMAL(12,2) NOT NULL DEFAULT 0,
    PaymentDate DATE NULL,
    PaymentMethod VARCHAR(120) NULL,
    ReceiptNo VARCHAR(160) NULL,
    Status VARCHAR(40) DEFAULT 'Pending',
    UpdatedBy INT NULL,
    UpdatedDate DATETIME DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_payments_registration FOREIGN KEY (StudentTripId) REFERENCES student_trips(StudentTripId) ON DELETE CASCADE,
    CONSTRAINT fk_payments_user FOREIGN KEY (UpdatedBy) REFERENCES users(UserId) ON DELETE SET NULL
  ) ENGINE=InnoDB`,

  `CREATE TABLE IF NOT EXISTS audit_logs (
    AuditLogId BIGINT AUTO_INCREMENT PRIMARY KEY,
    UserId INT NULL,
    EntityName VARCHAR(120) NOT NULL,
    EntityId VARCHAR(120) NULL,
    Action VARCHAR(80) NOT NULL,
    Details TEXT NULL,
    CreatedDate DATETIME DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_audit_user FOREIGN KEY (UserId) REFERENCES users(UserId) ON DELETE SET NULL
  ) ENGINE=InnoDB`,
];

async function initSchema() {
  for (const statement of statements) {
    await query(statement);
  }
}

module.exports = { initSchema };
