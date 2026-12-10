import { Router, Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import {
  Attendance,
  CallingScript,
  CompanySettings,
  Incentive,
  Integration,
  LeaveRequest,
  Notification,
  Target,
} from '../models';
import { authenticate, requireRoles, requireTenant } from '../middleware/auth';
import { AppError } from '../utils/errors';

const router = Router();
router.use(authenticate, requireTenant);

// ================= CALLING SCRIPTS =================
router.get('/scripts', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const companyId = req.user!.companyId!;
    const category = String(req.query.category || '');
    const filter: Record<string, unknown> = { companyId, isActive: true };
    if (category) filter.category = category;
    const scripts = await CallingScript.find(filter).populate('createdBy', 'name').sort({ createdAt: -1 }).lean();
    res.json({ success: true, data: scripts });
  } catch (err) {
    next(err);
  }
});

router.post(
  '/scripts',
  requireRoles('company_admin', 'manager'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const schema = z.object({
        title: z.string().min(2),
        category: z.enum([
          'First Contact',
          'Follow-up',
          'Interested Customer',
          'Not Interested Customer',
          'Appointment Confirmation',
          'Sales Closing',
        ]),
        content: z.string().min(5),
      });
      const data = schema.parse(req.body);
      const script = await CallingScript.create({
        ...data,
        companyId: req.user!.companyId!,
        createdBy: req.user!.id,
      });
      res.status(201).json({ success: true, data: script });
    } catch (err) {
      next(err);
    }
  }
);

router.delete(
  '/scripts/:id',
  requireRoles('company_admin', 'manager'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      await CallingScript.findOneAndUpdate(
        { _id: req.params.id, companyId: req.user!.companyId! },
        { isActive: false }
      );
      res.json({ success: true, message: 'Script deleted' });
    } catch (err) {
      next(err);
    }
  }
);

// ================= TARGETS & INCENTIVES =================
router.get('/targets', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const companyId = req.user!.companyId!;
    const filter: Record<string, unknown> = { companyId };
    if (req.user!.role === 'telecaller') filter.employeeId = req.user!.id;
    const targets = await Target.find(filter)
      .populate('employeeId', 'name email role')
      .sort({ updatedAt: -1 })
      .lean();
    res.json({ success: true, data: targets });
  } catch (err) {
    next(err);
  }
});

router.post(
  '/targets',
  requireRoles('company_admin', 'manager'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const schema = z.object({
        employeeId: z.string(),
        dailyCallTarget: z.number().min(0),
        weeklyCallTarget: z.number().min(0),
        monthlyCallTarget: z.number().min(0),
        conversionTarget: z.number().min(0),
        revenueTarget: z.number().min(0),
      });
      const data = schema.parse(req.body);
      const target = await Target.findOneAndUpdate(
        { companyId: req.user!.companyId!, employeeId: data.employeeId },
        { ...data, companyId: req.user!.companyId!, createdBy: req.user!.id },
        { upsert: true, new: true }
      );
      res.status(201).json({ success: true, data: target });
    } catch (err) {
      next(err);
    }
  }
);

router.get('/incentives', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const companyId = req.user!.companyId!;
    const filter: Record<string, unknown> = { companyId };
    if (req.user!.role === 'telecaller') filter.employeeId = req.user!.id;
    const incentives = await Incentive.find(filter)
      .populate('employeeId', 'name email')
      .sort({ month: -1 })
      .lean();
    res.json({ success: true, data: incentives });
  } catch (err) {
    next(err);
  }
});

router.post(
  '/incentives',
  requireRoles('company_admin'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const schema = z.object({
        employeeId: z.string(),
        month: z.string().regex(/^\d{4}-\d{2}$/),
        ruleType: z.enum(['fixed_per_conversion', 'revenue_percentage', 'target_bonus']),
        rate: z.number().min(0),
        estimatedAmount: z.number().min(0),
        approvedAmount: z.number().min(0).optional(),
        paidAmount: z.number().min(0).optional(),
        status: z.enum(['estimated', 'approved', 'paid']).default('estimated'),
        notes: z.string().optional(),
      });
      const data = schema.parse(req.body);
      const inc = await Incentive.findOneAndUpdate(
        { companyId: req.user!.companyId!, employeeId: data.employeeId, month: data.month },
        { ...data, companyId: req.user!.companyId!, approvedBy: req.user!.id },
        { upsert: true, new: true }
      );
      res.status(201).json({ success: true, data: inc });
    } catch (err) {
      next(err);
    }
  }
);

// ================= ATTENDANCE & LEAVES =================
router.get('/attendance', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const companyId = req.user!.companyId!;
    const filter: Record<string, unknown> = { companyId };
    if (req.user!.role === 'telecaller') filter.employeeId = req.user!.id;
    const records = await Attendance.find(filter)
      .populate('employeeId', 'name email role')
      .sort({ date: -1 })
      .limit(100)
      .lean();
    res.json({ success: true, data: records });
  } catch (err) {
    next(err);
  }
});

