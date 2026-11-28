/**
 * api.js — API client for Sarvdnya Glass Billing
 * Set REACT_APP_API_URL in frontend/.env to your API Gateway base URL.
 */

const BASE_URL = process.env.REACT_APP_API_URL;

if (!BASE_URL) {
  console.error('[api] REACT_APP_API_URL is not set. Add it to frontend/.env');
}

async function request(path, { method = 'GET', token = null, body = null } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers['Authorization'] = `Bearer ${token}`;

  const res = await fetch(`${BASE_URL}${path}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });

  const data = await res.json().catch(() => ({}));

  if (!res.ok) {
    const msg = data.error || data.message || `HTTP ${res.status}`;
    throw new Error(msg);
  }

  return data;
}

export async function login(username, password) {
  return request('/auth/login', { method: 'POST', body: { username, password } });
}

export async function listInvoices(token, filters = {}) {
  const qs = new URLSearchParams(filters).toString();
  return request(`/invoices${qs ? '?' + qs : ''}`, { token });
}

export async function getInvoice(token, invoiceId) {
  return request(`/invoices/${invoiceId}`, { token });
}

export async function createInvoice(token, payload) {
  return request('/invoices', { method: 'POST', token, body: payload });
}

export async function updateInvoice(token, invoiceId, payload) {
  return request(`/invoices/${invoiceId}`, { method: 'PUT', token, body: payload });
}

export async function deleteInvoice(token, invoiceId) {
  return request(`/invoices/${invoiceId}`, { method: 'DELETE', token });
}
