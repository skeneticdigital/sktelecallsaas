import { Router, Request, Response, NextFunction } from 'express';
import mongoose from 'mongoose';
import { Activity, CallLog, FollowUp, Lead, Target, User } from '../models';
import { authenticate, requireRoles, requireTenant } from '../middleware/auth';

const router = Router();
router.use(authenticate, requireTenant);

router.get('/telecaller', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const companyId = new mongoose.Types.ObjectId(req.user!.companyId!);
    const userId = new mongoose.Types.ObjectId(req.user!.id);

    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const endOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);

    const [
      totalAssignedLeads,
      todaysAssignedLeads,
      callsCompletedToday,
      callsThisMonth,
      interestedLeads,
      convertedLeads,
      followUpsDueToday,
      completedFollowUpsToday,
      pendingCalls,
      targetDoc,
      callingQueue,
    ] = await Promise.all([
      Lead.countDocuments({ companyId, assignedTelecallerId: userId, isDeleted: false }),
      Lead.countDocuments({
        companyId,
        assignedTelecallerId: userId,
        isDeleted: false,
        assignedAt: { $gte: startOfToday, $lt: endOfToday },
      }),
      CallLog.countDocuments({ companyId, telecallerId: userId, callDate: { $gte: startOfToday, $lt: endOfToday } }),
      CallLog.countDocuments({ companyId, telecallerId: userId, callDate: { $gte: startOfMonth } }),
      Lead.countDocuments({ companyId, assignedTelecallerId: userId, status: 'Interested', isDeleted: false }),
      Lead.countDocuments({ companyId, assignedTelecallerId: userId, status: 'Converted', isDeleted: false }),
      FollowUp.countDocuments({
        companyId,
        telecallerId: userId,
        status: 'pending',
        scheduledAt: { $lt: endOfToday },
      }),
      FollowUp.countDocuments({
        companyId,
        telecallerId: userId,
        status: 'completed',
        completedAt: { $gte: startOfToday, $lt: endOfToday },
      }),
      Lead.countDocuments({
        companyId,
        assignedTelecallerId: userId,
        isDeleted: false,
        dnc: false,
        status: { $in: ['New Lead', 'Not Called', 'Not Reachable', 'Busy', 'Switched Off', 'Follow-up'] },
      }),
      Target.findOne({ companyId, employeeId: userId }).sort({ effectiveFrom: -1 }).lean(),
      Lead.find({
        companyId,
        assignedTelecallerId: userId,
        isDeleted: false,
        dnc: false,
        status: { $nin: ['Converted', 'Lost', 'Do Not Call'] },
      })
        .sort({ nextFollowUpAt: 1, priority: 1, createdAt: -1 })
        .limit(50)
        .lean(),
    ]);

    const dailyTarget = targetDoc?.dailyCallTarget ?? 60;
    const targetAchievementPct = dailyTarget > 0 ? Math.min(100, Number(((callsCompletedToday / dailyTarget) * 100).toFixed(2))) : 0;

    res.json({
      success: true,
      data: {
        summary: {
          totalAssignedLeads,
          todaysAssignedLeads,
          callsCompletedToday,
          callsThisMonth,
          pendingCalls,
          interestedLeads,
          followUpsDueToday,
          completedFollowUpsToday,
          convertedLeads,
          dailyTarget,
          monthlyTarget: targetDoc?.monthlyCallTarget ?? 1200,
          targetAchievementPct,
        },
        callingQueue,
      },
    });
  } catch (err) {
    next(err);
  }
});

