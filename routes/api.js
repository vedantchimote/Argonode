const express = require('express');
const mongoose = require('mongoose');
const { databaseOperations, databaseOperationDuration, itemsCount } = require('../config/metrics');
const router = express.Router();
const patchLogger = require('../middleware/patch-logger'); // Add this line

const podName = process.env.HOSTNAME || 'unknown-pod';

// Item Schema
const itemSchema = new mongoose.Schema({
  name: {
    type: String,
    required: true
  },
  description: {
    type: String,
    required: true
  }
}, {
  timestamps: true
});

function getVersionCompatibility(itemVersion, serverVersion) {
  if (!itemVersion || !serverVersion) return 'unknown';
  
  const itemMajor = parseInt(itemVersion.replace('v', '').split('.')[0]);
  const serverMajor = parseInt(serverVersion.replace('v', '').split('.')[0]);
  
  if (itemMajor === serverMajor) return 'compatible';
  if (Math.abs(itemMajor - serverMajor) === 1) return 'partially-compatible';
  return 'incompatible';
}

const Item = mongoose.model('Item', itemSchema);

// Helper function to track database operations
const trackDbOperation = async (operation, collection, fn) => {
  const start = Date.now();
  try {
    const result = await fn();
    const duration = (Date.now() - start) / 1000;
    
    databaseOperations.labels(operation, collection, 'success', podName).inc();
    databaseOperationDuration.labels(operation, collection, podName).observe(duration);
    
    return result;
  } catch (error) {
    const duration = (Date.now() - start) / 1000;
    
    databaseOperations.labels(operation, collection, 'error', podName).inc();
    databaseOperationDuration.labels(operation, collection, podName).observe(duration);
    
    throw error;
  }
};

// Update items count periodically
const updateItemsCount = async () => {
  try {
    const count = await Item.countDocuments();
    itemsCount.set({ pod_name: podName }, count);
  } catch (error) {
    console.error('Error updating items count metric:', error);
  }
};

// Update count every 30 seconds
setInterval(updateItemsCount, 30000);

/**
 * @swagger
 * components:
 *   schemas:
 *     Item:
 *       type: object
 *       required:
 *         - name
 *         - description
 *       properties:
 *         _id:
 *           type: string
 *           description: Auto-generated MongoDB ObjectId
 *           example: "507f1f77bcf86cd799439011"
 *         name:
 *           type: string
 *           description: Name of the item
 *           example: "Sample Item"
 *         description:
 *           type: string
 *           description: Description of the item
 *           example: "This is a sample item description"
 *         createdAt:
 *           type: string
 *           format: date-time
 *           description: Timestamp when the item was created
 *         updatedAt:
 *           type: string
 *           format: date-time
 *           description: Timestamp when the item was last updated
 *     ItemInput:
 *       type: object
 *       required:
 *         - name
 *         - description
 *       properties:
 *         name:
 *           type: string
 *           description: Name of the item
 *           example: "New Item"
 *         description:
 *           type: string
 *           description: Description of the item
 *           example: "This is a new item"
 *     BulkItemsInput:
 *       type: object
 *       required:
 *         - items
 *       properties:
 *         items:
 *           type: array
 *           items:
 *             $ref: '#/components/schemas/ItemInput'
 *           description: Array of items to create
 *           example:
 *             - name: "Item 1"
 *               description: "First item"
 *             - name: "Item 2"
 *               description: "Second item"
 *     LoadTestInput:
 *       type: object
 *       properties:
 *         message:
 *           type: string
 *           description: Custom message for load test
 *           example: "Load test message"
 *         delay:
 *           type: integer
 *           minimum: 0
 *           description: Delay in milliseconds before response
 *           example: 1000
 *     LoadTestResponse:
 *       type: object
 *       properties:
 *         success:
 *           type: boolean
 *           example: true
 *         message:
 *           type: string
 *           example: "Load test successful"
 *         podName:
 *           type: string
 *           example: "argonode-pod-123"
 *         processingTime:
 *           type: integer
 *           description: Processing time in milliseconds
 *           example: 1050
 *         timestamp:
 *           type: string
 *           format: date-time
 *         requestId:
 *           type: string
 *           example: "abc123def"
 *     BulkResponse:
 *       type: object
 *       properties:
 *         success:
 *           type: boolean
 *           example: true
 *         message:
 *           type: string
 *           example: "Created 5 items"
 *         count:
 *           type: integer
 *           example: 5
 *         items:
 *           type: array
 *           items:
 *             $ref: '#/components/schemas/Item'
 *         podName:
 *           type: string
 *           example: "argonode-pod-123"
 *         processingTime:
 *           type: integer
 *           description: Processing time in milliseconds
 *           example: 250
 *         timestamp:
 *           type: string
 *           format: date-time
 *     CountResponse:
 *       type: object
 *       properties:
 *         count:
 *           type: integer
 *           description: Total number of items
 *           example: 42
 *         message:
 *           type: string
 *           example: "Total items: 42"
 *     DeleteAllResponse:
 *       type: object
 *       properties:
 *         message:
 *           type: string
 *           example: "Successfully deleted 10 items"
 *         deletedCount:
 *           type: integer
 *           example: 10
 */

