const Order = require('../models/Order');
const Customer = require('../models/Customer');
const Service = require('../models/Service');
const Payment = require('../models/Payment');
const Notification = require('../models/Notification');
const whatsappService = require('../services/whatsappService');
const { emitToStaff } = require('../config/socket');

// Helper function to send WhatsApp notification (non-blocking)
const sendOrderNotification = async (order, customer, notificationType) => {
  if (!customer.whatsappOptIn) {
    console.log(`Customer ${customer.phone} has not opted in for WhatsApp`);
    return;
  }

  try {
    let result;
    switch (notificationType) {
      case 'order_collected':
        result = await whatsappService.sendOrderCollectedNotification(order, customer);
        break;
      case 'order_ready':
        result = await whatsappService.sendOrderReadyNotification(order, customer);
        break;
      case 'order_delivered':
        result = await whatsappService.sendOrderDeliveredNotification(order, customer);
        break;
      default:
        result = await whatsappService.sendStatusUpdateNotification(order, customer, notificationType);
    }

    // Log notification
    await Notification.logNotification({
      orderId: order._id,
      customerId: customer._id,
      type: notificationType,
      phone: customer.phone,
      templateName: notificationType,
      status: result.success ? 'sent' : 'failed',
      messageId: result.messageId,
      error: result.error
    });

    console.log(`WhatsApp notification (${notificationType}) sent for order ${order.orderNumber}: ${result.success ? 'success' : result.error}`);
  } catch (error) {
    console.error(`Error sending WhatsApp notification: ${error.message}`);
  }
};

