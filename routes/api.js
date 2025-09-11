const express = require('express');
const mongoose = require('mongoose');
const router = express.Router();

// MongoDB connection
const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://mongodb-service:27017/argonode';

mongoose.connect(MONGODB_URI, {
  useNewUrlParser: true,
  useUnifiedTopology: true,
})
.then(() => console.log('Connected to MongoDB'))
.catch(err => console.error('MongoDB connection error:', err));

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
    
    const savedItem = await newItem.save();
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
    
    const updatedItem = await Item.findByIdAndUpdate(
      req.params.id,
      { name, description },
      { new: true, runValidators: true }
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
    const deletedItem = await Item.findByIdAndDelete(req.params.id);
    
    if (!deletedItem) {
      return res.status(404).json({ message: 'Item not found' });
    }
    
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
    const result = await Item.deleteMany({});
    
    res.json({ 
      message: `Successfully deleted ${result.deletedCount} items`,
      deletedCount: result.deletedCount
    });
  } catch (error) {
    res.status(500).json({ message: 'Error deleting all items', error: error.message });
  }
});


// Add a simple load test endpoint
router.post('/loadtest', async (req, res) => {
  try {
    const startTime = Date.now();
    const { message, delay = 0 } = req.body;
    
    // Optional artificial delay to simulate processing
    if (delay > 0) {
      await new Promise(resolve => setTimeout(resolve, delay));
    }
    
    const processingTime = Date.now() - startTime;
    const podName = process.env.HOSTNAME || 'unknown-pod';
    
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
      podName: process.env.HOSTNAME || 'unknown-pod',
      timestamp: new Date().toISOString()
    });
  }
});

// Enhanced bulk endpoint with better logging
router.post('/items/bulk', async (req, res) => {
  try {
    const startTime = Date.now();
    const podName = process.env.HOSTNAME || 'unknown-pod';
    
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
    
    const createdItems = await Item.insertMany(items);
    const processingTime = Date.now() - startTime;
    
    console.log(`[${podName}] Bulk request completed in ${processingTime}ms`);
    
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
    console.error(`[${process.env.HOSTNAME}] Bulk request error:`, error);
    res.status(500).json({
      success: false,
      message: 'Error creating items',
      error: error.message,
      podName: process.env.HOSTNAME || 'unknown-pod',
      timestamp: new Date().toISOString()
    });
  }
});

// GET all items
router.get('/items', async (req, res) => {
  try {
    const items = await Item.find();
    res.json(items);
  } catch (error) {
    res.status(500).json({ message: 'Error fetching items', error: error.message });
  }
});

// GET items count - ADD THIS BEFORE the /items/:id route
router.get('/items/count', async (req, res) => {
  try {
    const count = await Item.countDocuments();
    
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
    const item = await Item.findById(req.params.id);
    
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