import { Router, Request, Response, NextFunction } from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import mongoose from 'mongoose';
import { CallLog, Company, Employee, FollowUp, Lead, Target, Team, User } from '../models';
import { authenticate, requireRoles, requireTenant } from '../middleware/auth';
import { AppError } from '../utils/errors';

const router = Router();
router.use(authenticate, requireTenant);

router.get('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const companyId = req.user!.companyId!;
    const role = String(req.query.role || '');
    const activeOnly = req.query.activeOnly === 'true';

    const userFilter: Record<string, unknown> = { companyId, isDeleted: false };
    if (role) userFilter.role = role;
    if (activeOnly) userFilter.isActive = true;

    const users = await User.find(userFilter).sort({ createdAt: -1 }).lean();
    const employees = await Employee.find({ companyId })
      .populate('managerId', 'name email')
      .populate('teamId', 'name')
      .lean();
    const empByUser = new Map(employees.map((e) => [e.userId.toString(), e]));

    const items = users.map((u) => {
      const emp = empByUser.get(u._id.toString());
      return {
        id: u._id,
        name: u.name,
        email: u.email,
        phone: u.phone,
        role: u.role,
        isActive: u.isActive,
        profileImage: u.profileImage,
        lastLoginAt: u.lastLoginAt,
        employeeCode: emp?.employeeCode || '',
        department: emp?.department || 'Telecalling',
        designation: emp?.designation || '',
        joiningDate: emp?.joiningDate || u.createdAt,
        manager: emp?.managerId || null,
        team: emp?.teamId || null,
        status: emp?.status || (u.isActive ? 'active' : 'inactive'),
      };
    });

    res.json({ success: true, data: items });
  } catch (err) {
    next(err);
  }
});

const createEmployeeSchema = z.object({
  name: z.string().min(2).max(100),
  email: z.string().email(),
  phone: z.string().optional(),
  password: z.string().min(8),
  role: z.enum(['company_admin', 'manager', 'telecaller']),
  employeeCode: z.string().optional(),
  department: z.string().default('Telecalling'),
  designation: z.string().optional(),
  managerId: z.string().optional().or(z.literal('')),
  teamId: z.string().optional().or(z.literal('')),
  dailyCallTarget: z.number().min(0).optional(),
});

router.post(
  '/',
  requireRoles('company_admin'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const companyId = req.user!.companyId!;
      const data = createEmployeeSchema.parse(req.body);

      const company = await Company.findById(companyId).lean();
      const currentCount = await User.countDocuments({ companyId, isDeleted: false });
      if (company && currentCount >= company.maxEmployees) {
        throw new AppError(
          `Employee limit (${company.maxEmployees}) reached for your subscription plan. Please upgrade.`,
          403,
          'EMPLOYEE_LIMIT_REACHED'
        );
      }

      const existing = await User.findOne({ email: data.email.toLowerCase() });
      if (existing) throw new AppError('Email already registered', 409, 'EMAIL_EXISTS');

      const passwordHash = await bcrypt.hash(data.password, 12);
      const user = await User.create({
        companyId,
        name: data.name,
        email: data.email.toLowerCase(),
        phone: data.phone,
        passwordHash,
        role: data.role,
        isActive: true,
      });

      const code = data.employeeCode || `EMP-${String(currentCount + 1).padStart(3, '0')}`;
      const employee = await Employee.create({
        companyId,
        userId: user._id,
        employeeCode: code,
        department: data.department,
        designation: data.designation,
        managerId: data.managerId || undefined,
        teamId: data.teamId || undefined,
        status: 'active',
      });

      if (data.dailyCallTarget !== undefined) {
        await Target.create({
          companyId,
          employeeId: user._id,
          dailyCallTarget: data.dailyCallTarget,
          weeklyCallTarget: data.dailyCallTarget * 5,
          monthlyCallTarget: data.dailyCallTarget * 22,
          createdBy: req.user!.id,
        });
      }

      res.status(201).json({ success: true, data: { user, employee } });
    } catch (err) {
      next(err);
    }
  }
);

