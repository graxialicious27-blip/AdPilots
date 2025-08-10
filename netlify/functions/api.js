// Netlify serverless function to handle API requests
const express = require('express');
const serverless = require('serverless-http');
const cors = require('cors');
const bodyParser = require('body-parser');

// Import routes and other server components
// Note: In a real implementation, you would need to adapt your server code to work in this environment

const app = express();

// Middleware
app.use(cors());
app.use(bodyParser.json());
app.use(bodyParser.urlencoded({ extended: false }));

// API routes
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok' });
});

// Add your API routes here
// Example: app.use('/api/campaigns', campaignRoutes);

// Not found handler
app.use((req, res) => {
  res.status(404).json({ error: 'Not Found' });
});

// Error handler
app.use((err, req, res, next) => {
  const status = err.status || err.statusCode || 500;
  const message = err.message || 'Internal Server Error';
  res.status(status).json({ message });
});

// Export the serverless function
module.exports.handler = serverless(app);