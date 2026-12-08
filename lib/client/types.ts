import type { ExpenseStatus, IncomeStatus, PaymentMode, Role, SourceType, VendorType } from "@/lib/constants";

export type Category = { _id: string; name: string; color: string; icon: string; isDefault: boolean };

export type Member = { userId: string; role: Role; name: string; email: string; image: string | null; joinedAt: string };

export type Project = {
  _id: string;
  name: string;
  location: string;
  startDate: string | null;
  currency: string;
  totalBudget: number;
  ownerId: string;
  inviteCode: string;
  categoryBudgets: { categoryId: string; amount: number }[];
  phaseBudgets: { phase: string; amount: number }[];
};

export type ProjectBundle = { project: Project; role: Role; me: string; members: Member[]; categories: Category[] };

export type ProjectListItem = Project & { role: Role; memberCount: number; spent: number; expenseCount: number };

export type Attachment = { url: string; publicId?: string; type?: string; size?: number; name?: string };

export type Expense = {
  _id: string;
  projectId: string;
  title: string;
  description?: string;
  amount: number;
  paidAmount: number;
  status: ExpenseStatus;
  date: string;
  categoryId: string;
  subCategory?: string;
  phase?: string;
  vendorId?: string | null;
  paidBy: string;
  paymentMode: PaymentMode;
  quantity?: number | null;
  unit?: string;
  rate?: number | null;
  attachments: Attachment[];
  tags: string[];
  notes?: string;
  createdBy: string;
  clientId: string;
  createdAt: string;
  updatedAt: string;
  /** Set on expenses saved offline and not yet synced. */
  _pending?: boolean;
};

export type Vendor = {
  _id: string;
  name: string;
  phone?: string;
  type: VendorType;
  gstNumber?: string;
  address?: string;
  notes?: string;
  total: number;
  paid: number;
  pending: number;
  count: number;
  lastDate?: string | null;
};

export type StatsResponse = {
  currency: string;
  totalBudget: number;
  totals: { amount: number; paid: number; pending: number; count: number };
  thisMonth: { amount: number; count: number };
  byCategory: { categoryId: string; name: string; color: string; amount: number; count: number; budget: number }[];
  byMonth: { month: string; amount: number }[];
  byMember: { userId: string; name: string; amount: number; count: number }[];
  byPhase: { phase: string; amount: number; budget: number }[];
  byPaymentMode: { mode: PaymentMode; amount: number }[];
  byVendor: { vendorId: string; name: string; amount: number; paid: number; pending: number; count: number }[];
  recent: (Expense & { paidByName: string })[];
};

export type Activity = {
  _id: string;
  action: string;
  entity: string;
  entityId: string | null;
  userName: string;
  meta: Record<string, unknown>;
  createdAt: string;
};

export type FundSource = {
  _id: string;
  name: string;
  type: SourceType;
  phone?: string;
  relation?: string;
  bankName?: string;
  loanAccountNumber?: string;
  sanctionedAmount: number;
  interestRate?: number | null;
  notes?: string;
  received: number;
  pending: number;
  count: number;
  lastDate?: string | null;
};

export type Income = {
  _id: string;
  projectId: string;
  sourceId: string;
  title: string;
  amount: number;
  date: string;
  status: IncomeStatus;
  mode: PaymentMode;
  chequeNumber?: string;
  bankName?: string;
  reference?: string;
  receivedBy: string;
  attachments: Attachment[];
  notes?: string;
  createdBy: string;
  clientId: string;
  createdAt: string;
  _pending?: boolean;
};

export type IncomeStatsResponse = {
  totals: { received: number; pending: number; count: number };
  paidOut: number;
  balance: number;
  bySource: { sourceId: string; name: string; type: SourceType; sanctioned: number; received: number; pending: number; count: number; lastDate: string }[];
  byType: { type: SourceType; received: number; pending: number }[];
  loans: { sourceId: string; name: string; bankName: string; sanctioned: number; disbursed: number; pending: number }[];
  byMember: { userId: string; name: string; amount: number; count: number }[];
  byMonth: { month: string; amount: number }[];
  byMode: { mode: PaymentMode; amount: number }[];
};
