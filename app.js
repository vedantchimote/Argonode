const express = require('express');
const bodyParser = require('body-parser');
const cors = require('cors');
const connectDB = require('./config/database');
const patchLogger = require('./middleware/patch-logger');
const { specs, swaggerUi } = require('./config/swagger');

const app = express();
const PORT = process.env.PORT || 4000;

// Application version - centralized for easy updates
const APP_VERSION = '1.0.0';

// Middleware
app.use(cors({
  origin: [
    'http://localhost:4000', 
    'http://127.0.0.1:4000', 
    'http://localhost:3000',
    'http://10.208.39.158:31206',
    'http://10.208.39.158:30661'
  ],
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'Accept'],
  credentials: true
}));
app.use(bodyParser.json());
app.use(bodyParser.urlencoded({ extended: true }));

// Swagger UI configuration with custom options
const swaggerOptions = {
  explorer: true,
  swaggerOptions: {
    urls: [
      {
        url: '/api-docs/swagger.json',
        name: 'ArgoNode API'
      }
    ]
  }
};

// Serve Swagger JSON spec
app.get('/api-docs/swagger.json', (req, res) => {
  res.setHeader('Content-Type', 'application/json');
  res.send(specs);
});

// Serve Swagger UI
app.use('/api-docs', swaggerUi.serve);
app.get('/api-docs', swaggerUi.setup(specs, swaggerOptions));

// Connect to database
connectDB();

// Log application startup with Node.js version tracking
patchLogger.logPatch({
  type: 'APPLICATION',
  description: `Application started with Node.js ${process.version}`,
  details: {
    nodeVersion: process.version,
    appVersion: APP_VERSION,
    platform: process.platform,
    port: PORT,
    timestamp: new Date().toISOString(),
    environment: process.env.NODE_ENV || 'development'
  },
  source: 'STARTUP'
});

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

/**
 * @swagger
 * /metrics:
 *   get:
 *     summary: Get Prometheus metrics
 *     description: Returns application metrics in Prometheus format for monitoring and observability
 *     tags: [Monitoring]
 *     responses:
 *       200:
 *         description: Prometheus format metrics
 *         content:
 *           text/plain:
 *             schema:
 *               $ref: '#/components/schemas/MetricsResponse'
 */
app.get('/metrics', (req, res) => {
  const metrics = [];
  
  // Total requests
  metrics.push(`# HELP http_requests_total Total number of HTTP requests`);
  metrics.push(`# TYPE http_requests_total counter`);
  metrics.push(`http_requests_total{app="argonode",version="${APP_VERSION}"} ${httpMetrics.requests_total}`);
  
  // Requests by method
  metrics.push(`# HELP http_requests_by_method_total HTTP requests by method`);
  metrics.push(`# TYPE http_requests_by_method_total counter`);
  Object.entries(httpMetrics.requests_by_method).forEach(([method, count]) => {
    metrics.push(`http_requests_by_method_total{app="argonode",version="${APP_VERSION}",method="${method}"} ${count}`);
  });
  
  // Requests by status
  metrics.push(`# HELP http_requests_by_status_total HTTP requests by status class`);
  metrics.push(`# TYPE http_requests_by_status_total counter`);
  Object.entries(httpMetrics.requests_by_status).forEach(([status, count]) => {
    metrics.push(`http_requests_by_status_total{app="argonode",version="${APP_VERSION}",status="${status}"} ${count}`);
  });
  
  // Requests by path
  metrics.push(`# HELP http_requests_by_path_total HTTP requests by path`);
  metrics.push(`# TYPE http_requests_by_path_total counter`);
  Object.entries(httpMetrics.requests_by_path).forEach(([path, count]) => {
    metrics.push(`http_requests_by_path_total{app="argonode",version="${APP_VERSION}",path="${path}"} ${count}`);
  });
  
  // Active requests
  metrics.push(`# HELP http_active_requests Currently active HTTP requests`);
  metrics.push(`# TYPE http_active_requests gauge`);
  metrics.push(`http_active_requests{app="argonode",version="${APP_VERSION}"} ${httpMetrics.active_requests}`);
  
  // Request duration
  metrics.push(`# HELP http_request_duration_ms_sum Sum of HTTP request durations`);
  metrics.push(`# TYPE http_request_duration_ms_sum counter`);
  metrics.push(`http_request_duration_ms_sum{app="argonode",version="${APP_VERSION}"} ${httpMetrics.request_duration_sum}`);
  
  metrics.push(`# HELP http_request_duration_ms_count Count of HTTP requests for duration`);
  metrics.push(`# TYPE http_request_duration_ms_count counter`);
  metrics.push(`http_request_duration_ms_count{app="argonode",version="${APP_VERSION}"} ${httpMetrics.request_duration_count}`);
  
  // Average response time
  const avgDuration = httpMetrics.request_duration_count > 0 ? 
    httpMetrics.request_duration_sum / httpMetrics.request_duration_count : 0;
  metrics.push(`# HELP http_request_duration_ms_avg Average HTTP request duration`);
  metrics.push(`# TYPE http_request_duration_ms_avg gauge`);
  metrics.push(`http_request_duration_ms_avg{app="argonode",version="${APP_VERSION}"} ${avgDuration}`);
  
  // Application version metric
  metrics.push(`# HELP app_version_info Application version information`);
  metrics.push(`# TYPE app_version_info gauge`);
  metrics.push(`app_version_info{app="argonode",version="${APP_VERSION}",node_version="${process.version}"} 1`);
  
  res.set('Content-Type', 'text/plain');
  res.send(metrics.join('\n') + '\n');
});