router.post('/attendance/check-in', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const companyId = req.user!.companyId!;
    const today = new Date().toISOString().split('T')[0];
    const existing = await Attendance.findOne({ companyId, employeeId: req.user!.id, date: today });
    if (existing?.checkIn) {
      throw new AppError('You have already checked in today', 400, 'ALREADY_CHECKED_IN');
    }

    const settings = await CompanySettings.findOne({ companyId }).lean();
    const now = new Date();
    let lateArrival = false;
    if (settings?.workStartTime) {
      const [h, m] = settings.workStartTime.split(':').map(Number);
      const threshold = new Date(now);
      threshold.setHours(h, m + (settings.lateThresholdMinutes || 15), 0, 0);
      lateArrival = now > threshold;
    }

    const record = await Attendance.findOneAndUpdate(
      { companyId, employeeId: req.user!.id, date: today },
      {
        companyId,
        employeeId: req.user!.id,
        date: today,
        checkIn: now,
        lateArrival,
        status: 'present',
        location: req.body?.location,
      },
      { upsert: true, new: true }
    );
    res.json({ success: true, data: record });
  } catch (err) {
    next(err);
  }
});

router.post('/attendance/check-out', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const companyId = req.user!.companyId!;
    const today = new Date().toISOString().split('T')[0];
    const record = await Attendance.findOne({ companyId, employeeId: req.user!.id, date: today });
    if (!record || !record.checkIn) {
      throw new AppError('Please check in first', 400, 'NOT_CHECKED_IN');
    }
    const now = new Date();
    record.checkOut = now;
    record.workingMinutes = Math.max(0, Math.round((now.getTime() - record.checkIn.getTime()) / 60000));
    await record.save();
    res.json({ success: true, data: record });
  } catch (err) {
    next(err);
  }
});

router.get('/leaves', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const companyId = req.user!.companyId!;
    const filter: Record<string, unknown> = { companyId };
    if (req.user!.role === 'telecaller') filter.employeeId = req.user!.id;
    const leaves = await LeaveRequest.find(filter)
      .populate('employeeId', 'name email')
      .sort({ createdAt: -1 })
      .lean();
    res.json({ success: true, data: leaves });
  } catch (err) {
    next(err);
  }
});

router.post('/leaves', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const schema = z.object({
      fromDate: z.string(),
      toDate: z.string(),
      leaveType: z.enum(['casual', 'sick', 'earned', 'unpaid']).default('casual'),
      reason: z.string().min(3),
    });
    const data = schema.parse(req.body);
    const leave = await LeaveRequest.create({
      ...data,
      fromDate: new Date(data.fromDate),
      toDate: new Date(data.toDate),
      companyId: req.user!.companyId!,
      employeeId: req.user!.id,
    });
    res.status(201).json({ success: true, data: leave });
  } catch (err) {
    next(err);
  }
});

router.put(
  '/leaves/:id',
  requireRoles('company_admin', 'manager'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const status = z.enum(['approved', 'rejected']).parse(req.body?.status);
      const leave = await LeaveRequest.findOneAndUpdate(
        { _id: req.params.id, companyId: req.user!.companyId! },
        { status, reviewedBy: req.user!.id, reviewedAt: new Date(), reviewNotes: req.body?.reviewNotes },
        { new: true }
      );
      if (!leave) throw new AppError('Leave request not found', 404, 'NOT_FOUND');
      res.json({ success: true, data: leave });
    } catch (err) {
      next(err);
    }
  }
);

// ================= NOTIFICATIONS =================
router.get('/notifications', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const items = await Notification.find({ userId: req.user!.id }).sort({ createdAt: -1 }).limit(50).lean();
    const unreadCount = items.filter((n) => !n.isRead).length;
    res.json({ success: true, data: { items, unreadCount } });
  } catch (err) {
    next(err);
  }
});

router.put('/notifications/read-all', async (req: Request, res: Response, next: NextFunction) => {
  try {
    await Notification.updateMany({ userId: req.user!.id, isRead: false }, { isRead: true, readAt: new Date() });
    res.json({ success: true });
  } catch (err) {
    next(err);
  }
});

// ================= SETTINGS & INTEGRATIONS =================
router.get('/settings', requireRoles('company_admin'), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const companyId = req.user!.companyId!;
    const [settings, integrations] = await Promise.all([
      CompanySettings.findOneAndUpdate({ companyId }, {}, { upsert: true, new: true }).lean(),
      Integration.find({ companyId }).lean(),
    ]);
    res.json({ success: true, data: { settings, integrations } });
  } catch (err) {
    next(err);
  }
});

router.put('/settings', requireRoles('company_admin'), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const companyId = req.user!.companyId!;
    const settings = await CompanySettings.findOneAndUpdate({ companyId }, req.body, {
      upsert: true,
      new: true,
    });
    res.json({ success: true, data: settings });
  } catch (err) {
    next(err);
  }
});

router.put(
  '/integrations/:channel',
  requireRoles('company_admin'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const channel = z.enum(['telephony', 'whatsapp', 'email']).parse(req.params.channel);
      const integration = await Integration.findOneAndUpdate(
        { companyId: req.user!.companyId!, channel },
        {
          companyId: req.user!.companyId!,
          channel,
          provider: String(req.body.provider || 'custom'),
          isEnabled: Boolean(req.body.isEnabled),
          config: req.body.config || {},
        },
        { upsert: true, new: true }
      );
      res.json({ success: true, data: integration });
    } catch (err) {
      next(err);
    }
  }
);

export default router;
