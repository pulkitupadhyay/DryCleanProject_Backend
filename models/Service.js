const mongoose = require('mongoose');

const serviceSchema = new mongoose.Schema({
  name: {
    type: String,
    required: [true, 'Service name is required'],
    trim: true,
    maxlength: [100, 'Name cannot exceed 100 characters']
  },
  code: {
    type: String,
    required: [true, 'Service code is required'],
    unique: true,
    uppercase: true,
    trim: true,
    maxlength: [10, 'Code cannot exceed 10 characters']
  },
  description: {
    type: String,
    maxlength: [500, 'Description cannot exceed 500 characters']
  },
  category: {
    type: String,
    enum: ['dry_clean_iron', 'iron_only', 'steam_press', 'chemical_wash'],
    required: [true, 'Category is required']
  },
  pricing: {
    single: {
      type: Number,
      required: [true, 'Single item price is required'],
      min: [0, 'Price cannot be negative']
    },
    pair: {
      type: Number,
      required: [true, 'Pair price is required'],
      min: [0, 'Price cannot be negative']
    }
  },
  estimatedHours: {
    type: Number,
    default: 24,
    min: [1, 'Estimated hours must be at least 1']
  },
  sortOrder: {
    type: Number,
    default: 0
  },
  isActive: {
    type: Boolean,
    default: true
  }
}, {
  timestamps: true
});

// Indexes
serviceSchema.index({ category: 1, isActive: 1 });
serviceSchema.index({ code: 1 });
serviceSchema.index({ sortOrder: 1 });

// Get price based on type
serviceSchema.methods.getPrice = function(pricingType) {
  return pricingType === 'pair' ? this.pricing.pair : this.pricing.single;
};

// Static method to get category display name
serviceSchema.statics.getCategoryName = function(category) {
  const names = {
    'dry_clean_iron': 'Dry Clean + Iron',
    'iron_only': 'Iron Only',
    'steam_press': 'Steam Press',
    'chemical_wash': 'Chemical Wash'
  };
  return names[category] || category;
};

module.exports = mongoose.model('Service', serviceSchema);
