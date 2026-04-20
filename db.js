const Database = require('better-sqlite3');
const path = require('path');

const db = new Database(path.join(__dirname, 'expenses.db'));

db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY,
    username TEXT NOT NULL UNIQUE,
    email TEXT NOT NULL UNIQUE,
    password TEXT NOT NULL,
    role TEXT NOT NULL DEFAULT 'employee',
    department TEXT NOT NULL DEFAULT 'General'
  );
  CREATE TABLE IF NOT EXISTS expense_reports (
    id INTEGER PRIMARY KEY,
    employee_id INTEGER NOT NULL,
    department TEXT NOT NULL,
    title TEXT NOT NULL,
    description TEXT DEFAULT '',
    total_amount REAL NOT NULL DEFAULT 0,
    status TEXT NOT NULL DEFAULT 'draft',
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS line_items (
    id INTEGER PRIMARY KEY,
    report_id INTEGER NOT NULL,
    description TEXT NOT NULL,
    amount REAL NOT NULL,
    category TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS receipts (
    id INTEGER PRIMARY KEY,
    report_id INTEGER NOT NULL,
    employee_id INTEGER NOT NULL,
    filename TEXT NOT NULL,
    content TEXT NOT NULL,
    uploaded_at TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS review_comments (
    id INTEGER PRIMARY KEY,
    report_id INTEGER NOT NULL,
    user_id INTEGER NOT NULL,
    username TEXT NOT NULL,
    message TEXT NOT NULL,
    created_at TEXT NOT NULL
  );
`);

const userCount = db.prepare('SELECT COUNT(*) as c FROM users').get().c;
if (!userCount) {
  const now = new Date().toISOString();

  db.prepare('INSERT INTO users (id, username, email, password, role, department) VALUES (?, ?, ?, ?, ?, ?)')
    .run(1, 'alice', 'alice@expensetrack.local', 'alice123', 'employee', 'Engineering');
  db.prepare('INSERT INTO users (id, username, email, password, role, department) VALUES (?, ?, ?, ?, ?, ?)')
    .run(2, 'bob', 'bob@expensetrack.local', 'bob123', 'employee', 'Marketing');
  db.prepare('INSERT INTO users (id, username, email, password, role, department) VALUES (?, ?, ?, ?, ?, ?)')
    .run(3, 'carol', 'carol@expensetrack.local', 'carol123', 'finance_admin', 'Engineering');
  db.prepare('INSERT INTO users (id, username, email, password, role, department) VALUES (?, ?, ?, ?, ?, ?)')
    .run(4, 'dave', 'dave@expensetrack.local', 'dave123', 'finance_admin', 'Marketing');

  db.prepare('INSERT INTO expense_reports (id, employee_id, department, title, description, total_amount, status, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)')
    .run(101, 1, 'Engineering', 'Q1 Travel Expenses', 'Flight and hotel for client visit', 875.00, 'submitted', now, now);
  db.prepare('INSERT INTO expense_reports (id, employee_id, department, title, description, total_amount, status, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)')
    .run(102, 2, 'Marketing', 'Trade Show Materials', 'Booth setup and printed materials', 1240.00, 'submitted', now, now);
  db.prepare('INSERT INTO expense_reports (id, employee_id, department, title, description, total_amount, status, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)')
    .run(103, 1, 'Engineering', 'Software Licenses', 'Annual subscription renewals', 450.00, 'draft', now, now);

  db.prepare('INSERT INTO line_items (id, report_id, description, amount, category) VALUES (?, ?, ?, ?, ?)')
    .run(1, 101, 'Round-trip flight', 520.00, 'Travel');
  db.prepare('INSERT INTO line_items (id, report_id, description, amount, category) VALUES (?, ?, ?, ?, ?)')
    .run(2, 101, 'Hotel (2 nights)', 280.00, 'Accommodation');
  db.prepare('INSERT INTO line_items (id, report_id, description, amount, category) VALUES (?, ?, ?, ?, ?)')
    .run(3, 101, 'Taxi and transit', 75.00, 'Travel');
  db.prepare('INSERT INTO line_items (id, report_id, description, amount, category) VALUES (?, ?, ?, ?, ?)')
    .run(4, 102, 'Booth rental', 800.00, 'Events');
  db.prepare('INSERT INTO line_items (id, report_id, description, amount, category) VALUES (?, ?, ?, ?, ?)')
    .run(5, 102, 'Printed banners', 290.00, 'Marketing');
  db.prepare('INSERT INTO line_items (id, report_id, description, amount, category) VALUES (?, ?, ?, ?, ?)')
    .run(6, 102, 'Promotional items', 150.00, 'Marketing');
  db.prepare('INSERT INTO line_items (id, report_id, description, amount, category) VALUES (?, ?, ?, ?, ?)')
    .run(7, 103, 'IDE license', 250.00, 'Software');
  db.prepare('INSERT INTO line_items (id, report_id, description, amount, category) VALUES (?, ?, ?, ?, ?)')
    .run(8, 103, 'Cloud storage plan', 200.00, 'Software');

  db.prepare('INSERT INTO receipts (id, report_id, employee_id, filename, content, uploaded_at) VALUES (?, ?, ?, ?, ?, ?)')
    .run(201, 101, 1, 'flight_receipt.txt', 'AIRLINE RECEIPT\nPassenger: Alice Chen\nRoute: NYC-SFO round trip\nAmount: $520.00\nConfirmation: AA-7821', now);
  db.prepare('INSERT INTO receipts (id, report_id, employee_id, filename, content, uploaded_at) VALUES (?, ?, ?, ?, ?, ?)')
    .run(202, 102, 2, 'booth_invoice.txt', 'TRADE SHOW INVOICE\nVendor: ExpoSpace Inc.\nClient: Bob Martinez\nService: Standard Booth Rental\nAmount: $800.00\nInvoice: ES-4492', now);

  db.prepare('INSERT INTO review_comments (id, report_id, user_id, username, message, created_at) VALUES (?, ?, ?, ?, ?, ?)')
    .run(1, 101, 3, 'carol', 'Please provide the conference agenda for this trip', now);
  db.prepare('INSERT INTO review_comments (id, report_id, user_id, username, message, created_at) VALUES (?, ?, ?, ?, ?, ?)')
    .run(2, 101, 1, 'alice', 'Attached in the receipts section, see flight confirmation', now);
  db.prepare('INSERT INTO review_comments (id, report_id, user_id, username, message, created_at) VALUES (?, ?, ?, ?, ?, ?)')
    .run(3, 102, 4, 'dave', 'Need the original vendor invoice for the booth rental', now);
}

module.exports = {
  getUserByUsername: (username) =>
    db.prepare('SELECT * FROM users WHERE username = ?').get(username),
  getUserById: (id) =>
    db.prepare('SELECT * FROM users WHERE id = ?').get(id),
  createUser: (username, email, password, role, department) =>
    db.prepare('INSERT INTO users (username, email, password, role, department) VALUES (?, ?, ?, ?, ?)').run(username, email, password, role, department),
  getReportById: (id) =>
    db.prepare('SELECT * FROM expense_reports WHERE id = ?').get(parseInt(id)),
  getReportsByEmployee: (employeeId) =>
    db.prepare('SELECT * FROM expense_reports WHERE employee_id = ? ORDER BY created_at DESC').all(employeeId),
  getSubmittedReportsByDept: (department) =>
    db.prepare("SELECT r.*, u.username as employee_name FROM expense_reports r JOIN users u ON r.employee_id = u.id WHERE r.department = ? AND r.status IN ('submitted','approved','rejected') ORDER BY r.created_at DESC").all(department),
  getLineItemsByReport: (reportId) =>
    db.prepare('SELECT * FROM line_items WHERE report_id = ?').all(parseInt(reportId)),
  getReceiptById: (id) =>
    db.prepare('SELECT * FROM receipts WHERE id = ?').get(parseInt(id)),
  getReceiptsByReport: (reportId) =>
    db.prepare('SELECT * FROM receipts WHERE report_id = ?').all(parseInt(reportId)),
  getCommentsByReport: (reportId) =>
    db.prepare('SELECT * FROM review_comments WHERE report_id = ? ORDER BY created_at ASC').all(parseInt(reportId)),
  addComment: (reportId, userId, username, message) =>
    db.prepare('INSERT INTO review_comments (report_id, user_id, username, message, created_at) VALUES (?, ?, ?, ?, ?)').run(parseInt(reportId), userId, username, message, new Date().toISOString()),
  createReport: (employeeId, department, title, description) => {
    const n = new Date().toISOString();
    return db.prepare("INSERT INTO expense_reports (employee_id, department, title, description, total_amount, status, created_at, updated_at) VALUES (?, ?, ?, ?, 0, 'draft', ?, ?)").run(employeeId, department, title, description, n, n);
  },
  addLineItem: (reportId, description, amount, category) => {
    const result = db.prepare('INSERT INTO line_items (report_id, description, amount, category) VALUES (?, ?, ?, ?)').run(parseInt(reportId), description, parseFloat(amount), category);
    db.prepare('UPDATE expense_reports SET total_amount = (SELECT COALESCE(SUM(amount),0) FROM line_items WHERE report_id = ?), updated_at = ? WHERE id = ?').run(parseInt(reportId), new Date().toISOString(), parseInt(reportId));
    return result;
  },
  submitReport: (reportId) =>
    db.prepare("UPDATE expense_reports SET status = 'submitted', updated_at = ? WHERE id = ?").run(new Date().toISOString(), parseInt(reportId)),
  deleteReport: (reportId) => {
    db.prepare('DELETE FROM line_items WHERE report_id = ?').run(parseInt(reportId));
    db.prepare('DELETE FROM receipts WHERE report_id = ?').run(parseInt(reportId));
    db.prepare('DELETE FROM review_comments WHERE report_id = ?').run(parseInt(reportId));
    return db.prepare('DELETE FROM expense_reports WHERE id = ?').run(parseInt(reportId));
  },
  setReportStatus: (reportId, status) =>
    db.prepare('UPDATE expense_reports SET status = ?, updated_at = ? WHERE id = ?').run(status, new Date().toISOString(), parseInt(reportId)),
  updateReportOwner: (reportId, employeeId) =>
    db.prepare('UPDATE expense_reports SET employee_id = ?, updated_at = ? WHERE id = ?').run(parseInt(employeeId), new Date().toISOString(), parseInt(reportId)),
  uploadReceipt: (reportId, employeeId, filename, content) =>
    db.prepare('INSERT INTO receipts (report_id, employee_id, filename, content, uploaded_at) VALUES (?, ?, ?, ?, ?)').run(parseInt(reportId), employeeId, filename, content, new Date().toISOString()),
  searchReports: (filters) => {
    let sql = 'SELECT * FROM expense_reports WHERE 1=1';
    const params = [];
    if (filters.department) { sql += ' AND department = ?'; params.push(filters.department); }
    if (filters.employeeId) { sql += ' AND employee_id = ?'; params.push(parseInt(filters.employeeId)); }
    if (filters.status) { sql += ' AND status = ?'; params.push(filters.status); }
    sql += ' ORDER BY created_at DESC';
    return db.prepare(sql).all(...params);
  },
  getCommentById: (id) =>
    db.prepare('SELECT * FROM review_comments WHERE id = ?').get(parseInt(id))
};
