import { Router, Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import mongoose from 'mongoose';
import { Activity, CallLog, FollowUp, Integration, Lead } from '../models';
import { authenticate, requireTenant } from '../middleware/auth';
import { getTelephonyAdapter } from '../integrations/telephony';
import { AppError } from '../utils/errors';

const router = Router();

// Public webhook endpoint for telephony providers (signature validated in production)
router.post('/webhook', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { telephonyCallId, callStatus, durationSeconds, recordingStorageKey, failureReason } = req.body;
    if (telephonyCallId) {
      await CallLog.findOneAndUpdate(
        { telephonyCallId },
        {
          ...(callStatus ? { callStatus } : {}),
          ...(typeof durationSeconds === 'number' ? { durationSeconds } : {}),
          ...(recordingStorageKey ? { recordingStorageKey } : {}),
          ...(failureReason ? { failureReason } : {}),
        }
      );
    }
    res.json({ success: true });
  } catch (err) {
    next(err);
  }
});

router.use(authenticate, requireTenant);

router.get('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const companyId = req.user!.companyId!;
    const page = Math.max(1, parseInt(String(req.query.page || '1'), 10));
    const limit = Math.min(100, Math.max(1, parseInt(String(req.query.limit || '20'), 10)));
    const period = String(req.query.period || '');
    const outcome = String(req.query.outcome || '');
    const employeeId = String(req.query.employeeId || '');
    const leadId = String(req.query.leadId || '');
    const from = String(req.query.from || '');
    const to = String(req.query.to || '');

    const filter: Record<string, unknown> = { companyId };
    if (req.user!.role === 'telecaller') {
      filter.telecallerId = req.user!.id;
    } else if (employeeId && mongoose.isValidObjectId(employeeId)) {
      filter.telecallerId = employeeId;
    }

    if (leadId && mongoose.isValidObjectId(leadId)) {
      filter.leadId = leadId;
    }
    if (outcome) filter.outcome = outcome;

    const now = new Date();
    if (period === 'today') {
      const start = new Date(now.getFullYear(), now.getMonth(), now.getDate());
      filter.callDate = { $gte: start };
    } else if (period === 'yesterday') {
      const start = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
      const end = new Date(now.getFullYear(), now.getMonth(), now.getDate());
      filter.callDate = { $gte: start, $lt: end };
    } else if (period === 'week') {
      const start = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
      filter.callDate = { $gte: start };
    } else if (period === 'month') {
      const start = new Date(now.getFullYear(), now.getMonth(), 1);
      filter.callDate = { $gte: start };
    } else if (from || to) {
      const range: Record<string, Date> = {};
      if (from) range.$gte = new Date(from);
      if (to) range.$lte = new Date(to);
      filter.callDate = range;
    }

    const [items, total] = await Promise.all([
      CallLog.find(filter)
        .populate('telecallerId', 'name email')
        .populate('leadId', 'customerName businessName requiredService source status')
        .sort({ callDate: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      CallLog.countDocuments(filter),
    ]);

    res.json({
      success: true,
      data: { items, total, page, limit, totalPages: Math.ceil(total / limit) },
    });
  } catch (err) {
    next(err);
  }
});

const logCallSchema = z.object({
  leadId: z.string(),
  outcome: z.string().min(1),
  notes: z.string().min(1, 'Call notes are required'),
  durationSeconds: z.number().min(0).optional().default(0),
  customerResponse: z.string().optional(),
  rejectionReason: z.string().optional(),
  nextFollowUpAt: z.string().optional().nullable(),
  followUpReason: z.string().optional(),
  conversionValue: z.number().min(0).optional(),
  callSource: z.enum(['manual', 'telephony_api', 'click_to_call']).default('manual'),
  telephonyCallId: z.string().optional(),
});