/**
 * @swagger
 * /health:
 *   get:
 *     summary: Health check endpoint
 *     description: Returns the health status of the application and basic service information
 *     tags: [Health]
 *     responses:
 *       200:
 *         description: Service is healthy
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/HealthResponse'
 */
app.get('/health', (req, res) => {
  res.status(200).json({ 
    status: 'OK', 
    timestamp: new Date().toISOString(),
    service: 'argonode',
    version: APP_VERSION,
    port: PORT,
    nodeVersion: process.version,
    podName: process.env.HOSTNAME || 'unknown-pod',
    uptime: process.uptime()
  });
});

/**
 * @swagger
 * /version:
 *   get:
 *     summary: Get version information
 *     description: Returns detailed version information about the application and runtime environment
 *     tags: [Version Management]
 *     responses:
 *       200:
 *         description: Version information retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 application:
 *                   type: object
 *                   properties:
 *                     name:
 *                       type: string
 *                       example: "argonode"
 *                     version:
 *                       type: string
 *                       example: "1.0.0"
 *                     buildDate:
 *                       type: string
 *                       format: date-time
 *                 runtime:
 *                   type: object
 *                   properties:
 *                     nodeVersion:
 *                       type: string
 *                       example: "v20.18.1"
 *                     platform:
 *                       type: string
 *                       example: "linux"
 *                     arch:
 *                       type: string
 *                       example: "x64"
 *                     uptime:
 *                       type: number
 *                       description: "Process uptime in seconds"
 *                 environment:
 *                   type: object
 *                   properties:
 *                     podName:
 *                       type: string
 *                     port:
 *                       type: number
 *                     nodeEnv:
 *                       type: string
 *                 timestamp:
 *                   type: string
 *                   format: date-time
 */
app.get('/version', (req, res) => {
  res.json({
    application: {
      name: 'argonode',
      version: APP_VERSION,
      buildDate: new Date().toISOString()
    },
    runtime: {
      nodeVersion: process.version,
      platform: process.platform,
      arch: process.arch,
      uptime: process.uptime()
    },
    environment: {
      podName: process.env.HOSTNAME || 'unknown-pod',
      port: PORT,
      nodeEnv: process.env.NODE_ENV || 'development'
    },
    timestamp: new Date().toISOString()
  });
});

/**
 * @swagger
 * /api/patch/log:
 *   post:
 *     summary: Log a patch
 *     description: Log a general patch with type, description, and optional details
 *     tags: [Patch Management]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/PatchLogInput'
 *           examples:
 *             security_patch:
 *               summary: Security patch example
 *               value:
 *                 type: "SECURITY"
 *                 description: "Fixed SQL injection vulnerability in user authentication"
 *                 details:
 *                   affectedFiles: ["auth.js", "user.js"]
 *                   severity: "high"
 *                   cve: "CVE-2023-1234"
 *             feature_patch:
 *               summary: Feature patch example
 *               value:
 *                 type: "FEATURE"
 *                 description: "Added new user profile management endpoint"
 *                 details:
 *                   newEndpoints: ["/api/profile"]
 *                   version: "1.2.0"
 *             bugfix_patch:
 *               summary: Bug fix patch example
 *               value:
 *                 type: "BUGFIX"
 *                 description: "Fixed memory leak in request processing"
 *                 details:
 *                   issueNumber: "ISSUE-456"
 *                   affectedComponents: ["middleware"]
 *     responses:
 *       201:
 *         description: Patch logged successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/PatchLogResponse'
 *       400:
 *         description: Bad request - missing required fields
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 *             example:
 *               error: "Type and description are required"
 *       500:
 *         description: Internal server error
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 *             example:
 *               error: "Failed to log patch"
 */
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

