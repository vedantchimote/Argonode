const express = require('express');
const bodyParser = require('body-parser');
const cors = require('cors');
const connectDB = require('./config/database');
const patchLogger = require('./middleware/patch-logger');

const app = express();
const PORT = process.env.PORT || 4000;

// Middleware
app.use(cors());
app.use(bodyParser.json());
app.use(bodyParser.urlencoded({ extended: true }));

// Connect to database
connectDB();

// HTTP Metrics tracking
let httpMetrics = {
  requests_total: 0,
  requests_by_method: {},
  requests_by_status: {},
  requests_by_path: {},
  request_duration_sum: 0,
  request_duration_count: 0,
  active_requests: 0
};

// Middleware to track HTTP requests
app.use((req, res, next) => {
  const startTime = Date.now();
  httpMetrics.active_requests++;
  
  // Track by method
  httpMetrics.requests_by_method[req.method] = (httpMetrics.requests_by_method[req.method] || 0) + 1;
  
  // Track by path (simplified)
  const path = req.path.replace(/\/\d+/g, '/:id'); // Replace IDs with :id
  httpMetrics.requests_by_path[path] = (httpMetrics.requests_by_path[path] || 0) + 1;
  
  // Override res.end to capture response metrics
  const originalEnd = res.end;
  res.end = function(...args) {
    const duration = Date.now() - startTime;
    
    httpMetrics.requests_total++;
    httpMetrics.request_duration_sum += duration;
    httpMetrics.request_duration_count++;
    httpMetrics.active_requests--;
    
    // Track by status code
    const statusClass = `${Math.floor(res.statusCode / 100)}xx`;
    httpMetrics.requests_by_status[statusClass] = (httpMetrics.requests_by_status[statusClass] || 0) + 1;
    
    originalEnd.apply(this, args);
  };
  
  next();
});

// Metrics endpoint
app.get('/metrics', (req, res) => {
  const metrics = [];
  
  // Total requests
  metrics.push(`# HELP http_requests_total Total number of HTTP requests`);
  metrics.push(`# TYPE http_requests_total counter`);
  metrics.push(`http_requests_total{app="argonode"} ${httpMetrics.requests_total}`);
  
  // Requests by method
  metrics.push(`# HELP http_requests_by_method_total HTTP requests by method`);
  metrics.push(`# TYPE http_requests_by_method_total counter`);
  Object.entries(httpMetrics.requests_by_method).forEach(([method, count]) => {
    metrics.push(`http_requests_by_method_total{app="argonode",method="${method}"} ${count}`);
  });
  
  // Requests by status
  metrics.push(`# HELP http_requests_by_status_total HTTP requests by status class`);
  metrics.push(`# TYPE http_requests_by_status_total counter`);
  Object.entries(httpMetrics.requests_by_status).forEach(([status, count]) => {
    metrics.push(`http_requests_by_status_total{app="argonode",status="${status}"} ${count}`);
  });
  
  // Requests by path
  metrics.push(`# HELP http_requests_by_path_total HTTP requests by path`);
  metrics.push(`# TYPE http_requests_by_path_total counter`);
  Object.entries(httpMetrics.requests_by_path).forEach(([path, count]) => {
    metrics.push(`http_requests_by_path_total{app="argonode",path="${path}"} ${count}`);
  });
  
  // Active requests
  metrics.push(`# HELP http_active_requests Currently active HTTP requests`);
  metrics.push(`# TYPE http_active_requests gauge`);
  metrics.push(`http_active_requests{app="argonode"} ${httpMetrics.active_requests}`);
  
  // Request duration
  metrics.push(`# HELP http_request_duration_ms_sum Sum of HTTP request durations`);
  metrics.push(`# TYPE http_request_duration_ms_sum counter`);
  metrics.push(`http_request_duration_ms_sum{app="argonode"} ${httpMetrics.request_duration_sum}`);
  
  metrics.push(`# HELP http_request_duration_ms_count Count of HTTP requests for duration`);
  metrics.push(`# TYPE http_request_duration_ms_count counter`);
  metrics.push(`http_request_duration_ms_count{app="argonode"} ${httpMetrics.request_duration_count}`);
  
  // Average response time
  const avgDuration = httpMetrics.request_duration_count > 0 ? 
    httpMetrics.request_duration_sum / httpMetrics.request_duration_count : 0;
  metrics.push(`# HELP http_request_duration_ms_avg Average HTTP request duration`);
  metrics.push(`# TYPE http_request_duration_ms_avg gauge`);
  metrics.push(`http_request_duration_ms_avg{app="argonode"} ${avgDuration}`);
  
  res.set('Content-Type', 'text/plain');
  res.send(metrics.join('\n') + '\n');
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

// Patch logging endpoints
app.post('/api/patch/log', (req, res) => {
  try {
    const { type, description, details } = req.body;
    
    if (!type || !description) {
      return res.status(400).json({ 
        error: 'Type and description are required' 
      });
    }

    patchLogger.logPatch({
      type: type.toUpperCase(),
      description,
      details: details || {},
      source: 'API',
      userAgent: req.get('User-Agent')
    });

    res.status(201).json({ 
      message: 'Patch logged successfully',
      timestamp: new Date().toISOString()
    });
  } catch (error) {
    console.error('Error logging patch:', error);
    res.status(500).json({ error: 'Failed to log patch' });
  }
});

// Get patch history
app.get('/api/patch/history', (req, res) => {
  try {
    const limit = parseInt(req.query.limit) || 10;
    const patches = patchLogger.getRecentPatches(limit);
    
    res.json({
      patches,
      total: patches.length,
      timestamp: new Date().toISOString()
    });
  } catch (error) {
    console.error('Error retrieving patch history:', error);
    res.status(500).json({ error: 'Failed to retrieve patch history' });
  }
});

// Security patch logging endpoint
app.post('/api/patch/security', (req, res) => {
  try {
    const { vulnerabilities, fixedPackages } = req.body;
    
    patchLogger.logSecurityPatch(vulnerabilities || [], fixedPackages || []);
    
    res.status(201).json({ 
      message: 'Security patch logged successfully',
      timestamp: new Date().toISOString()
    });
  } catch (error) {
    console.error('Error logging security patch:', error);
    res.status(500).json({ error: 'Failed to log security patch' });
  }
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
});

module.exports = app;