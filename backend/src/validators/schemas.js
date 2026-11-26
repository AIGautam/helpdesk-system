const { z } = require('zod');
const { CATEGORIES, PRIORITIES, STATUSES } = require('../utils/constants');

const text = (min, max) => z.string().trim().min(min).max(max);
const id = z.coerce.number().int().positive().max(2147483647);
const email = z.string().trim().toLowerCase().email().max(255);

module.exports = {
  idParam: z.object({ id }),
  register: z.object({
    name: text(2, 100),
    email,
    // bcrypt only uses the first 72 bytes
    password: z.string().min(8).max(72),
  }).strict(),
  login: z.object({ email, password: z.string().min(1).max(72) }).strict(),
  createTicket: z.object({
    title: text(3, 150),
    description: text(10, 5000),
    category: z.enum(CATEGORIES),
    priority: z.enum(PRIORITIES).default('medium'),
  }).strict(),
  updateTicket: z.object({
    title: text(3, 150),
    description: text(10, 5000),
    category: z.enum(CATEGORIES),
    priority: z.enum(PRIORITIES),
  }).partial().strict().refine((v) => Object.keys(v).length > 0, 'Provide at least one field'),
  adminUpdate: z.object({
    status: z.enum(STATUSES),
    priority: z.enum(PRIORITIES),
  }).partial().strict().refine((v) => Object.keys(v).length > 0, 'Provide status or priority'),
  comment: z.object({ body: text(1, 2000) }).strict(),
  listTickets: z.object({
    page: z.coerce.number().int().min(1).max(100000).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(10),
    status: z.enum(STATUSES).optional(),
    priority: z.enum(PRIORITIES).optional(),
    category: z.enum(CATEGORIES).optional(),
    search: z.string().trim().max(100).optional(),
    sortBy: z.enum(['created_at', 'updated_at', 'priority', 'status']).default('created_at'),
    order: z.enum(['asc', 'desc']).default('desc'),
  }),
};
