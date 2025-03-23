const express = require('express');
const dotenv = require('dotenv');
const resumeRoutes = require('./routes/resume');
const cardRoutes = require('./routes/card');
const signatureRoutes = require('./routes/signature');

dotenv.config();
const app = express();

// Middleware
app.use(express.json());

// Routes
app.use('/api/resume', resumeRoutes);
app.use('/api/card', cardRoutes);
app.use('/api/signature', signatureRoutes);

// Error handling (basic)
app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(500).json({ error: 'Something went wrong!' });
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});