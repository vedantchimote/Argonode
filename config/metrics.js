
const client = require('prom-client');

// Create a Registry
const register = new client.Registry();

// Add default metrics
client.collectDefaultMetrics({
  register,
  prefix: 'argonode_',
});

// Custom metrics
const httpRequestDuration = new client.Histogram({
  name: 'argonode_http_request_duration_seconds',
  help: 'Duration of HTTP requests in seconds',
  labelNames: ['method', 'route', 'status_code', 'pod_name'],
  buckets: [0.1, 0.3, 0.5, 0.7, 1, 3, 5, 7, 10]
});

const httpRequestsTotal = new client.Counter({
  name: 'argonode_http_requests_total',
  help: 'Total number of HTTP requests',
  labelNames: ['method', 'route', 'status_code', 'pod_name']
});

const activeConnections = new client.Gauge({
  name: 'argonode_active_connections',
  help: 'Number of active connections',
  labelNames: ['pod_name']
});

const databaseOperations = new client.Counter({
  name: 'argonode_database_operations_total',
  help: 'Total database operations',
  labelNames: ['operation', 'collection', 'status', 'pod_name']
});

const databaseOperationDuration = new client.Histogram({
  name: 'argonode_database_operation_duration_seconds',
  help: 'Duration of database operations in seconds',
  labelNames: ['operation', 'collection', 'pod_name'],
  buckets: [0.01, 0.05, 0.1, 0.3, 0.5, 1, 2, 5]
});

const itemsCount = new client.Gauge({
  name: 'argonode_items_total',
  help: 'Total number of items in database',
  labelNames: ['pod_name']
});

// Register custom metrics
register.registerMetric(httpRequestDuration);
register.registerMetric(httpRequestsTotal);
register.registerMetric(activeConnections);
register.registerMetric(databaseOperations);
register.registerMetric(databaseOperationDuration);
register.registerMetric(itemsCount);

module.exports = {
  register,
  httpRequestDuration,
  httpRequestsTotal,
  activeConnections,
  databaseOperations,
  databaseOperationDuration,
  itemsCount
};
