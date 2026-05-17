require('dotenv').config();
const express = require('express');
const app = express();
const cors = require('cors');
const colors = require('colors');
const { initDb } = require('./db');

const port = process.env.PORT || 3000;

app.use(cors());    
app.use(express.json());

app.use('/api/auth', require('./routes/auth'));
app.use('/api/user', require('./routes/user'));
app.use('/api/data', require('./routes/data'));
app.use('/api/farm', require('./routes/farm'));
app.use('/api/inventory', require('./routes/inventory'));
app.use('/api/applicator', require('./routes/applicator'));
app.use('/api/activity', require('./routes/activity'));

app.get('/', function (req, res) {
  res.status(200).json({
    msg: "Welcome to AgriLedger"
  })
});

initDb()
  .then(() => {
    console.log("PostgreSQL connected successfully.".bgGreen.white);
    app.listen(port, () => {
      console.log(`Server is running on port ${port}`);
    });
  })
  .catch((error) => {
    console.log("Something went wrong while connecting to PostgreSQL: ".bgRed.white, error);
  });
