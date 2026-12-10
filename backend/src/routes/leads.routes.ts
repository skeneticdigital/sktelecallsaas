import { Router, Request, Response, NextFunction } from 'express';
import multer from 'multer';
import * as XLSX from 'xlsx';
import { z } from 'zod';
import mongoose from 'mongoose';
import { Activity, Lead, LeadAssignment, User } from '../models';
import { authenticate, requireRoles, requireTenant } from '../middleware/auth';
import { sendNotification } from '../sockets/socket';
import { AppError } from '../utils/errors';

const router = Router();
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 10 * 1024 * 1024 } });

router.use(authenticate, requireTenant);

const createLeadSchema = z.object({
  customerName: z.string().min(1).max(150),
  phone: z.string().min(7).max(20),
  alternatePhone: z.string().max(20).optional().or(z.literal('')),
  businessName: z.string().max(150).optional().or(z.literal('')),
  email: z.string().email().optional().or(z.literal('')),
  location: z.string().max(150).optional().or(z.literal('')),
  requiredService: z.string().max(150).optional().or(z.literal('')),
  source: z.string().default('Other'),
  priority: z.enum(['High', 'Medium', 'Low']).default('Medium'),
  description: z.string().max(2000).optional().or(z.literal('')),
  assignedManagerId: z.string().optional().or(z.literal('')),
  assignedTelecallerId: z.string().optional().or(z.literal('')),
});

function normalizePhone(phone: string): string {
  return phone.replace(/[^\d+]/g, '').trim();
}

router.get('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const companyId = req.user!.companyId!;
    const page = Math.max(1, parseInt(String(req.query.page || '1'), 10));
    const limit = Math.min(100, Math.max(1, parseInt(String(req.query.limit || '20'), 10)));
    const search = String(req.query.search || '').trim();
    const status = String(req.query.status || '').trim();
    const source = String(req.query.source || '').trim();
    const priority = String(req.query.priority || '').trim();
    const assignedTo = String(req.query.assignedTo || '').trim();
    const excludeDnc = req.query.excludeDnc === 'true';

    const filter: Record<string, unknown> = { companyId, isDeleted: false };

    if (req.user!.role === 'telecaller') {
      filter.assignedTelecallerId = req.user!.id;
    } else if (assignedTo === 'unassigned') {
      filter.assignedTelecallerId = { $exists: false };
    } else if (assignedTo && mongoose.isValidObjectId(assignedTo)) {
      filter.assignedTelecallerId = assignedTo;
    }

    if (status) filter.status = status;
    if (source) filter.source = source;
    if (priority) filter.priority = priority;
    if (excludeDnc) {
      filter.dnc = false;
      filter.status = filter.status || { $ne: 'Do Not Call' };
    }

    if (search) {
      const regex = new RegExp(search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      filter.$or = [
        { customerName: regex },
        { phone: regex },
        { businessName: regex },
        { location: regex },
        { requiredService: regex },
      ];
    }

    const [items, total] = await Promise.all([
      Lead.find(filter)
        .populate('assignedTelecallerId', 'name email')
        .populate('assignedManagerId', 'name email')
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      Lead.countDocuments(filter),
    ]);

    res.json({
      success: true,
      data: { items, total, page, limit, totalPages: Math.ceil(total / limit) },
    });
  } catch (err) {
    next(err);
  }
});

router.post('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const companyId = req.user!.companyId!;
    const data = createLeadSchema.parse(req.body);
    const phone = normalizePhone(data.phone);

    const duplicate = await Lead.findOne({ companyId, phone, isDeleted: false });
    if (duplicate) {
      throw new AppError(`Lead with phone ${phone} already exists`, 409, 'DUPLICATE_LEAD');
    }

    const assignedTelecallerId =
      req.user!.role === 'telecaller'
        ? req.user!.id
        : data.assignedTelecallerId || undefined;

    if (assignedTelecallerId) {
      const emp = await User.findOne({ _id: assignedTelecallerId, companyId, isActive: true });
      if (!emp) {
        throw new AppError('Cannot assign lead to an inactive or invalid employee', 400, 'INVALID_ASSIGNEE');
      }
    }

    const lead = await Lead.create({
      ...data,
      phone,
      companyId,
      assignedManagerId: data.assignedManagerId || undefined,
      assignedTelecallerId,
      assignedAt: assignedTelecallerId ? new Date() : undefined,
      status: assignedTelecallerId ? 'Not Called' : 'New Lead',
      createdBy: req.user!.id,
    });

    await Activity.create({
      companyId,
      userId: req.user!.id,
      leadId: lead._id,
      action: 'LEAD_CREATED',
      entityType: 'Lead',
      entityId: lead._id,
      description: `Lead created for ${lead.customerName} (${lead.phone})`,
    });

    if (assignedTelecallerId && assignedTelecallerId !== req.user!.id) {
      await sendNotification({
        companyId,
        userId: assignedTelecallerId,
        type: 'lead_assigned',
        title: 'New Lead Assigned',
        message: `${lead.customerName} (${lead.phone}) has been assigned to you.`,
        link: `/calling/${lead._id}`,
      });
    }

    res.status(201).json({ success: true, data: lead });
  } catch (err) {
    next(err);
  }
});

