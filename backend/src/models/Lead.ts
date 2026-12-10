import mongoose, { Schema, Document } from 'mongoose';

export const LEAD_STATUSES = [
  'New Lead',
  'Not Called',
  'Not Reachable',
  'Busy',
  'Switched Off',
  'Interested',
  'Follow-up',
  'Not Interested',
  'Converted',
  'Lost',
  'Do Not Call',
] as const;

export const LEAD_SOURCES = [
  'Facebook',
  'Instagram',
  'Website',
  'Google',
  'WhatsApp',
  'Reference',
  'Direct Call',
  'Advertisement',
  'Other',
] as const;

export interface ILead extends Document {
  companyId: mongoose.Types.ObjectId;
  customerName: string;
  phone: string;
  alternatePhone?: string;
  businessName?: string;
  email?: string;
  location?: string;
  requiredService?: string;
  source: string;
  priority: 'High' | 'Medium' | 'Low';
  description?: string;
  status: string;
  lostReason?: string;
  dnc: boolean;
  assignedManagerId?: mongoose.Types.ObjectId;
  assignedTelecallerId?: mongoose.Types.ObjectId;
  assignedAt?: Date;
  lastCallAt?: Date;
  lastCallOutcome?: string;
  nextFollowUpAt?: Date;
  totalCalls: number;
  conversionValue: number;
  convertedAt?: Date;
  createdBy?: mongoose.Types.ObjectId;
  isDeleted: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const LeadSchema = new Schema<ILead>(
  {
    companyId: { type: Schema.Types.ObjectId, ref: 'Company', required: true, index: true },
    customerName: { type: String, required: true, trim: true },
    phone: { type: String, required: true, trim: true },
    alternatePhone: { type: String, trim: true },
    businessName: { type: String, trim: true },
    email: { type: String, lowercase: true, trim: true },
    location: { type: String, trim: true },
    requiredService: { type: String, trim: true },
    source: { type: String, default: 'Other', index: true },
    priority: { type: String, enum: ['High', 'Medium', 'Low'], default: 'Medium', index: true },
    description: { type: String, trim: true },
    status: { type: String, default: 'New Lead', index: true },
    lostReason: { type: String, trim: true },
    dnc: { type: Boolean, default: false, index: true },
    assignedManagerId: { type: Schema.Types.ObjectId, ref: 'User', index: true },
    assignedTelecallerId: { type: Schema.Types.ObjectId, ref: 'User', index: true },
    assignedAt: { type: Date },
    lastCallAt: { type: Date },
    lastCallOutcome: { type: String },
    nextFollowUpAt: { type: Date, index: true },
    totalCalls: { type: Number, default: 0 },
    conversionValue: { type: Number, default: 0 },
    convertedAt: { type: Date },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User' },
    isDeleted: { type: Boolean, default: false, index: true },
  },
  { timestamps: true }
);

LeadSchema.index(
  { companyId: 1, phone: 1 },
  { unique: true, partialFilterExpression: { isDeleted: false } }
);
LeadSchema.index({ companyId: 1, assignedTelecallerId: 1, status: 1 });
LeadSchema.index({ companyId: 1, createdAt: -1 });

export const Lead = mongoose.model<ILead>('Lead', LeadSchema, 'leads');

export interface ILeadAssignment extends Document {
  companyId: mongoose.Types.ObjectId;
  leadId: mongoose.Types.ObjectId;
  fromTelecallerId?: mongoose.Types.ObjectId;
  toTelecallerId?: mongoose.Types.ObjectId;
  fromManagerId?: mongoose.Types.ObjectId;
  toManagerId?: mongoose.Types.ObjectId;
  assignedBy: mongoose.Types.ObjectId;
  strategy: 'manual' | 'bulk' | 'round_robin' | 'equal_distribution' | 'reassignment';
  reason?: string;
  createdAt: Date;
}

const LeadAssignmentSchema = new Schema<ILeadAssignment>(
  {
    companyId: { type: Schema.Types.ObjectId, ref: 'Company', required: true, index: true },
    leadId: { type: Schema.Types.ObjectId, ref: 'Lead', required: true, index: true },
    fromTelecallerId: { type: Schema.Types.ObjectId, ref: 'User' },
    toTelecallerId: { type: Schema.Types.ObjectId, ref: 'User' },
    fromManagerId: { type: Schema.Types.ObjectId, ref: 'User' },
    toManagerId: { type: Schema.Types.ObjectId, ref: 'User' },
    assignedBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    strategy: {
      type: String,
      enum: ['manual', 'bulk', 'round_robin', 'equal_distribution', 'reassignment'],
      default: 'manual',
    },
    reason: { type: String, trim: true },
  },
  { timestamps: true }
);

export const LeadAssignment = mongoose.model<ILeadAssignment>(
  'LeadAssignment',
  LeadAssignmentSchema,
  'leadAssignments'
);

export interface IActivity extends Document {
  companyId?: mongoose.Types.ObjectId;
  userId?: mongoose.Types.ObjectId;
  leadId?: mongoose.Types.ObjectId;
  action: string;
  entityType: string;
  entityId?: mongoose.Types.ObjectId;
  oldValue?: Record<string, unknown>;
  newValue?: Record<string, unknown>;
  description: string;
  ip?: string;
  createdAt: Date;
}

const ActivitySchema = new Schema<IActivity>(
  {
    companyId: { type: Schema.Types.ObjectId, ref: 'Company', index: true },
    userId: { type: Schema.Types.ObjectId, ref: 'User', index: true },
    leadId: { type: Schema.Types.ObjectId, ref: 'Lead', index: true },
    action: { type: String, required: true, index: true },
    entityType: { type: String, required: true },
    entityId: { type: Schema.Types.ObjectId },
    oldValue: { type: Schema.Types.Mixed },
    newValue: { type: Schema.Types.Mixed },
    description: { type: String, required: true },
    ip: { type: String },
  },
  { timestamps: true }
);

ActivitySchema.index({ companyId: 1, createdAt: -1 });

export const Activity = mongoose.model<IActivity>('Activity', ActivitySchema, 'activities');
