import { Router, Request, Response, NextFunction } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import crypto from 'crypto';
import { z } from 'zod';
import { env } from '../config/env';
import {
  Activity,
  Company,
  CompanySettings,
  Employee,
  PlatformSettings,
  Subscription,
  SubscriptionPlan,
  User,
} from '../models';
import { authenticate } from '../middleware/auth';
import { AppError } from '../utils/errors';

const router = Router();

function signAccessToken(payload: { userId: string; role: string; companyId?: string }): string {
  return jwt.sign(payload, env.jwtAccessSecret, {
    expiresIn: env.jwtAccessExpiresIn as jwt.SignOptions['expiresIn'],
  });
}

function signRefreshToken(payload: { userId: string; role: string; companyId?: string }): string {
  return jwt.sign(payload, env.jwtRefreshSecret, {
    expiresIn: env.jwtRefreshExpiresIn as jwt.SignOptions['expiresIn'],
  });
}

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(6),
});

router.post('/login', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { email, password } = loginSchema.parse(req.body);
    const normalizedEmail = email.trim().toLowerCase();
    const user = await User.findOne({ email: normalizedEmail, isDeleted: false }).select(
      '+passwordHash +refreshTokens'
    );
    if (!user || !user.isActive) {
      throw new AppError('Invalid email or password', 401, 'INVALID_CREDENTIALS');
    }

    const valid = await bcrypt.compare(password, user.passwordHash);
    if (!valid) {
      throw new AppError('Invalid email or password', 401, 'INVALID_CREDENTIALS');
    }

    let company = null;
    if (user.role !== 'super_admin' && user.companyId) {
      company = await Company.findById(user.companyId).lean();
      if (!company || company.status === 'suspended' || company.status === 'deleted') {
        throw new AppError('Your company account is suspended or inactive', 403, 'TENANT_SUSPENDED');
      }
    }

    const payload = {
      userId: user._id.toString(),
      role: user.role,
      companyId: user.companyId?.toString(),
    };
    const accessToken = signAccessToken(payload);
    const refreshToken = signRefreshToken(payload);

    user.refreshTokens = [...(user.refreshTokens || []).slice(-4), refreshToken];
    user.lastLoginAt = new Date();
    user.loginHistory = [
      ...(user.loginHistory || []).slice(-19),
      { ip: req.ip, userAgent: req.headers['user-agent'], loggedInAt: new Date() },
    ];
    await user.save();

    res.json({
      success: true,
      data: {
        accessToken,
        refreshToken,
        user: {
          id: user._id,
          name: user.name,
          email: user.email,
          phone: user.phone,
          role: user.role,
          companyId: user.companyId,
          companyName: company?.name || 'Skenetic Digital Platform',
          permissions: user.permissions,
          profileImage: user.profileImage,
        },
      },
    });
  } catch (err) {
    next(err);
  }
});

const registerCompanySchema = z.object({
  companyName: z.string().min(2).max(120),
  adminName: z.string().min(2).max(100),
  email: z.string().email(),
  phone: z.string().min(7).max(20),
  password: z.string().min(8),
  industry: z.string().optional(),
});

router.post('/register-company', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const data = registerCompanySchema.parse(req.body);
    const existing = await User.findOne({ email: data.email.toLowerCase() });
    if (existing) {
      throw new AppError('An account with this email already exists', 409, 'EMAIL_EXISTS');
    }

    const platform = (await PlatformSettings.findOne().lean()) || { defaultTrialDays: 14 };
    const defaultPlan = await SubscriptionPlan.findOne({ isActive: true }).sort({ monthlyPrice: 1 });
    const trialDays = defaultPlan?.trialDays ?? platform.defaultTrialDays ?? 14;
    const trialEndsAt = new Date(Date.now() + trialDays * 24 * 60 * 60 * 1000);

    const baseSlug = data.companyName
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '');
    const slug = `${baseSlug}-${crypto.randomBytes(2).toString('hex')}`;

    const company = await Company.create({
      name: data.companyName,
      slug,
      email: data.email.toLowerCase(),
      phone: data.phone,
      industry: data.industry,
      status: 'trial',
      trialEndsAt,
      maxEmployees: defaultPlan?.maxEmployees ?? 10,
      maxLeads: defaultPlan?.maxLeads ?? 5000,
      features: defaultPlan?.features ?? ['leads', 'calling', 'followups', 'basic_reports'],
    });

    await CompanySettings.create({ companyId: company._id });

    if (defaultPlan) {
      const sub = await Subscription.create({
        companyId: company._id,
        planId: defaultPlan._id,
        billingCycle: 'monthly',
        status: 'trial',
        startDate: new Date(),
        endDate: trialEndsAt,
        amount: 0,
      });
      company.subscriptionId = sub._id;
      await company.save();
    }

    const passwordHash = await bcrypt.hash(data.password, 12);
    const adminUser = await User.create({
      companyId: company._id,
      name: data.adminName,
      email: data.email.toLowerCase(),
      phone: data.phone,
      passwordHash,
      role: 'company_admin',
      isActive: true,
    });

    await Employee.create({
      companyId: company._id,
      userId: adminUser._id,
      employeeCode: 'EMP-001',
      department: 'Management',
      designation: 'Company Admin',
      status: 'active',
    });

    await Activity.create({
      companyId: company._id,
      userId: adminUser._id,
      action: 'COMPANY_REGISTERED',
      entityType: 'Company',
      entityId: company._id,
      description: `Company ${company.name} registered with ${trialDays}-day trial`,
    });

    const payload = {
      userId: adminUser._id.toString(),
      role: adminUser.role,
      companyId: company._id.toString(),
    };
    const accessToken = signAccessToken(payload);
    const refreshToken = signRefreshToken(payload);

    await User.findByIdAndUpdate(adminUser._id, { $push: { refreshTokens: refreshToken } });

    res.status(201).json({
      success: true,
      data: {
        accessToken,
        refreshToken,
        user: {
          id: adminUser._id,
          name: adminUser.name,
          email: adminUser.email,
          role: adminUser.role,
          companyId: company._id,
          companyName: company.name,
        },
      },
    });
  } catch (err) {
    next(err);
  }
});

