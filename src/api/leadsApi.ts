export type LeadStatus = 'new' | 'contacted' | 'booked' | 'archived';

export interface LeadRecord {
  id: string;
  fullName: string;
  countryCode: string;
  phone: string;
  country: string;
  email: string;
  serviceValue: string;
  timeline?: string;
  arrivalDate?: string;
  message: string;
  status: LeadStatus;
  adminNotes: string;
  createdAt: string;
  langSubmitted: 'en' | 'ar' | 'de';
}

export interface CreateLeadInput {
  fullName: string;
  countryCode: string;
  phone: string;
  country: string;
  email: string;
  serviceValue: string;
  timeline?: string;
  arrivalDate?: string;
  message: string;
  langSubmitted: 'en' | 'ar' | 'de';
}

export class ApiError extends Error {
  status: number;
  code: string;

  constructor(message: string, status: number, code: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
  }
}

const API_BASE = '/api/leads.php';

async function requestJson<T>(
  query: string,
  options: RequestInit & { token?: string } = {}
): Promise<T> {
  const { token, headers, ...rest } = options;

  const res = await fetch(`${API_BASE}${query}`, {
    ...rest,
    cache: 'no-store',
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { 'X-Admin-Token': token } : {}),
      ...headers,
    },
  });

  let data: { ok?: boolean; error?: string } & Record<string, unknown>;
  try {
    data = await res.json();
  } catch {
    throw new ApiError('Server error', res.status, 'invalid_response');
  }

  if (!res.ok || !data?.ok) {
    const code = typeof data?.error === 'string' ? data.error : 'request_failed';
    throw new ApiError(code, res.status, code);
  }

  return data as unknown as T;
}

export async function getAuthStatus(): Promise<{ configured: boolean }> {
  const data = await requestJson<{ configured: boolean }>('?action=auth-status', {
    method: 'GET',
  });
  return { configured: Boolean(data.configured) };
}

export async function loginAdmin(pin: string): Promise<string> {
  const data = await requestJson<{ token: string }>('?action=login', {
    method: 'POST',
    body: JSON.stringify({ pin }),
  });
  return data.token;
}

export async function logoutAdmin(token: string): Promise<void> {
  await requestJson('?action=logout', {
    method: 'POST',
    token,
  });
}

export async function changeAdminPin(
  token: string,
  currentPin: string,
  newPin: string
): Promise<void> {
  await requestJson('?action=change-pin', {
    method: 'POST',
    token,
    body: JSON.stringify({ currentPin, newPin }),
  });
}

export async function createLead(input: CreateLeadInput): Promise<LeadRecord> {
  const data = await requestJson<{ lead: LeadRecord }>('?action=create', {
    method: 'POST',
    body: JSON.stringify(input),
  });
  return data.lead;
}

export async function fetchLeads(token: string): Promise<LeadRecord[]> {
  const data = await requestJson<{ leads: LeadRecord[] }>('?action=list', {
    method: 'GET',
    token,
  });
  return data.leads;
}

export async function updateLead(
  token: string,
  id: string,
  patch: { status?: LeadStatus; adminNotes?: string }
): Promise<LeadRecord> {
  const data = await requestJson<{ lead: LeadRecord }>('?action=update', {
    method: 'POST',
    token,
    body: JSON.stringify({ id, ...patch }),
  });
  return data.lead;
}

export async function deleteLead(token: string, id: string): Promise<void> {
  await requestJson('?action=delete', {
    method: 'POST',
    token,
    body: JSON.stringify({ id }),
  });
}
