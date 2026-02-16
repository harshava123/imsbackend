import { Router } from 'express';
import { body, validationResult } from 'express-validator';
import { PrismaClient } from '@prisma/client';
import { authMiddleware } from '../middleware/auth.js';

const router = Router();
const prisma = new PrismaClient();

router.use(authMiddleware);

const invoiceValidators = [
  body('invoiceNumber').trim().notEmpty().withMessage('Invoice number is required'),
  body('customerName').trim().notEmpty().withMessage('Customer/Vendor name is required'),
  body('amount').isFloat({ min: 0 }).withMessage('Amount must be a positive number'),
  body('invoiceDate').isISO8601().withMessage('Valid invoice date (YYYY-MM-DD) required'),
  body('status').isIn(['Paid', 'Unpaid']).withMessage('Status must be Paid or Unpaid'),
];

// List with filters and search
router.get('/', async (req, res) => {
  try {
    const { status, startDate, endDate, search } = req.query;
    const where = {};

    if (status && (status === 'Paid' || status === 'Unpaid')) {
      where.status = status;
    }
    if (startDate || endDate) {
      where.invoiceDate = {};
      if (startDate) where.invoiceDate.gte = new Date(startDate);
      if (endDate) where.invoiceDate.lte = new Date(endDate);
    }
    if (search && search.trim()) {
      const term = search.trim();
      where.OR = [
        { invoiceNumber: { contains: term, mode: 'insensitive' } },
        { customerName: { contains: term, mode: 'insensitive' } },
      ];
    }

    const invoices = await prisma.invoice.findMany({
      where,
      orderBy: { invoiceDate: 'desc' },
    });
    const serialized = invoices.map((inv) => ({
      ...inv,
      amount: Number(inv.amount),
    }));
    res.json(serialized);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to fetch invoices' });
  }
});

// Get single invoice
router.get('/:id', async (req, res) => {
  try {
    const invoice = await prisma.invoice.findUnique({
      where: { id: req.params.id },
    });
    if (!invoice) return res.status(404).json({ error: 'Invoice not found' });
    res.json({ ...invoice, amount: Number(invoice.amount) });
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch invoice' });
  }
});

// Create
router.post('/', invoiceValidators, async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ errors: errors.array() });
  }
  try {
    const { invoiceNumber, customerName, amount, invoiceDate, status } = req.body;
    const invoice = await prisma.invoice.create({
      data: {
        invoiceNumber: String(invoiceNumber).trim(),
        customerName: String(customerName).trim(),
        amount,
        invoiceDate: new Date(invoiceDate),
        status,
      },
    });
    res.status(201).json({ ...invoice, amount: Number(invoice.amount) });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to create invoice' });
  }
});

// Update
router.put('/:id', invoiceValidators, async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ errors: errors.array() });
  }
  try {
    const { invoiceNumber, customerName, amount, invoiceDate, status } = req.body;
    const invoice = await prisma.invoice.update({
      where: { id: req.params.id },
      data: {
        invoiceNumber: String(invoiceNumber).trim(),
        customerName: String(customerName).trim(),
        amount,
        invoiceDate: new Date(invoiceDate),
        status,
      },
    });
    res.json({ ...invoice, amount: Number(invoice.amount) });
  } catch (err) {
    if (err.code === 'P2025') return res.status(404).json({ error: 'Invoice not found' });
    res.status(500).json({ error: 'Failed to update invoice' });
  }
});

// Delete
router.delete('/:id', async (req, res) => {
  try {
    await prisma.invoice.delete({
      where: { id: req.params.id },
    });
    res.status(204).send();
  } catch (err) {
    if (err.code === 'P2025') return res.status(404).json({ error: 'Invoice not found' });
    res.status(500).json({ error: 'Failed to delete invoice' });
  }
});

export default router;
