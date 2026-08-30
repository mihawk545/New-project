const bcrypt = require("bcryptjs");
const { query, transaction } = require("./db");

async function tableCount(table) {
  const rows = await query(`SELECT COUNT(*) AS Count FROM ${table}`);
  return rows[0].Count;
}

async function hashPassword(password) {
  return bcrypt.hash(password, 12);
}

async function seedAdmin() {
  const email = (process.env.ADMIN_EMAIL || "admin@example.com").trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD || "Admin@123";
  const name = process.env.ADMIN_NAME || "Super Admin";
  const existing = await query("SELECT * FROM users WHERE Email = ?", [email]);
  const passwordHash = await hashPassword(password);

  if (!existing.length) {
    await query(
      `INSERT INTO users (SchoolId, Name, Email, PasswordHash, Role, Status)
       VALUES (NULL, ?, ?, ?, 'super_admin', TRUE)`,
      [name, email, passwordHash],
    );
    return;
  }

  const matches = await bcrypt.compare(password, existing[0].PasswordHash);
  if (!matches) {
    await query("UPDATE users SET PasswordHash = ?, Name = ? WHERE UserId = ?", [
      passwordHash,
      name,
      existing[0].UserId,
    ]);
  }
}

async function addSchool(conn, school) {
  const [result] = await conn.execute(
    `INSERT INTO schools
      (SchoolName, Address, City, State, Country, Phone, Email, PrincipalName, Status)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, TRUE)`,
    [
      school.SchoolName,
      school.Address,
      school.City,
      school.State,
      school.Country,
      school.Phone,
      school.Email,
      school.PrincipalName,
    ],
  );
  return result.insertId;
}

async function addCompany(conn, company) {
  const [result] = await conn.execute(
    `INSERT INTO travel_companies (CompanyName, ContactPerson, Phone, Email, Status)
     VALUES (?, ?, ?, ?, TRUE)`,
    [company.CompanyName, company.ContactPerson, company.Phone, company.Email],
  );
  return result.insertId;
}

async function addUser(conn, user) {
  const [result] = await conn.execute(
    `INSERT INTO users (SchoolId, Name, Email, PasswordHash, Role, Status)
     VALUES (?, ?, ?, ?, ?, TRUE)`,
    [
      user.SchoolId || null,
      user.Name,
      user.Email.toLowerCase(),
      await hashPassword(user.Password),
      user.Role,
    ],
  );
  return result.insertId;
}

async function addTrip(conn, trip) {
  const [result] = await conn.execute(
    `INSERT INTO trips
      (TravelCompanyId, TripName, TripType, Destination, Country, StartDate, EndDate, Status, CoachCapacity, RoomCapacity)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      trip.TravelCompanyId,
      trip.TripName,
      trip.TripType,
      trip.Destination,
      trip.Country,
      trip.StartDate,
      trip.EndDate,
      trip.Status,
      trip.CoachCapacity,
      trip.RoomCapacity,
    ],
  );
  return result.insertId;
}

async function addStudent(conn, student) {
  const [result] = await conn.execute(
    `INSERT INTO students
      (SchoolId, AdmissionNo, FirstName, LastName, DOB, Gender, Grade, Section, FatherName, MotherName,
       Mobile, Email, Address, BloodGroup, Nationality, EmergencyContact, Status)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, TRUE)`,
    [
      student.SchoolId,
      student.AdmissionNo,
      student.FirstName,
      student.LastName,
      student.DOB,
      student.Gender,
      student.Grade,
      student.Section,
      student.FatherName,
      student.MotherName,
      student.Mobile,
      student.Email,
      student.Address,
      student.BloodGroup,
      student.Nationality,
      student.EmergencyContact,
    ],
  );
  return result.insertId;
}

async function addRegistration(conn, registration) {
  const [result] = await conn.execute(
    `INSERT INTO student_trips
      (StudentId, TripId, RegistrationDate, TravelStatus, MedicalApproved, ParentConsent, Remarks)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [
      registration.StudentId,
      registration.TripId,
      registration.RegistrationDate,
      registration.TravelStatus,
      registration.MedicalApproved,
      registration.ParentConsent,
      registration.Remarks || "",
    ],
  );
  return result.insertId;
}

