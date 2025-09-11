const express = require('express');
const bodyParser = require('body-parser');
const cors = require('cors');
const { register, httpRequestDuration, httpRequestsTotal, activeConnections } = require('./config/metrics');

const app = express();
const PORT = process.env.PORT || 4000;
const podName = process.env.HOSTNAME || 'unknown-pod';

// Middleware
app.use(cors());
app.use(bodyParser.json());

// Metrics middleware
app.use((req, res, next) => {
  const start = Date.now();
  
  // Track active connections
  activeConnections.inc({ pod_name: podName });
  
  res.on('finish', () => {
    const duration = (Date.now() - start) / 1000;
    const route = req.route ? req.route.path : req.path;
    
    // Record metrics
    httpRequestDuration
      .labels(req.method, route, res.statusCode, podName)
      .observe(duration);
    
    httpRequestsTotal
      .labels(req.method, route, res.statusCode, podName)
      .inc();
    
    // Decrease active connections
    activeConnections.dec({ pod_name: podName });
  });
  
  next();
});

// Metrics endpoint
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
    podName: podName
  });
});

// Routes
app.use('/api', require('./routes/api'));

// Root endpoint
app.get('/', (req, res) => {
  res.json({ 
    message: 'ArgoNode API is running!',
    podName: podName,
    timestamp: new Date().toISOString()
  });
});

// Global error handler
app.use((err, req, res, next) => {
  console.error('Global error handler:', err.stack);
  res.status(500).json({ message: 'Something went wrong!' });
});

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