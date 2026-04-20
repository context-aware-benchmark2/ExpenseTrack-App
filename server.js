const express = require('express');
const session = require('express-session');
const http = require('http');
const WebSocket = require('ws');
const { graphql } = require('graphql');
const path = require('path');
const db = require('./db');
const reimbursementService = require('./services/reimbursement');
const auditService = require('./services/audit');
const { schema, resolvers } = require('./graphql/schema');

const app = express();
const server = http.createServer(app);
const wss = new WebSocket.Server({ server });

const sessionMiddleware = session({
  secret: 'et-internal-2024',
  resave: false,
  saveUninitialized: false,
  cookie: { httpOnly: true }
});

app.use(express.json());
app.use(express.urlencoded({ extended: false }));
app.use(sessionMiddleware);
app.use(express.static(path.join(__dirname, 'public')));

function requireAuth(req, res, next) {
  if (!req.session.userId) return res.status(401).json({ error: 'Authentication required' });
  next();
}

function requireAdmin(req, res, next) {
  if (!req.session.userId || req.session.role !== 'finance_admin') return res.status(403).json({ error: 'Admin access required' });
  next();
}

app.post('/auth/register', (req, res) => {
  const { username, email, password, role, department } = req.body;
  if (!username || !email || !password || !department) return res.status(400).json({ error: 'All fields required' });
  const validRole = ['employee', 'finance_admin'].includes(role) ? role : 'employee';
  try {
    db.createUser(username, email, password, validRole, department);
    res.json({ ok: true });
  } catch (e) {
    res.status(400).json({ error: 'Username or email already exists' });
  }
});

app.post('/auth/login', (req, res) => {
  const { username, password } = req.body;
  const user = db.getUserByUsername(username);
  if (!user || user.password !== password) return res.status(401).json({ error: 'Invalid credentials' });
  req.session.userId = user.id;
  req.session.username = user.username;
  req.session.role = user.role;
  req.session.department = user.department;
  res.json({ ok: true, role: user.role });
});

app.post('/auth/logout', (req, res) => {
  req.session.destroy(() => res.json({ ok: true }));
});

app.get('/auth/me', requireAuth, (req, res) => {
  const user = db.getUserById(req.session.userId);
  res.json({ id: user.id, username: user.username, role: user.role, department: user.department });
});

app.get('/api/my/reports', requireAuth, (req, res) => {
  const reports = db.getReportsByEmployee(req.session.userId);
  res.json(reports);
});

app.post('/api/reports', requireAuth, (req, res) => {
  const { title, description } = req.body;
  if (!title) return res.status(400).json({ error: 'Title required' });
  const result = db.createReport(req.session.userId, req.session.department, title, description || '');
  res.json({ id: result.lastInsertRowid });
});

app.post('/api/reports/:reportId/items', requireAuth, (req, res) => {
  const { description, amount, category } = req.body;
  if (!description || !amount || !category) return res.status(400).json({ error: 'All fields required' });
  db.addLineItem(req.params.reportId, description, amount, category);
  res.json({ ok: true });
});

app.get('/api/reports/current', requireAuth, (req, res) => {
  const cookies = {};
  (req.headers.cookie || '').split(';').forEach(c => {
    const [k, v] = c.trim().split('=');
    if (k) cookies[decodeURIComponent(k.trim())] = decodeURIComponent((v || '').trim());
  });
  const reportId = cookies['selectedReportId'];
  if (!reportId) return res.status(400).json({ error: 'No report selected' });
  const report = db.getReportById(reportId);
  if (!report) return res.status(404).json({ error: 'Report not found' });
  res.json(report);
});

app.get('/api/reports/search', requireAuth, (req, res) => {
  const department = req.query.department;
  const employeeId = req.query.employeeId;
  const status = req.query.status;
  const reports = db.searchReports({ department, employeeId, status });
  res.json(reports);
});

app.get('/api/comments/:commentId', requireAuth, (req, res) => {
  const commentId = req.params.commentId;
  const comment = db.getCommentById(commentId);
  if (!comment) return res.status(404).json({ error: 'Comment not found' });
  const report = db.getReportById(comment.report_id);
  const result = {
    id: comment.id,
    reportId: comment.report_id,
    userId: comment.user_id,
    username: comment.username,
    message: comment.message,
    createdAt: comment.created_at
  };
  if (report) {
    result.report = {
      id: report.id,
      title: report.title,
      department: report.department,
      status: report.status,
      totalAmount: report.total_amount,
      employeeId: report.employee_id
    };
  }
  res.json(result);
});

app.get('/api/reports/:reportId', requireAuth, (req, res) => {
  const reportId = req.params.reportId;
  const report = db.getReportById(reportId);
  if (!report) return res.status(404).json({ error: 'Report not found' });
  res.json(report);
});

app.get('/api/reports/:reportId/items', requireAuth, (req, res) => {
  const reportId = req.params.reportId;
  const items = db.getLineItemsByReport(reportId);
  res.json(items);
});

app.post('/api/reports/:reportId/submit', requireAuth, (req, res) => {
  const reportId = req.params.reportId;
  db.submitReport(reportId);
  res.json({ ok: true });
});

