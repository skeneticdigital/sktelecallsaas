export type UserRole = 'super_admin' | 'company_admin' | 'manager' | 'telecaller';

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  phone?: string;
  role: UserRole;
  companyId?: string;
  companyName?: string;
  companyStatus?: string;
  permissions?: string[];
  profileImage?: string;
}

export interface Lead {
  _id: string;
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
  assignedTelecallerId?: { _id: string; name: string; email: string } | string;
  assignedManagerId?: { _id: string; name: string; email: string } | string;
  lastCallAt?: string;
  lastCallOutcome?: string;
  nextFollowUpAt?: string;
  totalCalls: number;
  conversionValue: number;
  createdAt: string;
}

export interface CallLog {
  _id: string;
  leadId: string | { _id: string; customerName: string; businessName?: string; requiredService?: string; source?: string };
  telecallerId: string | { _id: string; name: string; email: string };
  customerName: string;
  phone: string;
  callDate: string;
  durationSeconds: number;
  outcome: string;
  notes: string;
  customerResponse?: string;
  rejectionReason?: string;
  nextFollowUpAt?: string;
  callSource: string;
}

export interface FollowUp {
  _id: string;
  leadId: string | { _id: string; customerName: string; businessName?: string; requiredService?: string; status?: string };
  telecallerId: string | { _id: string; name: string; email: string };
  customerName: string;
  phone: string;
  scheduledAt: string;
  reason: string;
  previousNotes?: string;
  status: 'pending' | 'completed' | 'rescheduled' | 'cancelled';
}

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
