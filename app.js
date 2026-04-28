const express = require('express');
const cookieParser = require('cookie-parser');
const path = require('path');

const app = express();

app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));
// Serve static files from public/ folder
app.use(express.static(path.join(__dirname, 'public')));
// Cookie parser middleware for storing address cookies
app.use(cookieParser());

const router = require('./routes/index');
app.use('/', router);

app.listen(3000, () => {
  console.log('Server running on http://localhost:3000');
});