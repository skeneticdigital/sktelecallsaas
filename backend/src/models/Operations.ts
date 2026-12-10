import mongoose, { Schema, Document } from 'mongoose';

export interface ITarget extends Document {
  companyId: mongoose.Types.ObjectId;
  employeeId: mongoose.Types.ObjectId;
  period: 'daily' | 'weekly' | 'monthly';
  dailyCallTarget: number;
  weeklyCallTarget: number;
  monthlyCallTarget: number;
  conversionTarget: number;
  revenueTarget: number;
  effectiveFrom: Date;
  effectiveTo?: Date;
  createdBy: mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const TargetSchema = new Schema<ITarget>(
  {
    companyId: { type: Schema.Types.ObjectId, ref: 'Company', required: true, index: true },
    employeeId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    period: { type: String, enum: ['daily', 'weekly', 'monthly'], default: 'monthly' },
    dailyCallTarget: { type: Number, default: 60, min: 0 },
    weeklyCallTarget: { type: Number, default: 300, min: 0 },
    monthlyCallTarget: { type: Number, default: 1200, min: 0 },
    conversionTarget: { type: Number, default: 15, min: 0 },
    revenueTarget: { type: Number, default: 100000, min: 0 },
    effectiveFrom: { type: Date, default: Date.now },
    effectiveTo: { type: Date },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  },
  { timestamps: true }
);

TargetSchema.index({ companyId: 1, employeeId: 1, effectiveFrom: -1 });

export const Target = mongoose.model<ITarget>('Target', TargetSchema, 'targets');

export interface IIncentive extends Document {
  companyId: mongoose.Types.ObjectId;
  employeeId: mongoose.Types.ObjectId;
  month: string; // YYYY-MM
  ruleType: 'fixed_per_conversion' | 'revenue_percentage' | 'target_bonus';
  rate: number;
  conversionsCount: number;
  revenueAmount: number;
  estimatedAmount: number;
  approvedAmount: number;
  paidAmount: number;
  status: 'estimated' | 'approved' | 'paid';
  approvedBy?: mongoose.Types.ObjectId;
  notes?: string;
  createdAt: Date;
  updatedAt: Date;
}

const IncentiveSchema = new Schema<IIncentive>(
  {
    companyId: { type: Schema.Types.ObjectId, ref: 'Company', required: true, index: true },
    employeeId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    month: { type: String, required: true, index: true },
    ruleType: {
      type: String,
      enum: ['fixed_per_conversion', 'revenue_percentage', 'target_bonus'],
      default: 'fixed_per_conversion',
    },
    rate: { type: Number, default: 500, min: 0 },
    conversionsCount: { type: Number, default: 0 },
    revenueAmount: { type: Number, default: 0 },
    estimatedAmount: { type: Number, default: 0 },
    approvedAmount: { type: Number, default: 0 },
    paidAmount: { type: Number, default: 0 },
    status: { type: String, enum: ['estimated', 'approved', 'paid'], default: 'estimated' },
    approvedBy: { type: Schema.Types.ObjectId, ref: 'User' },
    notes: { type: String, trim: true },
  },
  { timestamps: true }
);

IncentiveSchema.index({ companyId: 1, employeeId: 1, month: 1 }, { unique: true });

export const Incentive = mongoose.model<IIncentive>('Incentive', IncentiveSchema, 'incentives');

export interface IAttendance extends Document {
  companyId: mongoose.Types.ObjectId;
  employeeId: mongoose.Types.ObjectId;
  date: string; // YYYY-MM-DD
  checkIn?: Date;
  checkOut?: Date;
  workingMinutes: number;
  lateArrival: boolean;
  earlyDeparture: boolean;
  status: 'present' | 'absent' | 'half_day' | 'leave';
  location?: { lat: number; lng: number };
  notes?: string;
  createdAt: Date;
  updatedAt: Date;
}

const AttendanceSchema = new Schema<IAttendance>(
  {
    companyId: { type: Schema.Types.ObjectId, ref: 'Company', required: true, index: true },
    employeeId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    date: { type: String, required: true, index: true },
    checkIn: { type: Date },
    checkOut: { type: Date },
    workingMinutes: { type: Number, default: 0 },
    lateArrival: { type: Boolean, default: false },
    earlyDeparture: { type: Boolean, default: false },
    status: { type: String, enum: ['present', 'absent', 'half_day', 'leave'], default: 'present' },
    location: { lat: Number, lng: Number },
    notes: { type: String, trim: true },
  },
  { timestamps: true }
);

AttendanceSchema.index({ companyId: 1, employeeId: 1, date: 1 }, { unique: true });

export const Attendance = mongoose.model<IAttendance>('Attendance', AttendanceSchema, 'attendance');

export interface ILeaveRequest extends Document {
  companyId: mongoose.Types.ObjectId;
  employeeId: mongoose.Types.ObjectId;
  fromDate: Date;
  toDate: Date;
  leaveType: 'casual' | 'sick' | 'earned' | 'unpaid';
  reason: string;
  status: 'pending' | 'approved' | 'rejected';
  reviewedBy?: mongoose.Types.ObjectId;
  reviewedAt?: Date;
  reviewNotes?: string;
  createdAt: Date;
  updatedAt: Date;
}

const LeaveRequestSchema = new Schema<ILeaveRequest>(
  {
    companyId: { type: Schema.Types.ObjectId, ref: 'Company', required: true, index: true },
    employeeId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    fromDate: { type: Date, required: true },
    toDate: { type: Date, required: true },
    leaveType: { type: String, enum: ['casual', 'sick', 'earned', 'unpaid'], default: 'casual' },
    reason: { type: String, required: true, trim: true },
    status: { type: String, enum: ['pending', 'approved', 'rejected'], default: 'pending', index: true },
    reviewedBy: { type: Schema.Types.ObjectId, ref: 'User' },
    reviewedAt: { type: Date },
    reviewNotes: { type: String, trim: true },
  },
  { timestamps: true }
);

export const LeaveRequest = mongoose.model<ILeaveRequest>(
  'LeaveRequest',
  LeaveRequestSchema,
  'leaveRequests'
);

export interface INotification extends Document {
  companyId?: mongoose.Types.ObjectId;
  userId: mongoose.Types.ObjectId;
  type:
    | 'lead_assigned'
    | 'lead_reassigned'
    | 'followup_reminder'
    | 'followup_overdue'
    | 'target_achieved'
    | 'announcement'
    | 'account_update';
  title: string;
  message: string;
  link?: string;
  isRead: boolean;
  readAt?: Date;
  createdAt: Date;
}

const NotificationSchema = new Schema<INotification>(
  {
    companyId: { type: Schema.Types.ObjectId, ref: 'Company', index: true },
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    type: {
      type: String,
      enum: [
        'lead_assigned',
        'lead_reassigned',
        'followup_reminder',
        'followup_overdue',
        'target_achieved',
        'announcement',
        'account_update',
      ],
      required: true,
    },
    title: { type: String, required: true, trim: true },
    message: { type: String, required: true, trim: true },
    link: { type: String },
    isRead: { type: Boolean, default: false, index: true },
    readAt: { type: Date },
  },
  { timestamps: true }
);

NotificationSchema.index({ userId: 1, isRead: 1, createdAt: -1 });

export const Notification = mongoose.model<INotification>(
  'Notification',
  NotificationSchema,
  'notifications'
);

export interface IIntegration extends Document {
  companyId: mongoose.Types.ObjectId;
  channel: 'telephony' | 'whatsapp' | 'email';
  provider: string;
  isEnabled: boolean;
  config: Record<string, unknown>;
  updatedAt: Date;
}

const IntegrationSchema = new Schema<IIntegration>(
  {
    companyId: { type: Schema.Types.ObjectId, ref: 'Company', required: true },
    channel: { type: String, enum: ['telephony', 'whatsapp', 'email'], required: true },
    provider: { type: String, required: true },
    isEnabled: { type: Boolean, default: false },
    config: { type: Schema.Types.Mixed, default: {} },
  },
  { timestamps: true }
);

IntegrationSchema.index({ companyId: 1, channel: 1 }, { unique: true });

export const Integration = mongoose.model<IIntegration>(
  'Integration',
  IntegrationSchema,
  'integrations'
);
