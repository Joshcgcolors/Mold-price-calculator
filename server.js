try { require('dotenv').config(); } catch {} // optional in production
const express = require('express');
const cors = require('cors');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

app.use('/api/quotes', require('./src/routes/quotes'));
app.use('/api/admin', require('./src/routes/admin'));

// Admin UI route
app.get('/admin', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'admin.html'));
});

app.listen(PORT, () => {
  console.log(`Mold Price Calculator running on http://localhost:${PORT}`);
});
