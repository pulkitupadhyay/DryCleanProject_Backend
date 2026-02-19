const mongoose = require('mongoose');

const orderItemSchema = new mongoose.Schema({
  service: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Service',
    required: true
  },
  serviceName: String,
  serviceCode: String,
  clothType: {
    type: String,
    required: [true, 'Cloth type is required']
  },
  quantity: {
    type: Number,
    required: true,
    min: [1, 'Quantity must be at least 1']
  },
  pricingType: {
    type: String,
    enum: ['single', 'pair'],
    required: true
  },
  unitPrice: {
    type: Number,
    required: true,
    min: 0
  },
  totalPrice: {
    type: Number,
    required: true,
    min: 0
  },
  notes: String,
  tagNumber: String
});

const statusHistorySchema = new mongoose.Schema({
  status: {
    type: String,
    required: true
  },
  timestamp: {
    type: Date,
    default: Date.now
  },
  updatedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  },
  notes: String
});

const orderSchema = new mongoose.Schema({
  orderNumber: {
    type: String,
    required: true,
    unique: true
  },
  customer: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Customer',
    required: [true, 'Customer is required']
  },
  customerInfo: {
    name: String,
    phone: String
  },
  items: [orderItemSchema],
  status: {
    type: String,
    enum: ['collected', 'processing', 'washed', 'ready', 'delivered', 'cancelled'],
    default: 'collected'
  },
  statusHistory: [statusHistorySchema],
  subtotal: {
    type: Number,
    required: true,
    min: 0
  },
  discount: {
    type: Number,
    default: 0,
    min: 0
  },
  discountType: {
    type: String,
    enum: ['percentage', 'fixed'],
    default: 'fixed'
  },
  discountReason: String,
  tax: {
    type: Number,
    default: 0,
    min: 0
  },
  totalAmount: {
    type: Number,
    required: true,
    min: 0
  },
  paymentStatus: {
    type: String,
    enum: ['pending', 'partial', 'paid'],
    default: 'pending'
  },
  paymentMode: {
    type: String,
    enum: ['cash', 'credit', 'advance', 'upi', 'card'],
    default: 'cash'
  },
  amountPaid: {
    type: Number,
    default: 0,
    min: 0
  },
  amountDue: {
    type: Number,
    required: true,
    min: 0
  },
  collectedAt: {
    type: Date,
    default: Date.now
  },
  expectedDeliveryDate: Date,
  actualDeliveryDate: Date,
  whatsappNotifications: [{
    type: {
      type: String,
      enum: ['collected', 'processing', 'ready', 'reminder', 'delivered']
    },
    sentAt: Date,
    messageId: String,
    status: {
      type: String,
      enum: ['sent', 'delivered', 'read', 'failed']
    }
  }],
  priority: {
    type: String,
    enum: ['normal', 'express', 'urgent'],
    default: 'normal'
  },
  notes: String,
  createdBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  },
  lastUpdatedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  }
}, {
  timestamps: true
});

// Indexes
orderSchema.index({ orderNumber: 1 });
orderSchema.index({ customer: 1 });
orderSchema.index({ status: 1, createdAt: -1 });
orderSchema.index({ 'customerInfo.phone': 1 });
orderSchema.index({ expectedDeliveryDate: 1, status: 1 });
orderSchema.index({ createdAt: -1 });
orderSchema.index({ paymentStatus: 1 });

// Virtual for checking if overdue
orderSchema.virtual('isOverdue').get(function() {
  return this.status !== 'delivered' &&
         this.status !== 'cancelled' &&
         this.expectedDeliveryDate &&
         new Date() > this.expectedDeliveryDate;
});

// Virtual for total items count
orderSchema.virtual('totalItems').get(function() {
  return this.items.reduce((sum, item) => sum + item.quantity, 0);
});

// Pre-save: Update payment status based on amounts
orderSchema.pre('save', function(next) {
  if (this.amountPaid >= this.totalAmount) {
    this.paymentStatus = 'paid';
    this.amountDue = 0;
  } else if (this.amountPaid > 0) {
    this.paymentStatus = 'partial';
    this.amountDue = this.totalAmount - this.amountPaid;
  } else {
    this.paymentStatus = 'pending';
    this.amountDue = this.totalAmount;
  }
  next();
});

// Static method to generate order number
orderSchema.statics.generateOrderNumber = async function() {
  const today = new Date();
  const dateStr = today.toISOString().slice(0, 10).replace(/-/g, '');

  // Find the last order of today
  const lastOrder = await this.findOne({
    orderNumber: new RegExp(`^ORD-${dateStr}-`)
  }).sort({ orderNumber: -1 });

  let sequence = 1;
  if (lastOrder) {
    const lastSequence = parseInt(lastOrder.orderNumber.split('-')[2]);
    sequence = lastSequence + 1;
  }

  return `ORD-${dateStr}-${String(sequence).padStart(3, '0')}`;
};

// Method to update status
orderSchema.methods.updateStatus = async function(newStatus, userId, notes) {
  this.status = newStatus;
  this.statusHistory.push({
    status: newStatus,
    updatedBy: userId,
    notes: notes
  });
  this.lastUpdatedBy = userId;

  if (newStatus === 'delivered') {
    this.actualDeliveryDate = new Date();
  }

  await this.save();
};

// Ensure virtuals are included in JSON output
orderSchema.set('toJSON', { virtuals: true });
orderSchema.set('toObject', { virtuals: true });

module.exports = mongoose.model('Order', orderSchema);
