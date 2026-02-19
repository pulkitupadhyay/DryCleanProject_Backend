// Order statuses
const ORDER_STATUS = {
  COLLECTED: 'collected',
  PROCESSING: 'processing',
  WASHED: 'washed',
  READY: 'ready',
  DELIVERED: 'delivered',
  CANCELLED: 'cancelled'
};

// Payment statuses
const PAYMENT_STATUS = {
  PENDING: 'pending',
  PARTIAL: 'partial',
  PAID: 'paid',
  REFUNDED: 'refunded'
};

// Payment modes
const PAYMENT_MODE = {
  CASH: 'cash',
  CREDIT: 'credit',
  ADVANCE: 'advance',
  UPI: 'upi',
  CARD: 'card'
};

// Service categories
const SERVICE_CATEGORY = {
  DRY_CLEAN_IRON: 'dry_clean_iron',
  IRON_ONLY: 'iron_only',
  STEAM_PRESS: 'steam_press',
  CHEMICAL_WASH: 'chemical_wash'
};

// User roles
const USER_ROLES = {
  ADMIN: 'admin',
  MANAGER: 'manager',
  STAFF: 'staff'
};

// Cloth types (predefined)
const CLOTH_TYPES = {
  UPPER_WEAR: ['Shirt', 'T-Shirt', 'Kurta', 'Blouse', 'Top', 'Sweater', 'Jacket', 'Coat', 'Blazer'],
  LOWER_WEAR: ['Pant', 'Jeans', 'Shorts', 'Skirt', 'Salwar', 'Leggings'],
  FULL_BODY: ['Suit (2pc)', 'Suit (3pc)', 'Saree', 'Lehenga', 'Dress', 'Gown', 'Sherwani'],
  HOME_BEDDING: ['Bedsheet (Single)', 'Bedsheet (Double)', 'Blanket', 'Quilt', 'Curtain', 'Pillow Cover'],
  OTHERS: ['Towel', 'Scarf', 'Dupatta', 'Tie', 'Handkerchief']
};

// Flatten cloth types for easy access
const ALL_CLOTH_TYPES = Object.values(CLOTH_TYPES).flat();

module.exports = {
  ORDER_STATUS,
  PAYMENT_STATUS,
  PAYMENT_MODE,
  SERVICE_CATEGORY,
  USER_ROLES,
  CLOTH_TYPES,
  ALL_CLOTH_TYPES
};