/**
 * @swagger
 * /api/items:
 *   get:
 *     summary: Get all items
 *     description: Retrieve all items from the database with metrics tracking
 *     tags: [Items]
 *     responses:
 *       200:
 *         description: List of all items
 *         content:
 *           application/json:
 *             schema:
 *               type: array
 *               items:
 *                 $ref: '#/components/schemas/Item'
 *             example:
 *               - _id: "507f1f77bcf86cd799439011"
 *                 name: "Sample Item 1"
 *                 description: "First sample item"
 *                 createdAt: "2023-12-01T10:30:00Z"
 *                 updatedAt: "2023-12-01T10:30:00Z"
 *               - _id: "507f1f77bcf86cd799439012"
 *                 name: "Sample Item 2"
 *                 description: "Second sample item"
 *                 createdAt: "2023-12-01T11:00:00Z"
 *                 updatedAt: "2023-12-01T11:00:00Z"
 *       500:
 *         description: Internal server error
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 *             example:
 *               message: "Error fetching items"
 *               error: "Database connection failed"
 *   post:
 *     summary: Create a new item
 *     description: Create a new item with name and description
 *     tags: [Items]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/ItemInput'
 *           examples:
 *             basic_item:
 *               summary: Basic item creation
 *               value:
 *                 name: "New Product"
 *                 description: "A new product in our catalog"
 *             detailed_item:
 *               summary: Detailed item creation
 *               value:
 *                 name: "Premium Service"
 *                 description: "High-quality premium service offering with advanced features"
 *     responses:
 *       201:
 *         description: Item created successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Item'
 *       400:
 *         description: Bad request - missing required fields
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 *             example:
 *               message: "Name and description are required"
 *       500:
 *         description: Internal server error
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 *             example:
 *               message: "Error creating item"
 *               error: "Database write failed"
 *   delete:
 *     summary: Delete all items
 *     description: Delete all items from the database
 *     tags: [Items]
 *     responses:
 *       200:
 *         description: All items deleted successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/DeleteAllResponse'
 *       500:
 *         description: Internal server error
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 *             example:
 *               message: "Error deleting all items"
 *               error: "Database operation failed"
 */

/**
 * @swagger
 * /api/items/count:
 *   get:
 *     summary: Get items count
 *     description: Get the total count of items in the database
 *     tags: [Items]
 *     responses:
 *       200:
 *         description: Items count retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/CountResponse'
 *       500:
 *         description: Internal server error
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 *             example:
 *               message: "Error counting items"
 *               error: "Database query failed"
 */

/**
 * @swagger
 * /api/items/bulk:
 *   post:
 *     summary: Create multiple items
 *     description: Create multiple items in a single request with performance metrics
 *     tags: [Items, Bulk Operations]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/BulkItemsInput'
 *           examples:
 *             small_batch:
 *               summary: Small batch of items
 *               value:
 *                 items:
 *                   - name: "Item 1"
 *                     description: "First item in batch"
 *                   - name: "Item 2"
 *                     description: "Second item in batch"
 *             large_batch:
 *               summary: Large batch of items
 *               value:
 *                 items:
 *                   - name: "Product A"
 *                     description: "High-quality product A"
 *                   - name: "Product B"
 *                     description: "Premium product B"
 *                   - name: "Product C"
 *                     description: "Standard product C"
 *                   - name: "Product D"
 *                     description: "Economy product D"
 *                   - name: "Product E"
 *                     description: "Luxury product E"
 *     responses:
 *       201:
 *         description: Items created successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/BulkResponse'
 *       400:
 *         description: Bad request - invalid items array
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 *             example:
 *               message: "Invalid request: items array is required"
 *               podName: "argonode-pod-123"
 *               timestamp: "2023-12-01T10:30:00Z"
 *       500:
 *         description: Internal server error
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 *             example:
 *               success: false
 *               message: "Error creating items"
 *               error: "Database insert failed"
 *               podName: "argonode-pod-123"
 *               timestamp: "2023-12-01T10:30:00Z"
 */

/**
 * @swagger
 * /api/items/{id}:
 *   get:
 *     summary: Get a specific item by ID
 *     description: Retrieve a single item from the database using its unique ID
 *     tags: [Items]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         description: MongoDB ObjectId of the item to retrieve
 *         schema:
 *           type: string
 *           example: "507f1f77bcf86cd799439011"
 *     responses:
 *       200:
 *         description: Item retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Item'
 *       400:
 *         description: Invalid item ID format
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 *             example:
 *               message: "Invalid item ID format"
 *       404:
 *         description: Item not found
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 *             example:
 *               message: "Item not found"
 *       500:
 *         description: Internal server error
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 *             example:
 *               message: "Error fetching item"
 *               error: "Database query failed"
 *   put:
 *     summary: Update an existing item
 *     description: Update an existing item with new name and description
 *     tags: [Items]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         description: MongoDB ObjectId of the item to update
 *         schema:
 *           type: string
 *           example: "507f1f77bcf86cd799439011"
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/ItemInput'
 *           examples:
 *             update_item:
 *               summary: Update item example
 *               value:
 *                 name: "Updated Item Name"
 *                 description: "Updated item description with new information"
 *     responses:
 *       200:
 *         description: Item updated successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Item'
 *       400:
 *         description: Bad request - missing required fields or invalid ID format
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 *             examples:
 *               missing_fields:
 *                 summary: Missing required fields
 *                 value:
 *                   message: "Name and description are required"
 *               invalid_id:
 *                 summary: Invalid ID format
 *                 value:
 *                   message: "Invalid item ID format"
 *       404:
 *         description: Item not found
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 *             example:
 *               message: "Item not found"
 *       500:
 *         description: Internal server error
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 *             example:
 *               message: "Error updating item"
 *               error: "Database update failed"
 *   delete:
 *     summary: Delete a specific item
 *     description: Delete a single item from the database using its unique ID
 *     tags: [Items]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         description: MongoDB ObjectId of the item to delete
 *         schema:
 *           type: string
 *           example: "507f1f77bcf86cd799439011"
 *     responses:
 *       200:
 *         description: Item deleted successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Item'
 *             example:
 *               _id: "507f1f77bcf86cd799439011"
 *               name: "Deleted Item"
 *               description: "This item was deleted"
 *               createdAt: "2023-12-01T10:30:00Z"
 *               updatedAt: "2023-12-01T10:30:00Z"
 *       400:
 *         description: Invalid item ID format
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 *             example:
 *               message: "Invalid item ID format"
 *       404:
 *         description: Item not found
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 *             example:
 *               message: "Item not found"
 *       500:
 *         description: Internal server error
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 *             example:
 *               message: "Error deleting item"
 *               error: "Database delete failed"
 */