router.get('/export', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const companyId = req.user!.companyId!;
    const filter: Record<string, unknown> = { companyId, isDeleted: false };
    if (req.user!.role === 'telecaller') {
      filter.assignedTelecallerId = req.user!.id;
    }
    const leads = await Lead.find(filter)
      .populate('assignedTelecallerId', 'name')
      .sort({ createdAt: -1 })
      .limit(10000)
      .lean();

    const rows = leads.map((l) => ({
      'Customer Name': l.customerName,
      Phone: l.phone,
      'Alternate Phone': l.alternatePhone || '',
      'Business Name': l.businessName || '',
      Email: l.email || '',
      Location: l.location || '',
      'Required Service': l.requiredService || '',
      Source: l.source,
      Priority: l.priority,
      Status: l.status,
      'Assigned Telecaller': (l.assignedTelecallerId as { name?: string } | null)?.name || '',
      'Total Calls': l.totalCalls,
      'Created Date': new Date(l.createdAt).toISOString().split('T')[0],
    }));

    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.json_to_sheet(rows);
    XLSX.utils.book_append_sheet(wb, ws, 'Leads');
    const buf = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });

    res.setHeader('Content-Disposition', 'attachment; filename="callflow-leads.xlsx"');
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.send(buf);
  } catch (err) {
    next(err);
  }
});

router.post(
  '/import',
  requireRoles('company_admin', 'manager'),
  upload.single('file'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const companyId = req.user!.companyId!;
      if (!req.file) {
        throw new AppError('Please upload an Excel or CSV file', 400, 'FILE_REQUIRED');
      }

      const wb = XLSX.read(req.file.buffer, { type: 'buffer' });
      const sheet = wb.Sheets[wb.SheetNames[0]];
      const rawRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: '' });

      const mode = String(req.body.mode || 'preview'); // 'preview' | 'confirm'
      const existingPhones = new Set(
        (await Lead.find({ companyId, isDeleted: false }).select('phone').lean()).map((l) => l.phone)
      );

      const seenInFile = new Set<string>();
      const validRows: Record<string, unknown>[] = [];
      const invalidRows: { row: number; data: Record<string, unknown>; reason: string }[] = [];
      const duplicateRows: { row: number; data: Record<string, unknown>; reason: string }[] = [];

      rawRows.forEach((row, idx) => {
        const rowNum = idx + 2;
        const customerName = String(
          row['Customer Name'] || row['customerName'] || row['Name'] || row['name'] || ''
        ).trim();
        const rawPhone = String(
          row['Phone Number'] || row['Phone'] || row['phone'] || row['Mobile'] || ''
        ).trim();
        const phone = normalizePhone(rawPhone);

        if (!customerName || phone.length < 7) {
          invalidRows.push({
            row: rowNum,
            data: row,
            reason: !customerName ? 'Missing customer name' : 'Invalid phone number',
          });
          return;
        }

        if (existingPhones.has(phone) || seenInFile.has(phone)) {
          duplicateRows.push({
            row: rowNum,
            data: row,
            reason: existingPhones.has(phone) ? 'Duplicate phone in database' : 'Duplicate phone in file',
          });
          return;
        }

        seenInFile.add(phone);
        validRows.push({
          companyId,
          customerName,
          phone,
          alternatePhone: normalizePhone(String(row['Alternate Phone'] || row['alternatePhone'] || '')),
          businessName: String(row['Business Name'] || row['businessName'] || '').trim(),
          email: String(row['Email'] || row['email'] || '').trim().toLowerCase(),
          location: String(row['Location'] || row['location'] || '').trim(),
          requiredService: String(row['Required Service'] || row['requiredService'] || '').trim(),
          source: String(row['Lead Source'] || row['Source'] || row['source'] || 'Other').trim() || 'Other',
          priority: ['High', 'Medium', 'Low'].includes(String(row['Priority'] || ''))
            ? String(row['Priority'])
            : 'Medium',
          description: String(row['Description'] || row['description'] || '').trim(),
          status: 'New Lead',
          createdBy: req.user!.id,
        });
      });

      if (mode === 'preview') {
        res.json({
          success: true,
          data: {
            totalRows: rawRows.length,
            validCount: validRows.length,
            invalidCount: invalidRows.length,
            duplicateCount: duplicateRows.length,
            preview: validRows.slice(0, 20),
            invalidRows: invalidRows.slice(0, 50),
            duplicateRows: duplicateRows.slice(0, 50),
          },
        });
        return;
      }

      let importedCount = 0;
      if (validRows.length > 0) {
        const inserted = await Lead.insertMany(validRows, { ordered: false });
        importedCount = inserted.length;
      }

      await Activity.create({
        companyId,
        userId: req.user!.id,
        action: 'LEADS_IMPORTED',
        entityType: 'Lead',
        description: `Imported ${importedCount} leads (${invalidRows.length} invalid, ${duplicateRows.length} duplicates skipped)`,
      });

      res.json({
        success: true,
        data: {
          importedCount,
          invalidCount: invalidRows.length,
          duplicateCount: duplicateRows.length,
          invalidRows,
          duplicateRows,
        },
      });
    } catch (err) {
      next(err);
    }
  }
);

