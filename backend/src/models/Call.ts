import mongoose, { Schema, Document } from 'mongoose';

export interface ICallLog extends Document {
  companyId: mongoose.Types.ObjectId;
  leadId: mongoose.Types.ObjectId;
  telecallerId: mongoose.Types.ObjectId;
  customerName: string;
  phone: string;
  callDate: Date;
  durationSeconds: number;
  outcome: string;
  notes: string;
  customerResponse?: string;
  rejectionReason?: string;
  nextFollowUpAt?: Date;
  callSource: 'manual' | 'telephony_api' | 'click_to_call';
  telephonyProvider?: string;
  telephonyCallId?: string;
  callStatus?: 'initiated' | 'ringing' | 'connected' | 'completed' | 'failed' | 'no_answer';
  recordingStorageKey?: string;
  failureReason?: string;
  createdAt: Date;
  updatedAt: Date;
}

const CallLogSchema = new Schema<ICallLog>(
  {
    companyId: { type: Schema.Types.ObjectId, ref: 'Company', required: true, index: true },
    leadId: { type: Schema.Types.ObjectId, ref: 'Lead', required: true, index: true },
    telecallerId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    customerName: { type: String, required: true, trim: true },
    phone: { type: String, required: true, trim: true },
    callDate: { type: Date, default: Date.now, index: true },
    durationSeconds: { type: Number, default: 0, min: 0 },
    outcome: { type: String, required: true, index: true },
    notes: { type: String, required: true, trim: true },
    customerResponse: { type: String, trim: true },
    rejectionReason: { type: String, trim: true },
    nextFollowUpAt: { type: Date },
    callSource: {
      type: String,
      enum: ['manual', 'telephony_api', 'click_to_call'],
      default: 'manual',
    },
    telephonyProvider: { type: String },
    telephonyCallId: { type: String, index: true },
    callStatus: {
      type: String,
      enum: ['initiated', 'ringing', 'connected', 'completed', 'failed', 'no_answer'],
      default: 'completed',
    },
    recordingStorageKey: { type: String },
    failureReason: { type: String },
  },
  { timestamps: true }
);

CallLogSchema.index({ companyId: 1, callDate: -1 });
CallLogSchema.index({ companyId: 1, telecallerId: 1, callDate: -1 });

export const CallLog = mongoose.model<ICallLog>('CallLog', CallLogSchema, 'callLogs');

export interface IFollowUp extends Document {
  companyId: mongoose.Types.ObjectId;
  leadId: mongoose.Types.ObjectId;
  telecallerId: mongoose.Types.ObjectId;
  callLogId?: mongoose.Types.ObjectId;
  customerName: string;
  phone: string;
  scheduledAt: Date;
  reason: string;
  previousNotes?: string;
  status: 'pending' | 'completed' | 'rescheduled' | 'cancelled';
  completedAt?: Date;
  reminderSent: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const FollowUpSchema = new Schema<IFollowUp>(
  {
    companyId: { type: Schema.Types.ObjectId, ref: 'Company', required: true, index: true },
    leadId: { type: Schema.Types.ObjectId, ref: 'Lead', required: true, index: true },
    telecallerId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    callLogId: { type: Schema.Types.ObjectId, ref: 'CallLog' },
    customerName: { type: String, required: true, trim: true },
    phone: { type: String, required: true, trim: true },
    scheduledAt: { type: Date, required: true, index: true },
    reason: { type: String, required: true, trim: true },
    previousNotes: { type: String, trim: true },
    status: {
      type: String,
      enum: ['pending', 'completed', 'rescheduled', 'cancelled'],
      default: 'pending',
      index: true,
    },
    completedAt: { type: Date },
    reminderSent: { type: Boolean, default: false },
  },
  { timestamps: true }
);

FollowUpSchema.index({ companyId: 1, telecallerId: 1, status: 1, scheduledAt: 1 });

export const FollowUp = mongoose.model<IFollowUp>('FollowUp', FollowUpSchema, 'followUps');

export interface ICallingScript extends Document {
  companyId: mongoose.Types.ObjectId;
  title: string;
  category:
    | 'First Contact'
    | 'Follow-up'
    | 'Interested Customer'
    | 'Not Interested Customer'
    | 'Appointment Confirmation'
    | 'Sales Closing';
  content: string;
  assignedTeamIds: mongoose.Types.ObjectId[];
  assignedEmployeeIds: mongoose.Types.ObjectId[];
  isActive: boolean;
  createdBy: mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const CallingScriptSchema = new Schema<ICallingScript>(
  {
    companyId: { type: Schema.Types.ObjectId, ref: 'Company', required: true, index: true },
    title: { type: String, required: true, trim: true },
    category: {
      type: String,
      enum: [
        'First Contact',
        'Follow-up',
        'Interested Customer',
        'Not Interested Customer',
        'Appointment Confirmation',
        'Sales Closing',
      ],
      required: true,
      index: true,
    },
    content: { type: String, required: true },
    assignedTeamIds: [{ type: Schema.Types.ObjectId, ref: 'Team' }],
    assignedEmployeeIds: [{ type: Schema.Types.ObjectId, ref: 'User' }],
    isActive: { type: Boolean, default: true },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  },
  { timestamps: true }
);

export const CallingScript = mongoose.model<ICallingScript>(
  'CallingScript',
  CallingScriptSchema,
  'callingScripts'
);
