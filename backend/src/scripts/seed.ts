import bcrypt from 'bcryptjs';
import { connectDatabase, disconnectDatabase } from '../config/db';
import {
  CallingScript,
  Company,
  CompanySettings,
  Employee,
  Lead,
  PlatformSettings,
  Subscription,
  SubscriptionPlan,
  Target,
  User,
} from '../models';

async function seed() {
  await connectDatabase();

  await PlatformSettings.findOneAndUpdate({}, { platformName: 'Skenetic CallFlow' }, { upsert: true });

  // 1. Seed Subscription Plans
  const plansData = [
    {
      name: 'Basic',
      slug: 'basic',
      description: 'Essential telecalling CRM for small teams',
      monthlyPrice: 1499,
      yearlyPrice: 14990,
      trialDays: 14,
      maxEmployees: 5,
      maxLeads: 2500,
      features: ['leads', 'calling', 'followups', 'basic_reports'],
      isDefault: true,
    },
    {
      name: 'Professional',
      slug: 'professional',
      description: 'Growing call centers with bulk import, scripts, and targets',
      monthlyPrice: 3999,
      yearlyPrice: 39990,
      trialDays: 14,
      maxEmployees: 25,
      maxLeads: 25000,
      features: ['leads', 'calling', 'followups', 'bulk_import', 'advanced_reports', 'scripts', 'targets'],
    },
    {
      name: 'Business',
      slug: 'business',
      description: 'High-volume telecalling operations with full automation',
      monthlyPrice: 8999,
      yearlyPrice: 89990,
      trialDays: 14,
      maxEmployees: 100,
      maxLeads: 150000,
      features: [
        'leads',
        'calling',
        'followups',
        'bulk_import',
        'advanced_reports',
        'scripts',
        'targets',
        'telephony',
        'whatsapp',
        'email',
      ],
    },
  ];

  const plans = [];
  for (const p of plansData) {
    const doc = await SubscriptionPlan.findOneAndUpdate({ slug: p.slug }, p, { upsert: true, new: true });
    plans.push(doc);
  }

  // 2. Seed Super Admin (Skenetic Digital)
  const superPassword = await bcrypt.hash('SuperAdmin@123', 12);
  await User.findOneAndUpdate(
    { email: 'superadmin@skeneticdigital.com' },
    {
      name: 'Skenetic Super Admin',
      email: 'superadmin@skeneticdigital.com',
      passwordHash: superPassword,
      role: 'super_admin',
      isActive: true,
    },
    { upsert: true }
  );

  // 3. Seed Primary Internal Company: Skenetic Digital
  const businessPlan = plans[2];
  const company = await Company.findOneAndUpdate(
    { slug: 'skenetic-digital' },
    {
      name: 'Skenetic Digital',
      slug: 'skenetic-digital',
      email: 'admin@skeneticdigital.com',
      phone: '+919876543210',
      industry: 'Digital Marketing & SaaS',
      status: 'active',
      maxEmployees: businessPlan.maxEmployees,
      maxLeads: businessPlan.maxLeads,
      features: businessPlan.features,
    },
    { upsert: true, new: true }
  );

  await CompanySettings.findOneAndUpdate({ companyId: company._id }, {}, { upsert: true });

  const sub = await Subscription.findOneAndUpdate(
    { companyId: company._id },
    {
      companyId: company._id,
      planId: businessPlan._id,
      billingCycle: 'yearly',
      status: 'active',
      startDate: new Date(),
      endDate: new Date(Date.now() + 365 * 86400000),
      amount: businessPlan.yearlyPrice,
    },
    { upsert: true, new: true }
  );
  company.subscriptionId = sub._id;
  await company.save();

  const defaultPass = await bcrypt.hash('Password@123', 12);
  const adminUser = await User.findOneAndUpdate(
    { email: 'admin@skeneticdigital.com' },
    {
      companyId: company._id,
      name: 'Rajesh Kumar',
      email: 'admin@skeneticdigital.com',
      phone: '+919876543210',
      passwordHash: defaultPass,
      role: 'company_admin',
      isActive: true,
    },
    { upsert: true, new: true }
  );

  const managerUser = await User.findOneAndUpdate(
    { email: 'manager@skeneticdigital.com' },
    {
      companyId: company._id,
      name: 'Priya Sharma',
      email: 'manager@skeneticdigital.com',
      phone: '+919876543211',
      passwordHash: defaultPass,
      role: 'manager',
      isActive: true,
    },
    { upsert: true, new: true }
  );

  const telecallerUser = await User.findOneAndUpdate(
    { email: 'telecaller@skeneticdigital.com' },
    {
      companyId: company._id,
      name: 'Arun Verma',
      email: 'telecaller@skeneticdigital.com',
      phone: '+919876543212',
      passwordHash: defaultPass,
      role: 'telecaller',
      isActive: true,
    },
    { upsert: true, new: true }
  );

  for (const [idx, u] of [adminUser, managerUser, telecallerUser].entries()) {
    await Employee.findOneAndUpdate(
      { userId: u._id },
      {
        companyId: company._id,
        userId: u._id,
        employeeCode: `SK-00${idx + 1}`,
        department: 'Telecalling',
        managerId: u.role === 'telecaller' ? managerUser._id : undefined,
        status: 'active',
      },
      { upsert: true }
    );
  }

  await Target.findOneAndUpdate(
    { companyId: company._id, employeeId: telecallerUser._id },
    {
      companyId: company._id,
      employeeId: telecallerUser._id,
      dailyCallTarget: 80,
      weeklyCallTarget: 400,
      monthlyCallTarget: 1600,
      conversionTarget: 20,
      revenueTarget: 250000,
      createdBy: adminUser._id,
    },
    { upsert: true }
  );

  // Seed sample calling scripts
  const existingScripts = await CallingScript.countDocuments({ companyId: company._id });
  if (existingScripts === 0) {
    await CallingScript.insertMany([
      {
        companyId: company._id,
        title: 'First Contact - Digital Marketing Inquiry',
        category: 'First Contact',
        content:
          'Hello [Customer Name], this is [Your Name] calling from Skenetic Digital. You recently inquired about [Required Service]. Is this a good time to discuss how we can help grow your business?',
        createdBy: adminUser._id,
      },
      {
        companyId: company._id,
        title: 'Follow-up - Proposal Review',
        category: 'Follow-up',
        content:
          'Hi [Customer Name], following up on our earlier conversation regarding [Required Service]. Have you had a chance to review the details we shared?',
        createdBy: adminUser._id,
      },
    ]);
  }

  // Seed initial leads if empty
  const existingLeads = await Lead.countDocuments({ companyId: company._id });
  if (existingLeads === 0) {
    await Lead.insertMany([
      {
        companyId: company._id,
        customerName: 'Karthik Nair',
        phone: '+919845012345',
        businessName: 'Nair Interiors',
        location: 'Bengaluru',
        requiredService: 'Performance Marketing',
        source: 'Facebook',
        priority: 'High',
        status: 'Not Called',
        assignedTelecallerId: telecallerUser._id,
        assignedManagerId: managerUser._id,
        assignedAt: new Date(),
        createdBy: adminUser._id,
      },
      {
        companyId: company._id,
        customerName: 'Meera Iyer',
        phone: '+919845067890',
        businessName: 'Iyer Dental Clinic',
        location: 'Chennai',
        requiredService: 'Website & SEO',
        source: 'Google',
        priority: 'High',
        status: 'Interested',
        assignedTelecallerId: telecallerUser._id,
        assignedManagerId: managerUser._id,
        assignedAt: new Date(),
        createdBy: adminUser._id,
      },
      {
        companyId: company._id,
        customerName: 'Suresh Patel',
        phone: '+919845098765',
        businessName: 'Patel Logistics',
        location: 'Ahmedabad',
        requiredService: 'CRM Setup',
        source: 'Website',
        priority: 'Medium',
        status: 'Not Called',
        assignedTelecallerId: telecallerUser._id,
        assignedManagerId: managerUser._id,
        assignedAt: new Date(),
        createdBy: adminUser._id,
      },
    ]);
  }

  console.log('[SEED] Skenetic CallFlow seeded successfully!');
  console.log('  Super Admin : superadmin@skeneticdigital.com / SuperAdmin@123');
  console.log('  CompanyAdmin: admin@skeneticdigital.com / Password@123');
  console.log('  Manager     : manager@skeneticdigital.com / Password@123');
  console.log('  Telecaller  : telecaller@skeneticdigital.com / Password@123');
  await disconnectDatabase();
}

seed().catch((err) => {
  console.error(err);
  process.exit(1);
});