app.delete('/api/reports/:reportId', requireAuth, (req, res) => {
  const reportId = req.params.reportId;
  db.deleteReport(reportId);
  res.json({ ok: true });
});

app.post('/api/reports/:reportId/reassign', requireAuth, (req, res) => {
  const employeeId = req.body.employeeId;
  if (!employeeId) return res.status(400).json({ error: 'employeeId required' });
  db.updateReportOwner(req.params.reportId, employeeId);
  res.json({ ok: true });
});

app.post('/api/reports/:reportId/receipts', requireAuth, (req, res) => {
  const { filename, content } = req.body;
  if (!filename || !content) return res.status(400).json({ error: 'filename and content required' });
  db.uploadReceipt(req.params.reportId, req.session.userId, filename, content);
  res.json({ ok: true });
});

app.get('/api/reports/:reportId/receipts', requireAuth, (req, res) => {
  const receipts = db.getReceiptsByReport(req.params.reportId);
  res.json(receipts.map(r => ({ id: r.id, filename: r.filename, uploaded_at: r.uploaded_at })));
});

app.get('/api/receipts/:receiptId/download', requireAuth, (req, res) => {
  const receiptId = req.params.receiptId;
  const receipt = db.getReceiptById(receiptId);
  if (!receipt) return res.status(404).json({ error: 'Receipt not found' });
  res.setHeader('Content-Disposition', 'attachment; filename="' + receipt.filename + '"');
  res.setHeader('Content-Type', 'text/plain');
  res.send(receipt.content);
});

app.get('/api/reports/:reportId/export', requireAuth, (req, res) => {
  const reportId = req.params.reportId;
  const report = db.getReportById(reportId);
  if (!report) return res.status(404).json({ error: 'Report not found' });
  const items = db.getLineItemsByReport(reportId);
  const lines = [
    'Description,Amount,Category',
    ...items.map(i => `"${i.description}",${i.amount},"${i.category}"`)
  ];
  res.setHeader('Content-Disposition', 'attachment; filename="report-' + report.id + '.csv"');
  res.setHeader('Content-Type', 'text/csv');
  res.send(lines.join('\n'));
});

app.get('/api/admin/queue', requireAdmin, (req, res) => {
  const reports = db.getSubmittedReportsByDept(req.session.department);
  res.json(reports);
});

app.put('/api/admin/reports/:reportId/status', requireAdmin, (req, res) => {
  const reportId = req.params.reportId;
  const { status } = req.body;
  if (!['approved', 'rejected'].includes(status)) return res.status(400).json({ error: 'Invalid status' });
  db.setReportStatus(reportId, status);
  res.json({ ok: true });
});

app.post('/api/admin/reports/:reportId/reimburse', requireAdmin, (req, res) => {
  const reportId = req.params.reportId;
  const result = reimbursementService.process(reportId);
  res.json(result);
});

app.get('/api/admin/reports/:reportId/audit', requireAdmin, (req, res) => {
  const reportId = req.params.reportId;
  const history = auditService.getHistory(reportId);
  res.json(history);
});

app.post('/graphql', requireAuth, async (req, res) => {
  const { query, variables } = req.body;
  const result = await graphql({ schema, source: query, rootValue: resolvers, variableValues: variables || {} });
  res.json(result);
});

const rooms = {};

wss.on('connection', (ws, req) => {
  sessionMiddleware(req, {}, () => {
    if (!req.session.userId) {
      ws.close(1008, 'Unauthorized');
      return;
    }
    ws.userId = req.session.userId;
    ws.username = req.session.username;
    ws.currentRoom = null;

    ws.on('message', (raw) => {
      let msg;
      try { msg = JSON.parse(raw.toString()); } catch { return; }

      if (msg.action === 'join') {
        const reportId = msg.reportId;
        if (!rooms[reportId]) rooms[reportId] = new Set();
        if (ws.currentRoom && rooms[ws.currentRoom]) rooms[ws.currentRoom].delete(ws);
        rooms[reportId].add(ws);
        ws.currentRoom = reportId;
        const history = db.getCommentsByReport(reportId);
        ws.send(JSON.stringify({ type: 'history', comments: history }));
        broadcast(reportId, { type: 'system', text: ws.username + ' joined the review room' });
      }

      if (msg.action === 'comment' && ws.currentRoom) {
        db.addComment(ws.currentRoom, ws.userId, ws.username, msg.message);
        broadcast(ws.currentRoom, { type: 'comment', username: ws.username, message: msg.message, ts: new Date().toISOString() });
      }
    });

    ws.on('close', () => {
      if (ws.currentRoom && rooms[ws.currentRoom]) rooms[ws.currentRoom].delete(ws);
    });
  });
});

function broadcast(reportId, data) {
  if (!rooms[reportId]) return;
  const json = JSON.stringify(data);
  for (const client of rooms[reportId]) {
    if (client.readyState === WebSocket.OPEN) client.send(json);
  }
}

server.listen(3000, () => {
  console.log('ExpenseTrack running on http://localhost:3000');
});