const assignSchema = z.object({
  leadIds: z.array(z.string()).min(1),
  telecallerIds: z.array(z.string()).min(1),
  strategy: z.enum(['manual', 'bulk', 'round_robin', 'equal_distribution']).default('manual'),
  reason: z.string().optional(),
});

router.post(
  '/assign',
  requireRoles('company_admin', 'manager'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const companyId = req.user!.companyId!;
      const { leadIds, telecallerIds, strategy, reason } = assignSchema.parse(req.body);

      const activeTelecallers = await User.find({
        _id: { $in: telecallerIds },
        companyId,
        isActive: true,
        isDeleted: false,
      }).lean();

      if (activeTelecallers.length === 0) {
        throw new AppError('No active telecallers selected for assignment', 400, 'NO_ACTIVE_EMPLOYEES');
      }

      const leads = await Lead.find({ _id: { $in: leadIds }, companyId, isDeleted: false });
      const notifiedCounts = new Map<string, number>();

      for (let i = 0; i < leads.length; i++) {
        const lead = leads[i];
        const target = activeTelecallers[i % activeTelecallers.length];
        const prevTelecallerId = lead.assignedTelecallerId;

        lead.assignedTelecallerId = target._id;
        lead.assignedAt = new Date();
        if (lead.status === 'New Lead') lead.status = 'Not Called';
        await lead.save();

        await LeadAssignment.create({
          companyId,
          leadId: lead._id,
          fromTelecallerId: prevTelecallerId,
          toTelecallerId: target._id,
          assignedBy: req.user!.id,
          strategy: prevTelecallerId ? 'reassignment' : strategy,
          reason,
        });

        const key = target._id.toString();
        notifiedCounts.set(key, (notifiedCounts.get(key) || 0) + 1);
      }

      for (const [userId, count] of notifiedCounts.entries()) {
        await sendNotification({
          companyId,
          userId,
          type: 'lead_assigned',
          title: 'Leads Assigned',
          message: `${count} lead(s) have been assigned to you.`,
          link: '/my-leads',
        });
      }

      res.json({
        success: true,
        message: `Successfully assigned ${leads.length} lead(s)`,
        data: { assignedCount: leads.length },
      });
    } catch (err) {
      next(err);
    }
  }
);

