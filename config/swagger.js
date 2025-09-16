const swaggerJsdoc = require('swagger-jsdoc');
const swaggerUi = require('swagger-ui-express');

const options = {
  definition: {
    openapi: '3.0.0',
    info: {
      title: 'ArgoNode API',
      version: '1.0.0',
      description: 'A Node.js API with MongoDB integration, metrics tracking, and patch logging capabilities',
      contact: {
        name: 'ArgoNode Team',
        email: 'support@argonode.com'
      }
    },
    servers: [
      {
        url: 'http://localhost:4000',
        description: 'Development server'
      },
      {
        url: `http://${process.env.NODE_IP || 'localhost'}:31206`,
        description: 'Kubernetes NodePort service'
      },
      {
        url: '/api',
        description: 'Relative URL (works in any environment)'
      }
    ],
    tags: [
      {
        name: 'General',
        description: 'General API endpoints'
      },
      {
        name: 'Items',
        description: 'CRUD operations for items'
      },
      {
        name: 'Bulk Operations',
        description: 'Bulk operations for multiple items'
      },
      {
        name: 'Testing',
        description: 'Testing and debugging endpoints'
      },
      {
        name: 'Performance',
        description: 'Performance testing and monitoring'
      },
      {
        name: 'Health',
        description: 'Health check and monitoring endpoints'
      },
      {
        name: 'Metrics',
        description: 'Application metrics and monitoring'
      },
      {
        name: 'Patch Management',
        description: 'Security patch logging and management'
      }
    ],
    components: {
      schemas: {
        HealthResponse: {
          type: 'object',
          properties: {
            status: {
              type: 'string',
              example: 'OK'
            },
            timestamp: {
              type: 'string',
              format: 'date-time'
            },
            service: {
              type: 'string',
              example: 'argonode'
            },
            port: {
              type: 'number',
              example: 4000
            },
            podName: {
              type: 'string',
              example: 'argonode-pod-123'
            }
          }
        },
        MetricsResponse: {
          type: 'string',
          description: 'Prometheus format metrics',
          example: '# HELP http_requests_total Total number of HTTP requests\n# TYPE http_requests_total counter\nhttp_requests_total{app="argonode"} 42'
        },
        PatchLogInput: {
          type: 'object',
          required: ['type', 'description'],
          properties: {
            type: {
              type: 'string',
              description: 'Type of patch (e.g., SECURITY, FEATURE, BUGFIX)',
              example: 'SECURITY'
            },
            description: {
              type: 'string',
              description: 'Description of the patch',
              example: 'Fixed SQL injection vulnerability'
            },
            details: {
              type: 'object',
              description: 'Additional patch details',
              example: {
                affectedFiles: ['user.js', 'auth.js'],
                severity: 'high'
              }
            }
          }
        },
        PatchLogResponse: {
          type: 'object',
          properties: {
            message: {
              type: 'string',
              example: 'Patch logged successfully'
            },
            timestamp: {
              type: 'string',
              format: 'date-time'
            }
          }
        },
        SecurityPatchInput: {
          type: 'object',
          properties: {
            vulnerabilities: {
              type: 'array',
              items: {
                type: 'string'
              },
              description: 'List of vulnerabilities fixed',
              example: ['CVE-2023-1234', 'CVE-2023-5678']
            },
            fixedPackages: {
              type: 'array',
              items: {
                type: 'string'
              },
              description: 'List of packages that were updated',
              example: ['express@4.18.2', 'mongoose@7.0.3']
            }
          }
        },
        PatchHistoryResponse: {
          type: 'object',
          properties: {
            patches: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  id: {
                    type: 'string'
                  },
                  type: {
                    type: 'string'
                  },
                  description: {
                    type: 'string'
                  },
                  timestamp: {
                    type: 'string',
                    format: 'date-time'
                  },
                  source: {
                    type: 'string'
                  },
                  details: {
                    type: 'object'
                  }
                }
              }
            },
            total: {
              type: 'number'
            },
            timestamp: {
              type: 'string',
              format: 'date-time'
            }
          }
        },
        ApiInfoResponse: {
          type: 'object',
          properties: {
            message: {
              type: 'string',
              example: 'ArgoNode API is running!'
            },
            version: {
              type: 'string',
              example: '1.0.0'
            },
            timestamp: {
              type: 'string',
              format: 'date-time'
            },
            podName: {
              type: 'string'
            }
          }
        },
        Error: {
          type: 'object',
          properties: {
            error: {
              type: 'string',
              description: 'Error message'
            },
            message: {
              type: 'string',
              description: 'Detailed error information'
            }
          }
        }
      }
    }
  },
  apis: ['./app.js', './routes/*.js'], // paths to files containing OpenAPI definitions
};

const specs = swaggerJsdoc(options);

module.exports = {
  specs,
  swaggerUi
};