router.put(
  '/:id',
  requireRoles('company_admin'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const companyId = req.user!.companyId!;
      const user = await User.findOne({ _id: req.params.id, companyId, isDeleted: false });
      if (!user) throw new AppError('Employee not found', 404, 'EMPLOYEE_NOT_FOUND');

      const { name, phone, role, isActive, department, designation, managerId, teamId, newPassword } =
        req.body;
      if (name) user.name = name;
      if (phone !== undefined) user.phone = phone;
      if (role && ['company_admin', 'manager', 'telecaller'].includes(role)) user.role = role;
      if (typeof isActive === 'boolean') user.isActive = isActive;
      if (newPassword && String(newPassword).length >= 8) {
        user.passwordHash = await bcrypt.hash(String(newPassword), 12);
        user.refreshTokens = [];
      }
      await user.save();

      await Employee.findOneAndUpdate(
        { companyId, userId: user._id },
        {
          ...(department ? { department } : {}),
          ...(designation !== undefined ? { designation } : {}),
          ...(managerId !== undefined ? { managerId: managerId || null } : {}),
          ...(teamId !== undefined ? { teamId: teamId || null } : {}),
          ...(typeof isActive === 'boolean' ? { status: isActive ? 'active' : 'inactive' } : {}),
        },
        { upsert: true }
      );

      res.json({ success: true, data: user });
    } catch (err) {
      next(err);
    }
  }
);

router.delete(
  '/:id',
  requireRoles('company_admin'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const companyId = req.user!.companyId!;
      if (req.params.id === req.user!.id) {
        throw new AppError('You cannot deactivate your own admin account', 400, 'SELF_DELETE');
      }
      const user = await User.findOneAndUpdate(
        { _id: req.params.id, companyId },
        { isActive: false, isDeleted: true },
        { new: true }
      );
      if (!user) throw new AppError('Employee not found', 404, 'EMPLOYEE_NOT_FOUND');
      await Employee.findOneAndUpdate({ companyId, userId: user._id }, { status: 'inactive' });
      res.json({ success: true, message: 'Employee deactivated' });
    } catch (err) {
      next(err);
    }
  }
);

router.get(
  '/performance',
  requireRoles('company_admin', 'manager'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const companyId = new mongoose.Types.ObjectId(req.user!.companyId!);
      const now = new Date();
      const from = req.query.from
        ? new Date(String(req.query.from))
        : new Date(now.getFullYear(), now.getMonth(), 1);
      const to = req.query.to ? new Date(String(req.query.to)) : now;

      const telecallers = await User.find({
        companyId,
        role: { $in: ['telecaller', 'manager'] },
        isDeleted: false,
      })
        .select('name email role isActive')
        .lean();

      const results = await Promise.all(
        telecallers.map(async (u) => {
          const [assignedLeads, callsAttempted, interested, conversions, lost, followUpsCompleted, target] =
            await Promise.all([
              Lead.countDocuments({ companyId, assignedTelecallerId: u._id, isDeleted: false }),
              CallLog.countDocuments({ companyId, telecallerId: u._id, callDate: { $gte: from, $lte: to } }),
              Lead.countDocuments({ companyId, assignedTelecallerId: u._id, status: 'Interested', isDeleted: false }),
              Lead.countDocuments({
                companyId,
                assignedTelecallerId: u._id,
                status: 'Converted',
                isDeleted: false,
              }),
              Lead.countDocuments({ companyId, assignedTelecallerId: u._id, status: 'Lost', isDeleted: false }),
              FollowUp.countDocuments({
                companyId,
                telecallerId: u._id,
                status: 'completed',
                completedAt: { $gte: from, $lte: to },
              }),
              Target.findOne({ companyId, employeeId: u._id }).sort({ effectiveFrom: -1 }).lean(),
            ]);

          // Conversion rate explicitly defined as conversions / assignedLeads * 100
          const conversionPct =
            assignedLeads > 0 ? Number(((conversions / assignedLeads) * 100).toFixed(2)) : 0;

          return {
            employeeId: u._id,
            name: u.name,
            email: u.email,
            role: u.role,
            isActive: u.isActive,
            assignedLeads,
            callsAttempted,
            interested,
            followUpsCompleted,
            conversions,
            lost,
            conversionPct,
            dailyTarget: target?.dailyCallTarget ?? 60,
            monthlyTarget: target?.monthlyCallTarget ?? 1200,
          };
        })
      );

      res.json({ success: true, data: results });
    } catch (err) {
      next(err);
    }
  }
);

router.get('/teams', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const teams = await Team.find({ companyId: req.user!.companyId! })
      .populate('managerId', 'name email')
      .lean();
    res.json({ success: true, data: teams });
  } catch (err) {
    next(err);
  }
});

router.post('/teams', requireRoles('company_admin'), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const schema = z.object({
      name: z.string().min(2),
      managerId: z.string().optional(),
      description: z.string().optional(),
    });
    const data = schema.parse(req.body);
    const team = await Team.create({ ...data, companyId: req.user!.companyId! });
    res.status(201).json({ success: true, data: team });
  } catch (err) {
    next(err);
  }
});

export default router;