router.get(
  '/admin',
  requireRoles('company_admin', 'manager'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const companyId = new mongoose.Types.ObjectId(req.user!.companyId!);
      const now = new Date();
      const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
      const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
      const sevenDaysAgo = new Date(now.getTime() - 6 * 24 * 60 * 60 * 1000);
      sevenDaysAgo.setHours(0, 0, 0, 0);

      const [
        totalLeads,
        todaysNewLeads,
        totalCallsToday,
        totalCallsThisMonth,
        interestedLeads,
        convertedLeads,
        lostLeads,
        pendingFollowUps,
        overdueFollowUps,
        revenueAgg,
        dailyCallsAgg,
        sourceAgg,
        serviceAgg,
        employeePerfAgg,
        recentActivities,
      ] = await Promise.all([
        Lead.countDocuments({ companyId, isDeleted: false }),
        Lead.countDocuments({ companyId, isDeleted: false, createdAt: { $gte: startOfToday } }),
        CallLog.countDocuments({ companyId, callDate: { $gte: startOfToday } }),
        CallLog.countDocuments({ companyId, callDate: { $gte: startOfMonth } }),
        Lead.countDocuments({ companyId, isDeleted: false, status: 'Interested' }),
        Lead.countDocuments({ companyId, isDeleted: false, status: 'Converted' }),
        Lead.countDocuments({ companyId, isDeleted: false, status: 'Lost' }),
        FollowUp.countDocuments({ companyId, status: 'pending' }),
        FollowUp.countDocuments({ companyId, status: 'pending', scheduledAt: { $lt: now } }),
        Lead.aggregate([
          { $match: { companyId, isDeleted: false, status: 'Converted' } },
          { $group: { _id: null, total: { $sum: '$conversionValue' } } },
        ]),
        CallLog.aggregate([
          { $match: { companyId, callDate: { $gte: sevenDaysAgo } } },
          {
            $group: {
              _id: { $dateToString: { format: '%Y-%m-%d', date: '$callDate' } },
              calls: { $sum: 1 },
              interested: { $sum: { $cond: [{ $eq: ['$outcome', 'Interested'] }, 1, 0] } },
              converted: { $sum: { $cond: [{ $eq: ['$outcome', 'Converted'] }, 1, 0] } },
            },
          },
          { $sort: { _id: 1 } },
        ]),
        Lead.aggregate([
          { $match: { companyId, isDeleted: false } },
          {
            $group: {
              _id: '$source',
              leads: { $sum: 1 },
              converted: { $sum: { $cond: [{ $eq: ['$status', 'Converted'] }, 1, 0] } },
            },
          },
          { $sort: { leads: -1 } },
        ]),
        Lead.aggregate([
          { $match: { companyId, isDeleted: false, requiredService: { $nin: [null, ''] } } },
          {
            $group: {
              _id: '$requiredService',
              leads: { $sum: 1 },
              converted: { $sum: { $cond: [{ $eq: ['$status', 'Converted'] }, 1, 0] } },
            },
          },
          { $sort: { leads: -1 } },
          { $limit: 8 },
        ]),
        CallLog.aggregate([
          { $match: { companyId, callDate: { $gte: startOfMonth } } },
          {
            $group: {
              _id: '$telecallerId',
              calls: { $sum: 1 },
              interested: { $sum: { $cond: [{ $eq: ['$outcome', 'Interested'] }, 1, 0] } },
              converted: { $sum: { $cond: [{ $eq: ['$outcome', 'Converted'] }, 1, 0] } },
            },
          },
          { $sort: { converted: -1, calls: -1 } },
          { $limit: 10 },
        ]),
        Activity.find({ companyId })
          .populate('userId', 'name role')
          .sort({ createdAt: -1 })
          .limit(15)
          .lean(),
      ]);

      const empIds = employeePerfAgg.map((e) => e._id);
      const users = await User.find({ _id: { $in: empIds } }).select('name email role').lean();
      const userMap = new Map(users.map((u) => [u._id.toString(), u]));

      const employeeRankings = employeePerfAgg.map((row) => ({
        employeeId: row._id,
        name: userMap.get(row._id.toString())?.name || 'Unknown',
        calls: row.calls,
        interested: row.interested,
        converted: row.converted,
        conversionRate: row.calls > 0 ? Number(((row.converted / row.calls) * 100).toFixed(2)) : 0,
      }));

      const totalRevenue = revenueAgg[0]?.total || 0;
      const overallConversionRate =
        totalLeads > 0 ? Number(((convertedLeads / totalLeads) * 100).toFixed(2)) : 0;

      res.json({
        success: true,
        data: {
          summary: {
            totalLeads,
            todaysNewLeads,
            totalCallsToday,
            totalCallsThisMonth,
            interestedLeads,
            pendingFollowUps,
            overdueFollowUps,
            convertedLeads,
            lostLeads,
            totalRevenue,
            overallConversionRate,
          },
          charts: {
            dailyCalls: dailyCallsAgg.map((d) => ({
              date: d._id,
              calls: d.calls,
              interested: d.interested,
              converted: d.converted,
            })),
            leadSources: sourceAgg.map((s) => ({
              source: s._id || 'Other',
              leads: s.leads,
              converted: s.converted,
            })),
            serviceConversions: serviceAgg.map((s) => ({
              service: s._id,
              leads: s.leads,
              converted: s.converted,
            })),
            employeePerformance: employeeRankings,
          },
          recentActivities,
        },
      });
    } catch (err) {
      next(err);
    }
  }
);

export default router;