/**
 * @swagger
 * /api/loadtest:
 *   post:
 *     summary: Load testing endpoint
 *     description: Endpoint for load testing with configurable delay and custom message. Includes performance metrics and pod identification.
 *     tags: [Testing, Performance]
 *     requestBody:
 *       required: false
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/LoadTestInput'
 *           examples:
 *             basic_test:
 *               summary: Basic load test
 *               value:
 *                 message: "Basic load test"
 *             delayed_test:
 *               summary: Load test with delay
 *               value:
 *                 message: "Load test with 2 second delay"
 *                 delay: 2000
 *             no_delay_test:
 *               summary: Load test without delay
 *               value:
 *                 message: "Fast load test"
 *                 delay: 0
 *     responses:
 *       200:
 *         description: Load test completed successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/LoadTestResponse'
 *       500:
 *         description: Load test failed
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: false
 *                 error:
 *                   type: string
 *                   example: "Internal server error"
 *                 podName:
 *                   type: string
 *                   example: "argonode-pod-123"
 *                 timestamp:
 *                   type: string
 *                   format: date-time
 */

// POST a new item
// router.post('/items', async (req, res) => {
//   try {
//     const { name, description } = req.body;
    
//     if (!name || !description) {
//       return res.status(400).json({ message: 'Name and description are required' });
//     }
    
//     const newItem = new Item({
//       name,
//       description
//     });
    
//     const savedItem = await trackDbOperation('save', 'items', () => newItem.save());
//     updateItemsCount();
    
//     res.status(201).json(savedItem);
//   } catch (error) {
//     res.status(500).json({ message: 'Error creating item', error: error.message });
//   }
// });

// POST a new item with Node.js version tracking
router.post('/items', async (req, res) => {
  try {
    const { name, description, simulateVersion } = req.body;
    
    if (!name || !description) {
      return res.status(400).json({ message: 'Name and description are required' });
    }
    
    // Create item data with Node.js version information
    const itemData = {
      name,
      description,
      nodeVersion: process.version,
      environment: {
        nodeVersion: process.version,
        platform: process.platform,
        createdBy: 'api'
      }
    };
    
    // Adjust timestamp based on version for testing purposes
    if (simulateVersion) {
      const now = new Date();
      if (simulateVersion.startsWith('v16')) {
        // Simulate v16 items as older (70 days ago)
        itemData.createdAt = new Date(now.getTime() - (70 * 24 * 60 * 60 * 1000));
        itemData.nodeVersion = simulateVersion;
        itemData.environment.nodeVersion = simulateVersion;
      } else if (simulateVersion.startsWith('v18')) {
        // Simulate v18 items as medium age (45 days ago)
        itemData.createdAt = new Date(now.getTime() - (45 * 24 * 60 * 60 * 1000));
        itemData.nodeVersion = simulateVersion;
        itemData.environment.nodeVersion = simulateVersion;
      } else if (simulateVersion.startsWith('v20')) {
        // Simulate v20 items as recent (10 days ago)
        itemData.createdAt = new Date(now.getTime() - (10 * 24 * 60 * 60 * 1000));
        itemData.nodeVersion = simulateVersion;
        itemData.environment.nodeVersion = simulateVersion;
      }
    }
    
    const newItem = new Item(itemData);
    const savedItem = await trackDbOperation('save', 'items', () => newItem.save());
    updateItemsCount();
    
    res.status(201).json({
      ...savedItem.toObject(),
      serverNodeVersion: process.version,
      timestamp: new Date().toISOString()
    });
  } catch (error) {
    res.status(500).json({ 
      message: 'Error creating item', 
      error: error.message,
      nodeVersion: process.version
    });
  }
});

// PUT (update) an existing item
router.put('/items/:id', async (req, res) => {
  try {
    const { name, description } = req.body;
    
    if (!name || !description) {
      return res.status(400).json({ message: 'Name and description are required' });
    }
    
    const updatedItem = await trackDbOperation('findByIdAndUpdate', 'items', () => 
      Item.findByIdAndUpdate(
        req.params.id,
        { name, description },
        { new: true, runValidators: true }
      )
    );
    
    if (!updatedItem) {
      return res.status(404).json({ message: 'Item not found' });
    }
    
    res.json(updatedItem);
  } catch (error) {
    if (error.name === 'CastError') {
      return res.status(400).json({ message: 'Invalid item ID format' });
    }
    res.status(500).json({ message: 'Error updating item', error: error.message });
  }
});

