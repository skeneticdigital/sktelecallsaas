import { Router, Request, Response, NextFunction } from 'express';
import crypto from 'crypto';
import { z } from 'zod';
import { env } from '../config/env';
import { Company, Invoice, Payment, Subscription, SubscriptionPlan } from '../models';
import { authenticate, requireRoles, requireTenant } from '../middleware/auth';
import { AppError } from '../utils/errors';

const router = Router();

// Razorpay Webhook (server-to-server signature verification)
router.post('/webhook/razorpay', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const signature = req.headers['x-razorpay-signature'] as string;
    if (!env.razorpayWebhookSecret || !signature) {
      throw new AppError('Webhook signature missing or secret not configured', 400, 'INVALID_WEBHOOK');
    }
    const expected = crypto
      .createHmac('sha256', env.razorpayWebhookSecret)
      .update(JSON.stringify(req.body))
      .digest('hex');

    if (expected !== signature) {
      throw new AppError('Invalid Razorpay webhook signature', 401, 'INVALID_SIGNATURE');
    }

    const event = req.body?.event;
    if (event === 'payment.captured') {
      const orderId = req.body?.payload?.payment?.entity?.order_id;
      const paymentId = req.body?.payload?.payment?.entity?.id;
      if (orderId) {
        const payment = await Payment.findOneAndUpdate(
          { razorpayOrderId: orderId },
          { status: 'paid', razorpayPaymentId: paymentId, verifiedByWebhook: true, paidAt: new Date() },
          { new: true }
        );
        if (payment) {
          await activateCompanySubscription(payment);
        }
      }
    }
    res.json({ success: true });
  } catch (err) {
    next(err);
  }
});

async function activateCompanySubscription(payment: {
  _id: unknown;
  companyId: unknown;
  planId: unknown;
  billingCycle: 'monthly' | 'yearly';
  amount: number;
  currency: string;
}): Promise<void> {
  const plan = await SubscriptionPlan.findById(payment.planId);
  if (!plan) return;
  const days = payment.billingCycle === 'yearly' ? 365 : 30;
  const startDate = new Date();
  const endDate = new Date(Date.now() + days * 86400000);

  const sub = await Subscription.create({
    companyId: payment.companyId,
    planId: plan._id,
    billingCycle: payment.billingCycle,
    status: 'active',
    startDate,
    endDate,
    amount: payment.amount,
    currency: payment.currency,
  });

  await Company.findByIdAndUpdate(payment.companyId, {
    status: 'active',
    subscriptionId: sub._id,
    maxEmployees: plan.maxEmployees,
    maxLeads: plan.maxLeads,
    features: plan.features,
  });

  const invoiceNumber = `INV-${Date.now().toString().slice(-8)}`;
  await Invoice.create({
    companyId: payment.companyId,
    paymentId: payment._id,
    invoiceNumber,
    amount: payment.amount,
    taxAmount: Math.round(payment.amount * 0.18),
    totalAmount: Math.round(payment.amount * 1.18),
    currency: payment.currency,
    status: 'paid',
  });
}

router.use(authenticate, requireTenant);

router.get('/current', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const companyId = req.user!.companyId!;
    const [company, plans, payments, invoices] = await Promise.all([
      Company.findById(companyId)
        .populate({ path: 'subscriptionId', populate: { path: 'planId' } })
        .lean(),
      SubscriptionPlan.find({ isActive: true }).sort({ monthlyPrice: 1 }).lean(),
      Payment.find({ companyId }).populate('planId', 'name').sort({ createdAt: -1 }).limit(20).lean(),
      Invoice.find({ companyId }).sort({ issuedAt: -1 }).limit(20).lean(),
    ]);
    res.json({ success: true, data: { company, plans, payments, invoices } });
  } catch (err) {
    next(err);
  }
});

router.post(
  '/create-order',
  requireRoles('company_admin'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const schema = z.object({
        planId: z.string(),
        billingCycle: z.enum(['monthly', 'yearly']).default('monthly'),
      });
      const { planId, billingCycle } = schema.parse(req.body);
      const plan = await SubscriptionPlan.findById(planId);
      if (!plan || !plan.isActive) throw new AppError('Subscription plan not found', 404, 'PLAN_NOT_FOUND');

      const amount = billingCycle === 'yearly' ? plan.yearlyPrice : plan.monthlyPrice;
      const razorpayOrderId = `order_${crypto.randomBytes(8).toString('hex')}`;

      const payment = await Payment.create({
        companyId: req.user!.companyId!,
        planId: plan._id,
        amount,
        currency: plan.currency,
        billingCycle,
        provider: 'razorpay',
        razorpayOrderId,
        status: 'created',
      });

      res.status(201).json({
        success: true,
        data: {
          orderId: razorpayOrderId,
          amount,
          currency: plan.currency,
          keyId: env.razorpayKeyId || 'rzp_test_configure_in_env',
          paymentId: payment._id,
        },
      });
    } catch (err) {
      next(err);
    }
  }
);

router.post(
  '/verify-payment',
  requireRoles('company_admin'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const schema = z.object({
        razorpayOrderId: z.string(),
        razorpayPaymentId: z.string(),
        razorpaySignature: z.string(),
      });
      const { razorpayOrderId, razorpayPaymentId, razorpaySignature } = schema.parse(req.body);

      if (!env.razorpayKeySecret) {
        throw new AppError(
          'Razorpay secret is not configured on the server. Payment cannot be verified.',
          503,
          'PAYMENT_GATEWAY_NOT_CONFIGURED'
        );
      }

      const expectedSignature = crypto
        .createHmac('sha256', env.razorpayKeySecret)
        .update(`${razorpayOrderId}|${razorpayPaymentId}`)
        .digest('hex');

      if (expectedSignature !== razorpaySignature) {
        await Payment.findOneAndUpdate(
          { razorpayOrderId, companyId: req.user!.companyId! },
          { status: 'failed', failureReason: 'Signature verification failed' }
        );
        throw new AppError('Payment signature verification failed', 400, 'INVALID_SIGNATURE');
      }

      const payment = await Payment.findOneAndUpdate(
        { razorpayOrderId, companyId: req.user!.companyId! },
        {
          razorpayPaymentId,
          razorpaySignature,
          status: 'paid',
          paidAt: new Date(),
        },
        { new: true }
      );
      if (!payment) throw new AppError('Payment order not found', 404, 'ORDER_NOT_FOUND');

      await activateCompanySubscription(payment);
      res.json({ success: true, message: 'Payment verified and subscription activated' });
    } catch (err) {
      next(err);
    }
  }
);

export default router;
