const express = require('express');
const bodyParser = require('body-parser');
const cors = require('cors');
const { metricsMiddleware, register } = require('./middleware/metrics');

const app = express();
const PORT = process.env.PORT || 4000;

// Middleware
app.use(cors());
app.use(bodyParser.json());
app.use(bodyParser.urlencoded({ extended: true }));

// Add metrics middleware
app.use(metricsMiddleware);

// Metrics endpoint for Prometheus
app.get('/metrics', async (req, res) => {
  try {
    res.set('Content-Type', register.contentType);
    const metrics = await register.metrics();
    res.end(metrics);
  } catch (error) {
    res.status(500).end(error);
  }
});

// Health check endpoint
app.get('/health', (req, res) => {
  res.status(200).json({ 
    status: 'OK', 
    timestamp: new Date().toISOString(),
    service: 'argonode',
    port: PORT,
    podName: process.env.HOSTNAME || 'unknown-pod'
  });
});

// Routes
const apiRoutes = require('./routes/api');
app.use('/api', apiRoutes);

// Root endpoint
app.get('/', (req, res) => {
  res.json({
    message: 'ArgoNode API is running!',
    version: '1.0.0',
    timestamp: new Date().toISOString(),
    podName: process.env.HOSTNAME || 'unknown-pod'
  });
});

// Error handling middleware
app.use((err, req, res, next) => {
  console.error('Global error handler:', err.stack);
  res.status(500).json({ message: 'Something went wrong!' });
});

// Start server
app.listen(PORT, '0.0.0.0', () => {
  console.log(`Server is running on port ${PORT}`);
  console.log(`Health check available at http://localhost:${PORT}/health`);
  console.log(`Metrics available at http://localhost:${PORT}/metrics`);
  console.log(`Main endpoint available at http://localhost:${PORT}/`);
  
  // Connect to MongoDB after server starts
  const connectDB = require('./config/database');
  connectDB();
});

module.exports = app;