const express = require('express');
const mongoose = require('mongoose');
const { databaseOperations, databaseOperationDuration, itemsCount } = require('../config/metrics');
const router = express.Router();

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
router.post('/items', async (req, res) => {
  try {
    const { name, description } = req.body;
    
    if (!name || !description) {
      return res.status(400).json({ message: 'Name and description are required' });
    }
    
    const newItem = new Item({
      name,
      description
    });
    
    const savedItem = await trackDbOperation('save', 'items', () => newItem.save());
    updateItemsCount();
    
    res.status(201).json(savedItem);
  } catch (error) {
    res.status(500).json({ message: 'Error creating item', error: error.message });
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
router.get('/items', async (req, res) => {
  try {
    const items = await trackDbOperation('find', 'items', () => Item.find());
    res.json(items);
  } catch (error) {
    res.status(500).json({ message: 'Error fetching items', error: error.message });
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
router.get('/items/:id', async (req, res) => {
  try {
    const item = await trackDbOperation('findById', 'items', () => Item.findById(req.params.id));
    
    if (!item) {
      return res.status(404).json({ message: 'Item not found' });
    }
    
    res.json(item);
  } catch (error) {
    if (error.name === 'CastError') {
      return res.status(400).json({ message: 'Invalid item ID format' });
    }
    res.status(500).json({ message: 'Error fetching item', error: error.message });
  }
});

module.exports = router;