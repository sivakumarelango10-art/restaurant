import { z } from 'zod';

export const LoginSchema = z.object({
  email: z.string().email('Please enter a valid email address'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
});

export const ChangePasswordSchema = z.object({
  currentPassword: z.string().min(1, 'Current password is required'),
  newPassword: z.string().min(6, 'New password must be at least 6 characters'),
});

export const UpdateProfileSchema = z.object({
  name: z.string().min(2, 'Name must be at least 2 characters'),
  phone: z.string().optional(),
});

export const CategorySchema = z.object({
  name: z.string().min(2, 'Category name must be at least 2 characters').max(50),
  description: z.string().max(255).optional(),
});

export const IndianPhoneRegex = /^(\+91[\-\s]?)?[0]?[6789]\d{9}$/;

export const MenuItemSchema = z.object({
  name: z.string().min(2, 'Item name must be at least 2 characters').max(100),
  description: z.string().max(500).optional(),
  price: z.coerce.number().positive('Price must be greater than 0'),
  categoryId: z.string().min(1, 'Please select a category'),
  isAvailable: z.boolean().default(true),
  image: z.string().optional().or(z.literal('')),
});

export const CustomerSchema = z.object({
  name: z.string().min(2, 'Customer name must be at least 2 characters').max(100),
  phone: z
    .string()
    .min(10, 'Indian phone number must have at least 10 digits')
    .refine((val) => IndianPhoneRegex.test(val.replace(/\s+/g, '')), {
      message: 'Please enter a valid 10-digit Indian phone number (starting with 6, 7, 8, or 9)',
    }),
  email: z.string().email('Invalid email address').optional().or(z.literal('')),
  address: z.string().max(255).optional().or(z.literal('')),
});

export const TableSchema = z.object({
  tableNumber: z.string().min(1, 'Table number is required').max(20),
  capacity: z.coerce.number().int().min(1, 'Capacity must be at least 1 person').max(50),
  status: z.enum(['AVAILABLE', 'OCCUPIED', 'RESERVED']).default('AVAILABLE'),
});

export const OrderCreateSchema = z.object({
  tableId: z.string().optional().nullable(),
  customerId: z.string().optional().nullable(),
  notes: z.string().max(300).optional(),
  items: z
    .array(
      z.object({
        menuItemId: z.string().min(1, 'Menu item ID is required'),
        quantity: z.coerce.number().int().min(1, 'Quantity must be at least 1'),
        notes: z.string().optional(),
      })
    )
    .min(1, 'Order must contain at least one item'),
});

export const OrderStatusUpdateSchema = z.object({
  status: z.enum(['PENDING', 'PREPARING', 'SERVED', 'COMPLETED', 'CANCELLED']),
});

export const PaymentCreateSchema = z.object({
  orderId: z.string().min(1, 'Order ID is required'),
  amount: z.coerce.number().positive('Amount must be greater than 0'),
  method: z.enum(['CASH', 'CARD', 'UPI']),
  status: z.enum(['PAID', 'PENDING', 'REFUNDED']).default('PAID'),
  transactionRef: z.string().optional(),
  notes: z.string().optional(),
});

export const SettingsUpdateSchema = z.object({
  name: z.string().min(2, 'Restaurant name must be at least 2 characters'),
  tagline: z.string().optional(),
  address: z.string().min(5, 'Address is required'),
  phone: z.string().min(7, 'Phone number is required'),
  email: z.string().email('Valid email is required'),
  logoUrl: z.string().optional(),
  currency: z.string().min(1, 'Currency symbol is required').max(5),
  taxRate: z.coerce.number().min(0, 'Tax rate cannot be negative').max(100),
  receiptFooter: z.string().optional(),
  timeZone: z.string().default('UTC'),
});

export const StaffUserSchema = z.object({
  name: z.string().min(2, 'Name must be at least 2 characters'),
  email: z.string().email('Valid email is required'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
  role: z.enum(['ADMIN', 'STAFF']).default('STAFF'),
  phone: z.string().optional(),
});