// DELETE an item
router.delete('/items/:id', async (req, res) => {
  try {
    const deletedItem = await trackDbOperation('findByIdAndDelete', 'items', () => 
      Item.findByIdAndDelete(req.params.id)
    );
    
    if (!deletedItem) {
      return res.status(404).json({ message: 'Item not found' });
    }
    
    updateItemsCount();
    res.json(deletedItem);
  } catch (error) {
    if (error.name === 'CastError') {
      return res.status(400).json({ message: 'Invalid item ID format' });
    }
    res.status(500).json({ message: 'Error deleting item', error: error.message });
  }
});

// DELETE all items
router.delete('/items', async (req, res) => {
  try {
    const result = await trackDbOperation('deleteMany', 'items', () => 
      Item.deleteMany({})
    );
    
    updateItemsCount();
    
    res.json({ 
      message: `Successfully deleted ${result.deletedCount} items`,
      deletedCount: result.deletedCount
    });
  } catch (error) {
    res.status(500).json({ message: 'Error deleting all items', error: error.message });
  }
});

// Load test endpoint with metrics
router.post('/loadtest', async (req, res) => {
  try {
    const startTime = Date.now();
    const { message, delay = 0 } = req.body;
    
    if (delay > 0) {
      await new Promise(resolve => setTimeout(resolve, delay));
    }
    
    const processingTime = Date.now() - startTime;
    
    res.json({
      success: true,
      message: message || 'Load test successful',
      podName: podName,
      processingTime: processingTime,
      timestamp: new Date().toISOString(),
      requestId: Math.random().toString(36).substr(2, 9)
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message,
      podName: podName,
      timestamp: new Date().toISOString()
    });
  }
});

// Enhanced bulk endpoint with metrics
router.post('/items/bulk', async (req, res) => {
  try {
    const startTime = Date.now();
    
    console.log(`[${podName}] Bulk request received at ${new Date().toISOString()}`);
    
    const { items } = req.body;
    
    if (!items || !Array.isArray(items) || items.length === 0) {
      return res.status(400).json({
        message: 'Invalid request: items array is required',
        podName: podName,
        timestamp: new Date().toISOString()
      });
    }
    
    // Validate each item
    for (let i = 0; i < items.length; i++) {
      const item = items[i];
      if (!item.name || !item.description) {
        return res.status(400).json({
          message: `Item at index ${i} missing required fields`,
          podName: podName,
          timestamp: new Date().toISOString()
        });
      }
    }
    
    const createdItems = await trackDbOperation('insertMany', 'items', () => 
      Item.insertMany(items)
    );
    
    const processingTime = Date.now() - startTime;
    
    console.log(`[${podName}] Bulk request completed in ${processingTime}ms`);
    
    // Update items count
    updateItemsCount();
    
    res.status(201).json({
      success: true,
      message: `Created ${createdItems.length} items`,
      count: createdItems.length,
      items: createdItems,
      podName: podName,
      processingTime: processingTime,
      timestamp: new Date().toISOString()
    });
  } catch (error) {
    console.error(`[${podName}] Bulk request error:`, error);
    res.status(500).json({
      success: false,
      message: 'Error creating items',
      error: error.message,
      podName: podName,
      timestamp: new Date().toISOString()
    });
  }
});

// GET all items
// router.get('/items', async (req, res) => {
//   try {
//     const items = await trackDbOperation('find', 'items', () => Item.find());
//     res.json(items);
//   } catch (error) {
//     res.status(500).json({ message: 'Error fetching items', error: error.message });
//   }
// });

// GET all items with Node.js version information
router.get('/items', async (req, res) => {
  try {
    const items = await trackDbOperation('find', 'items', () => Item.find());
    
    // Add version information to each item
    const enhancedItems = items.map(item => {
      const itemObj = item.toObject();
      return {
        ...itemObj,
        serverNodeVersion: process.version,
        versionCompatibility: getVersionCompatibility(itemObj.nodeVersion || process.version, process.version),
        isCurrentVersion: (itemObj.nodeVersion || process.version) === process.version
      };
    });
    
    res.json({
      items: enhancedItems,
      serverInfo: {
        nodeVersion: process.version,
        platform: process.platform,
        podName: podName,
        timestamp: new Date().toISOString(),
        totalItems: items.length
      }
    });
  } catch (error) {
    res.status(500).json({ 
      message: 'Error fetching items', 
      error: error.message,
      nodeVersion: process.version
    });
  }
});

// GET items count - ADD THIS BEFORE the /items/:id route
router.get('/items/count', async (req, res) => {
  try {
    const count = await trackDbOperation('countDocuments', 'items', () => Item.countDocuments());
    
    res.json({
      count: count,
      message: `Total items: ${count}`
    });
  } catch (error) {
    res.status(500).json({ 
      message: 'Error counting items', 
      error: error.message 
    });
  }
});

// GET a specific item by ID - This should come AFTER /items/count
// router.get('/items/:id', async (req, res) => {
//   try {
//     const item = await trackDbOperation('findById', 'items', () => Item.findById(req.params.id));
    
//     if (!item) {
//       return res.status(404).json({ message: 'Item not found' });
//     }
    
//     res.json(item);
//   } catch (error) {
//     if (error.name === 'CastError') {
//       return res.status(400).json({ message: 'Invalid item ID format' });
//     }
//     res.status(500).json({ message: 'Error fetching item', error: error.message });
//   }
// });

