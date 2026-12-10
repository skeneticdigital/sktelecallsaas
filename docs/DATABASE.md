# Skenetic CallFlow — Database Architecture

## Multi-Tenant Isolation Model
Every tenant-scoped collection includes a required indexed `companyId: ObjectId` referencing `companies._id`.
- All tenant queries are enforced at the middleware and controller layer using `req.user.companyId` (never trusting client-supplied `companyId`).
- Only `super_admin` can query across companies via `/api/super-admin/*`.

## Collections (23 Core Collections)
1. **companies** — Tenant organizations, status (`active`, `trial`, `suspended`, `expired`), subscription pointer, usage limits.
2. **users** — Platform & tenant users (`super_admin`, `company_admin`, `manager`, `telecaller`), bcrypt passwordHash, refreshTokens, loginHistory.
3. **roles** — Configurable role permission templates per company (e.g., Manager permissions configurable by Company Admin).
4. **employees** — Extended HR/telecalling profile (`employeeId`, `department`, `joiningDate`, `managerId`, `teamId`, `profileImage`, `status`).
5. **teams** — Telecalling teams led by a Manager within a company.
6. **leads** — Core telecalling entity (`customerName`, `phone`, `alternatePhone`, `businessName`, `email`, `location`, `requiredService`, `source`, `priority`, `status`, `lostReason`, `dnc`, `assignedManagerId`, `assignedTelecallerId`, `lastCallAt`, `nextFollowUpAt`, `conversionValue`, `isDeleted`). Unique active phone index per `companyId`.
7. **leadAssignments** — Audit trail of all manual, bulk, round-robin, equal-distribution assignments and reassignments.
8. **callLogs** — Core calling records (`leadId`, `telecallerId`, `callDate`, `durationSeconds`, `outcome`, `notes`, `customerResponse`, `rejectionReason`, `nextFollowUpAt`, `callSource`, `telephonyCallId`, `recordingUrl`).
9. **followUps** — Scheduled follow-ups (`leadId`, `telecallerId`, `scheduledAt`, `reason`, `status`: `pending`, `completed`, `rescheduled`, `cancelled`, `previousNotes`).
10. **targets** — Daily, weekly, monthly calling, conversion, and revenue targets per employee or team.
11. **incentives** — Traceable incentive rules and calculated/approved/paid payouts per employee.
12. **callingScripts** — Categorized calling scripts (`first_contact`, `follow_up`, `interested`, `not_interested`, `appointment`, `closing`) assignable to teams or employees.
13. **attendance** — Daily check-in/check-out, working hours, late arrival, early departure, optional location metadata.
14. **leaveRequests** — Employee leave requests and approval workflow.
15. **notifications** — Real-time & persistent notifications with read/unread state.
16. **subscriptionPlans** — Super Admin configurable SaaS plans (monthly/yearly pricing, trial days, employee/lead limits, feature flags).
17. **subscriptions** — Active tenant subscriptions, billing cycle, trial/grace/expiry dates, Razorpay subscription IDs.
18. **payments** — Verified Razorpay payment records with signature/webhook verification status.
19. **invoices** — Generated billing invoices linked to payments and subscriptions.
20. **activities** — Immutable audit log of lead status changes, system actions, and security events.
21. **integrations** — Per-company modular config for Telephony, WhatsApp Business API, and Email SMTP.
22. **companySettings** — Custom lead statuses, attendance rules, timezone, DNC rules, auto-assignment defaults.
23. **platformSettings** — Global Skenetic CallFlow SaaS settings (default trial days, grace period, feature flags).
