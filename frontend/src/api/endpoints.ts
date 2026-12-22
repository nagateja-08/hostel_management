import { apiClient } from './client';
import type {
  AuthResponse,
  DashboardSummary,
  NotificationAlert,
  Owner,
  Payment,
  PaymentsListResponse,
  PendingRentSummary,
  PropertySettings,
  ReportsResponse,
  Room,
  Tenant,
  TenantAuthResponse,
  TenantDetail,
  TenantPortalDashboard,
  TenantPortalUser,
} from '../types';

export const authApi = {
  login: (email: string, password: string) =>
    apiClient.post<AuthResponse>('/auth/login', { email, password }).then((r) => r.data),
  register: (payload: {
    full_name: string;
    email: string;
    phone: string;
    password: string;
    property_name: string;
  }) => apiClient.post<AuthResponse>('/auth/register', payload).then((r) => r.data),
  me: () => apiClient.get<Owner>('/auth/me').then((r) => r.data),
  tenantLogin: (identifier: string, password: string) =>
    apiClient
      .post<TenantAuthResponse>('/auth/tenant/login', { identifier, password })
      .then((r) => r.data),
  tenantMe: () => apiClient.get<TenantPortalUser>('/auth/tenant/me').then((r) => r.data),
};

export const dashboardApi = {
  getSummary: (month?: string) =>
    apiClient.get<DashboardSummary>('/dashboard', { params: month ? { month } : {} }).then((r) => r.data),
  getNotifications: () =>
    apiClient.get<{ count: number; items: NotificationAlert[] }>('/notifications').then((r) => r.data),
};

export const roomsApi = {
  list: () => apiClient.get<Room[]>('/rooms').then((r) => r.data),
  create: (payload: {
    room_number: string;
    floor: string;
    room_type: string;
    capacity: number;
    monthly_rent: number;
    amenities: string;
    manual_status: 'active' | 'maintenance';
  }) => apiClient.post<Room>('/rooms', payload).then((r) => r.data),
  update: (
    roomId: number,
    payload: Partial<{
      room_number: string;
      floor: string;
      room_type: string;
      capacity: number;
      monthly_rent: number;
      amenities: string;
      manual_status: 'active' | 'maintenance';
    }>
  ) => apiClient.put<Room>(`/rooms/${roomId}`, payload).then((r) => r.data),
  updateOccupancy: (roomId: number, payload: { action: 'assign' | 'vacate'; tenant_id: number }) =>
    apiClient.post<Room>(`/rooms/${roomId}/occupancy`, payload).then((r) => r.data),
  remove: (roomId: number) => apiClient.delete(`/rooms/${roomId}`),
};

export const tenantsApi = {
  list: (params?: { search?: string; room_id?: number | ''; status?: string }) =>
    apiClient
      .get<Tenant[]>('/tenants', {
        params: {
          search: params?.search || undefined,
          room_id: params?.room_id || undefined,
          status: params?.status || 'all',
        },
      })
      .then((r) => r.data),
  getDetail: (id: number) => apiClient.get<TenantDetail>(`/tenants/${id}`).then((r) => r.data),
  create: (payload: {
    full_name: string;
    phone: string;
    email: string;
    room_id: number;
    monthly_rent: number;
    security_deposit: number;
    joining_date: string;
    rent_due_day: number;
    emergency_contact?: string;
    notes?: string;
    portal_password?: string;
    portal_active?: boolean;
  }) => apiClient.post<Tenant>('/tenants', payload).then((r) => r.data),
  update: (
    id: number,
    payload: Partial<{
      full_name: string;
      phone: string;
      email: string;
      room_id: number;
      monthly_rent: number;
      security_deposit: number;
      joining_date: string;
      vacating_date: string | null;
      rent_due_day: number;
      status: 'active' | 'inactive';
      emergency_contact: string;
      notes: string;
      portal_password: string;
      portal_active: boolean;
    }>
  ) => apiClient.put<Tenant>(`/tenants/${id}`, payload).then((r) => r.data),
  remove: (id: number) => apiClient.delete(`/tenants/${id}`),
};

