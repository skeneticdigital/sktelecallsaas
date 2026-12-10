import { Router, Request, Response, NextFunction } from 'express';
import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import { z } from 'zod';
import {
  Activity,
  Company,
  CompanySettings,
  Employee,
  Lead,
  Payment,
  PlatformSettings,
  Subscription,
  SubscriptionPlan,
  User,
} from '../models';
import { authenticate, requireRoles } from '../middleware/auth';
import { AppError } from '../utils/errors';

const router = Router();
router.use(authenticate, requireRoles('super_admin'));

router.get('/dashboard', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const [
      totalCompanies,
      activeCompanies,
      trialCompanies,
      expiredSubscriptions,
      suspendedCompanies,
      totalEmployees,
      totalLeads,
      activeSubs,
      recentLogs,
    ] = await Promise.all([
      Company.countDocuments({ isDeleted: false }),
      Company.countDocuments({ status: 'active', isDeleted: false }),
      Company.countDocuments({ status: 'trial', isDeleted: false }),
      Company.countDocuments({ status: 'expired', isDeleted: false }),
      Company.countDocuments({ status: 'suspended', isDeleted: false }),
      User.countDocuments({ role: { $ne: 'super_admin' }, isDeleted: false }),
      Lead.countDocuments({ isDeleted: false }),
      Subscription.find({ status: 'active' }).lean(),
      Activity.find().populate('userId', 'name role').sort({ createdAt: -1 }).limit(20).lean(),
    ]);

    const mrr = activeSubs.reduce((sum, s) => {
      return sum + (s.billingCycle === 'yearly' ? s.amount / 12 : s.amount);
    }, 0);
    const arr = mrr * 12;

    res.json({
      success: true,
      data: {
        summary: {
          totalCompanies,
          activeCompanies,
          trialCompanies,
          expiredSubscriptions,
          suspendedCompanies,
          totalEmployees,
          totalLeads,
          mrr: Math.round(mrr),
          arr: Math.round(arr),
        },
        recentLogs,
      },
    });
  } catch (err) {
    next(err);
  }
});

router.get('/companies', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const companies = await Company.find({ isDeleted: false })
      .populate({ path: 'subscriptionId', populate: { path: 'planId', select: 'name monthlyPrice yearlyPrice' } })
      .sort({ createdAt: -1 })
      .lean();

    const enriched = await Promise.all(
      companies.map(async (c) => {
        const [employeeCount, leadCount] = await Promise.all([
          User.countDocuments({ companyId: c._id, isDeleted: false }),
          Lead.countDocuments({ companyId: c._id, isDeleted: false }),
        ]);
        return { ...c, employeeCount, leadCount };
      })
    );
    res.json({ success: true, data: enriched });
  } catch (err) {
    next(err);
  }
});