// GET a specific item by ID - Enhanced with version info
router.get('/items/:id', async (req, res) => {
  try {
    const item = await trackDbOperation('findById', 'items', () => Item.findById(req.params.id));
    
    if (!item) {
      return res.status(404).json({ message: 'Item not found' });
    }
    
    const itemObj = item.toObject();
    res.json({
      ...itemObj,
      serverNodeVersion: process.version,
      versionCompatibility: getVersionCompatibility(itemObj.nodeVersion || process.version, process.version),
      isCurrentVersion: (itemObj.nodeVersion || process.version) === process.version,
      timestamp: new Date().toISOString()
    });
  } catch (error) {
    if (error.name === 'CastError') {
      return res.status(400).json({ message: 'Invalid item ID format' });
    }
    res.status(500).json({ 
      message: 'Error fetching item', 
      error: error.message,
      nodeVersion: process.version
    });
  }
});

/**
 * @swagger
 * /api/items/by-patch-status:
 *   get:
 *     summary: Get items segregated by patch status
 *     description: Retrieve items grouped by their patch application status
 *     tags: [Items, Patch Management]
 *     responses:
 *       200:
 *         description: Items segregated by patch status
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 patched:
 *                   type: array
 *                   items:
 *                     $ref: '#/components/schemas/Item'
 *                 unpatched:
 *                   type: array
 *                   items:
 *                     $ref: '#/components/schemas/Item'
 *                 pending:
 *                   type: array
 *                   items:
 *                     $ref: '#/components/schemas/Item'
 *                 summary:
 *                   type: object
 *                   properties:
 *                     total:
 *                       type: integer
 *                     patched:
 *                       type: integer
 *                     unpatched:
 *                       type: integer
 *                     pending:
 *                       type: integer
 */
router.get('/items/by-patch-status', async (req, res) => {
  try {
    const items = await trackDbOperation('find', 'items', () => Item.find());
    
    // Simulate patch status logic (you can customize this based on your needs)
    const patchedItems = items.filter(item => 
      item.createdAt && new Date(item.createdAt) > new Date('2024-01-01')
    );
    const unpatchedItems = items.filter(item => 
      item.createdAt && new Date(item.createdAt) <= new Date('2024-01-01')
    );
    const pendingItems = items.filter(item => 
      item.name && item.name.toLowerCase().includes('pending')
    );
    
    const result = {
      patched: patchedItems,
      unpatched: unpatchedItems,
      pending: pendingItems,
      summary: {
        total: items.length,
        patched: patchedItems.length,
        unpatched: unpatchedItems.length,
        pending: pendingItems.length
      },
      nodeVersion: process.version,
      timestamp: new Date().toISOString()
    };
    
    res.json(result);
  } catch (error) {
    res.status(500).json({ 
      message: 'Error fetching items by patch status', 
      error: error.message 
    });
  }
});

/**
 * @swagger
 * /api/items/by-node-version/{version}:
 *   get:
 *     summary: Get items by Node.js version
 *     description: Retrieve items filtered by Node.js version with enhanced compatibility checking and version-specific filtering logic
 *     tags: [Items, Version Management]
 *     parameters:
 *       - in: path
 *         name: version
 *         required: true
 *         description: Node.js version to filter items by (e.g., v20.18.1, v18.17.0, v16.20.0)
 *         schema:
 *           type: string
 *           pattern: '^v\d+\.\d+\.\d+$'
 *           example: "v20.18.1"
 *         examples:
 *           current_version:
 *             summary: Current Node.js version
 *             value: "v20.18.1"
 *           lts_version:
 *             summary: LTS Node.js version
 *             value: "v18.17.0"
 *           legacy_version:
 *             summary: Legacy Node.js version
 *             value: "v16.20.0"
 *     responses:
 *       200:
 *         description: Items filtered by Node.js version retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 items:
 *                   type: array
 *                   items:
 *                     $ref: '#/components/schemas/Item'
 *                   description: Array of items compatible with the specified Node.js version
 *                 requestedVersion:
 *                   type: string
 *                   description: The Node.js version that was requested
 *                   example: "v20.18.1"
 *                 currentVersion:
 *                   type: string
 *                   description: The current Node.js version running on the server
 *                   example: "v20.18.1"
 *                 isCurrentVersion:
 *                   type: boolean
 *                   description: Whether the requested version matches the current version
 *                   example: true
 *                 compatibility:
 *                   type: string
 *                   enum: [compatible, partially-compatible, incompatible]
 *                   description: Compatibility status between requested and current version
 *                   example: "compatible"
 *                 count:
 *                   type: integer
 *                   description: Number of items found for the specified version
 *                   example: 15
 *                 timestamp:
 *                   type: string
 *                   format: date-time
 *                   description: Timestamp when the request was processed
 *             examples:
 *               current_version_response:
 *                 summary: Response for current Node.js version
 *                 value:
 *                   items:
 *                     - _id: "507f1f77bcf86cd799439011"
 *                       name: "v20 Compatible Item"
 *                       description: "Item created for Node.js v20.18.1 testing"
 *                       createdAt: "2023-11-21T10:30:00Z"
 *                       updatedAt: "2023-12-01T10:30:00Z"
 *                     - _id: "507f1f77bcf86cd799439012"
 *                       name: "Modern API Feature"
 *                       description: "Uses latest Node.js v20 features"
 *                       createdAt: "2023-11-25T14:15:00Z"
 *                       updatedAt: "2023-12-01T10:30:00Z"
 *                   requestedVersion: "v20.18.1"
 *                   currentVersion: "v20.18.1"
 *                   isCurrentVersion: true
 *                   compatibility: "compatible"
 *                   count: 2
 *                   timestamp: "2023-12-01T10:30:00Z"
 *               legacy_version_response:
 *                 summary: Response for legacy Node.js version
 *                 value:
 *                   items:
 *                     - _id: "507f1f77bcf86cd799439013"
 *                       name: "v16 Deprecated Item"
 *                       description: "Old item from Node.js v16.20.0 era"
 *                       createdAt: "2023-09-22T10:30:00Z"
 *                       updatedAt: "2023-12-01T10:30:00Z"
 *                   requestedVersion: "v16.20.0"
 *                   currentVersion: "v20.18.1"
 *                   isCurrentVersion: false
 *                   compatibility: "incompatible"
 *                   count: 1
 *                   timestamp: "2023-12-01T10:30:00Z"
 *       404:
 *         description: No items found for the specified Node.js version
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 message:
 *                   type: string
 *                   example: "No items found for Node.js version v19.0.0"
 *                 requestedVersion:
 *                   type: string
 *                   example: "v19.0.0"
 *                 currentVersion:
 *                   type: string
 *                   example: "v20.18.1"
 *                 isCurrentVersion:
 *                   type: boolean
 *                   example: false
 *                 compatibility:
 *                   type: string
 *                   example: "partially-compatible"
 *                 suggestion:
 *                   type: string
 *                   example: "Try creating items with version-specific names or use the migration API to simulate version changes"
 *             example:
 *               message: "No items found for Node.js version v19.0.0"
 *               requestedVersion: "v19.0.0"
 *               currentVersion: "v20.18.1"
 *               isCurrentVersion: false
 *               compatibility: "partially-compatible"
 *               suggestion: "Try creating items with version-specific names or use the migration API to simulate version changes"
 *       500:
 *         description: Internal server error
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 *             example:
 *               message: "Error fetching items by Node.js version"
 *               error: "Database query failed"
 */

