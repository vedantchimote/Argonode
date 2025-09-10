const mongoose = require('mongoose');

// For local development, use localhost with port forwarding
// For Kubernetes, use the service name
const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://localhost:27017/argonode';

const itemSchema = new mongoose.Schema({
  name: String,
  description: String
}, { timestamps: true });

const Item = mongoose.model('Item', itemSchema);

const seedData = [
  { 
    name: "MacBook Pro 16-inch", 
    description: "High-performance laptop with M2 Pro chip, 16GB RAM, and 512GB SSD." 
  },
  { 
    name: "Wireless Bluetooth Headphones", 
    description: "Premium noise-cancelling headphones with 30-hour battery life." 
  },
  { 
    name: "Smart Home Security Camera", 
    description: "1080p HD security camera with night vision and motion detection." 
  },
  { 
    name: "Ergonomic Office Chair", 
    description: "Adjustable office chair with lumbar support and breathable mesh back." 
  },
  { 
    name: "Wireless Charging Pad", 
    description: "Fast wireless charger compatible with iPhone and Android devices." 
  }
];

async function seedDatabase() {
  try {
    console.log('Attempting to connect to MongoDB...');
    console.log('MongoDB URI:', MONGODB_URI);
    
    await mongoose.connect(MONGODB_URI, {
      useNewUrlParser: true,
      useUnifiedTopology: true,
      serverSelectionTimeoutMS: 5000, // Timeout after 5s instead of 30s
    });
    
    console.log('Connected to MongoDB successfully!');
    
    // Clear existing data
    await Item.deleteMany({});
    console.log('Cleared existing items');
    
    // Insert seed data
    const items = await Item.insertMany(seedData);
    console.log(`Inserted ${items.length} items successfully`);
    
    // Close the connection
    await mongoose.connection.close();
    console.log('Database connection closed');
    
    process.exit(0);
  } catch (error) {
    console.error('Seeding error:', error.message);
    process.exit(1);
  }
}

seedDatabase();