router.post('/companies', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const schema = z.object({
      name: z.string().min(2),
      email: z.string().email(),
      phone: z.string().optional(),
      industry: z.string().optional(),
      adminName: z.string().min(2),
      adminPassword: z.string().min(8),
      planId: z.string().optional(),
      status: z.enum(['active', 'trial']).default('trial'),
    });
    const data = schema.parse(req.body);

    const existing = await User.findOne({ email: data.email.toLowerCase() });
    if (existing) throw new AppError('Admin email already exists', 409, 'EMAIL_EXISTS');

    const plan = data.planId
      ? await SubscriptionPlan.findById(data.planId)
      : await SubscriptionPlan.findOne({ isActive: true }).sort({ monthlyPrice: 1 });

    const slug = `${data.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${crypto.randomBytes(2).toString('hex')}`;
    const trialEndsAt = new Date(Date.now() + (plan?.trialDays ?? 14) * 86400000);

    const company = await Company.create({
      name: data.name,
      slug,
      email: data.email.toLowerCase(),
      phone: data.phone,
      industry: data.industry,
      status: data.status,
      trialEndsAt,
      maxEmployees: plan?.maxEmployees ?? 10,
      maxLeads: plan?.maxLeads ?? 5000,
      features: plan?.features ?? ['leads', 'calling', 'followups'],
    });

    await CompanySettings.create({ companyId: company._id });

    if (plan) {
      const sub = await Subscription.create({
        companyId: company._id,
        planId: plan._id,
        status: data.status,
        startDate: new Date(),
        endDate: data.status === 'trial' ? trialEndsAt : new Date(Date.now() + 30 * 86400000),
        amount: data.status === 'active' ? plan.monthlyPrice : 0,
      });
      company.subscriptionId = sub._id;
      await company.save();
    }

    const passwordHash = await bcrypt.hash(data.adminPassword, 12);
    const admin = await User.create({
      companyId: company._id,
      name: data.adminName,
      email: data.email.toLowerCase(),
      phone: data.phone,
      passwordHash,
      role: 'company_admin',
    });

    await Employee.create({
      companyId: company._id,
      userId: admin._id,
      employeeCode: 'EMP-001',
      department: 'Management',
      designation: 'Company Admin',
    });

    res.status(201).json({ success: true, data: company });
  } catch (err) {
    next(err);
  }
});

router.put('/companies/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const allowed = ['name', 'phone', 'industry', 'status', 'maxEmployees', 'maxLeads', 'features'];
    const updates: Record<string, unknown> = {};
    for (const k of allowed) {
      if (req.body[k] !== undefined) updates[k] = req.body[k];
    }
    const company = await Company.findByIdAndUpdate(req.params.id, updates, { new: true });
    if (!company) throw new AppError('Company not found', 404, 'COMPANY_NOT_FOUND');
    res.json({ success: true, data: company });
  } catch (err) {
    next(err);
  }
});

router.get('/plans', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const plans = await SubscriptionPlan.find().sort({ monthlyPrice: 1 }).lean();
    res.json({ success: true, data: plans });
  } catch (err) {
    next(err);
  }
});

router.post('/plans', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const schema = z.object({
      name: z.string().min(2),
      description: z.string().optional(),
      monthlyPrice: z.number().min(0),
      yearlyPrice: z.number().min(0),
      trialDays: z.number().min(0).default(14),
      maxEmployees: z.number().min(1),
      maxLeads: z.number().min(100),
      features: z.array(z.string()).default([]),
    });
    const data = schema.parse(req.body);
    const slug = `${data.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${Date.now().toString(36)}`;
    const plan = await SubscriptionPlan.create({ ...data, slug });
    res.status(201).json({ success: true, data: plan });
  } catch (err) {
    next(err);
  }
});

router.put('/plans/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const plan = await SubscriptionPlan.findByIdAndUpdate(req.params.id, req.body, { new: true });
    if (!plan) throw new AppError('Plan not found', 404, 'PLAN_NOT_FOUND');
    res.json({ success: true, data: plan });
  } catch (err) {
    next(err);
  }
});

router.get('/subscriptions', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const [subscriptions, payments] = await Promise.all([
      Subscription.find()
        .populate('companyId', 'name email status')
        .populate('planId', 'name monthlyPrice yearlyPrice')
        .sort({ createdAt: -1 })
        .lean(),
      Payment.find()
        .populate('companyId', 'name email')
        .populate('planId', 'name')
        .sort({ createdAt: -1 })
        .limit(50)
        .lean(),
    ]);
    res.json({ success: true, data: { subscriptions, payments } });
  } catch (err) {
    next(err);
  }
});

router.get('/settings', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const settings = await PlatformSettings.findOneAndUpdate({}, {}, { upsert: true, new: true }).lean();
    res.json({ success: true, data: settings });
  } catch (err) {
    next(err);
  }
});

router.put('/settings', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const settings = await PlatformSettings.findOneAndUpdate({}, req.body, { upsert: true, new: true });
    res.json({ success: true, data: settings });
  } catch (err) {
    next(err);
  }
});

export default router;
