import mongoose, { Schema, Document } from 'mongoose';

export interface ISubscriptionPlan extends Document {
  name: string;
  slug: string;
  description?: string;
  monthlyPrice: number;
  yearlyPrice: number;
  currency: string;
  trialDays: number;
  maxEmployees: number;
  maxLeads: number;
  features: string[];
  isActive: boolean;
  isDefault: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const SubscriptionPlanSchema = new Schema<ISubscriptionPlan>(
  {
    name: { type: String, required: true, trim: true },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    description: { type: String, trim: true },
    monthlyPrice: { type: Number, required: true, min: 0 },
    yearlyPrice: { type: Number, required: true, min: 0 },
    currency: { type: String, default: 'INR' },
    trialDays: { type: Number, default: 14, min: 0 },
    maxEmployees: { type: Number, required: true, min: 1 },
    maxLeads: { type: Number, required: true, min: 100 },
    features: { type: [String], default: [] },
    isActive: { type: Boolean, default: true },
    isDefault: { type: Boolean, default: false },
  },
  { timestamps: true }
);

export const SubscriptionPlan = mongoose.model<ISubscriptionPlan>(
  'SubscriptionPlan',
  SubscriptionPlanSchema,
  'subscriptionPlans'
);

export interface ISubscription extends Document {
  companyId: mongoose.Types.ObjectId;
  planId: mongoose.Types.ObjectId;
  billingCycle: 'monthly' | 'yearly';
  status: 'trial' | 'active' | 'grace_period' | 'expired' | 'cancelled';
  startDate: Date;
  endDate: Date;
  graceEndsAt?: Date;
  amount: number;
  currency: string;
  razorpaySubscriptionId?: string;
  autoRenew: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const SubscriptionSchema = new Schema<ISubscription>(
  {
    companyId: { type: Schema.Types.ObjectId, ref: 'Company', required: true, index: true },
    planId: { type: Schema.Types.ObjectId, ref: 'SubscriptionPlan', required: true },
    billingCycle: { type: String, enum: ['monthly', 'yearly'], default: 'monthly' },
    status: {
      type: String,
      enum: ['trial', 'active', 'grace_period', 'expired', 'cancelled'],
      default: 'trial',
      index: true,
    },
    startDate: { type: Date, default: Date.now },
    endDate: { type: Date, required: true, index: true },
    graceEndsAt: { type: Date },
    amount: { type: Number, default: 0 },
    currency: { type: String, default: 'INR' },
    razorpaySubscriptionId: { type: String },
    autoRenew: { type: Boolean, default: true },
  },
  { timestamps: true }
);

export const Subscription = mongoose.model<ISubscription>(
  'Subscription',
  SubscriptionSchema,
  'subscriptions'
);

export interface IPayment extends Document {
  companyId: mongoose.Types.ObjectId;
  subscriptionId?: mongoose.Types.ObjectId;
  planId: mongoose.Types.ObjectId;
  amount: number;
  currency: string;
  billingCycle: 'monthly' | 'yearly';
  provider: 'razorpay' | 'manual';
  razorpayOrderId?: string;
  razorpayPaymentId?: string;
  razorpaySignature?: string;
  verifiedByWebhook: boolean;
  status: 'created' | 'paid' | 'failed' | 'refunded';
  failureReason?: string;
  paidAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const PaymentSchema = new Schema<IPayment>(
  {
    companyId: { type: Schema.Types.ObjectId, ref: 'Company', required: true, index: true },
    subscriptionId: { type: Schema.Types.ObjectId, ref: 'Subscription' },
    planId: { type: Schema.Types.ObjectId, ref: 'SubscriptionPlan', required: true },
    amount: { type: Number, required: true, min: 0 },
    currency: { type: String, default: 'INR' },
    billingCycle: { type: String, enum: ['monthly', 'yearly'], default: 'monthly' },
    provider: { type: String, enum: ['razorpay', 'manual'], default: 'razorpay' },
    razorpayOrderId: { type: String, index: true },
    razorpayPaymentId: { type: String, index: true },
    razorpaySignature: { type: String },
    verifiedByWebhook: { type: Boolean, default: false },
    status: {
      type: String,
      enum: ['created', 'paid', 'failed', 'refunded'],
      default: 'created',
      index: true,
    },
    failureReason: { type: String },
    paidAt: { type: Date },
  },
  { timestamps: true }
);

export const Payment = mongoose.model<IPayment>('Payment', PaymentSchema, 'payments');

export interface IInvoice extends Document {
  companyId: mongoose.Types.ObjectId;
  paymentId: mongoose.Types.ObjectId;
  invoiceNumber: string;
  amount: number;
  taxAmount: number;
  totalAmount: number;
  currency: string;
  status: 'issued' | 'paid' | 'void';
  issuedAt: Date;
  createdAt: Date;
}

const InvoiceSchema = new Schema<IInvoice>(
  {
    companyId: { type: Schema.Types.ObjectId, ref: 'Company', required: true, index: true },
    paymentId: { type: Schema.Types.ObjectId, ref: 'Payment', required: true },
    invoiceNumber: { type: String, required: true, unique: true },
    amount: { type: Number, required: true },
    taxAmount: { type: Number, default: 0 },
    totalAmount: { type: Number, required: true },
    currency: { type: String, default: 'INR' },
    status: { type: String, enum: ['issued', 'paid', 'void'], default: 'paid' },
    issuedAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

export const Invoice = mongoose.model<IInvoice>('Invoice', InvoiceSchema, 'invoices');