// Add this enhanced version of the by-node-version endpoint (replace the existing one)
router.get('/items/by-node-version/:version', async (req, res) => {
  try {
    const requestedVersion = req.params.version;
    const items = await trackDbOperation('find', 'items', () => Item.find());
    
    let filteredItems;
    
    // Enhanced filtering logic for better testing
    if (requestedVersion === process.version) {
      // Current version - return recent items (last 30 days)
      const thirtyDaysAgo = new Date();
      thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
      filteredItems = items.filter(item => 
        item.createdAt && new Date(item.createdAt) > thirtyDaysAgo
      );
    } else if (requestedVersion.startsWith('v18')) {
      // Node v18.x - return items created 30-60 days ago
      const thirtyDaysAgo = new Date();
      thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
      const sixtyDaysAgo = new Date();
      sixtyDaysAgo.setDate(sixtyDaysAgo.getDate() - 60);
      filteredItems = items.filter(item => 
        item.createdAt && 
        new Date(item.createdAt) <= thirtyDaysAgo && 
        new Date(item.createdAt) > sixtyDaysAgo
      );
    } else if (requestedVersion.startsWith('v16')) {
      // Node v16.x - return items created more than 60 days ago
      const sixtyDaysAgo = new Date();
      sixtyDaysAgo.setDate(sixtyDaysAgo.getDate() - 60);
      filteredItems = items.filter(item => 
        item.createdAt && new Date(item.createdAt) <= sixtyDaysAgo
      );
    } else {
      // Other versions - filter by name containing version number
      const versionNumber = requestedVersion.replace('v', '').split('.')[0];
      filteredItems = items.filter(item => 
        item.name && (
          item.name.toLowerCase().includes(versionNumber) ||
          item.description.toLowerCase().includes(requestedVersion.toLowerCase())
        )
      );
    }
    
    // Add version compatibility info
    const versionInfo = {
      requestedVersion,
      currentVersion: process.version,
      isCurrentVersion: requestedVersion === process.version,
      compatibility: getVersionCompatibility(requestedVersion, process.version)
    };
    
    if (filteredItems.length === 0) {
      return res.status(404).json({
        message: `No items found for Node.js version ${requestedVersion}`,
        ...versionInfo,
        suggestion: `Try creating items with version-specific names or use the migration API to simulate version changes`
      });
    }
    
    res.json({
      items: filteredItems,
      ...versionInfo,
      count: filteredItems.length,
      timestamp: new Date().toISOString()
    });
  } catch (error) {
    res.status(500).json({ 
      message: 'Error fetching items by Node.js version', 
      error: error.message 
    });
  }
});

// Helper function for version compatibility
function getVersionCompatibility(requested, current) {
  const requestedMajor = parseInt(requested.replace('v', '').split('.')[0]);
  const currentMajor = parseInt(current.replace('v', '').split('.')[0]);
  
  if (requestedMajor === currentMajor) return 'compatible';
  if (Math.abs(requestedMajor - currentMajor) === 1) return 'partially-compatible';
  return 'incompatible';
}

