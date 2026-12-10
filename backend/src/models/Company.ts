import mongoose, { Schema, Document } from 'mongoose';

export interface ICompany extends Document {
  name: string;
  slug: string;
  email: string;
  phone?: string;
  industry?: string;
  address?: string;
  gstNumber?: string;
  logoUrl?: string;
  status: 'active' | 'trial' | 'suspended' | 'expired' | 'deleted';
  subscriptionId?: mongoose.Types.ObjectId;
  maxEmployees: number;
  maxLeads: number;
  features: string[];
  trialEndsAt?: Date;
  timezone: string;
  isDeleted: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const CompanySchema = new Schema<ICompany>(
  {
    name: { type: String, required: true, trim: true },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    email: { type: String, required: true, lowercase: true, trim: true },
    phone: { type: String, trim: true },
    industry: { type: String, trim: true },
    address: { type: String, trim: true },
    gstNumber: { type: String, trim: true },
    logoUrl: { type: String },
    status: {
      type: String,
      enum: ['active', 'trial', 'suspended', 'expired', 'deleted'],
      default: 'trial',
      index: true,
    },
    subscriptionId: { type: Schema.Types.ObjectId, ref: 'Subscription' },
    maxEmployees: { type: Number, default: 10 },
    maxLeads: { type: Number, default: 5000 },
    features: { type: [String], default: ['leads', 'calling', 'followups', 'basic_reports'] },
    trialEndsAt: { type: Date },
    timezone: { type: String, default: 'Asia/Kolkata' },
    isDeleted: { type: Boolean, default: false, index: true },
  },
  { timestamps: true }
);

export const Company = mongoose.model<ICompany>('Company', CompanySchema, 'companies');

export interface ICompanySettings extends Document {
  companyId: mongoose.Types.ObjectId;
  customLeadStatuses: string[];
  defaultAssignmentStrategy: 'manual' | 'round_robin' | 'equal_distribution';
  workStartTime: string;
  workEndTime: string;
  lateThresholdMinutes: number;
  requireLocationForAttendance: boolean;
  officeLocation?: { lat: number; lng: number; radiusMeters: number };
  dncEnforcement: boolean;
  timezone: string;
  updatedAt: Date;
}

const CompanySettingsSchema = new Schema<ICompanySettings>(
  {
    companyId: { type: Schema.Types.ObjectId, ref: 'Company', required: true, unique: true },
    customLeadStatuses: { type: [String], default: [] },
    defaultAssignmentStrategy: {
      type: String,
      enum: ['manual', 'round_robin', 'equal_distribution'],
      default: 'round_robin',
    },
    workStartTime: { type: String, default: '09:30' },
    workEndTime: { type: String, default: '18:30' },
    lateThresholdMinutes: { type: Number, default: 15 },
    requireLocationForAttendance: { type: Boolean, default: false },
    officeLocation: {
      lat: Number,
      lng: Number,
      radiusMeters: { type: Number, default: 200 },
    },
    dncEnforcement: { type: Boolean, default: true },
    timezone: { type: String, default: 'Asia/Kolkata' },
  },
  { timestamps: true }
);

export const CompanySettings = mongoose.model<ICompanySettings>(
  'CompanySettings',
  CompanySettingsSchema,
  'companySettings'
);

export interface IPlatformSettings extends Document {
  platformName: string;
  defaultTrialDays: number;
  gracePeriodDays: number;
  allowPublicSignup: boolean;
  supportEmail: string;
  enabledFeatures: string[];
  maintenanceMode: boolean;
  updatedAt: Date;
}

const PlatformSettingsSchema = new Schema<IPlatformSettings>(
  {
    platformName: { type: String, default: 'Skenetic CallFlow' },
    defaultTrialDays: { type: Number, default: 14 },
    gracePeriodDays: { type: Number, default: 7 },
    allowPublicSignup: { type: Boolean, default: true },
    supportEmail: { type: String, default: 'support@skeneticdigital.com' },
    enabledFeatures: {
      type: [String],
      default: ['bulk_import', 'reports', 'scripts', 'targets', 'attendance', 'telephony', 'whatsapp', 'email'],
    },
    maintenanceMode: { type: Boolean, default: false },
  },
  { timestamps: true }
);

export const PlatformSettings = mongoose.model<IPlatformSettings>(
  'PlatformSettings',
  PlatformSettingsSchema,
  'platformSettings'
);
