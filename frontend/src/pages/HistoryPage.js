import React, { useState, useEffect, useCallback } from 'react';
import { listInvoices, deleteInvoice, updateInvoice } from '../api';
import { generateInvoicePDF } from '../utils/pdfGenerator';
import Navbar from '../components/Navbar';
import styles from './HistoryPage.module.css';

function fmtDate(d) {
  if (!d) return '—';
  const [y, m, day] = d.split('-');
  return `${day}/${m}/${y}`;
}

const emptyItem = () => ({ item: '', qty: '', rate: '' });

/* ── EditPanel — inline editor for a single invoice ── */
function EditPanel({ inv, token, onSaved, onCancel }) {
  const [customerName,  setCustomerName]  = useState(inv.customer_name  || '');
  const [customerPhone, setCustomerPhone] = useState(inv.customer_phone || '');
  const [date,          setDate]          = useState(inv.date           || '');
  const [items,         setItems]         = useState(
    (inv.items || []).map((it) => ({
      item: it.item,
      qty:  String(parseFloat(it.qty)),
      rate: String(parseFloat(it.rate)),
    }))
  );
  const [saving, setSaving] = useState(false);
  const [error,  setError]  = useState('');

  const updateItem = (idx, field, val) =>
    setItems((prev) => prev.map((it, i) => (i === idx ? { ...it, [field]: val } : it)));
  const addItem    = () => setItems((prev) => [...prev, emptyItem()]);
  const removeItem = (idx) => setItems((prev) => prev.filter((_, i) => i !== idx));

  const rowTotal   = (it) => (parseFloat(it.qty) || 0) * (parseFloat(it.rate) || 0);
  const grandTotal = items.reduce((s, it) => s + rowTotal(it), 0);

  const validItems = items.filter(
    (it) => it.item.trim() && parseFloat(it.qty) > 0 && parseFloat(it.rate) > 0
  );

  async function handleSave() {
    if (!customerName.trim()) return setError('Customer name is required.');
    if (!date)                return setError('Date is required.');
    if (!validItems.length)   return setError('Add at least one valid item.');
    setError(''); setSaving(true);
    try {
      await updateInvoice(token, inv.invoice_id, {
        customer_name:  customerName.trim(),
        customer_phone: customerPhone.trim(),
        date,
        items: validItems.map((it) => ({
          item: it.item.trim(),
          qty:  parseFloat(it.qty),
          rate: parseFloat(it.rate),
        })),
      });
      // Build updated invoice object for PDF / parent refresh
      const updated = {
        ...inv,
        customer_name:  customerName.trim(),
        customer_phone: customerPhone.trim(),
        date,
        items: validItems.map((it) => ({
          item:  it.item.trim(),
          qty:   parseFloat(it.qty),
          rate:  parseFloat(it.rate),
          total: rowTotal(it),
        })),
        total: grandTotal,
      };
      onSaved(updated);
    } catch (e) {
      setError(e.message || 'Failed to save.');
    } finally {
      setSaving(false);
    }
  }

  async function handleSaveAndShare() {
    if (!customerName.trim()) return setError('Customer name is required.');
    if (!date)                return setError('Date is required.');
    if (!validItems.length)   return setError('Add at least one valid item.');
    setError(''); setSaving(true);
    try {
      await updateInvoice(token, inv.invoice_id, {
        customer_name:  customerName.trim(),
        customer_phone: customerPhone.trim(),
        date,
        items: validItems.map((it) => ({
          item: it.item.trim(),
          qty:  parseFloat(it.qty),
          rate: parseFloat(it.rate),
        })),
      });
      const updated = {
        ...inv,
        customer_name:  customerName.trim(),
        customer_phone: customerPhone.trim(),
        date,
        items: validItems.map((it) => ({
          item:  it.item.trim(),
          qty:   parseFloat(it.qty),
          rate:  parseFloat(it.rate),
          total: rowTotal(it),
        })),
        total: grandTotal,
      };
      onSaved(updated);
      // Generate PDF after save
      await generateInvoicePDF(updated).catch(() => {});
    } catch (e) {
      setError(e.message || 'Failed to save.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className={styles.editPanel}>
      <div className={styles.editTitle}>✏️ Edit Invoice — {inv.invoice_id}</div>

      {/* Customer fields */}
      <div className={styles.editGrid}>
        <div className={styles.editField}>
          <label className={styles.editLabel}>Customer Name</label>
          <input
            className={styles.editInput}
            value={customerName}
            onChange={(e) => setCustomerName(e.target.value)}
            placeholder="Customer name"
          />
        </div>
        <div className={styles.editField}>
          <label className={styles.editLabel}>Invoice Date</label>
          <input
            className={styles.editInput}
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
          />
        </div>
        <div className={styles.editField} style={{ gridColumn: '1 / -1' }}>
          <label className={styles.editLabel}>Phone Number</label>
          <input
            className={styles.editInput}
            value={customerPhone}
            onChange={(e) => setCustomerPhone(e.target.value)}
            placeholder="Phone number"
            type="tel"
          />
        </div>
      </div>

      {/* Items */}
      <div className={styles.editItemsHeader}>
        <span className={styles.editItemsHeaderLabel}>Item</span>
        <span className={styles.editItemsHeaderLabel} style={{ textAlign: 'right' }}>Qty</span>
        <span className={styles.editItemsHeaderLabel} style={{ textAlign: 'right' }}>Rate</span>
        <span className={styles.editItemsHeaderLabel} style={{ textAlign: 'right' }}>Total</span>
        <span />
      </div>

      {items.map((it, idx) => (
        <div key={idx} className={styles.editItemRow}>
          <input
            className={styles.editCellInput}
            value={it.item}
            onChange={(e) => updateItem(idx, 'item', e.target.value)}
            placeholder="Item name"
            aria-label="Item name"
          />
          <input
            className={`${styles.editCellInput} ${styles.editCellInputNum}`}
            value={it.qty}
            onChange={(e) => updateItem(idx, 'qty', e.target.value)}
            placeholder="0"
            type="number"
            min="0"
            inputMode="decimal"
            aria-label="Quantity"
          />
          <input
            className={`${styles.editCellInput} ${styles.editCellInputNum}`}
            value={it.rate}
            onChange={(e) => updateItem(idx, 'rate', e.target.value)}
            placeholder="0.00"
            type="number"
            min="0"
            step="0.01"
            inputMode="decimal"
            aria-label="Rate"
          />
          <span className={styles.editRowTotal}>{rowTotal(it).toFixed(2)}</span>
          {items.length > 1 && (
            <button
              className={styles.editRemoveBtn}
              onClick={() => removeItem(idx)}
              aria-label="Remove item"
            >✕</button>
          )}
        </div>
      ))}

      <button className={styles.editAddItemBtn} onClick={addItem}>
        ＋ Add Item
      </button>

      {/* Grand total */}
      <div className={styles.editTotalRow}>
        <span className={styles.editTotalLabel}>Total</span>
        <span className={styles.editTotalValue}>Rs. {grandTotal.toFixed(2)}</span>
      </div>

      {error && <p className={styles.editError}>⚠️ {error}</p>}

      {/* Actions */}
      <div className={styles.editActions}>
        <button className={styles.editCancelBtn} onClick={onCancel}>
          Cancel
        </button>
        <button
          className={styles.editSaveBtn}
          onClick={handleSave}
          disabled={saving}
          style={{ background: '#374151' }}
        >
          {saving ? 'Saving…' : '💾 Save'}
        </button>
        <button
          className={styles.editSaveBtn}
          onClick={handleSaveAndShare}
          disabled={saving}
        >
          {saving ? 'Saving…' : navigator.canShare ? '📤 Save & Share' : '📄 Save & PDF'}
        </button>
      </div>
    </div>
  );
}

/* ══════════════════════════════════════════════════════════════════
   HISTORY PAGE
   ══════════════════════════════════════════════════════════════════ */
export default function HistoryPage() {
  const token = sessionStorage.getItem('token');

  const [invoices,   setInvoices]   = useState([]);
  const [loading,    setLoading]    = useState(true);
  const [error,      setError]      = useState('');
  const [filterFrom, setFilterFrom] = useState('');
  const [filterTo,   setFilterTo]   = useState('');
  const [expandedId, setExpandedId] = useState(null);
  const [editingId,  setEditingId]  = useState(null);
  const [deletingId, setDeletingId] = useState(null);

  const fetchInvoices = useCallback(async () => {
    setLoading(true); setError('');
    try {
      const filters = {};
      if (filterFrom) filters.from = filterFrom;
      if (filterTo)   filters.to   = filterTo;
      const data = await listInvoices(token, filters);
      setInvoices(data.invoices || []);
    } catch (err) {
      setError(err.message || 'Failed to load invoices.');
    } finally {
      setLoading(false);
    }
  }, [token, filterFrom, filterTo]);

  useEffect(() => { fetchInvoices(); }, [fetchInvoices]);

  async function handleDelete(invoiceId) {
    if (!window.confirm('Delete this invoice? This cannot be undone.')) return;
    setDeletingId(invoiceId);
    try {
      await deleteInvoice(token, invoiceId);
      setInvoices((prev) => prev.filter((inv) => inv.invoice_id !== invoiceId));
      if (expandedId === invoiceId) setExpandedId(null);
      if (editingId  === invoiceId) setEditingId(null);
    } catch (err) {
      alert(err.message || 'Failed to delete invoice.');
    } finally {
      setDeletingId(null);
    }
  }

  function handleDownloadPDF(inv) {
    generateInvoicePDF({
      invoice_id:     inv.invoice_id,
      customer_name:  inv.customer_name,
      customer_phone: inv.customer_phone,
      date:           inv.date,
      items: (inv.items || []).map((it) => ({
        item:  it.item,
        qty:   parseFloat(it.qty),
        rate:  parseFloat(it.rate),
        total: parseFloat(it.total),
      })),
      total: parseFloat(inv.total),
    }).catch((e) => alert(e.message || 'PDF generation failed.'));
  }

  function handleSaved(updatedInv) {
    setInvoices((prev) =>
      prev.map((inv) => (inv.invoice_id === updatedInv.invoice_id ? updatedInv : inv))
    );
    setEditingId(null);
  }

  const toggleExpand = (id) => {
    setExpandedId((prev) => (prev === id ? null : id));
    if (editingId === id) setEditingId(null);
  };

  return (
    <div className={styles.page}>
      <Navbar />

      <div className={styles.container}>

        {/* Header */}
        <div className={styles.pageHeader}>
          <h1 className={styles.pageTitle}>Invoice <span>History</span></h1>
          {!loading && (
            <span className={styles.countBadge}>
              {invoices.length} invoice{invoices.length !== 1 ? 's' : ''}
            </span>
          )}
        </div>

        {/* Filters */}
        <div className={styles.filterCard}>
          <div className={styles.filterField}>
            <label className={styles.filterLabel}>From Date</label>
            <input
              type="date"
              className={styles.filterInput}
              value={filterFrom}
              onChange={(e) => setFilterFrom(e.target.value)}
            />
          </div>
          <div className={styles.filterField}>
            <label className={styles.filterLabel}>To Date</label>
            <input
              type="date"
              className={styles.filterInput}
              value={filterTo}
              onChange={(e) => setFilterTo(e.target.value)}
            />
          </div>
          <div className={styles.filterActions}>
            <button className={styles.filterBtn} onClick={fetchInvoices}>
              🔍 Search
            </button>
            <button
              className={styles.clearBtn}
              onClick={() => { setFilterFrom(''); setFilterTo(''); }}
            >
              Clear
            </button>
          </div>
        </div>

        {/* Loading */}
        {loading && (
          <div className={styles.loading}>
            <div className={styles.spinner} />
            <span>Loading invoices…</span>
          </div>
        )}

        {/* Error */}
        {error && <p className={styles.error}>⚠ {error}</p>}

        {/* Empty */}
        {!loading && !error && invoices.length === 0 && (
          <div className={styles.empty}>
            <div className={styles.emptyIcon}>📋</div>
            <p className={styles.emptyTitle}>No invoices found</p>
            <p className={styles.emptyText}>Create your first invoice to see it here.</p>
          </div>
        )}

        {/* List */}
        {!loading && invoices.length > 0 && (
          <div className={styles.list}>
            {invoices.map((inv, index) => {
              const isOpen    = expandedId === inv.invoice_id;
              const isEditing = editingId  === inv.invoice_id;

              return (
                <div
                  key={inv.invoice_id}
                  className={`${styles.invoiceCard} ${isOpen ? styles.invoiceCardOpen : ''}`}
                  style={{ animationDelay: `${index * 0.04}s` }}
                >
                  {/* Summary row */}
                  <div
                    className={styles.summaryRow}
                    onClick={() => toggleExpand(inv.invoice_id)}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => e.key === 'Enter' && toggleExpand(inv.invoice_id)}
                    aria-expanded={isOpen}
                  >
                    <div className={styles.summaryLeft}>
                      <span className={styles.invoiceId}>{inv.invoice_id}</span>
                      <span className={styles.customerName}>{inv.customer_name}</span>
                      {inv.customer_phone && (
                        <span className={styles.phone}>{inv.customer_phone}</span>
                      )}
                    </div>
                    <div className={styles.summaryRight}>
                      <span className={styles.invDate}>{fmtDate(inv.date)}</span>
                      <span className={styles.invTotal}>Rs. {parseFloat(inv.total).toFixed(2)}</span>
                      <span className={`${styles.chevron} ${isOpen ? styles.chevronOpen : ''}`}>▼</span>
                    </div>
                  </div>

                  {/* Detail panel */}
                  {isOpen && !isEditing && (
                    <div className={styles.detail}>
                      {/* Desktop table */}
                      <div className={styles.detailTableWrap}>
                        <table className={styles.detailTable}>
                          <thead>
                            <tr>
                              <th>#</th>
                              <th>Item</th>
                              <th className={styles.numCol}>Qty</th>
                              <th className={styles.numCol}>Rate</th>
                              <th className={styles.numCol}>Total</th>
                            </tr>
                          </thead>
                          <tbody>
                            {(inv.items || []).map((it, i) => (
                              <tr key={i}>
                                <td>{i + 1}</td>
                                <td>{it.item}</td>
                                <td className={styles.numCol}>{parseFloat(it.qty)}</td>
                                <td className={styles.numCol}>{parseFloat(it.rate).toFixed(2)}</td>
                                <td className={styles.numCol}>{parseFloat(it.total).toFixed(2)}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>

                      {/* Mobile cards */}
                      <div className={styles.mobileDetailItems}>
                        {(inv.items || []).map((it, i) => (
                          <div key={i} className={styles.mobileDetailItem}>
                            <div className={styles.mobileDetailName}>{it.item}</div>
                            <div className={styles.mobileDetailMeta}>
                              <span>Qty: {parseFloat(it.qty)}</span>
                              <span>Rate: {parseFloat(it.rate).toFixed(2)}</span>
                              <span className={styles.mobileDetailTotal}>
                                Rs. {parseFloat(it.total).toFixed(2)}
                              </span>
                            </div>
                          </div>
                        ))}
                      </div>

                      <div className={styles.detailActions}>
                        <button
                          className={styles.editBtn}
                          onClick={(e) => { e.stopPropagation(); setEditingId(inv.invoice_id); }}
                        >
                          ✏️ Edit
                        </button>
                        <button
                          className={styles.pdfBtn}
                          onClick={() => handleDownloadPDF(inv)}
                        >
                          {navigator.canShare ? '📤 Share / PDF' : '📄 Download PDF'}
                        </button>
                        <button
                          className={styles.deleteBtn}
                          onClick={() => handleDelete(inv.invoice_id)}
                          disabled={deletingId === inv.invoice_id}
                        >
                          {deletingId === inv.invoice_id ? 'Deleting…' : '🗑 Delete'}
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Edit panel */}
                  {isOpen && isEditing && (
                    <EditPanel
                      inv={inv}
                      token={token}
                      onSaved={handleSaved}
                      onCancel={() => setEditingId(null)}
                    />
                  )}
                </div>
              );
            })}
          </div>
        )}

      </div>
    </div>
  );
}