/**
 * @swagger
 * /api/patch/apply-node-migration:
 *   post:
 *     summary: Apply Node.js version migration
 *     description: Simulate applying a Node.js version migration with patch logging
 *     tags: [Patch Management, Migration]
 *     requestBody:
 *       required: false
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               targetVersion:
 *                 type: string
 *                 description: Target Node.js version
 *                 example: "v20.5.0"
 *               migrationSteps:
 *                 type: array
 *                 items:
 *                   type: string
 *                 description: List of migration steps to perform
 *                 example: ["update-dependencies", "run-tests", "update-config"]
 *               dryRun:
 *                 type: boolean
 *                 description: Whether to perform a dry run
 *                 default: false
 *     responses:
 *       200:
 *         description: Migration applied successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                 message:
 *                   type: string
 *                 migration:
 *                   type: object
 *                   properties:
 *                     fromVersion:
 *                       type: string
 *                     toVersion:
 *                       type: string
 *                     steps:
 *                       type: array
 *                       items:
 *                         type: string
 *                     dryRun:
 *                       type: boolean
 *                 timestamp:
 *                   type: string
 *                   format: date-time
 *                 podName:
 *                   type: string
 *       400:
 *         description: Invalid migration request
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 */
router.post('/patch/apply-node-migration', async (req, res) => {
  try {
    const { 
      targetVersion = 'v20.5.0', 
      migrationSteps = ['update-dependencies', 'run-tests', 'restart-services'],
      dryRun = false 
    } = req.body;
    
    const currentVersion = process.version;
    
    // Validate target version
    if (targetVersion === currentVersion) {
      return res.status(400).json({
        success: false,
        message: `Already running target version ${targetVersion}`,
        currentVersion
      });
    }
    
    // Simulate migration process
    const migrationId = `migration_${Date.now()}`;
    const migrationData = {
      id: migrationId,
      fromVersion: currentVersion,
      toVersion: targetVersion,
      steps: migrationSteps,
      dryRun,
      status: dryRun ? 'simulated' : 'applied',
      timestamp: new Date().toISOString()
    };
    
    // Log the migration as a patch
    patchLogger.logPatch({
      type: 'MIGRATION',
      description: `Node.js version migration from ${currentVersion} to ${targetVersion}${dryRun ? ' (dry run)' : ''}`,
      details: {
        migrationId,
        fromVersion: currentVersion,
        toVersion: targetVersion,
        steps: migrationSteps,
        dryRun,
        itemsAffected: await Item.countDocuments()
      },
      source: 'MIGRATION_API'
    });
    
    // Simulate processing time
    await new Promise(resolve => setTimeout(resolve, 1000));
    
    res.json({
      success: true,
      message: `Node.js migration ${dryRun ? 'simulated' : 'applied'} successfully`,
      migration: migrationData,
      timestamp: new Date().toISOString(),
      podName: process.env.HOSTNAME || 'unknown-pod'
    });
    
  } catch (error) {
    console.error('Migration error:', error);
    res.status(500).json({ 
      success: false,
      message: 'Error applying Node.js migration', 
      error: error.message 
    });
  }
});

/**
 * @swagger
 * /api/items/create-version-test-data:
 *   post:
 *     summary: Create version-specific test data
 *     description: Create test items with different timestamps to simulate Node.js version compatibility testing
 *     tags: [Items, Testing, Version Management]
 *     responses:
 *       201:
 *         description: Version-specific test items created successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                 message:
 *                   type: string
 *                   example: "Created 6 version-specific test items"
 *                 items:
 *                   type: array
 *                   items:
 *                     $ref: '#/components/schemas/Item'
 *                   description: Array of created test items with version-specific data
 *                 timestamp:
 *                   type: string
 *                   format: date-time
 *                   example: "2023-12-01T10:30:00Z"
 *             example:
 *               success: true
 *               message: "Created 6 version-specific test items"
 *               items:
 *                 - _id: "507f1f77bcf86cd799439011"
 *                   name: "v20 Compatible Item"
 *                   description: "Item created for Node.js v20.18.1 testing"
 *                   createdAt: "2023-11-21T10:30:00Z"
 *                   updatedAt: "2023-12-01T10:30:00Z"
 *                 - _id: "507f1f77bcf86cd799439012"
 *                   name: "v18 Legacy Item"
 *                   description: "Item compatible with Node.js v18.17.0"
 *                   createdAt: "2023-10-17T10:30:00Z"
 *                   updatedAt: "2023-12-01T10:30:00Z"
 *                 - _id: "507f1f77bcf86cd799439013"
 *                   name: "v16 Deprecated Item"
 *                   description: "Old item from Node.js v16.20.0 era"
 *                   createdAt: "2023-09-22T10:30:00Z"
 *                   updatedAt: "2023-12-01T10:30:00Z"
 *               timestamp: "2023-12-01T10:30:00Z"
 *       500:
 *         description: Internal server error
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 *             example:
 *               message: "Error creating version test data"
 *               error: "Database insert failed"
 */

// Add this new endpoint for creating version-specific test data
router.post('/items/create-version-test-data', async (req, res) => {
  try {
    const testItems = [
      // v20.x items (current)
      {
        name: 'v20 Compatible Item',
        description: 'Item created for Node.js v20.18.1 testing'
      },
      {
        name: 'Modern API Feature',
        description: 'Uses latest Node.js v20 features'
      },
      // v18.x items
      {
        name: 'v18 Legacy Item',
        description: 'Item compatible with Node.js v18.17.0'
      },
      {
        name: 'Stable LTS Feature',
        description: 'Built for Node.js v18 LTS version'
      },
      // v16.x items
      {
        name: 'v16 Deprecated Item',
        description: 'Old item from Node.js v16.20.0 era'
      },
      {
        name: 'Legacy Component',
        description: 'Requires migration from v16 to newer versions'
      }
    ];
    
    // Create items with different timestamps to simulate different versions
    const createdItems = [];
    for (let i = 0; i < testItems.length; i++) {
      const item = testItems[i];
      const newItem = new Item(item);
      
      // Adjust creation date based on version
      if (item.name.includes('v16')) {
        newItem.createdAt = new Date(Date.now() - (70 * 24 * 60 * 60 * 1000)); // 70 days ago
      } else if (item.name.includes('v18')) {
        newItem.createdAt = new Date(Date.now() - (45 * 24 * 60 * 60 * 1000)); // 45 days ago
      } else {
        newItem.createdAt = new Date(Date.now() - (10 * 24 * 60 * 60 * 1000)); // 10 days ago
      }
      
      const savedItem = await newItem.save();
      createdItems.push(savedItem);
    }
    
    res.status(201).json({
      success: true,
      message: `Created ${createdItems.length} version-specific test items`,
      items: createdItems,
      timestamp: new Date().toISOString()
    });
  } catch (error) {
    res.status(500).json({ 
      message: 'Error creating version test data', 
      error: error.message 
    });
  }
});

