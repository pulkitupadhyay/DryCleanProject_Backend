const Customer = require('../models/Customer');
const Order = require('../models/Order');
const Payment = require('../models/Payment');

// @desc    Get all customers
// @route   GET /api/customers
// @access  Private
const getAllCustomers = async (req, res, next) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 20;
    const skip = (page - 1) * limit;

    const query = { isActive: true };

    const [customers, total] = await Promise.all([
      Customer.find(query)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      Customer.countDocuments(query)
    ]);

    res.json({
      success: true,
      data: {
        customers,
        pagination: {
          page,
          limit,
          total,
          pages: Math.ceil(total / limit)
        }
      }
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Search customers
// @route   GET /api/customers/search
// @access  Private
const searchCustomers = async (req, res, next) => {
  try {
    const { q } = req.query;

    if (!q || q.length < 2) {
      return res.json({ success: true, data: [] });
    }

    // Search by phone or name
    const searchQuery = {
      isActive: true,
      $or: [
        { phone: { $regex: q, $options: 'i' } },
        { name: { $regex: q, $options: 'i' } }
      ]
    };

    const customers = await Customer.find(searchQuery)
      .sort({ 'stats.lastOrderDate': -1 })
      .limit(10)
      .lean();

    res.json({ success: true, data: customers });
  } catch (error) {
    next(error);
  }
};

// @desc    Get customer by phone
// @route   GET /api/customers/phone/:phone
// @access  Private
const getByPhone = async (req, res, next) => {
  try {
    let { phone } = req.params;

    // Ensure phone has +91 prefix
    if (!phone.startsWith('+91')) {
      phone = '+91' + phone.replace(/\D/g, '').slice(-10);
    }

    const customer = await Customer.findOne({ phone, isActive: true });

    if (!customer) {
      return res.status(404).json({
        success: false,
        message: 'Customer not found'
      });
    }

    res.json({ success: true, data: customer });
  } catch (error) {
    next(error);
  }
};

// @desc    Get customer by ID
// @route   GET /api/customers/:id
// @access  Private
const getCustomerById = async (req, res, next) => {
  try {
    const customer = await Customer.findById(req.params.id);

    if (!customer) {
      return res.status(404).json({
        success: false,
        message: 'Customer not found'
      });
    }

    res.json({ success: true, data: customer });
  } catch (error) {
    next(error);
  }
};

// @desc    Create customer
// @route   POST /api/customers
// @access  Private
const createCustomer = async (req, res, next) => {
  try {
    const { phone, name, email, address, paymentPreference, creditLimit, whatsappOptIn, notes } = req.body;

    // Check if customer with phone already exists
    const existingCustomer = await Customer.findOne({ phone });
    if (existingCustomer) {
      return res.status(400).json({
        success: false,
        message: 'Customer with this phone number already exists'
      });
    }

    const customer = await Customer.create({
      phone,
      name,
      email,
      address,
      paymentPreference,
      creditLimit,
      whatsappOptIn,
      notes,
      createdBy: req.user._id
    });

    res.status(201).json({ success: true, data: customer });
  } catch (error) {
    next(error);
  }
};

// @desc    Update customer
// @route   PUT /api/customers/:id
// @access  Private
const updateCustomer = async (req, res, next) => {
  try {
    const { name, email, address, paymentPreference, creditLimit, whatsappOptIn, whatsappNumber, notes, tags } = req.body;

    const customer = await Customer.findByIdAndUpdate(
      req.params.id,
      {
        name,
        email,
        address,
        paymentPreference,
        creditLimit,
        whatsappOptIn,
        whatsappNumber,
        notes,
        tags
      },
      { new: true, runValidators: true }
    );

    if (!customer) {
      return res.status(404).json({
        success: false,
        message: 'Customer not found'
      });
    }

    res.json({ success: true, data: customer });
  } catch (error) {
    next(error);
  }
};

// @desc    Delete (deactivate) customer
// @route   DELETE /api/customers/:id
// @access  Private/Admin
const deleteCustomer = async (req, res, next) => {
  try {
    const customer = await Customer.findByIdAndUpdate(
      req.params.id,
      { isActive: false },
      { new: true }
    );

    if (!customer) {
      return res.status(404).json({
        success: false,
        message: 'Customer not found'
      });
    }

    res.json({
      success: true,
      message: 'Customer deactivated successfully'
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get customer orders
// @route   GET /api/customers/:id/orders
// @access  Private
const getCustomerOrders = async (req, res, next) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    const skip = (page - 1) * limit;

    const [orders, total] = await Promise.all([
      Order.find({ customer: req.params.id })
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      Order.countDocuments({ customer: req.params.id })
    ]);

    res.json({
      success: true,
      data: {
        orders,
        pagination: {
          page,
          limit,
          total,
          pages: Math.ceil(total / limit)
        }
      }
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get customer payments
// @route   GET /api/customers/:id/payments
// @access  Private
const getCustomerPayments = async (req, res, next) => {
  try {
    const payments = await Payment.find({ customer: req.params.id })
      .sort({ createdAt: -1 })
      .limit(50)
      .populate('order', 'orderNumber')
      .lean();

    res.json({ success: true, data: payments });
  } catch (error) {
    next(error);
  }
};

// @desc    Add advance payment
// @route   POST /api/customers/:id/advance
// @access  Private
const addAdvancePayment = async (req, res, next) => {
  try {
    const { amount, mode, reference, notes } = req.body;

    const customer = await Customer.findById(req.params.id);
    if (!customer) {
      return res.status(404).json({
        success: false,
        message: 'Customer not found'
      });
    }

    // Update customer balance
    customer.currentBalance += amount;
    await customer.save();

    // Create payment record (without order reference for advance)
    const payment = await Payment.create({
      customer: customer._id,
      order: null,
      amount,
      mode,
      type: 'advance',
      reference,
      notes,
      processedBy: req.user._id
    });

    res.status(201).json({
      success: true,
      data: {
        payment,
        newBalance: customer.currentBalance
      }
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get customer balance
// @route   GET /api/customers/:id/balance
// @access  Private
const getBalance = async (req, res, next) => {
  try {
    const customer = await Customer.findById(req.params.id).select('currentBalance creditLimit name phone');

    if (!customer) {
      return res.status(404).json({
        success: false,
        message: 'Customer not found'
      });
    }

    res.json({
      success: true,
      data: {
        currentBalance: customer.currentBalance,
        creditLimit: customer.creditLimit,
        availableCredit: customer.creditLimit + customer.currentBalance
      }
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getAllCustomers,
  searchCustomers,
  getByPhone,
  getCustomerById,
  createCustomer,
  updateCustomer,
  deleteCustomer,
  getCustomerOrders,
  getCustomerPayments,
  addAdvancePayment,
  getBalance
};
