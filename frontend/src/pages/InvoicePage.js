import React, { useState } from 'react';
import { createInvoice } from '../api';
import { generateInvoicePDF } from '../utils/pdfGenerator';
import Navbar from '../components/Navbar';
import styles from './InvoicePage.module.css';

const emptyItem = () => ({ item: '', qty: '', rate: '' });
const todayISO  = () => new Date().toISOString().split('T')[0];

export default function InvoicePage() {
  const token = sessionStorage.getItem('token');

  const [customerName,  setCustomerName]  = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [date,          setDate]          = useState(todayISO());
  const [items,         setItems]         = useState([emptyItem()]);
  const [saving,        setSaving]        = useState(false);
  const [error,         setError]         = useState('');
  const [success,       setSuccess]       = useState('');

  const updateItem = (idx, field, value) =>
    setItems((prev) => prev.map((it, i) => (i === idx ? { ...it, [field]: value } : it)));
  const addItem    = () => setItems((prev) => [...prev, emptyItem()]);
  const removeItem = (idx) => setItems((prev) => prev.filter((_, i) => i !== idx));

  const rowTotal   = (it) => (parseFloat(it.qty) || 0) * (parseFloat(it.rate) || 0);
  const grandTotal = items.reduce((s, it) => s + rowTotal(it), 0);

  const validItems = () =>
    items.filter((it) => it.item.trim() && parseFloat(it.qty) > 0 && parseFloat(it.rate) > 0);

  function validate() {
    if (!customerName.trim()) return 'Customer name is required.';
    if (!date)                return 'Date is required.';
    if (!validItems().length) return 'Add at least one valid item (name, qty, rate).';
    return null;
  }

  async function handleSaveAndShare() {
    const err = validate();
    if (err) return setError(err);
    setError(''); setSuccess('');
    setSaving(true);

    const pdfData = {
      customer_name:  customerName.trim(),
      customer_phone: customerPhone.trim(),
      date,
      items: validItems().map((it) => ({
        item:  it.item.trim(),
        qty:   parseFloat(it.qty),
        rate:  parseFloat(it.rate),
        total: rowTotal(it),
      })),
      total: grandTotal,
    };

    // Step 1: try to save
    try {
      const res = await createInvoice(token, {
        customer_name:  pdfData.customer_name,
        customer_phone: pdfData.customer_phone,
        date:           pdfData.date,
        items: pdfData.items.map(({ item, qty, rate }) => ({ item, qty, rate })),
      });
      pdfData.invoice_id = res.invoice_id;
      setSuccess(`Invoice ${res.invoice_id} saved successfully!`);
    } catch (saveErr) {
      setError(saveErr.message || 'Failed to save invoice. Generating PDF anyway…');
      pdfData.invoice_id = null;
    } finally {
      setSaving(false);
    }

    // Step 2: always generate & share PDF
    try {
      await generateInvoicePDF(pdfData);
    } catch (pdfErr) {
      setError((prev) =>
        prev
          ? `${prev} | PDF error: ${pdfErr.message || 'PDF generation failed.'}`
          : pdfErr.message || 'PDF generation failed.'
      );
    }
  }

  function handleClear() {
    setCustomerName(''); setCustomerPhone('');
    setDate(todayISO()); setItems([emptyItem()]);
    setError(''); setSuccess('');
  }

  return (
    <div className={styles.page}>
      <Navbar />

      <div className={styles.container}>

        {/* ── Page header ── */}
        <div className={styles.pageHeader}>
          <h1 className={styles.pageTitle}>New <span>Invoice</span></h1>
          <span className={styles.draftBadge}>Draft</span>
        </div>

        {/* ── Bill To ── */}
        <div className={styles.card}>
          <div className={styles.sectionHeader}>
            <div className={styles.sectionIcon}>
              <svg width="13" height="13" viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg">
                <circle cx="8" cy="5.5" r="2.5" stroke="#c9a84c" strokeWidth="1.4"/>
                <path d="M2.5 13.5c0-3.038 2.462-5.5 5.5-5.5s5.5 2.462 5.5 5.5" stroke="#c9a84c" strokeWidth="1.4" strokeLinecap="round"/>
              </svg>
            </div>
            <span className={styles.sectionTitle}>Bill To</span>
          </div>

          <div className={styles.row2}>
            <div className={styles.field}>
              <label className={styles.label} htmlFor="cname">Customer Name</label>
              <input
                id="cname"
                className={styles.input}
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                placeholder="e.g. Pavan Kumar"
                autoComplete="off"
              />
            </div>
            <div className={styles.field}>
              <label className={styles.label} htmlFor="idate">Invoice Date</label>
              <input
                id="idate"
                className={styles.input}
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
              />
            </div>
          </div>

          <div className={styles.field} style={{ marginTop: '1rem' }}>
            <label className={styles.label} htmlFor="phone">Phone Number</label>
            <input
              id="phone"
              className={`${styles.input} ${styles.phoneInput}`}
              value={customerPhone}
              onChange={(e) => setCustomerPhone(e.target.value)}
              placeholder="e.g. 9177984753"
              type="tel"
              autoComplete="tel"
            />
          </div>
        </div>

        {/* ── Line Items ── */}
        <div className={styles.card}>
          <div className={styles.sectionHeader}>
            <div className={styles.sectionIcon}>
              <svg width="13" height="13" viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg">
                <rect x="1.5" y="1.5" width="13" height="13" rx="2" stroke="#c9a84c" strokeWidth="1.4"/>
                <path d="M4.5 5.5h7M4.5 8h7M4.5 10.5h4" stroke="#c9a84c" strokeWidth="1.4" strokeLinecap="round"/>
              </svg>
            </div>
            <span className={styles.sectionTitle}>Line Items</span>
          </div>

          {/* Desktop table */}
          <div className={styles.tableWrap}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th className={styles.thItem}>Item Description</th>
                  <th className={styles.thNum}>Qty</th>
                  <th className={styles.thNum}>Rate (Rs.)</th>
                  <th className={styles.thNum}>Total (Rs.)</th>
                  <th className={styles.thAction}></th>
                </tr>
              </thead>
              <tbody>
                {items.map((it, idx) => (
                  <tr key={idx} className={styles.itemRow}>
                    <td>
                      <input
                        className={styles.cellInput}
                        value={it.item}
                        onChange={(e) => updateItem(idx, 'item', e.target.value)}
                        placeholder="Item name"
                        aria-label="Item name"
                      />
                    </td>
                    <td>
                      <input
                        className={`${styles.cellInput} ${styles.numInput}`}
                        value={it.qty}
                        onChange={(e) => updateItem(idx, 'qty', e.target.value)}
                        placeholder="0"
                        type="number"
                        min="0"
                        inputMode="decimal"
                        aria-label="Quantity"
                      />
                    </td>
                    <td>
                      <input
                        className={`${styles.cellInput} ${styles.numInput}`}
                        value={it.rate}
                        onChange={(e) => updateItem(idx, 'rate', e.target.value)}
                        placeholder="0.00"
                        type="number"
                        min="0"
                        step="0.01"
                        inputMode="decimal"
                        aria-label="Rate"
                      />
                    </td>
                    <td className={styles.totalCell}>{rowTotal(it).toFixed(2)}</td>
                    <td>
                      {items.length > 1 && (
                        <button
                          className={styles.removeBtn}
                          onClick={() => removeItem(idx)}
                          aria-label="Remove item"
                        >✕</button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Mobile cards */}
          <div className={styles.mobileItems}>
            {items.map((it, idx) => (
              <div key={idx} className={styles.mobileItem}>
                <div className={styles.mobileItemHeader}>
                  <span className={styles.mobileItemNum}>#{idx + 1}</span>
                  <input
                    className={styles.mobileItemName}
                    value={it.item}
                    onChange={(e) => updateItem(idx, 'item', e.target.value)}
                    placeholder="Item description"
                    aria-label="Item name"
                  />
                  {items.length > 1 && (
                    <button
                      className={styles.removeBtn}
                      onClick={() => removeItem(idx)}
                      aria-label="Remove item"
                    >✕</button>
                  )}
                </div>
                <div className={styles.mobileItemRow}>
                  <div className={styles.mobileItemField}>
                    <span className={styles.mobileItemLabel}>Qty</span>
                    <input
                      className={styles.mobileItemInput}
                      value={it.qty}
                      onChange={(e) => updateItem(idx, 'qty', e.target.value)}
                      placeholder="0"
                      type="number"
                      min="0"
                      inputMode="decimal"
                      aria-label="Quantity"
                    />
                  </div>
                  <div className={styles.mobileItemField}>
                    <span className={styles.mobileItemLabel}>Rate (Rs.)</span>
                    <input
                      className={styles.mobileItemInput}
                      value={it.rate}
                      onChange={(e) => updateItem(idx, 'rate', e.target.value)}
                      placeholder="0.00"
                      type="number"
                      min="0"
                      step="0.01"
                      inputMode="decimal"
                      aria-label="Rate"
                    />
                  </div>
                  <div className={styles.mobileItemField}>
                    <span className={styles.mobileItemLabel}>Total</span>
                    <div className={styles.mobileItemTotal}>{rowTotal(it).toFixed(2)}</div>
                  </div>
                </div>
              </div>
            ))}
          </div>

          <button className={styles.addItemBtn} onClick={addItem}>
            + Add Line Item
          </button>
        </div>

        {/* ── Grand Total ── */}
        <div className={styles.totalBar}>
          <span className={styles.totalLabel}>Total Amount</span>
          <span className={styles.totalValue}>Rs. {grandTotal.toFixed(2)}</span>
        </div>

        {error   && <p className={styles.error}>⚠ {error}</p>}
        {success && <p className={styles.success}>✓ {success}</p>}

        {/* ── Actions ── */}
        <div className={styles.actions}>
          <button className={styles.btnSecondary} onClick={handleClear}>
            Clear
          </button>
          <button
            className={styles.btnPrimary}
            onClick={handleSaveAndShare}
            disabled={saving}
          >
            {saving
              ? 'Saving…'
              : navigator.canShare
                ? 'Save & Share Invoice'
                : 'Save & Download PDF'}
          </button>
        </div>

      </div>
    </div>
  );
}
