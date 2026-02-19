const Order = require('../models/Order');
const Customer = require('../models/Customer');
const Service = require('../models/Service');

// @desc    Get revenue report
// @route   GET /api/reports/revenue
// @access  Private/Admin,Manager
const getRevenueReport = async (req, res, next) => {
  try {
    const { startDate, endDate, groupBy = 'day' } = req.query;

    const start = startDate ? new Date(startDate) : new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    const end = endDate ? new Date(endDate + 'T23:59:59') : new Date();

    let dateFormat;
    switch (groupBy) {
      case 'month':
        dateFormat = '%Y-%m';
        break;
      case 'week':
        dateFormat = '%Y-W%V';
        break;
      default:
        dateFormat = '%Y-%m-%d';
    }

    const revenueData = await Order.aggregate([
      {
        $match: {
          createdAt: { $gte: start, $lte: end },
          status: { $ne: 'cancelled' }
        }
      },
      {
        $group: {
          _id: { $dateToString: { format: dateFormat, date: '$createdAt' } },
          orders: { $sum: 1 },
          revenue: { $sum: '$totalAmount' },
          collected: { $sum: '$amountPaid' },
          pending: { $sum: '$amountDue' }
        }
      },
      { $sort: { _id: 1 } }
    ]);

    // Summary stats
    const summary = await Order.aggregate([
      {
        $match: {
          createdAt: { $gte: start, $lte: end },
          status: { $ne: 'cancelled' }
        }
      },
      {
        $group: {
          _id: null,
          totalOrders: { $sum: 1 },
          totalRevenue: { $sum: '$totalAmount' },
          totalCollected: { $sum: '$amountPaid' },
          totalPending: { $sum: '$amountDue' },
          avgOrderValue: { $avg: '$totalAmount' }
        }
      }
    ]);

    res.json({
      success: true,
      data: {
        chartData: revenueData.map(d => ({
          date: d._id,
          orders: d.orders,
          revenue: d.revenue,
          collected: d.collected,
          pending: d.pending
        })),
        summary: summary[0] || {
          totalOrders: 0,
          totalRevenue: 0,
          totalCollected: 0,
          totalPending: 0,
          avgOrderValue: 0
        }
      }
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get service performance report
// @route   GET /api/reports/services
// @access  Private/Admin,Manager
const getServiceReport = async (req, res, next) => {
  try {
    const { startDate, endDate } = req.query;

    const start = startDate ? new Date(startDate) : new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    const end = endDate ? new Date(endDate + 'T23:59:59') : new Date();

    const serviceData = await Order.aggregate([
      {
        $match: {
          createdAt: { $gte: start, $lte: end },
          status: { $ne: 'cancelled' }
        }
      },
      { $unwind: '$items' },
      {
        $group: {
          _id: {
            serviceId: '$items.service',
            serviceName: '$items.serviceName',
            serviceCode: '$items.serviceCode'
          },
          orderCount: { $sum: 1 },
          itemCount: { $sum: '$items.quantity' },
          revenue: { $sum: '$items.totalPrice' }
        }
      },
      { $sort: { revenue: -1 } }
    ]);

    res.json({
      success: true,
      data: serviceData.map(s => ({
        serviceId: s._id.serviceId,
        name: s._id.serviceName,
        code: s._id.serviceCode,
        orderCount: s.orderCount,
        itemCount: s.itemCount,
        revenue: s.revenue
      }))
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get customer analytics report
// @route   GET /api/reports/customers
// @access  Private/Admin,Manager
const getCustomerReport = async (req, res, next) => {
  try {
    const { startDate, endDate } = req.query;

    const start = startDate ? new Date(startDate) : new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    const end = endDate ? new Date(endDate + 'T23:59:59') : new Date();

    // New customers in period
    const newCustomers = await Customer.countDocuments({
      createdAt: { $gte: start, $lte: end }
    });

    // Total customers
    const totalCustomers = await Customer.countDocuments();

    // Top customers by revenue
    const topCustomers = await Order.aggregate([
      {
        $match: {
          createdAt: { $gte: start, $lte: end },
          status: { $ne: 'cancelled' }
        }
      },
      {
        $group: {
          _id: '$customer',
          name: { $first: '$customerInfo.name' },
          phone: { $first: '$customerInfo.phone' },
          orderCount: { $sum: 1 },
          totalSpent: { $sum: '$totalAmount' }
        }
      },
      { $sort: { totalSpent: -1 } },
      { $limit: 10 }
    ]);

    // Customer retention (customers with orders in this period who also had orders before)
    const repeatCustomers = await Order.aggregate([
      {
        $match: {
          createdAt: { $gte: start, $lte: end },
          status: { $ne: 'cancelled' }
        }
      },
      {
        $group: {
          _id: '$customer'
        }
      },
      {
        $lookup: {
          from: 'orders',
          localField: '_id',
          foreignField: 'customer',
          as: 'allOrders'
        }
      },
      {
        $match: {
          'allOrders.1': { $exists: true } // Has more than 1 order ever
        }
      },
      {
        $count: 'repeatCustomers'
      }
    ]);

    const activeCustomersInPeriod = await Order.aggregate([
      {
        $match: {
          createdAt: { $gte: start, $lte: end },
          status: { $ne: 'cancelled' }
        }
      },
      {
        $group: { _id: '$customer' }
      },
      {
        $count: 'activeCustomers'
      }
    ]);

    res.json({
      success: true,
      data: {
        totalCustomers,
        newCustomers,
        activeCustomers: activeCustomersInPeriod[0]?.activeCustomers || 0,
        repeatCustomers: repeatCustomers[0]?.repeatCustomers || 0,
        topCustomers
      }
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get order status analytics
// @route   GET /api/reports/orders
// @access  Private/Admin,Manager
const getOrderReport = async (req, res, next) => {
  try {
    const { startDate, endDate } = req.query;

    const start = startDate ? new Date(startDate) : new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    const end = endDate ? new Date(endDate + 'T23:59:59') : new Date();

    // Orders by status
    const ordersByStatus = await Order.aggregate([
      {
        $match: {
          createdAt: { $gte: start, $lte: end }
        }
      },
      {
        $group: {
          _id: '$status',
          count: { $sum: 1 }
        }
      }
    ]);

    // Orders by payment status
    const ordersByPayment = await Order.aggregate([
      {
        $match: {
          createdAt: { $gte: start, $lte: end },
          status: { $ne: 'cancelled' }
        }
      },
      {
        $group: {
          _id: '$paymentStatus',
          count: { $sum: 1 },
          amount: { $sum: '$totalAmount' }
        }
      }
    ]);

    // Average processing time (from collected to delivered)
    const processingTime = await Order.aggregate([
      {
        $match: {
          createdAt: { $gte: start, $lte: end },
          status: 'delivered'
        }
      },
      {
        $project: {
          deliveredAt: {
            $arrayElemAt: [
              {
                $filter: {
                  input: '$statusHistory',
                  cond: { $eq: ['$$this.status', 'delivered'] }
                }
              },
              0
            ]
          },
          collectedAt: '$createdAt'
        }
      },
      {
        $project: {
          processingHours: {
            $divide: [
              { $subtract: ['$deliveredAt.timestamp', '$collectedAt'] },
              1000 * 60 * 60
            ]
          }
        }
      },
      {
        $group: {
          _id: null,
          avgProcessingHours: { $avg: '$processingHours' }
        }
      }
    ]);

    // Daily order count for trend
    const dailyOrders = await Order.aggregate([
      {
        $match: {
          createdAt: { $gte: start, $lte: end }
        }
      },
      {
        $group: {
          _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } },
          count: { $sum: 1 }
        }
      },
      { $sort: { _id: 1 } }
    ]);

    res.json({
      success: true,
      data: {
        byStatus: Object.fromEntries(ordersByStatus.map(s => [s._id, s.count])),
        byPayment: Object.fromEntries(ordersByPayment.map(p => [p._id, { count: p.count, amount: p.amount }])),
        avgProcessingHours: processingTime[0]?.avgProcessingHours || 0,
        dailyTrend: dailyOrders.map(d => ({ date: d._id, orders: d.count }))
      }
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getRevenueReport,
  getServiceReport,
  getCustomerReport,
  getOrderReport
};
