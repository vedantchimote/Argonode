
const express = require('express');
const router = express.Router();

// In-memory data store for demonstration
let items = [
  { id: 1, name: 'Item 1', description: 'This is item 1' },
  { id: 2, name: 'Item 2', description: 'This is item 2' },
  { id: 3, name: 'Item 3', description: 'This is item 3' }
];

// GET all items
router.get('/items', (req, res) => {
  res.json(items);
});

// GET a specific item by ID
router.get('/items/:id', (req, res) => {
  const id = parseInt(req.params.id);
  const item = items.find(item => item.id === id);
  
  if (!item) {
    return res.status(404).json({ message: 'Item not found' });
  }
  
  res.json(item);
});

// POST a new item
router.post('/items', (req, res) => {
  const { name, description } = req.body;
  
  if (!name || !description) {
    return res.status(400).json({ message: 'Name and description are required' });
  }
  
  const newId = items.length > 0 ? Math.max(...items.map(item => item.id)) + 1 : 1;
  const newItem = {
    id: newId,
    name,
    description
  };
  
  items.push(newItem);
  res.status(201).json(newItem);
});

// PUT (update) an existing item
router.put('/items/:id', (req, res) => {
  const id = parseInt(req.params.id);
  const { name, description } = req.body;
  
  const itemIndex = items.findIndex(item => item.id === id);
  
  if (itemIndex === -1) {
    return res.status(404).json({ message: 'Item not found' });
  }
  
  if (!name || !description) {
    return res.status(400).json({ message: 'Name and description are required' });
  }
  
  items[itemIndex] = {
    id,
    name,
    description
  };
  
  res.json(items[itemIndex]);
});

// DELETE an item
router.delete('/items/:id', (req, res) => {
  const id = parseInt(req.params.id);
  const itemIndex = items.findIndex(item => item.id === id);
  
  if (itemIndex === -1) {
    return res.status(404).json({ message: 'Item not found' });
  }
  
  const deletedItem = items[itemIndex];
  items = items.filter(item => item.id !== id);
  
  res.json(deletedItem);
});

module.exports = router;
