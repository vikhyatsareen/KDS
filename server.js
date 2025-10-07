
// server.js
const express = require('express');
const cors = require('cors');
const bodyParser = require('body-parser');
const sqlite3 = require('sqlite3').verbose();
const multer = require('multer');
const xlsx = require('xlsx');
const path = require('path');

const app = express();
app.use(cors());
app.use(bodyParser.json());
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

const db = new sqlite3.Database('./kds.db');

db.serialize(() => {
  db.run("CREATE TABLE IF NOT EXISTS items (id INTEGER PRIMARY KEY, name TEXT, price REAL, type TEXT)");
  db.run("CREATE TABLE IF NOT EXISTS orders (id INTEGER PRIMARY KEY, table_no TEXT, order_items TEXT, status TEXT, type TEXT, timestamp INTEGER)");
});

const upload = multer({ dest: 'uploads/' });

app.post('/api/items', (req, res) => {
  const { name, price, type } = req.body;
  db.run("INSERT INTO items (name, price, type) VALUES (?, ?, ?)", [name, price, type], function(err) {
    if (err) return res.status(500).send(err);
    res.send({ id: this.lastID });
  });
});

app.get('/api/items', (req, res) => {
  db.all("SELECT * FROM items", [], (err, rows) => {
    if (err) return res.status(500).send(err);
    res.send(rows);
  });
});

app.post('/api/items/upload', upload.single('file'), (req, res) => {
  const workbook = xlsx.readFile(req.file.path);
  const sheet = workbook.Sheets[workbook.SheetNames[0]];
  const data = xlsx.utils.sheet_to_json(sheet);
  const stmt = db.prepare("INSERT INTO items (name, price, type) VALUES (?, ?, ?)");
  data.forEach(row => stmt.run(row.name, row.price, row.type));
  stmt.finalize();
  res.send({ success: true });
});

app.post('/api/orders', (req, res) => {
  const { table_no, order_items, type } = req.body;
  const timestamp = Date.now();
  db.run("INSERT INTO orders (table_no, order_items, status, type, timestamp) VALUES (?, ?, 'pending', ?, ?)", [table_no, JSON.stringify(order_items), type, timestamp], function(err) {
    if (err) return res.status(500).send(err);
    res.send({ id: this.lastID });
  });
});

app.get('/api/orders', (req, res) => {
  db.all("SELECT * FROM orders ORDER BY timestamp DESC", [], (err, rows) => {
    if (err) return res.status(500).send(err);
    res.send(rows);
  });
});

app.put('/api/orders/:id', (req, res) => {
  const { status } = req.body;
  db.run("UPDATE orders SET status = ? WHERE id = ?", [status, req.params.id], function(err) {
    if (err) return res.status(500).send(err);
    res.send({ updated: true });
  });
});

app.listen(5000, () => console.log('Backend running on port 5000'));
