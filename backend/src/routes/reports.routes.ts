import { Router, Request, Response, NextFunction } from 'express';
import mongoose from 'mongoose';
import * as XLSX from 'xlsx';
import PDFDocument from 'pdfkit';
import { Attendance, CallLog, FollowUp, Lead } from '../models';
import { authenticate, requireRoles, requireTenant } from '../middleware/auth';

const router = Router();
router.use(authenticate, requireTenant, requireRoles('company_admin', 'manager'));

function getDateRange(req: Request): { from: Date; to: Date } {
  const now = new Date();
  const from = req.query.from
    ? new Date(String(req.query.from))
    : new Date(now.getFullYear(), now.getMonth(), 1);
  const to = req.query.to ? new Date(String(req.query.to)) : now;
  return { from, to };
}

router.get('/daily', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const companyId = new mongoose.Types.ObjectId(req.user!.companyId!);
    const { from, to } = getDateRange(req);
    const data = await CallLog.aggregate([
      { $match: { companyId, callDate: { $gte: from, $lte: to } } },
      {
        $group: {
          _id: { $dateToString: { format: '%Y-%m-%d', date: '$callDate' } },
          totalCalls: { $sum: 1 },
          interested: { $sum: { $cond: [{ $eq: ['$outcome', 'Interested'] }, 1, 0] } },
          followUps: { $sum: { $cond: [{ $eq: ['$outcome', 'Follow-up'] }, 1, 0] } },
          converted: { $sum: { $cond: [{ $eq: ['$outcome', 'Converted'] }, 1, 0] } },
          lost: { $sum: { $cond: [{ $eq: ['$outcome', 'Lost'] }, 1, 0] } },
          totalDurationSeconds: { $sum: '$durationSeconds' },
        },
      },
      { $sort: { _id: -1 } },
    ]);
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
});

router.get('/monthly', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const companyId = new mongoose.Types.ObjectId(req.user!.companyId!);
    const data = await CallLog.aggregate([
      { $match: { companyId } },
      {
        $group: {
          _id: { $dateToString: { format: '%Y-%m', date: '$callDate' } },
          totalCalls: { $sum: 1 },
          interested: { $sum: { $cond: [{ $eq: ['$outcome', 'Interested'] }, 1, 0] } },
          converted: { $sum: { $cond: [{ $eq: ['$outcome', 'Converted'] }, 1, 0] } },
        },
      },
      { $sort: { _id: -1 } },
      { $limit: 12 },
    ]);
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
});

router.get('/conversion', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const companyId = new mongoose.Types.ObjectId(req.user!.companyId!);
    const [bySource, byService, lostReasons, attendanceCount, followUpStats] = await Promise.all([
      Lead.aggregate([
        { $match: { companyId, isDeleted: false } },
        {
          $group: {
            _id: '$source',
            total: { $sum: 1 },
            converted: { $sum: { $cond: [{ $eq: ['$status', 'Converted'] }, 1, 0] } },
            revenue: { $sum: { $cond: [{ $eq: ['$status', 'Converted'] }, '$conversionValue', 0] } },
          },
        },
        { $sort: { total: -1 } },
      ]),
      Lead.aggregate([
        { $match: { companyId, isDeleted: false } },
        {
          $group: {
            _id: { $ifNull: ['$requiredService', 'Unspecified'] },
            total: { $sum: 1 },
            converted: { $sum: { $cond: [{ $eq: ['$status', 'Converted'] }, 1, 0] } },
            revenue: { $sum: { $cond: [{ $eq: ['$status', 'Converted'] }, '$conversionValue', 0] } },
          },
        },
        { $sort: { total: -1 } },
      ]),
      Lead.aggregate([
        { $match: { companyId, isDeleted: false, status: 'Lost' } },
        { $group: { _id: { $ifNull: ['$lostReason', 'Not Specified'] }, count: { $sum: 1 } } },
        { $sort: { count: -1 } },
      ]),
      Attendance.countDocuments({ companyId }),
      FollowUp.aggregate([
        { $match: { companyId } },
        { $group: { _id: '$status', count: { $sum: 1 } } },
      ]),
    ]);

    res.json({
      success: true,
      data: { bySource, byService, lostReasons, attendanceCount, followUpStats },
    });
  } catch (err) {
    next(err);
  }
});

router.get('/export/:format', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const companyId = req.user!.companyId!;
    const format = String(req.params.format || 'xlsx').toLowerCase();
    const { from, to } = getDateRange(req);

    const calls = await CallLog.find({ companyId, callDate: { $gte: from, $lte: to } })
      .populate('telecallerId', 'name')
      .sort({ callDate: -1 })
      .limit(5000)
      .lean();

    const rows = calls.map((c) => ({
      Date: new Date(c.callDate).toISOString().split('T')[0],
      Customer: c.customerName,
      Phone: c.phone,
      Telecaller: (c.telecallerId as { name?: string } | null)?.name || '',
      Outcome: c.outcome,
      DurationSec: c.durationSeconds,
      Notes: c.notes,
    }));

    if (format === 'pdf') {
      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Content-Disposition', 'attachment; filename="callflow-report.pdf"');
      const doc = new PDFDocument({ margin: 40 });
      doc.pipe(res);
      doc.fontSize(18).text('Skenetic CallFlow - Calling Report', { align: 'left' });
      doc.fontSize(10).text(`Generated: ${new Date().toISOString()} | Total Calls: ${rows.length}`);
      doc.moveDown();
      rows.slice(0, 100).forEach((r, i) => {
        doc.fontSize(9).text(`${i + 1}. [${r.Date}] ${r.Customer} (${r.Phone}) - ${r.Outcome} | ${r.Telecaller}`);
      });
      doc.end();
      return;
    }

    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.json_to_sheet(rows);
    XLSX.utils.book_append_sheet(wb, ws, 'CallingReport');
    const bookType = format === 'csv' ? 'csv' : 'xlsx';
    const buf = XLSX.write(wb, { type: 'buffer', bookType });

    res.setHeader('Content-Disposition', `attachment; filename="callflow-report.${bookType}"`);
    res.setHeader(
      'Content-Type',
      bookType === 'csv'
        ? 'text/csv'
        : 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    );
    res.send(buf);
  } catch (err) {
    next(err);
  }
});

export default router;