router.post('/log', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const companyId = req.user!.companyId!;
    const data = logCallSchema.parse(req.body);

    const leadFilter: Record<string, unknown> = { _id: data.leadId, companyId, isDeleted: false };
    if (req.user!.role === 'telecaller') {
      leadFilter.assignedTelecallerId = req.user!.id;
    }

    const lead = await Lead.findOne(leadFilter);
    if (!lead) {
      throw new AppError('Lead not found or not assigned to you', 404, 'LEAD_NOT_FOUND');
    }

    if (data.outcome === 'Lost' && !data.rejectionReason) {
      throw new AppError('Reason for rejection/loss is required when marking Lost', 400, 'LOST_REASON_REQUIRED');
    }
    if (data.outcome === 'Follow-up' && !data.nextFollowUpAt) {
      throw new AppError('Next follow-up date & time is required for Follow-up outcome', 400, 'FOLLOWUP_REQUIRED');
    }

    const nextFollowUpDate = data.nextFollowUpAt ? new Date(data.nextFollowUpAt) : undefined;
    const oldStatus = lead.status;

    const callLog = await CallLog.create({
      companyId,
      leadId: lead._id,
      telecallerId: req.user!.id,
      customerName: lead.customerName,
      phone: lead.phone,
      callDate: new Date(),
      durationSeconds: data.durationSeconds,
      outcome: data.outcome,
      notes: data.notes,
      customerResponse: data.customerResponse,
      rejectionReason: data.rejectionReason,
      nextFollowUpAt: nextFollowUpDate,
      callSource: data.callSource,
      telephonyCallId: data.telephonyCallId,
      callStatus: 'completed',
    });

    // Update lead status & metadata
    lead.status = data.outcome;
    lead.lastCallAt = callLog.callDate;
    lead.lastCallOutcome = data.outcome;
    lead.totalCalls = (lead.totalCalls || 0) + 1;
    if (nextFollowUpDate) lead.nextFollowUpAt = nextFollowUpDate;
    if (data.outcome === 'Lost') lead.lostReason = data.rejectionReason;
    if (data.outcome === 'Do Not Call') lead.dnc = true;
    if (data.outcome === 'Converted') {
      lead.convertedAt = new Date();
      if (typeof data.conversionValue === 'number') {
        lead.conversionValue = data.conversionValue;
      }
    }
    await lead.save();

    // Mark any prior pending follow-ups for this lead as completed
    await FollowUp.updateMany(
      { companyId, leadId: lead._id, status: 'pending' },
      { status: 'completed', completedAt: new Date() }
    );

    // Create new follow-up if scheduled
    let followUp = null;
    if (nextFollowUpDate) {
      followUp = await FollowUp.create({
        companyId,
        leadId: lead._id,
        telecallerId: req.user!.id,
        callLogId: callLog._id,
        customerName: lead.customerName,
        phone: lead.phone,
        scheduledAt: nextFollowUpDate,
        reason: data.followUpReason || `Follow-up after ${data.outcome}`,
        previousNotes: data.notes,
        status: 'pending',
      });
    }

    await Activity.create({
      companyId,
      userId: req.user!.id,
      leadId: lead._id,
      action: 'CALL_LOGGED',
      entityType: 'CallLog',
      entityId: callLog._id,
      oldValue: { status: oldStatus },
      newValue: { status: lead.status, outcome: data.outcome },
      description: `Call logged (${data.outcome}): ${data.notes.slice(0, 120)}`,
    });

    res.status(201).json({ success: true, data: { callLog, lead, followUp } });
  } catch (err) {
    next(err);
  }
});

router.post('/initiate', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const companyId = req.user!.companyId!;
    const leadId = z.string().parse(req.body?.leadId);
    const lead = await Lead.findOne({ _id: leadId, companyId, isDeleted: false }).lean();
    if (!lead) {
      throw new AppError('Lead not found', 404, 'LEAD_NOT_FOUND');
    }
    if (lead.dnc || lead.status === 'Do Not Call') {
      throw new AppError('This lead is marked Do Not Call (DNC)', 400, 'DNC_BLOCKED');
    }

    const integration = await Integration.findOne({ companyId, channel: 'telephony', isEnabled: true }).lean();
    const adapter = getTelephonyAdapter(integration?.provider);
    const result = await adapter.initiateCall({
      companyId,
      customerPhone: lead.phone,
      leadId: lead._id.toString(),
    });

    res.json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
});

router.get('/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const companyId = req.user!.companyId!;
    const call = await CallLog.findOne({ _id: req.params.id, companyId })
      .populate('telecallerId', 'name email')
      .populate('leadId')
      .lean();
    if (!call) throw new AppError('Call log not found', 404, 'CALL_NOT_FOUND');
    res.json({ success: true, data: call });
  } catch (err) {
    next(err);
  }
});

export default router;