router.post('/refresh', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const refreshToken = req.body?.refreshToken || req.cookies?.refreshToken;
    if (!refreshToken) {
      throw new AppError('Refresh token required', 401, 'REFRESH_REQUIRED');
    }

    const decoded = jwt.verify(refreshToken, env.jwtRefreshSecret) as {
      userId: string;
      role: string;
      companyId?: string;
    };

    const user = await User.findById(decoded.userId).select('+refreshTokens');
    if (!user || !user.isActive || !user.refreshTokens.includes(refreshToken)) {
      throw new AppError('Invalid refresh token', 401, 'INVALID_REFRESH');
    }

    // Rotate refresh token
    const payload = {
      userId: user._id.toString(),
      role: user.role,
      companyId: user.companyId?.toString(),
    };
    const newAccessToken = signAccessToken(payload);
    const newRefreshToken = signRefreshToken(payload);

    user.refreshTokens = [
      ...user.refreshTokens.filter((t) => t !== refreshToken).slice(-4),
      newRefreshToken,
    ];
    await user.save();

    res.json({
      success: true,
      data: { accessToken: newAccessToken, refreshToken: newRefreshToken },
    });
  } catch (err) {
    next(new AppError('Invalid or expired refresh token', 401, 'INVALID_REFRESH'));
  }
});

router.post('/logout', authenticate, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const refreshToken = req.body?.refreshToken;
    if (refreshToken && req.user) {
      await User.findByIdAndUpdate(req.user.id, { $pull: { refreshTokens: refreshToken } });
    }
    res.json({ success: true, message: 'Logged out successfully' });
  } catch (err) {
    next(err);
  }
});

router.post('/forgot-password', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const email = z.string().email().parse(req.body?.email);
    const user = await User.findOne({ email: email.toLowerCase(), isDeleted: false });
    if (user) {
      const token = crypto.randomBytes(24).toString('hex');
      user.resetPasswordToken = crypto.createHash('sha256').update(token).digest('hex');
      user.resetPasswordExpires = new Date(Date.now() + 60 * 60 * 1000);
      await user.save();
    }
    // Always return generic response to prevent account enumeration
    res.json({
      success: true,
      message: 'If an account exists for this email, a password reset link has been sent.',
    });
  } catch (err) {
    next(err);
  }
});

router.post('/reset-password', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const schema = z.object({ token: z.string().min(10), password: z.string().min(8) });
    const { token, password } = schema.parse(req.body);
    const hashed = crypto.createHash('sha256').update(token).digest('hex');

    const user = await User.findOne({
      resetPasswordToken: hashed,
      resetPasswordExpires: { $gt: new Date() },
    }).select('+resetPasswordToken +resetPasswordExpires');

    if (!user) {
      throw new AppError('Reset token is invalid or expired', 400, 'INVALID_RESET_TOKEN');
    }

    user.passwordHash = await bcrypt.hash(password, 12);
    user.resetPasswordToken = undefined;
    user.resetPasswordExpires = undefined;
    user.refreshTokens = [];
    await user.save();

    res.json({ success: true, message: 'Password reset successful. Please log in.' });
  } catch (err) {
    next(err);
  }
});

router.get('/me', authenticate, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const user = await User.findById(req.user!.id).lean();
    const company = user?.companyId ? await Company.findById(user.companyId).lean() : null;
    res.json({
      success: true,
      data: {
        id: user?._id,
        name: user?.name,
        email: user?.email,
        phone: user?.phone,
        role: user?.role,
        companyId: user?.companyId,
        companyName: company?.name || 'Skenetic Digital Platform',
        companyStatus: company?.status,
        permissions: user?.permissions || [],
        profileImage: user?.profileImage,
      },
    });
  } catch (err) {
    next(err);
  }
});

router.put('/profile', authenticate, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const schema = z.object({
      name: z.string().min(2).max(100).optional(),
      phone: z.string().max(20).optional(),
      profileImage: z.string().optional(),
    });
    const updates = schema.parse(req.body);
    const user = await User.findByIdAndUpdate(req.user!.id, updates, { new: true }).lean();
    res.json({ success: true, data: user });
  } catch (err) {
    next(err);
  }
});

export default router;