/**
 * @swagger
 * /api/patch/history:
 *   get:
 *     summary: Get patch history
 *     description: Retrieve the history of logged patches with optional limit
 *     tags: [Patch Management]
 *     parameters:
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *           minimum: 1
 *           maximum: 100
 *           default: 10
 *         description: Maximum number of patches to return
 *         example: 20
 *     responses:
 *       200:
 *         description: Patch history retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/PatchHistoryResponse'
 *             example:
 *               patches:
 *                 - id: "patch_001"
 *                   type: "SECURITY"
 *                   description: "Fixed SQL injection vulnerability"
 *                   timestamp: "2023-12-01T10:30:00Z"
 *                   source: "API"
 *                   details:
 *                     severity: "high"
 *                     cve: "CVE-2023-1234"
 *                 - id: "patch_002"
 *                   type: "FEATURE"
 *                   description: "Added new user profile endpoint"
 *                   timestamp: "2023-12-01T09:15:00Z"
 *                   source: "API"
 *                   details:
 *                     version: "1.2.0"
 *               total: 2
 *               timestamp: "2023-12-01T11:00:00Z"
 *       500:
 *         description: Internal server error
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 *             example:
 *               error: "Failed to retrieve patch history"
 */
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

/**
 * @swagger
 * /api/patch/security:
 *   post:
 *     summary: Log a security patch
 *     description: Log security-specific patches with vulnerability and package information
 *     tags: [Security, Patch Management]
 *     requestBody:
 *       required: false
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/SecurityPatchInput'
 *           examples:
 *             with_vulnerabilities:
 *               summary: Security patch with vulnerabilities
 *               value:
 *                 vulnerabilities: ["CVE-2023-1234", "CVE-2023-5678"]
 *                 fixedPackages: ["express@4.18.2", "mongoose@7.0.3", "lodash@4.17.21"]
 *             minimal:
 *               summary: Minimal security patch
 *               value:
 *                 vulnerabilities: []
 *                 fixedPackages: ["express@4.18.2"]
 *             empty:
 *               summary: Empty security patch log
 *               value: {}
 *     responses:
 *       201:
 *         description: Security patch logged successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/PatchLogResponse'
 *             example:
 *               message: "Security patch logged successfully"
 *               timestamp: "2023-12-01T10:30:00Z"
 *       500:
 *         description: Internal server error
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 *             example:
 *               error: "Failed to log security patch"
 */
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
const versionCompatibilityRoutes = require('./routes/version-compatibility');

app.use('/api', apiRoutes);
app.use('/api/version', versionCompatibilityRoutes);

/**
 * @swagger
 * /:
 *   get:
 *     summary: API root endpoint
 *     description: Returns basic information about the ArgoNode API service
 *     tags: [General]
 *     responses:
 *       200:
 *         description: API information
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ApiInfoResponse'
 *             example:
 *               message: "ArgoNode API is running!"
 *               version: "1.0.0"
 *               timestamp: "2023-12-01T10:30:00Z"
 *               podName: "argonode-pod-abc123"
 */
app.get('/', (req, res) => {
  res.json({
    message: 'ArgoNode API is running!',
    version: APP_VERSION,
    timestamp: new Date().toISOString(),
    podName: process.env.HOSTNAME || 'unknown-pod'
  });
});

// Security Dashboard Route
app.get('/security-dashboard', (req, res) => {
  const fs = require('fs');
  const path = require('path');
  
  try {
    const dashboardPath = path.join(__dirname, 'patch-logs', 'security-dashboard.html');
    
    // Check if dashboard exists
    if (fs.existsSync(dashboardPath)) {
      res.sendFile(dashboardPath);
    } else {
      // Generate dashboard if it doesn't exist
      const SecurityReportGenerator = require('./scripts/generate-security-report');
      const generator = new SecurityReportGenerator();
      generator.generateReport();
      res.sendFile(dashboardPath);
    }
  } catch (error) {
    res.status(500).send(`
      <html>
        <head><title>Security Dashboard Error</title></head>
        <body>
          <h1>Security Dashboard Error</h1>
          <p>Unable to load security dashboard: ${error.message}</p>
          <p>Please run <code>npm run scan:security</code> to generate the dashboard.</p>
          <a href="/api">← Back to API</a>
        </body>
      </html>
    `);
  }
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
  console.log(`Version info available at http://localhost:${PORT}/version`);
  console.log(`Main endpoint available at http://localhost:${PORT}/`);
});

module.exports = app;