// @desc    Get all orders
// @route   GET /api/orders
// @access  Private
const getAllOrders = async (req, res, next) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 20;
    const skip = (page - 1) * limit;

    // Build query
    const query = {};

    if (req.query.status) {
      query.status = req.query.status;
    }

    if (req.query.paymentStatus) {
      query.paymentStatus = req.query.paymentStatus;
    }

    if (req.query.customer) {
      query.customer = req.query.customer;
    }

    if (req.query.search) {
      query.$or = [
        { orderNumber: { $regex: req.query.search, $options: 'i' } },
        { 'customerInfo.name': { $regex: req.query.search, $options: 'i' } },
        { 'customerInfo.phone': { $regex: req.query.search, $options: 'i' } }
      ];
    }

    // Date range filter
    if (req.query.fromDate || req.query.toDate) {
      query.createdAt = {};
      if (req.query.fromDate) {
        query.createdAt.$gte = new Date(req.query.fromDate);
      }
      if (req.query.toDate) {
        query.createdAt.$lte = new Date(req.query.toDate + 'T23:59:59');
      }
    }

    const [orders, total] = await Promise.all([
      Order.find(query)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .populate('customer', 'name phone')
        .lean(),
      Order.countDocuments(query)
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

// @desc    Get order stats
// @route   GET /api/orders/stats
// @access  Private
const getOrderStats = async (req, res, next) => {
  try {
    const now = new Date();
    const today = new Date(now);
    today.setHours(0, 0, 0, 0);

    // Week start (Monday)
    const weekStart = new Date(today);
    weekStart.setDate(weekStart.getDate() - weekStart.getDay() + 1);

    // Month start
    const monthStart = new Date(today.getFullYear(), today.getMonth(), 1);

    // Last 7 days for chart
    const last7Days = [];
    for (let i = 6; i >= 0; i--) {
      const date = new Date(today);
      date.setDate(date.getDate() - i);
      last7Days.push(date);
    }

    const [
      todayStats,
      weekStats,
      monthStats,
      statusCounts,
      totalCustomers,
      last7DaysData
    ] = await Promise.all([
      // Today's stats
      Order.aggregate([
        { $match: { createdAt: { $gte: today } } },
        { $group: { _id: null, count: { $sum: 1 }, revenue: { $sum: '$totalAmount' } } }
      ]),
      // Week stats
      Order.aggregate([
        { $match: { createdAt: { $gte: weekStart } } },
        { $group: { _id: null, count: { $sum: 1 }, revenue: { $sum: '$totalAmount' } } }
      ]),
      // Month stats
      Order.aggregate([
        { $match: { createdAt: { $gte: monthStart } } },
        { $group: { _id: null, count: { $sum: 1 }, revenue: { $sum: '$totalAmount' } } }
      ]),
      // Status counts
      Order.aggregate([
        { $group: { _id: '$status', count: { $sum: 1 } } }
      ]),
      // Total customers
      Customer.countDocuments(),
      // Last 7 days revenue
      Order.aggregate([
        {
          $match: {
            createdAt: { $gte: last7Days[0] }
          }
        },
        {
          $group: {
            _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } },
            orders: { $sum: 1 },
            revenue: { $sum: '$totalAmount' }
          }
        },
        { $sort: { _id: 1 } }
      ])
    ]);

    // Format status counts
    const ordersByStatus = {};
    statusCounts.forEach(s => {
      ordersByStatus[s._id] = s.count;
    });

    // Format last 7 days data
    const revenueChart = last7Days.map(date => {
      const dateStr = date.toISOString().split('T')[0];
      const dayData = last7DaysData.find(d => d._id === dateStr);
      return {
        date: dateStr,
        label: date.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric' }),
        orders: dayData?.orders || 0,
        revenue: dayData?.revenue || 0
      };
    });

    res.json({
      success: true,
      data: {
        todayOrders: todayStats[0]?.count || 0,
        todayRevenue: todayStats[0]?.revenue || 0,
        weekOrders: weekStats[0]?.count || 0,
        weekRevenue: weekStats[0]?.revenue || 0,
        monthOrders: monthStats[0]?.count || 0,
        monthRevenue: monthStats[0]?.revenue || 0,
        totalCustomers,
        ordersByStatus,
        revenueChart
      }
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get pending pickups
// @route   GET /api/orders/pending-pickup
// @access  Private
const getPendingPickups = async (req, res, next) => {
  try {
    const orders = await Order.find({ status: 'ready' })
      .sort({ updatedAt: 1 })
      .limit(50)
      .populate('customer', 'name phone')
      .lean();

    // Calculate days since ready
    const ordersWithDays = orders.map(order => {
      const readyEntry = order.statusHistory?.find(h => h.status === 'ready');
      const readyDate = readyEntry?.timestamp || order.updatedAt;
      const daysSinceReady = Math.floor((Date.now() - new Date(readyDate)) / (1000 * 60 * 60 * 24));

      return {
        ...order,
        daysSinceReady
      };
    });

    res.json({ success: true, data: ordersWithDays });
  } catch (error) {
    next(error);
  }
};

// @desc    Get orders by status
// @route   GET /api/orders/by-status/:status
// @access  Private
const getOrdersByStatus = async (req, res, next) => {
  try {
    const orders = await Order.find({ status: req.params.status })
      .sort({ createdAt: -1 })
      .limit(100)
      .populate('customer', 'name phone')
      .lean();

    res.json({ success: true, data: orders });
  } catch (error) {
    next(error);
  }
};

// @desc    Get order by ID
// @route   GET /api/orders/:id
// @access  Private
const getOrderById = async (req, res, next) => {
  try {
    const order = await Order.findById(req.params.id)
      .populate('customer')
      .populate('items.service')
      .populate('statusHistory.updatedBy', 'name')
      .populate('createdBy', 'name')
      .lean();

    if (!order) {
      return res.status(404).json({
        success: false,
        message: 'Order not found'
      });
    }

    // Get payments for this order
    const payments = await Payment.find({ order: order._id })
      .sort({ createdAt: -1 })
      .populate('processedBy', 'name')
      .lean();

    res.json({
      success: true,
      data: { ...order, payments }
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get order by order number
// @route   GET /api/orders/number/:orderNumber
// @access  Private
const getByOrderNumber = async (req, res, next) => {
  try {
    const order = await Order.findOne({ orderNumber: req.params.orderNumber })
      .populate('customer')
      .lean();

    if (!order) {
      return res.status(404).json({
        success: false,
        message: 'Order not found'
      });
    }

    res.json({ success: true, data: order });
  } catch (error) {
    next(error);
  }
};

// @desc    Create order
// @route   POST /api/orders
// @access  Private
const createOrder = async (req, res, next) => {
  try {
    const {
      customerId,
      items,
      discount,
      discountType,
      discountReason,
      paymentMode,
      amountPaid,
      priority,
      notes,
      expectedDeliveryDate
    } = req.body;

    // Get customer
    const customer = await Customer.findById(customerId);
    if (!customer) {
      return res.status(404).json({
        success: false,
        message: 'Customer not found'
      });
    }

    // Process items and calculate totals
    const processedItems = [];
    let subtotal = 0;

    for (const item of items) {
      const service = await Service.findById(item.serviceId);
      if (!service) {
        return res.status(404).json({
          success: false,
          message: `Service not found: ${item.serviceId}`
        });
      }

      const unitPrice = item.pricingType === 'pair' ? service.pricing.pair : service.pricing.single;
      const totalPrice = unitPrice * item.quantity;

      processedItems.push({
        service: service._id,
        serviceName: service.name,
        serviceCode: service.code,
        clothType: item.clothType,
        quantity: item.quantity,
        pricingType: item.pricingType,
        unitPrice,
        totalPrice,
        notes: item.notes,
        tagNumber: item.tagNumber
      });

      subtotal += totalPrice;
    }

    // Calculate discount
    let discountAmount = 0;
    if (discount) {
      if (discountType === 'percentage') {
        discountAmount = (subtotal * discount) / 100;
      } else {
        discountAmount = discount;
      }
    }

    const totalAmount = subtotal - discountAmount;

    // Generate order number
    const orderNumber = await Order.generateOrderNumber();

    // Handle advance payment deduction
    let actualAmountPaid = amountPaid || 0;
    let adjustedCustomerBalance = false;

    if (paymentMode === 'advance' && customer.currentBalance > 0) {
      const deduction = Math.min(customer.currentBalance, totalAmount);
      actualAmountPaid = deduction;
      customer.currentBalance -= deduction;
      adjustedCustomerBalance = true;
    }

    // Create order
    const order = await Order.create({
      orderNumber,
      customer: customer._id,
      customerInfo: {
        name: customer.name,
        phone: customer.phone
      },
      items: processedItems,
      subtotal,
      discount: discountAmount,
      discountType,
      discountReason,
      totalAmount,
      paymentMode,
      amountPaid: actualAmountPaid,
      amountDue: totalAmount - actualAmountPaid,
      priority,
      notes,
      expectedDeliveryDate: expectedDeliveryDate || new Date(Date.now() + 24 * 60 * 60 * 1000),
      statusHistory: [{
        status: 'collected',
        updatedBy: req.user._id
      }],
      createdBy: req.user._id
    });

    // Update customer stats
    customer.stats.totalOrders += 1;
    customer.stats.totalSpent += totalAmount;
    customer.stats.lastOrderDate = new Date();
    await customer.save();

    // Create payment record if amount paid
    if (actualAmountPaid > 0) {
      await Payment.create({
        order: order._id,
        customer: customer._id,
        amount: actualAmountPaid,
        mode: paymentMode === 'advance' ? 'advance_deduction' : paymentMode,
        type: 'payment',
        processedBy: req.user._id
      });
    }

    // Populate and return
    const populatedOrder = await Order.findById(order._id)
      .populate('customer', 'name phone')
      .lean();

    // Send WhatsApp notification (non-blocking)
    sendOrderNotification(order, customer, 'order_collected');

    // Emit real-time event to staff
    emitToStaff('order:created', {
      order: populatedOrder,
      message: `New order ${populatedOrder.orderNumber} created`
    });

    res.status(201).json({ success: true, data: populatedOrder });
  } catch (error) {
    next(error);
  }
};

// @desc    Update order status
// @route   PATCH /api/orders/:id/status
// @access  Private
const updateOrderStatus = async (req, res, next) => {
  try {
    const { status, notes } = req.body;

    const order = await Order.findById(req.params.id);
    if (!order) {
      return res.status(404).json({
        success: false,
        message: 'Order not found'
      });
    }

    // Validate status transition
    const validTransitions = {
      collected: ['processing', 'cancelled'],
      processing: ['washed', 'cancelled'],
      washed: ['ready', 'cancelled'],
      ready: ['delivered', 'cancelled'],
      delivered: [],
      cancelled: []
    };

    if (!validTransitions[order.status].includes(status)) {
      return res.status(400).json({
        success: false,
        message: `Cannot change status from ${order.status} to ${status}`
      });
    }

    await order.updateStatus(status, req.user._id, notes);

    const updatedOrder = await Order.findById(order._id)
      .populate('customer', 'name phone')
      .lean();

    // Send WhatsApp notification for key status changes (non-blocking)
    const customer = await Customer.findById(order.customer);
    if (customer) {
      const notificationStatuses = ['ready', 'delivered', 'cancelled'];
      if (notificationStatuses.includes(status)) {
        sendOrderNotification(updatedOrder, customer, `order_${status}`);
      }
    }

    // Emit real-time event to staff
    emitToStaff('order:updated', {
      order: updatedOrder,
      previousStatus: order.status,
      newStatus: status,
      message: `Order ${updatedOrder.orderNumber} updated to ${status}`
    });

    res.json({ success: true, data: updatedOrder });
  } catch (error) {
    next(error);
  }
};

// @desc    Update order
// @route   PUT /api/orders/:id
// @access  Private
const updateOrder = async (req, res, next) => {
  try {
    const { notes, priority, expectedDeliveryDate } = req.body;

    const order = await Order.findById(req.params.id);
    if (!order) {
      return res.status(404).json({
        success: false,
        message: 'Order not found'
      });
    }

    if (order.status === 'delivered' || order.status === 'cancelled') {
      return res.status(400).json({
        success: false,
        message: 'Cannot update a completed or cancelled order'
      });
    }

    order.notes = notes;
    order.priority = priority;
    order.expectedDeliveryDate = expectedDeliveryDate;
    order.lastUpdatedBy = req.user._id;
    await order.save();

    res.json({ success: true, data: order });
  } catch (error) {
    next(error);
  }
};

// @desc    Cancel order
// @route   DELETE /api/orders/:id
// @access  Private/Admin,Manager
const cancelOrder = async (req, res, next) => {
  try {
    const { reason } = req.body;

    const order = await Order.findById(req.params.id);
    if (!order) {
      return res.status(404).json({
        success: false,
        message: 'Order not found'
      });
    }

    if (order.status === 'delivered') {
      return res.status(400).json({
        success: false,
        message: 'Cannot cancel a delivered order'
      });
    }

    await order.updateStatus('cancelled', req.user._id, reason || 'Order cancelled');

    res.json({
      success: true,
      message: 'Order cancelled successfully'
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Record payment for order
// @route   POST /api/orders/:id/payment
// @access  Private
const recordPayment = async (req, res, next) => {
  try {
    const { amount, mode, reference, notes } = req.body;

    const order = await Order.findById(req.params.id);
    if (!order) {
      return res.status(404).json({
        success: false,
        message: 'Order not found'
      });
    }

    if (order.paymentStatus === 'paid') {
      return res.status(400).json({
        success: false,
        message: 'Order is already fully paid'
      });
    }

    // Create payment
    const payment = await Payment.create({
      order: order._id,
      customer: order.customer,
      amount,
      mode,
      type: 'payment',
      reference,
      notes,
      processedBy: req.user._id
    });

    // Update order
    order.amountPaid += amount;
    await order.save();

    // Emit real-time event to staff
    emitToStaff('order:payment', {
      orderId: order._id,
      orderNumber: order.orderNumber,
      payment: {
        amount,
        mode,
        amountPaid: order.amountPaid,
        amountDue: order.amountDue,
        paymentStatus: order.paymentStatus
      },
      message: `Payment of ₹${amount} received for ${order.orderNumber}`
    });

    res.status(201).json({
      success: true,
      data: {
        payment,
        order: {
          amountPaid: order.amountPaid,
          amountDue: order.amountDue,
          paymentStatus: order.paymentStatus
        }
      }
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getAllOrders,
  getOrderStats,
  getPendingPickups,
  getOrdersByStatus,
  getOrderById,
  getByOrderNumber,
  createOrder,
  updateOrderStatus,
  updateOrder,
  cancelOrder,
  recordPayment
};