export const paymentsApi = {
  list: (params?: {
    search?: string;
    payment_method?: string;
    status?: string;
    billing_month?: string;
    start_date?: string;
    end_date?: string;
  }) =>
    apiClient
      .get<PaymentsListResponse>('/payments', {
        params: {
          search: params?.search || undefined,
          payment_method: params?.payment_method || 'all',
          status: params?.status || 'all',
          billing_month: params?.billing_month || 'all',
          start_date: params?.start_date || undefined,
          end_date: params?.end_date || undefined,
        },
      })
      .then((r) => r.data),
  create: (payload: {
    tenant_id: number;
    billing_month: string;
    amount: number;
    payment_date: string;
    payment_method: 'upi' | 'cash' | 'bank_transfer';
    transaction_reference: string;
    owner_confirmed: boolean;
    notes?: string;
  }) => apiClient.post<Payment>('/payments', payload).then((r) => r.data),
  confirm: (id: number, payload: { status: 'confirmed' | 'failed'; transaction_reference?: string; notes?: string }) =>
    apiClient.patch<Payment>(`/payments/${id}/confirm`, payload).then((r) => r.data),
  remove: (id: number) => apiClient.delete(`/payments/${id}`),
  exportCsv: async (params?: {
    search?: string;
    payment_method?: string;
    status?: string;
    billing_month?: string;
    start_date?: string;
    end_date?: string;
  }) => {
    const res = await apiClient.get('/payments/export', {
      params: {
        search: params?.search || undefined,
        payment_method: params?.payment_method || 'all',
        status: params?.status || 'all',
        billing_month: params?.billing_month || 'all',
        start_date: params?.start_date || undefined,
        end_date: params?.end_date || undefined,
      },
      responseType: 'blob',
    });
    triggerBlobDownload(res.data, 'pg_paytrack_payments.csv');
  },
};

export const pendingRentApi = {
  list: (params?: { billing_month?: string; status?: string; search?: string }) =>
    apiClient
      .get<PendingRentSummary>('/pending-rent', {
        params: {
          billing_month: params?.billing_month || undefined,
          status: params?.status || 'all',
          search: params?.search || undefined,
        },
      })
      .then((r) => r.data),
  logReminder: (payload: { tenant_id: number; billing_month: string; message_text: string }) =>
    apiClient.post('/reminders', { ...payload, channel: 'whatsapp' }).then((r) => r.data),
};

export const reportsApi = {
  get: (params?: { month?: string; tenant_id?: number | '' }) =>
    apiClient
      .get<ReportsResponse>('/reports', {
        params: {
          month: params?.month || undefined,
          tenant_id: params?.tenant_id || undefined,
        },
      })
      .then((r) => r.data),
  exportCsv: async (reportType: 'monthly' | 'outstanding' | 'methods' | 'history', params?: { month?: string; tenant_id?: number | '' }) => {
    const res = await apiClient.get('/reports/export', {
      params: {
        report_type: reportType,
        month: params?.month || undefined,
        tenant_id: params?.tenant_id || undefined,
      },
      responseType: 'blob',
    });
    triggerBlobDownload(res.data, `pg_paytrack_${reportType}.csv`);
  },
};

export const settingsApi = {
  get: () => apiClient.get<PropertySettings>('/settings').then((r) => r.data),
  update: (payload: Partial<PropertySettings>) =>
    apiClient.put<PropertySettings>('/settings', payload).then((r) => r.data),
  changePassword: (current_password: string, new_password: string) =>
    apiClient.post('/settings/change-password', { current_password, new_password }).then((r) => r.data),
};

export const tenantPortalApi = {
  getDashboard: () =>
    apiClient.get<TenantPortalDashboard>('/tenant/dashboard').then((r) => r.data),
  submitPayment: (payload: {
    billing_month: string;
    amount: number;
    payment_date: string;
    payment_method: 'upi' | 'bank_transfer';
    transaction_reference: string;
    notes?: string;
  }) => apiClient.post<Payment>('/tenant/payments', payload).then((r) => r.data),
  changePassword: (current_password: string, new_password: string) =>
    apiClient
      .post('/tenant/change-password', { current_password, new_password })
      .then((r) => r.data),
};

function triggerBlobDownload(blobData: BlobPart, filename: string): void {
  const blob = new Blob([blobData], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