router.post(
  '/reassign',
  requireRoles('company_admin', 'manager'),
  async (req: Request, res: Response, next: NextFunction) => {
    req.body.strategy = 'manual';
    const companyId = req.user!.companyId!;
    try {
      const schema = z.object({
        leadIds: z.array(z.string()).min(1),
        toTelecallerId: z.string(),
        reason: z.string().optional(),
      });
      const { leadIds, toTelecallerId, reason } = schema.parse(req.body);
      const target = await User.findOne({ _id: toTelecallerId, companyId, isActive: true, isDeleted: false });
      if (!target) {
        throw new AppError('Target telecaller is inactive or not found', 400, 'INVALID_ASSIGNEE');
      }

      const leads = await Lead.find({ _id: { $in: leadIds }, companyId, isDeleted: false });
      for (const lead of leads) {
        const fromId = lead.assignedTelecallerId;
        lead.assignedTelecallerId = target._id;
        lead.assignedAt = new Date();
        await lead.save();

        await LeadAssignment.create({
          companyId,
          leadId: lead._id,
          fromTelecallerId: fromId,
          toTelecallerId: target._id,
          assignedBy: req.user!.id,
          strategy: 'reassignment',
          reason,
        });
      }

      await sendNotification({
        companyId,
        userId: target._id.toString(),
        type: 'lead_reassigned',
        title: 'Leads Reassigned to You',
        message: `${leads.length} lead(s) were reassigned to you.`,
        link: '/my-leads',
      });

      res.json({ success: true, data: { reassignedCount: leads.length } });
    } catch (err) {
      next(err);
    }
  }
);

router.get('/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const companyId = req.user!.companyId!;
    const filter: Record<string, unknown> = { _id: req.params.id, companyId, isDeleted: false };
    if (req.user!.role === 'telecaller') {
      filter.assignedTelecallerId = req.user!.id;
    }

    const lead = await Lead.findOne(filter)
      .populate('assignedTelecallerId', 'name email phone')
      .populate('assignedManagerId', 'name email')
      .lean();

    if (!lead) {
      throw new AppError('Lead not found', 404, 'LEAD_NOT_FOUND');
    }

    const activities = await Activity.find({ companyId, leadId: lead._id })
      .populate('userId', 'name role')
      .sort({ createdAt: -1 })
      .limit(50)
      .lean();

    res.json({ success: true, data: { lead, activities } });
  } catch (err) {
    next(err);
  }
});

router.put('/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const companyId = req.user!.companyId!;
    const filter: Record<string, unknown> = { _id: req.params.id, companyId, isDeleted: false };
    if (req.user!.role === 'telecaller') {
      filter.assignedTelecallerId = req.user!.id;
    }

    const lead = await Lead.findOne(filter);
    if (!lead) {
      throw new AppError('Lead not found', 404, 'LEAD_NOT_FOUND');
    }

    const oldStatus = lead.status;
    const allowedFields = [
      'customerName',
      'alternatePhone',
      'businessName',
      'email',
      'location',
      'requiredService',
      'source',
      'priority',
      'description',
      'status',
      'lostReason',
      'conversionValue',
    ] as const;

    for (const field of allowedFields) {
      if (req.body[field] !== undefined) {
        (lead as unknown as Record<string, unknown>)[field] = req.body[field];
      }
    }

    if (lead.status === 'Lost' && !lead.lostReason) {
      throw new AppError('Lost reason is required when marking a lead as Lost', 400, 'LOST_REASON_REQUIRED');
    }
    if (lead.status === 'Do Not Call') {
      lead.dnc = true;
    }
    if (lead.status === 'Converted' && !lead.convertedAt) {
      lead.convertedAt = new Date();
    }

    await lead.save();

    if (oldStatus !== lead.status) {
      await Activity.create({
        companyId,
        userId: req.user!.id,
        leadId: lead._id,
        action: 'STATUS_CHANGED',
        entityType: 'Lead',
        entityId: lead._id,
        oldValue: { status: oldStatus },
        newValue: { status: lead.status },
        description: `Lead status changed from ${oldStatus} to ${lead.status}`,
      });
    }

    res.json({ success: true, data: lead });
  } catch (err) {
    next(err);
  }
});

router.delete(
  '/:id',
  requireRoles('company_admin', 'manager'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const companyId = req.user!.companyId!;
      const lead = await Lead.findOneAndUpdate(
        { _id: req.params.id, companyId, isDeleted: false },
        { isDeleted: true },
        { new: true }
      );
      if (!lead) {
        throw new AppError('Lead not found', 404, 'LEAD_NOT_FOUND');
      }
      res.json({ success: true, message: 'Lead deleted successfully' });
    } catch (err) {
      next(err);
    }
  }
);

export default router;
