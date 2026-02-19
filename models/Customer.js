const mongoose = require('mongoose');

const customerSchema = new mongoose.Schema({
  phone: {
    type: String,
    required: [true, 'Phone number is required'],
    unique: true,
    validate: {
      validator: function(v) {
        return /^\+91[6-9]\d{9}$/.test(v);
      },
      message: 'Please enter a valid Indian phone number (+91XXXXXXXXXX)'
    }
  },
  name: {
    type: String,
    required: [true, 'Name is required'],
    trim: true,
    maxlength: [100, 'Name cannot exceed 100 characters']
  },
  email: {
    type: String,
    lowercase: true,
    sparse: true,
    match: [/^\S+@\S+\.\S+$/, 'Please enter a valid email']
  },
  address: {
    street: { type: String, trim: true },
    locality: { type: String, trim: true },
    city: { type: String, trim: true },
    pincode: { type: String, trim: true },
    landmark: { type: String, trim: true }
  },
  paymentPreference: {
    type: String,
    enum: ['cash', 'credit', 'advance'],
    default: 'cash'
  },
  creditLimit: {
    type: Number,
    default: 0,
    min: 0
  },
  currentBalance: {
    type: Number,
    default: 0  // Positive = advance, Negative = credit owed
  },
  whatsappOptIn: {
    type: Boolean,
    default: true
  },
  whatsappNumber: {
    type: String,
    validate: {
      validator: function(v) {
        if (!v) return true;
        return /^\+91[6-9]\d{9}$/.test(v);
      },
      message: 'Please enter a valid WhatsApp number'
    }
  },
  stats: {
    totalOrders: { type: Number, default: 0 },
    totalSpent: { type: Number, default: 0 },
    lastOrderDate: Date
  },
  notes: {
    type: String,
    maxlength: [500, 'Notes cannot exceed 500 characters']
  },
  tags: [String],
  isActive: {
    type: Boolean,
    default: true
  },
  createdBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  }
}, {
  timestamps: true
});

// Indexes
customerSchema.index({ phone: 1 });
customerSchema.index({ name: 'text' });
customerSchema.index({ 'stats.lastOrderDate': -1 });
customerSchema.index({ createdAt: -1 });
customerSchema.index({ isActive: 1 });

// Get effective WhatsApp number
customerSchema.virtual('effectiveWhatsappNumber').get(function() {
  return this.whatsappNumber || this.phone;
});

// Update stats after order
customerSchema.methods.updateStatsAfterOrder = async function(orderTotal) {
  this.stats.totalOrders += 1;
  this.stats.totalSpent += orderTotal;
  this.stats.lastOrderDate = new Date();
  await this.save();
};

// Adjust balance (for payments/advances)
customerSchema.methods.adjustBalance = async function(amount) {
  this.currentBalance += amount;
  await this.save();
};

module.exports = mongoose.model('Customer', customerSchema);
