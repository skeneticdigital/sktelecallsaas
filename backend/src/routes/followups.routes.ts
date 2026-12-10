import { Router, Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { FollowUp, Lead } from '../models';
import { authenticate, requireTenant } from '../middleware/auth';
import { AppError } from '../utils/errors';

const router = Router();
router.use(authenticate, requireTenant);

router.get('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const companyId = req.user!.companyId!;
    const view = String(req.query.view || 'all'); // today | upcoming | overdue | completed | all
    const page = Math.max(1, parseInt(String(req.query.page || '1'), 10));
    const limit = Math.min(100, Math.max(1, parseInt(String(req.query.limit || '25'), 10)));

    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const endOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);

    const baseFilter: Record<string, unknown> = { companyId };
    if (req.user!.role === 'telecaller') {
      baseFilter.telecallerId = req.user!.id;
    } else if (req.query.employeeId) {
      baseFilter.telecallerId = req.query.employeeId;
    }

    const filter: Record<string, unknown> = { ...baseFilter };
    if (view === 'today') {
      filter.status = 'pending';
      filter.scheduledAt = { $gte: startOfToday, $lt: endOfToday };
    } else if (view === 'upcoming') {
      filter.status = 'pending';
      filter.scheduledAt = { $gte: endOfToday };
    } else if (view === 'overdue') {
      filter.status = 'pending';
      filter.scheduledAt = { $lt: now };
    } else if (view === 'completed') {
      filter.status = 'completed';
    }

    const [items, total, todayCount, overdueCount, upcomingCount, completedCount] = await Promise.all([
      FollowUp.find(filter)
        .populate('telecallerId', 'name email')
        .populate('leadId', 'customerName businessName requiredService status priority')
        .sort({ scheduledAt: view === 'completed' ? -1 : 1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      FollowUp.countDocuments(filter),
      FollowUp.countDocuments({
        ...baseFilter,
        status: 'pending',
        scheduledAt: { $gte: startOfToday, $lt: endOfToday },
      }),
      FollowUp.countDocuments({ ...baseFilter, status: 'pending', scheduledAt: { $lt: now } }),
      FollowUp.countDocuments({ ...baseFilter, status: 'pending', scheduledAt: { $gte: endOfToday } }),
      FollowUp.countDocuments({ ...baseFilter, status: 'completed' }),
    ]);

    res.json({
      success: true,
      data: {
        items,
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
        counts: { today: todayCount, overdue: overdueCount, upcoming: upcomingCount, completed: completedCount },
      },
    });
  } catch (err) {
    next(err);
  }
});

const createFollowUpSchema = z.object({
  leadId: z.string(),
  scheduledAt: z.string(),
  reason: z.string().min(1),
  previousNotes: z.string().optional(),
});

router.post('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const companyId = req.user!.companyId!;
    const data = createFollowUpSchema.parse(req.body);
    const lead = await Lead.findOne({ _id: data.leadId, companyId, isDeleted: false });
    if (!lead) throw new AppError('Lead not found', 404, 'LEAD_NOT_FOUND');

    const scheduledDate = new Date(data.scheduledAt);
    const followUp = await FollowUp.create({
      companyId,
      leadId: lead._id,
      telecallerId: lead.assignedTelecallerId || req.user!.id,
      customerName: lead.customerName,
      phone: lead.phone,
      scheduledAt: scheduledDate,
      reason: data.reason,
      previousNotes: data.previousNotes,
      status: 'pending',
    });

    lead.nextFollowUpAt = scheduledDate;
    if (lead.status === 'New Lead' || lead.status === 'Not Called') {
      lead.status = 'Follow-up';
    }
    await lead.save();

    res.status(201).json({ success: true, data: followUp });
  } catch (err) {
    next(err);
  }
});

router.put('/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const companyId = req.user!.companyId!;
    const filter: Record<string, unknown> = { _id: req.params.id, companyId };
    if (req.user!.role === 'telecaller') filter.telecallerId = req.user!.id;

    const followUp = await FollowUp.findOne(filter);
    if (!followUp) throw new AppError('Follow-up not found', 404, 'FOLLOWUP_NOT_FOUND');

    const schema = z.object({
      status: z.enum(['pending', 'completed', 'rescheduled', 'cancelled']).optional(),
      scheduledAt: z.string().optional(),
      reason: z.string().optional(),
    });
    const updates = schema.parse(req.body);

    if (updates.status) {
      followUp.status = updates.status;
      if (updates.status === 'completed') followUp.completedAt = new Date();
    }
    if (updates.scheduledAt) {
      followUp.scheduledAt = new Date(updates.scheduledAt);
      followUp.status = 'pending';
      await Lead.findByIdAndUpdate(followUp.leadId, { nextFollowUpAt: followUp.scheduledAt });
    }
    if (updates.reason) followUp.reason = updates.reason;

    await followUp.save();
    res.json({ success: true, data: followUp });
  } catch (err) {
    next(err);
  }
});

router.delete('/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const companyId = req.user!.companyId!;
    const filter: Record<string, unknown> = { _id: req.params.id, companyId };
    if (req.user!.role === 'telecaller') filter.telecallerId = req.user!.id;
    const deleted = await FollowUp.findOneAndDelete(filter);
    if (!deleted) throw new AppError('Follow-up not found', 404, 'FOLLOWUP_NOT_FOUND');
    res.json({ success: true, message: 'Follow-up deleted' });
  } catch (err) {
    next(err);
  }
});

export default router;
