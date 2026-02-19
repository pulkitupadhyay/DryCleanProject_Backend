require('dotenv').config();
const mongoose = require('mongoose');
const User = require('../models/User');
const Service = require('../models/Service');

const defaultServices = [
  {
    name: 'Dry Clean + Iron',
    code: 'DCI',
    category: 'dry_clean_iron',
    description: 'Full dry cleaning with professional ironing',
    pricing: { single: 80, pair: 150 },
    estimatedHours: 48,
    sortOrder: 1
  },
  {
    name: 'Iron Only',
    code: 'IRN',
    category: 'iron_only',
    description: 'Professional ironing service',
    pricing: { single: 30, pair: 50 },
    estimatedHours: 24,
    sortOrder: 2
  },
  {
    name: 'Steam Press',
    code: 'STP',
    category: 'steam_press',
    description: 'Steam pressing for delicate fabrics',
    pricing: { single: 40, pair: 70 },
    estimatedHours: 24,
    sortOrder: 3
  },
  {
    name: 'Chemical Wash',
    code: 'CHW',
    category: 'chemical_wash',
    description: 'Deep chemical wash for tough stains',
    pricing: { single: 120, pair: 200 },
    estimatedHours: 72,
    sortOrder: 4
  }
];

const seedData = async () => {
  try {
    await mongoose.connect(process.env.MONGODB_URI);
    console.log('Connected to MongoDB');

    // Seed admin user
    const existingAdmin = await User.findOne({ email: 'admin@dryclean.com' });
    if (existingAdmin) {
      console.log('Admin user already exists');
    } else {
      await User.create({
        name: 'Admin',
        email: 'admin@dryclean.com',
        password: 'admin123',
        phone: '+919876543210',
        role: 'admin'
      });
      console.log('Admin user created');
      console.log('  Email: admin@dryclean.com');
      console.log('  Password: admin123');
    }

    // Seed services
    for (const serviceData of defaultServices) {
      const existing = await Service.findOne({ code: serviceData.code });
      if (!existing) {
        await Service.create(serviceData);
        console.log(`Service created: ${serviceData.name}`);
      } else {
        console.log(`Service exists: ${serviceData.name}`);
      }
    }

    console.log('\nSeed completed successfully!');
    process.exit(0);
  } catch (error) {
    console.error('Seed error:', error);
    process.exit(1);
  }
};

seedData();
