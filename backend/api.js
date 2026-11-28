/**
 * api.js  —  API client for Sarvdnya Glass Billing
 *
 * Replace BASE_URL with your API Gateway URL from the CloudFormation output.
 * Import this file into your React app and swap the demo in-memory store.
 *
 * Usage:
 *   import api from './api';
 *   const { token } = await api.login('demo', 'demo123');
 *   const { invoices } = await api.listInvoices(token);
 */

const BASE_URL = process.env.REACT_APP_API_URL || "https://<your-api-id>.execute-api.ap-south-1.amazonaws.com/prod";

// ─── helpers ────────────────────────────────────────────────────────────────

async function request(path, { method = "GET", token = null, body = null } = {}) {
  const headers = { "Content-Type": "application/json" };
  if (token) headers["Authorization"] = `Bearer ${token}`;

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

// ─── Auth ────────────────────────────────────────────────────────────────────

/**
 * Login
 * @param {string} username
 * @param {string} password
 * @returns {{ token: string, username: string, expiresAt: string }}
 */
async function login(username, password) {
  return request("/auth/login", {
    method: "POST",
    body: { username, password },
  });
}

// ─── Invoices ────────────────────────────────────────────────────────────────

/**
 * List all invoices for the authenticated user.
 * @param {string} token
 * @param {{ from?: string, to?: string }} [filters]   YYYY-MM-DD date range
 * @returns {{ invoices: Invoice[], count: number }}
 */
async function listInvoices(token, filters = {}) {
  const qs = new URLSearchParams(filters).toString();
  return request(`/invoices${qs ? "?" + qs : ""}`, { token });
}

/**
 * Get a single invoice by ID.
 * @param {string} token
 * @param {string} invoiceId
 * @returns {{ invoice: Invoice }}
 */
async function getInvoice(token, invoiceId) {
  return request(`/invoices/${invoiceId}`, { token });
}

/**
 * Create a new invoice.
 * @param {string} token
 * @param {{
 *   customer_name: string,
 *   customer_phone: string,
 *   date: string,          // YYYY-MM-DD
 *   items: Array<{ item: string, qty: number, rate: number }>
 * }} payload
 * @returns {{ invoice_id: string, total: number }}
 */
async function createInvoice(token, payload) {
  return request("/invoices", { method: "POST", token, body: payload });
}

/**
 * Delete an invoice.
 * @param {string} token
 * @param {string} invoiceId
 * @returns {{ message: string }}
 */
async function deleteInvoice(token, invoiceId) {
  return request(`/invoices/${invoiceId}`, { method: "DELETE", token });
}

// ─── Export ──────────────────────────────────────────────────────────────────

const api = { login, listInvoices, getInvoice, createInvoice, deleteInvoice };
export default api;

/**
 * @typedef {Object} Invoice
 * @property {string}  username
 * @property {string}  invoice_id
 * @property {string}  customer_name
 * @property {string}  customer_phone
 * @property {string}  date           YYYY-MM-DD
 * @property {number}  total
 * @property {Item[]}  items
 * @property {string}  created_at     ISO-8601
 * @property {string}  updated_at     ISO-8601
 */

/**
 * @typedef {Object} Item
 * @property {string} item
 * @property {number} qty
 * @property {number} rate
 * @property {number} total
 */