/**
 * @swagger
 * /api/security/scan:
 *   post:
 *     summary: Trigger security vulnerability scan
 *     description: Perform a security scan and log results
 *     tags: [Security]
 *     responses:
 *       200:
 *         description: Security scan completed
 */
router.post('/security/scan', async (req, res) => {
  try {
    const SecurityDemo = require('../scripts/security-demo');
    const demo = new SecurityDemo();
    
    const vulnerabilities = await demo.scanForVulnerabilities();
    const summary = demo.generateExecutiveSummary();
    
    res.json({
      success: true,
      message: 'Security scan completed',
      vulnerabilities: vulnerabilities,
      summary: summary,
      timestamp: new Date().toISOString(),
      dashboardUrl: '/security-dashboard'
    });
  } catch (error) {
    res.status(500).json({ 
      success: false, 
      message: 'Security scan failed', 
      error: error.message 
    });
  }
});

/**
 * @swagger
 * /api/security/patch:
 *   post:
 *     summary: Apply security patches
 *     description: Apply security patches and log the remediation
 *     tags: [Security]
 *     responses:
 *       200:
 *         description: Security patches applied successfully
 */
router.post('/security/patch', async (req, res) => {
  try {
    const SecurityDemo = require('../scripts/security-demo');
    const demo = new SecurityDemo();
    
    // First scan to get vulnerabilities
    await demo.scanForVulnerabilities();
    
    // Then apply patches
    const patchResult = await demo.applySecurityPatches();
    
    res.json({
      success: true,
      message: 'Security patches applied successfully',
      patchesApplied: patchResult.fixedPackages.length,
      cveFixed: patchResult.fixedCVEs,
      packagesUpdated: patchResult.fixedPackages,
      timestamp: new Date().toISOString()
    });
  } catch (error) {
    res.status(500).json({ 
      success: false, 
      message: 'Patch application failed', 
      error: error.message 
    });
  }
});

// Security demonstration routes
router.get('/security/dashboard', (req, res) => {
  res.redirect('/security-dashboard');
});

router.post('/security/scan', async (req, res) => {
  try {
    const SecurityDemo = require('../scripts/security-demo');
    const demo = new SecurityDemo();
    
    console.log('🔍 Starting security scan via API...');
    const vulnerabilities = await demo.scanForVulnerabilities();
    const summary = demo.generateExecutiveSummary();
    
    res.json({
      success: true,
      message: 'Security scan completed',
      vulnerabilities: vulnerabilities,
      summary: summary,
      timestamp: new Date().toISOString(),
      dashboardUrl: '/security-dashboard'
    });
  } catch (error) {
    console.error('Security scan error:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Security scan failed', 
      error: error.message 
    });
  }
});

router.post('/security/patch', async (req, res) => {
  try {
    const SecurityDemo = require('../scripts/security-demo');
    const demo = new SecurityDemo();
    
    console.log('🔧 Starting security patch application via API...');
    
    // First scan to get vulnerabilities
    await demo.scanForVulnerabilities();
    
    // Then apply patches
    const patchResult = await demo.applySecurityPatches();
    
    res.json({
      success: true,
      message: 'Security patches applied successfully',
      patchesApplied: patchResult.fixedPackages.length,
      cveFixed: patchResult.fixedCVEs,
      packagesUpdated: patchResult.fixedPackages,
      timestamp: new Date().toISOString(),
      dashboardUrl: '/security-dashboard'
    });
  } catch (error) {
    console.error('Patch application error:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Patch application failed', 
      error: error.message 
    });
  }
});

// Security status endpoint
router.get('/security/status', async (req, res) => {
  try {
    const fs = require('fs');
    const path = require('path');
    
    // Read latest security scan data
    const patchLogsDir = path.join(__dirname, '..', 'patch-logs');
    const files = fs.readdirSync(patchLogsDir).filter(f => f.startsWith('security-scan-'));
    
    if (files.length === 0) {
      return res.json({
        status: 'no_scans',
        message: 'No security scans found. Run a scan first.',
        lastScan: null
      });
    }
    
    // Get latest scan file
    const latestFile = files.sort().reverse()[0];
    const scanData = JSON.parse(fs.readFileSync(path.join(patchLogsDir, latestFile), 'utf8'));
    
    res.json({
      status: 'scanned',
      message: 'Security status available',
      lastScan: scanData.timestamp,
      vulnerabilities: scanData.summary,
      dashboardUrl: '/security-dashboard'
    });
  } catch (error) {
    res.status(500).json({
      status: 'error',
      message: 'Unable to read security status',
      error: error.message
    });
  }
});

module.exports = router;