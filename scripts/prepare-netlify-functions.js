/**
 * This script helps prepare the server routes for Netlify Functions
 * It extracts the API routes from the Express server and adapts them for serverless functions
 */

const fs = require('fs');
const path = require('path');

// Paths
const serverDir = path.resolve(__dirname, '../server');
const functionsDir = path.resolve(__dirname, '../netlify/functions');
const routesFile = path.join(serverDir, 'routes.ts');

// Ensure the functions directory exists
if (!fs.existsSync(functionsDir)) {
  fs.mkdirSync(functionsDir, { recursive: true });
}

// Read the routes file
console.log('Reading routes from:', routesFile);
try {
  const routesContent = fs.readFileSync(routesFile, 'utf8');
  
  // Extract route patterns (this is a simplified approach)
  const routePatterns = routesContent.match(/app\.(get|post|put|delete)\([\'\"]\/api\/[^\'\"]+/g) || [];
  
  // Generate the routes for the serverless function
  const routes = routePatterns.map(pattern => {
    const method = pattern.match(/app\.(get|post|put|delete)/)[1];
    const route = pattern.match(/[\'\"]\/api\/[^\'\"]+/)[0].replace(/[\'\"]/g, '');
    return `app.${method}('${route}', /* Handler function */);`;
  });
  
  console.log('Found API routes:', routes.length);
  
  // Create a template for the serverless function
  const functionTemplate = `// Generated API routes for Netlify Functions
// This is a template - you'll need to implement the actual handlers

const express = require('express');
const serverless = require('serverless-http');
const cors = require('cors');

const app = express();

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: false }));

// API Routes
${routes.join('\n')}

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
`;

  // Write the template to a new file
  const templateFile = path.join(functionsDir, 'api-routes-template.js');
  fs.writeFileSync(templateFile, functionTemplate);
  
  console.log('Created API routes template at:', templateFile);
  console.log('\nNOTE: This is a template file. You need to implement the actual handler functions.');
  console.log('Use this as a reference to adapt your Express routes for Netlify Functions.');
  
} catch (error) {
  console.error('Error processing routes:', error);
}