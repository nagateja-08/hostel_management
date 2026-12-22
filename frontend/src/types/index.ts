export type UserRole = 'admin' | 'tenant';

export interface Owner {
  id: number;
  full_name: string;
  email: string;
  phone: string;
  property_name: string;
  role: 'admin';
  created_at: string;
}

export interface AuthResponse {
  access_token: string;
  token_type: string;
  role: 'admin';
  owner: Owner;
}

export interface TenantPortalUser {
  id: number;
  owner_id: number;
  full_name: string;
  phone: string;
  email: string;
  room_id: number | null;
  room_number: string;
  property_name: string;
  status: 'active' | 'inactive';
  role: 'tenant';
}

export interface TenantAuthResponse {
  access_token: string;
  token_type: string;
  role: 'tenant';
  tenant: TenantPortalUser;
}

export interface RoomTenantBrief {
  id: number;
  full_name: string;
  phone: string;
  monthly_rent: number;
  joining_date: string;
}

export interface Room {
  id: number;
  room_number: string;
  floor: string;
  room_type: string;
  capacity: number;
  occupied_beds: number;
  available_beds: number;
  monthly_rent: number;
  amenities: string;
  manual_status: 'active' | 'maintenance';
  room_status: 'Vacant' | 'Partially Occupied' | 'Full' | 'Maintenance';
  tenants: RoomTenantBrief[];
}

export type TenantPaymentStatus = 'Paid' | 'Partially Paid' | 'Pending' | 'Overdue' | 'Inactive';

export interface Tenant {
  id: number;
  full_name: string;
  phone: string;
  email: string;
  room_id: number | null;
  room_number: string;
  monthly_rent: number;
  security_deposit: number;
  joining_date: string;
  vacating_date: string | null;
  rent_due_day: number;
  status: 'active' | 'inactive';
  emergency_contact: string;
  notes: string;
  portal_active: boolean;
  current_month: string;
  current_month_expected: number;
  current_month_paid: number;
  current_month_balance: number;
  current_payment_status: TenantPaymentStatus;
  overdue_days: number;
  due_date: string | null;
}

export interface TenantMonthlyLedgerItem {
  billing_month: string;
  month_label: string;
  expected_amount: number;
  amount_paid: number;
  outstanding_balance: number;
  due_date: string;
  overdue_days: number;
  status: 'Paid' | 'Partially Paid' | 'Pending' | 'Overdue';
}

export type PaymentMethod = 'upi' | 'cash' | 'bank_transfer';
export type PaymentStatus = 'confirmed' | 'pending_verification' | 'failed';

export interface Payment {
  id: number;
  tenant_id: number;
  tenant_name: string;
  tenant_phone: string;
  room_id: number | null;
  room_number: string;
  billing_month: string;
  amount: number;
  payment_date: string;
  payment_method: PaymentMethod;
  transaction_reference: string;
  status: PaymentStatus;
  confirmed_at: string | null;
  notes: string;
  created_at: string;
}

export interface TenantDetail extends Tenant {
  monthly_ledger: TenantMonthlyLedgerItem[];
  payments: Payment[];
}

export interface PaymentsListResponse {
  items: Payment[];
  total_collected: number;
  collected_this_month: number;
  transaction_count: number;
  pending_verification_count: number;
}

export interface PendingRentItem {
  tenant_id: number;
  tenant_name: string;
  phone: string;
  room_id: number | null;
  room_number: string;
  billing_month: string;
  month_label: string;
  monthly_rent: number;
  amount_paid: number;
  outstanding_balance: number;
  due_date: string;
  overdue_days: number;
  status: 'Pending' | 'Partially Paid' | 'Overdue';
  last_reminded_at: string | null;
  suggested_message: string;
}

export interface PendingRentSummary {
  items: PendingRentItem[];
  total_outstanding: number;
  pending_count: number;
  partially_paid_count: number;
  overdue_count: number;
}

export interface MonthlyCollectionPoint {
  billing_month: string;
  month_label: string;
  expected_rent: number;
  collected_rent: number;
  outstanding_rent: number;
  collection_rate: number;
}

export interface StatusBreakdownItem {
  status: 'Paid' | 'Partially Paid' | 'Pending';
  count: number;
  amount: number;
  percentage: number;
}

export interface DashboardSummary {
  selected_month: string;
  selected_month_label: string;
  expected_rent: number;
  collected_rent: number;
  outstanding_rent: number;
  collection_rate: number;
  active_tenants: number;
  total_beds: number;
  occupied_beds: number;
  occupancy_rate: number;
  pending_verification_count: number;
  overdue_tenants_count: number;
  monthly_series: MonthlyCollectionPoint[];
  status_breakdown: StatusBreakdownItem[];
  recent_transactions: Payment[];
  pending_rent_items: PendingRentItem[];
}

export interface NotificationAlert {
  id: string;
  type: 'verification' | 'overdue';
  title: string;
  detail: string;
  route: string;
}

export interface MonthlyReportRow {
  billing_month: string;
  month_label: string;
  active_residents: number;
  expected_rent: number;
  collected_rent: number;
  outstanding_rent: number;
  collection_rate: number;
  paid_count: number;
  partial_count: number;
  pending_count: number;
}

export interface PaymentMethodReportRow {
  payment_method: PaymentMethod;
  label: string;
  transaction_count: number;
  total_amount: number;
  share_percentage: number;
}

export interface ReportsResponse {
  selected_month: string;
  monthly_report: MonthlyReportRow[];
  outstanding_report: PendingRentItem[];
  payment_methods: PaymentMethodReportRow[];
  tenant_history: Payment[];
}

export interface PropertySettings {
  owner_name: string;
  owner_email: string;
  owner_phone: string;
  property_name: string;
  property_address: string;
  contact_phone: string;
  upi_id: string;
  default_monthly_rent: number;
  default_security_deposit: number;
  default_due_day: number;
  grace_period_days: number;
  reminder_channel: string;
  auto_reminder_enabled: boolean;
  reminder_days_before: number;
  reminder_template: string;
}

export interface ReminderItem {
  id: number;
  tenant_id: number;
  billing_month: string;
  channel: string;
  message_text: string;
  sent_at: string;
}

export interface TenantRoomSummary {
  room_number: string;
  floor: string;
  room_type: string;
  capacity: number;
  occupied_beds: number;
  amenities: string;
}

export interface TenantPortalDashboard {
  tenant: TenantPortalUser;
  property_name: string;
  property_address: string;
  owner_name: string;
  owner_phone: string;
  upi_id: string;
  monthly_rent: number;
  security_deposit: number;
  joining_date: string;
  rent_due_day: number;
  emergency_contact: string;
  room: TenantRoomSummary | null;
  current_month: string;
  current_month_label: string;
  current_month_expected: number;
  current_month_paid: number;
  current_month_balance: number;
  current_payment_status: TenantPaymentStatus;
  due_date: string | null;
  overdue_days: number;
  total_paid_all_time: number;
  awaiting_verification_count: number;
  monthly_ledger: TenantMonthlyLedgerItem[];
  payments: Payment[];
  reminders: ReminderItem[];
}

