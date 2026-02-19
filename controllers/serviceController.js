const Service = require('../models/Service');

// @desc    Get all services
// @route   GET /api/services
// @access  Private
const getAllServices = async (req, res, next) => {
  try {
    const services = await Service.find()
      .sort({ sortOrder: 1, category: 1 })
      .lean();

    res.json({ success: true, data: services });
  } catch (error) {
    next(error);
  }
};

// @desc    Get active services only
// @route   GET /api/services/active
// @access  Private
const getActiveServices = async (req, res, next) => {
  try {
    const services = await Service.find({ isActive: true })
      .sort({ sortOrder: 1, category: 1 })
      .lean();

    res.json({ success: true, data: services });
  } catch (error) {
    next(error);
  }
};

// @desc    Get services by category
// @route   GET /api/services/category/:category
// @access  Private
const getByCategory = async (req, res, next) => {
  try {
    const services = await Service.find({
      category: req.params.category,
      isActive: true
    })
      .sort({ sortOrder: 1 })
      .lean();

    res.json({ success: true, data: services });
  } catch (error) {
    next(error);
  }
};

// @desc    Get service by ID
// @route   GET /api/services/:id
// @access  Private
const getServiceById = async (req, res, next) => {
  try {
    const service = await Service.findById(req.params.id);

    if (!service) {
      return res.status(404).json({
        success: false,
        message: 'Service not found'
      });
    }

    res.json({ success: true, data: service });
  } catch (error) {
    next(error);
  }
};

// @desc    Create service
// @route   POST /api/services
// @access  Private/Admin
const createService = async (req, res, next) => {
  try {
    const { name, code, description, category, pricing, estimatedHours, sortOrder } = req.body;

    // Check if code already exists
    const existingService = await Service.findOne({ code: code.toUpperCase() });
    if (existingService) {
      return res.status(400).json({
        success: false,
        message: 'Service with this code already exists'
      });
    }

    const service = await Service.create({
      name,
      code: code.toUpperCase(),
      description,
      category,
      pricing,
      estimatedHours,
      sortOrder
    });

    res.status(201).json({ success: true, data: service });
  } catch (error) {
    next(error);
  }
};

// @desc    Update service
// @route   PUT /api/services/:id
// @access  Private/Admin
const updateService = async (req, res, next) => {
  try {
    const { name, description, category, pricing, estimatedHours, sortOrder } = req.body;

    const service = await Service.findByIdAndUpdate(
      req.params.id,
      {
        name,
        description,
        category,
        pricing,
        estimatedHours,
        sortOrder
      },
      { new: true, runValidators: true }
    );

    if (!service) {
      return res.status(404).json({
        success: false,
        message: 'Service not found'
      });
    }

    res.json({ success: true, data: service });
  } catch (error) {
    next(error);
  }
};

// @desc    Toggle service status
// @route   PATCH /api/services/:id/toggle
// @access  Private/Admin
const toggleServiceStatus = async (req, res, next) => {
  try {
    const service = await Service.findById(req.params.id);

    if (!service) {
      return res.status(404).json({
        success: false,
        message: 'Service not found'
      });
    }

    service.isActive = !service.isActive;
    await service.save();

    res.json({ success: true, data: service });
  } catch (error) {
    next(error);
  }
};

// @desc    Delete service
// @route   DELETE /api/services/:id
// @access  Private/Admin
const deleteService = async (req, res, next) => {
  try {
    const service = await Service.findByIdAndDelete(req.params.id);

    if (!service) {
      return res.status(404).json({
        success: false,
        message: 'Service not found'
      });
    }

    res.json({
      success: true,
      message: 'Service deleted successfully'
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get cloth types
// @route   GET /api/services/cloth-types
// @access  Private
const getClothTypes = async (req, res, next) => {
  try {
    const { CLOTH_TYPES, ALL_CLOTH_TYPES } = require('../utils/constants');

    res.json({
      success: true,
      data: {
        grouped: CLOTH_TYPES,
        all: ALL_CLOTH_TYPES
      }
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getAllServices,
  getActiveServices,
  getByCategory,
  getServiceById,
  createService,
  updateService,
  toggleServiceStatus,
  deleteService,
  getClothTypes
};
