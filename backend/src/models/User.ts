import mongoose, { Schema, Document } from 'mongoose';

export type UserRole = 'super_admin' | 'company_admin' | 'manager' | 'telecaller';

export interface IUser extends Document {
  companyId?: mongoose.Types.ObjectId;
  name: string;
  email: string;
  phone?: string;
  passwordHash: string;
  role: UserRole;
  permissions: string[];
  isActive: boolean;
  profileImage?: string;
  refreshTokens: string[];
  resetPasswordToken?: string;
  resetPasswordExpires?: Date;
  lastLoginAt?: Date;
  loginHistory: { ip?: string; userAgent?: string; loggedInAt: Date }[];
  isDeleted: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const UserSchema = new Schema<IUser>(
  {
    companyId: { type: Schema.Types.ObjectId, ref: 'Company', index: true },
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    phone: { type: String, trim: true },
    passwordHash: { type: String, required: true, select: false },
    role: {
      type: String,
      enum: ['super_admin', 'company_admin', 'manager', 'telecaller'],
      required: true,
      index: true,
    },
    permissions: { type: [String], default: [] },
    isActive: { type: Boolean, default: true, index: true },
    profileImage: { type: String },
    refreshTokens: { type: [String], default: [], select: false },
    resetPasswordToken: { type: String, select: false },
    resetPasswordExpires: { type: Date, select: false },
    lastLoginAt: { type: Date },
    loginHistory: [
      {
        ip: String,
        userAgent: String,
        loggedInAt: { type: Date, default: Date.now },
      },
    ],
    isDeleted: { type: Boolean, default: false, index: true },
  },
  { timestamps: true }
);

UserSchema.index({ companyId: 1, role: 1, isActive: 1 });

export const User = mongoose.model<IUser>('User', UserSchema, 'users');

export interface IRoleConfig extends Document {
  companyId: mongoose.Types.ObjectId;
  role: 'manager' | 'telecaller';
  permissions: string[];
  updatedAt: Date;
}

const RoleConfigSchema = new Schema<IRoleConfig>(
  {
    companyId: { type: Schema.Types.ObjectId, ref: 'Company', required: true },
    role: { type: String, enum: ['manager', 'telecaller'], required: true },
    permissions: { type: [String], default: [] },
  },
  { timestamps: true }
);

RoleConfigSchema.index({ companyId: 1, role: 1 }, { unique: true });

export const RoleConfig = mongoose.model<IRoleConfig>('RoleConfig', RoleConfigSchema, 'roles');

export interface ITeam extends Document {
  companyId: mongoose.Types.ObjectId;
  name: string;
  managerId?: mongoose.Types.ObjectId;
  description?: string;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const TeamSchema = new Schema<ITeam>(
  {
    companyId: { type: Schema.Types.ObjectId, ref: 'Company', required: true, index: true },
    name: { type: String, required: true, trim: true },
    managerId: { type: Schema.Types.ObjectId, ref: 'User' },
    description: { type: String, trim: true },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

TeamSchema.index({ companyId: 1, name: 1 }, { unique: true });

export const Team = mongoose.model<ITeam>('Team', TeamSchema, 'teams');

export interface IEmployee extends Document {
  companyId: mongoose.Types.ObjectId;
  userId: mongoose.Types.ObjectId;
  employeeCode: string;
  department: string;
  designation?: string;
  joiningDate: Date;
  managerId?: mongoose.Types.ObjectId;
  teamId?: mongoose.Types.ObjectId;
  status: 'active' | 'inactive' | 'on_leave';
  createdAt: Date;
  updatedAt: Date;
}

const EmployeeSchema = new Schema<IEmployee>(
  {
    companyId: { type: Schema.Types.ObjectId, ref: 'Company', required: true, index: true },
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
    employeeCode: { type: String, required: true, trim: true },
    department: { type: String, default: 'Telecalling', trim: true },
    designation: { type: String, trim: true },
    joiningDate: { type: Date, default: Date.now },
    managerId: { type: Schema.Types.ObjectId, ref: 'User', index: true },
    teamId: { type: Schema.Types.ObjectId, ref: 'Team', index: true },
    status: { type: String, enum: ['active', 'inactive', 'on_leave'], default: 'active', index: true },
  },
  { timestamps: true }
);

EmployeeSchema.index({ companyId: 1, employeeCode: 1 }, { unique: true });

export const Employee = mongoose.model<IEmployee>('Employee', EmployeeSchema, 'employees');