async function seedDemoData() {
  if (process.env.SEED_DEMO === "false") return;
  if (await tableCount("schools")) return;

  await transaction(async (conn) => {
    const schoolOne = await addSchool(conn, {
      SchoolName: "Greenfield International School",
      Address: "12 Lakeview Road",
      City: "Kochi",
      State: "Kerala",
      Country: "India",
      Phone: "+91 484 555 0101",
      Email: "office@greenfield.edu",
      PrincipalName: "Dr. Meera Nair",
    });
    const schoolTwo = await addSchool(conn, {
      SchoolName: "St. Mary's Higher Secondary School",
      Address: "88 Cathedral Avenue",
      City: "Bengaluru",
      State: "Karnataka",
      Country: "India",
      Phone: "+91 80 5550 2202",
      Email: "admin@stmarys.edu",
      PrincipalName: "Fr. Thomas Mathew",
    });

    const company = await addCompany(conn, {
      CompanyName: "Horizon Educational Travels",
      ContactPerson: "Arjun Pillai",
      Phone: "+91 98470 12345",
      Email: "ops@horizontravels.in",
    });

    await addUser(conn, {
      SchoolId: schoolOne,
      Name: "Anita Desai",
      Email: "teacher@greenfield.edu",
      Password: "School@123",
      Role: "school_admin",
    });
    await addUser(conn, {
      SchoolId: schoolTwo,
      Name: "Ravi Menon",
      Email: "teacher@stmarys.edu",
      Password: "School@123",
      Role: "school_admin",
    });
    await addUser(conn, {
      Name: "Arjun Pillai",
      Email: "travel@horizontravels.in",
      Password: "Travel@123",
      Role: "travel_company",
    });

    const jaipur = await addTrip(conn, {
      TravelCompanyId: company,
      TripName: "Jaipur Heritage & Culture Tour",
      TripType: "National",
      Destination: "Jaipur",
      Country: "India",
      StartDate: "2026-07-10",
      EndDate: "2026-07-14",
      Status: "Open",
      CoachCapacity: 40,
      RoomCapacity: 4,
    });
    const singapore = await addTrip(conn, {
      TravelCompanyId: company,
      TripName: "Singapore Science Expedition",
      TripType: "International",
      Destination: "Singapore",
      Country: "Singapore",
      StartDate: "2026-08-05",
      EndDate: "2026-08-11",
      Status: "Open",
      CoachCapacity: 45,
      RoomCapacity: 3,
    });

    const rawStudents = [
      [schoolOne, "GF1001", "Aarav", "Sharma", "2011-03-14", "Male", "9", "A", "Rajesh Sharma", "Sunita Sharma", "9847010001", "aarav.s@mail.com", "Kochi"],
      [schoolOne, "GF1002", "Diya", "Krishnan", "2011-07-22", "Female", "9", "A", "Vivek Krishnan", "Lakshmi Krishnan", "9847010002", "diya.k@mail.com", "Kochi"],
      [schoolOne, "GF1003", "Rohan", "Verma", "2010-11-05", "Male", "10", "B", "Anil Verma", "Pooja Verma", "9847010003", "rohan.v@mail.com", "Kochi"],
      [schoolOne, "GF1004", "Sneha", "Iyer", "2011-01-30", "Female", "9", "B", "Karthik Iyer", "Divya Iyer", "9847010004", "sneha.i@mail.com", "Kochi"],
      [schoolOne, "GF1005", "Aditya", "Nair", "2010-05-18", "Male", "10", "A", "Suresh Nair", "Rekha Nair", "9847010005", "aditya.n@mail.com", "Kochi"],
      [schoolOne, "GF1006", "Ananya", "Pillai", "2011-09-09", "Female", "9", "A", "Manoj Pillai", "Geeta Pillai", "9847010006", "ananya.p@mail.com", "Kochi"],
      [schoolTwo, "SM2001", "Kiran", "Rao", "2011-02-11", "Male", "9", "A", "Prakash Rao", "Shalini Rao", "9886010001", "kiran.r@mail.com", "Bengaluru"],
      [schoolTwo, "SM2002", "Ishita", "Menon", "2010-12-25", "Female", "10", "A", "Deepak Menon", "Nisha Menon", "9886010002", "ishita.m@mail.com", "Bengaluru"],
      [schoolTwo, "SM2003", "Arnav", "Kulkarni", "2011-06-08", "Male", "9", "B", "Santosh Kulkarni", "Maya Kulkarni", "9886010003", "arnav.k@mail.com", "Bengaluru"],
      [schoolTwo, "SM2004", "Priya", "Shetty", "2011-04-17", "Female", "9", "A", "Naveen Shetty", "Ritu Shetty", "9886010004", "priya.s@mail.com", "Bengaluru"],
      [schoolTwo, "SM2005", "Dev", "Patel", "2010-08-29", "Male", "10", "B", "Hiren Patel", "Komal Patel", "9886010005", "dev.p@mail.com", "Bengaluru"],
      [schoolTwo, "SM2006", "Meera", "Joshi", "2011-10-03", "Female", "9", "B", "Alok Joshi", "Seema Joshi", "9886010006", "meera.j@mail.com", "Bengaluru"],
    ];

    const students = [];
    for (const row of rawStudents) {
      const [SchoolId, AdmissionNo, FirstName, LastName, DOB, Gender, Grade, Section, FatherName, MotherName, Mobile, Email, city] = row;
      const StudentId = await addStudent(conn, {
        SchoolId,
        AdmissionNo,
        FirstName,
        LastName,
        DOB,
        Gender,
        Grade,
        Section,
        FatherName,
        MotherName,
        Mobile,
        Email,
        Address: `${city}, India`,
        BloodGroup: "O+",
        Nationality: "Indian",
        EmergencyContact: Mobile,
      });
      students.push({ StudentId, FatherName, MotherName, Mobile });
    }

    const mealCycle = ["Veg", "Non-Veg", "Veg", "Jain"];
    const jaipurStudents = [0, 1, 2, 3, 6, 7, 8, 9];
    const singaporeStudents = [2, 3, 4, 5, 8, 9, 10, 11];
    const jaipurRegs = [];
    const singaporeRegs = [];

    for (let i = 0; i < jaipurStudents.length; i += 1) {
      const student = students[jaipurStudents[i]];
      const regId = await addRegistration(conn, {
        StudentId: student.StudentId,
        TripId: jaipur,
        RegistrationDate: "2026-05-15",
        TravelStatus: i % 4 === 3 ? "Registered" : "Confirmed",
        MedicalApproved: i % 3 !== 2,
        ParentConsent: i % 4 !== 3,
      });
      jaipurRegs.push(regId);
      await conn.execute(
        `INSERT INTO student_travel_preferences
          (StudentTripId, MealPreference, FoodAllergies, MedicalAllergies, EmergencyContactName,
           EmergencyContactRelation, EmergencyContactPhone, Remarks)
         VALUES (?, ?, ?, '', ?, 'Father', ?, '')`,
        [regId, mealCycle[i % 4], i === 1 ? "Peanuts" : "", student.FatherName, student.Mobile],
      );
      const amount = 12500;
      const paid = i % 3 === 0 ? amount : i % 3 === 1 ? 6000 : 0;
      const status = paid >= amount ? "Paid" : paid > 0 ? "Partial" : "Pending";
      await conn.execute(
        `INSERT INTO payments
          (StudentTripId, Amount, PaidAmount, Balance, PaymentDate, PaymentMethod, ReceiptNo, Status, UpdatedBy)
         VALUES (?, ?, ?, ?, '2026-05-20', 'Bank Transfer', ?, ?, 1)`,
        [regId, amount, paid, amount - paid, `RCP-J26-${String(i + 1).padStart(3, "0")}`, status],
      );
    }

    for (let i = 0; i < singaporeStudents.length; i += 1) {
      const student = students[singaporeStudents[i]];
      const regId = await addRegistration(conn, {
        StudentId: student.StudentId,
        TripId: singapore,
        RegistrationDate: "2026-05-25",
        TravelStatus: i % 3 === 0 ? "Visa Processing" : "Confirmed",
        MedicalApproved: true,
        ParentConsent: i % 5 !== 4,
      });
      singaporeRegs.push(regId);
      await conn.execute(
        `INSERT INTO student_travel_preferences
          (StudentTripId, MealPreference, FoodAllergies, MedicalAllergies, EmergencyContactName,
           EmergencyContactRelation, EmergencyContactPhone, Remarks)
         VALUES (?, ?, ?, ?, ?, 'Mother', ?, '')`,
        [
          regId,
          mealCycle[(i + 1) % 4],
          i === 2 ? "Gluten" : "",
          i === 4 ? "Penicillin" : "",
          student.MotherName,
          student.Mobile,
        ],
      );
      const amount = 68000;
      const paid = i % 2 === 0 ? amount : 30000;
      const status = paid >= amount ? "Paid" : "Partial";
      await conn.execute(
        `INSERT INTO payments
          (StudentTripId, Amount, PaidAmount, Balance, PaymentDate, PaymentMethod, ReceiptNo, Status, UpdatedBy)
         VALUES (?, ?, ?, ?, '2026-06-01', 'Online', ?, ?, 1)`,
        [regId, amount, paid, amount - paid, `RCP-S26-${String(i + 1).padStart(3, "0")}`, status],
      );
    }

    const requiredDocs = [
      [jaipur, "Aadhaar Card", true, "Government ID required for national travel and hotel check-in."],
      [jaipur, "Parent Consent", true, "Signed consent letter from parent or guardian."],
      [jaipur, "Medical Form", false, "Recommended for students with medical conditions."],
      [singapore, "Passport", true, "Valid passport with at least 6 months validity beyond travel dates."],
      [singapore, "Visa", true, "Singapore tourist visa, group application via travel company."],
      [singapore, "Parent Consent", true, "Notarized consent for international travel of a minor."],
      [singapore, "Insurance", true, "Overseas travel insurance certificate."],
      [singapore, "Photograph", true, "Recent passport-size photos with white background."],
    ];
    for (const doc of requiredDocs) {
      await conn.execute(
        `INSERT INTO trip_required_documents (TripId, DocumentType, Mandatory, Description)
         VALUES (?, ?, ?, ?)`,
        doc,
      );
    }

    const visaItems = [
      ["Passport (6+ months validity)", "Original plus 2 photocopies", true, "Verified"],
      ["Visa Application Form 14A", "Signed by parent or guardian", true, "In Progress"],
      ["Passport Photographs", "2 nos, 35x45mm, white background", true, "Verified"],
      ["School NOC Letter", "On school letterhead signed by principal", true, "In Progress"],
      ["Bank Statement", "Parent 6-month statement with sufficient balance", true, "Pending"],
      ["Birth Certificate", "For students below 15 years", false, "Pending"],
      ["Travel Insurance", "Minimum SGD 30,000 coverage", true, "Pending"],
    ];
    for (const item of visaItems) {
      await conn.execute(
        `INSERT INTO visa_document_checklist (TripId, DocumentName, Description, Mandatory, Status)
         VALUES (?, ?, ?, ?, ?)`,
        [singapore, item[0], item[1], item[2], item[3]],
      );
    }

    const rooms = [
      [jaipur, "H-201", "Quad", 4, "Male"],
      [jaipur, "H-202", "Quad", 4, "Male"],
      [jaipur, "H-305", "Quad", 4, "Female"],
      [singapore, "S-1101", "Triple", 3, "Male"],
      [singapore, "S-1102", "Triple", 3, "Female"],
    ];
    const roomIds = [];
    for (const room of rooms) {
      const [result] = await conn.execute(
        `INSERT INTO rooms (TripId, RoomNumber, RoomType, Capacity, Gender, Status)
         VALUES (?, ?, ?, ?, ?, 'Available')`,
        room,
      );
      roomIds.push(result.insertId);
    }

    const roomMembers = [
      [roomIds[0], jaipurRegs[0]],
      [roomIds[0], jaipurRegs[2]],
      [roomIds[0], jaipurRegs[4]],
      [roomIds[0], jaipurRegs[6]],
      [roomIds[2], jaipurRegs[1]],
      [roomIds[2], jaipurRegs[3]],
      [roomIds[2], jaipurRegs[5]],
      [roomIds[3], singaporeRegs[0]],
      [roomIds[3], singaporeRegs[2]],
      [roomIds[4], singaporeRegs[1]],
      [roomIds[4], singaporeRegs[3]],
    ];
    for (const member of roomMembers) {
      await conn.execute(
        `INSERT IGNORE INTO room_members (RoomId, StudentTripId, MemberType)
         VALUES (?, ?, 'Student')`,
        member,
      );
    }

    await conn.execute(
      `INSERT INTO transport (TripId, VehicleType, Capacity, NumberOfVehicles, DriverName, DriverContact, Remarks)
       VALUES (?, 'AC Coach', 40, 1, 'Ramesh Kumar', '9829011223', 'Pickup: School main gate, 06:00 AM')`,
      [jaipur],
    );
    await conn.execute(
      `INSERT INTO transport (TripId, VehicleType, Capacity, NumberOfVehicles, DriverName, DriverContact, Remarks)
       VALUES (?, 'AC Coach (Airport Transfer)', 45, 1, 'Joseph Dsouza', '9845566778', 'School to Kochi International Airport')`,
      [singapore],
    );

    const staff = [
      [jaipur, "Anita Desai", "Teacher", "9847011999", "teacher@greenfield.edu", "Trip in-charge"],
      [jaipur, "Ravi Menon", "Teacher", "9886011999", "teacher@stmarys.edu", ""],
      [jaipur, "Arjun Pillai", "Tour Manager", "9847012345", "travel@horizontravels.in", "Horizon Travels coordinator"],
      [singapore, "Anita Desai", "Teacher", "9847011999", "teacher@greenfield.edu", "Visa documents coordinator"],
      [singapore, "Arjun Pillai", "Tour Manager", "9847012345", "travel@horizontravels.in", "Group visa lead"],
    ];
    for (const row of staff) {
      await conn.execute(
        `INSERT INTO trip_staff (TripId, StaffName, StaffType, Phone, Email, Remarks)
         VALUES (?, ?, ?, ?, ?, ?)`,
        row,
      );
    }
  });
}

module.exports = {
  seedAdmin,
  seedDemoData,
};
