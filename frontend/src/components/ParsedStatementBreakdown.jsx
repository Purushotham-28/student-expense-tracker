import React, { useState, useEffect, useMemo } from 'react';
import { transactionService } from '../api';
import './ParsedStatementBreakdown.css';

const EXPENSE_CATEGORIES = [
  'Food',
  'Travel',
  'Groceries/Shopping',
  'Subscriptions',
  'Rent/Hostel',
  'Academics',
  'Stationery',
  'Utilities',
  'Friend/Split',
  'Entertainment',
  'Other',
];

export default function ParsedStatementBreakdown({
  statement,
  initialDebits = [],
  initialCredits = [],
  onClose,
  onChanged,
}) {
  const [debits, setDebits] = useState(initialDebits);
  const [credits, setCredits] = useState(initialCredits);
  const [activeTab, setActiveTab] = useState(initialDebits.length > 0 ? 'debits' : 'credits');
  const [selectedIds, setSelectedIds] = useState(new Set());
  const [busyMap, setBusyMap] = useState({});
  const [bulkBusy, setBulkBusy] = useState(false);
  const [feedback, setFeedback] = useState(null);

  useEffect(() => {
    setDebits(initialDebits);
    setCredits(initialCredits);
    setSelectedIds(new Set());
    setActiveTab(initialDebits.length > 0 ? 'debits' : 'credits');
  }, [statement?.id, initialDebits, initialCredits]);

  const showFeedback = (msg, type = 'success') => {
    setFeedback({ msg, type });
    setTimeout(() => setFeedback(null), 3500);
  };

  const totals = useMemo(() => {
    const activeDebits = debits.filter((t) => !t.is_deleted && !t.is_duplicate);
    const activeCredits = credits.filter((t) => !t.is_deleted && !t.is_duplicate);
    const offsetCredits = activeCredits.filter((t) => t.deduct_from_spend);
    const incomeCredits = activeCredits.filter((t) => !t.deduct_from_spend);

    const debitSum = activeDebits.reduce((s, t) => s + parseFloat(t.amount || 0), 0);
    const incomeSum = incomeCredits.reduce((s, t) => s + parseFloat(t.amount || 0), 0);
    const offsetSum = offsetCredits.reduce((s, t) => s + parseFloat(t.amount || 0), 0);
    const netSpend = Math.max(0, debitSum - offsetSum);

    return {
      debitCount: activeDebits.length,
      creditCount: activeCredits.length,
      offsetCount: offsetCredits.length,
      debitSum,
      incomeSum,
      offsetSum,
      netSpend,
    };
  }, [debits, credits]);

  const currentList = activeTab === 'debits' ? debits : credits;
  const selectableRows = currentList.filter((t) => !t.is_deleted);

  const toggleSelect = (id) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleSelectAll = () => {
    if (selectableRows.length === 0) return;
    const allSelected = selectableRows.every((t) => selectedIds.has(t.id));
    if (allSelected) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(selectableRows.map((t) => t.id)));
    }
  };

  const updateRowState = (txId, patch, isDebit) => {
    const setter = isDebit ? setDebits : setCredits;
    setter((prev) => prev.map((t) => (t.id === txId ? { ...t, ...patch } : t)));
  };

  const handleCategoryChange = async (tx, newValue) => {
    setBusyMap((prev) => ({ ...prev, [tx.id]: true }));
    try {
      const isCredit = !tx.is_debit;
      const deductFromSpend = isCredit ? newValue !== 'Income' : false;
      const res = await transactionService.confirm(tx.id, {
        category: newValue,
        applyToAll: false,
        deductFromSpend,
      });
      const updatedTx = res.transaction || {
        ...tx,
        category: newValue,
        deduct_from_spend: deductFromSpend,
        status: 'auto',
      };
      updateRowState(tx.id, updatedTx, tx.is_debit);
      if (isCredit) {
        showFeedback(
          deductFromSpend
            ? `₹${parseFloat(tx.amount).toFixed(2)} will be subtracted from ${newValue} & overall spent.`
            : `Marked as Income (excluded from spent deductions).`
        );
      } else {
        showFeedback(`Updated debit category to "${newValue}".`);
      }
      if (onChanged) onChanged();
    } catch (err) {
      showFeedback(err?.response?.data?.error || 'Failed to update category.', 'error');
    } finally {
      setBusyMap((prev) => ({ ...prev, [tx.id]: false }));
    }
  };

  const handleRemoveTx = async (tx) => {
    setBusyMap((prev) => ({ ...prev, [tx.id]: true }));
    try {
      await transactionService.delete(tx.id);
      updateRowState(tx.id, { is_deleted: true }, tx.is_debit);
      setSelectedIds((prev) => {
        const next = new Set(prev);
        next.delete(tx.id);
        return next;
      });
      showFeedback(
        `Removed "${tx.payee_name || tx.remark || 'transaction'}" from overall spent.`
      );
      if (onChanged) onChanged();
    } catch (err) {
      showFeedback(err?.response?.data?.error || 'Failed to remove transaction.', 'error');
    } finally {
      setBusyMap((prev) => ({ ...prev, [tx.id]: false }));
    }
  };

  const handleRestoreTx = async (tx) => {
    setBusyMap((prev) => ({ ...prev, [tx.id]: true }));
    try {
      await transactionService.restore(tx.id);
      updateRowState(tx.id, { is_deleted: false }, tx.is_debit);
      showFeedback(`Restored "${tx.payee_name || tx.remark || 'transaction'}".`);
      if (onChanged) onChanged();
    } catch (err) {
      showFeedback(err?.response?.data?.error || 'Failed to restore transaction.', 'error');
    } finally {
      setBusyMap((prev) => ({ ...prev, [tx.id]: false }));
    }
  };

  const handleBulkRemove = async () => {
    const ids = Array.from(selectedIds);
    if (ids.length === 0) return;
    setBulkBusy(true);
    try {
      await transactionService.bulkDelete(ids);
      const idSet = new Set(ids);
      if (activeTab === 'debits') {
        setDebits((prev) => prev.map((t) => (idSet.has(t.id) ? { ...t, is_deleted: true } : t)));
      } else {
        setCredits((prev) => prev.map((t) => (idSet.has(t.id) ? { ...t, is_deleted: true } : t)));
      }
      setSelectedIds(new Set());
      showFeedback(`Removed ${ids.length} transaction(s) from overall spent.`);
      if (onChanged) onChanged();
    } catch (err) {
      showFeedback(err?.response?.data?.error || 'Bulk remove failed.', 'error');
    } finally {
      setBulkBusy(false);
    }
  };

  if (debits.length === 0 && credits.length === 0) {
    return null;
  }

  return (
    <div className="parsed-breakdown-panel" id="parsed-statement-breakdown">
      <div className="parsed-breakdown-header">
        <div>
          <h4 className="parsed-breakdown-title">
            Debit & Credit Breakdown
            {statement?.original_filename ? ` — ${statement.original_filename}` : ''}
          </h4>
          <p className="parsed-breakdown-subtitle">
            Remove unwanted debits so they are not added to spending, or assign a category to credits to minus them from that category and overall spent.
          </p>
        </div>
        {onClose && (
          <button type="button" className="btn-secondary" onClick={onClose} style={{ padding: '0.35rem 0.75rem', fontSize: '0.8rem' }}>
            Close
          </button>
        )}
      </div>

      {feedback && (
        <div className={`parsed-feedback ${feedback.type === 'error' ? 'parsed-feedback-error' : 'parsed-feedback-success'}`}>
          {feedback.msg}
        </div>
      )}

      {/* Live Debit / Credit / Net Spend Summary */}
      <div className="parsed-summary-strip">
        <div className="parsed-summary-card">
          <span className="parsed-summary-label">Active Debits ({totals.debitCount})</span>
          <strong className="parsed-summary-val val-debit">
            ₹{totals.debitSum.toLocaleString('en-IN', { maximumFractionDigits: 2 })}
          </strong>
        </div>
        <div className="parsed-summary-card">
          <span className="parsed-summary-label">Income Credits</span>
          <strong className="parsed-summary-val val-credit">
            +₹{totals.incomeSum.toLocaleString('en-IN', { maximumFractionDigits: 2 })}
          </strong>
        </div>
        <div className="parsed-summary-card">
          <span className="parsed-summary-label">Minused from Spent ({totals.offsetCount})</span>
          <strong className="parsed-summary-val val-offset">
            −₹{totals.offsetSum.toLocaleString('en-IN', { maximumFractionDigits: 2 })}
          </strong>
        </div>
        <div className="parsed-summary-card">
          <span className="parsed-summary-label">Net Statement Spend</span>
          <strong className="parsed-summary-val val-net">
            ₹{totals.netSpend.toLocaleString('en-IN', { maximumFractionDigits: 2 })}
          </strong>
        </div>
      </div>

      {/* Tabs: Debits vs Credits */}
      <div className="parsed-tabs-bar">
        <div className="parsed-tabs">
          <button
            type="button"
            className={`parsed-tab-btn ${activeTab === 'debits' ? 'active' : ''}`}
            onClick={() => { setActiveTab('debits'); setSelectedIds(new Set()); }}
            id="tab-parsed-debits"
          >
            📉 Debits ({debits.filter((t) => !t.is_deleted).length})
          </button>
          <button
            type="button"
            className={`parsed-tab-btn ${activeTab === 'credits' ? 'active' : ''}`}
            onClick={() => { setActiveTab('credits'); setSelectedIds(new Set()); }}
            id="tab-parsed-credits"
          >
            📈 Credits ({credits.filter((t) => !t.is_deleted).length})
          </button>
        </div>

        {selectedIds.size > 0 && (
          <button
            type="button"
            className="btn-remove-selected"
            onClick={handleBulkRemove}
            disabled={bulkBusy}
            id="btn-remove-selected-parsed"
          >
            {bulkBusy ? 'Removing…' : `🗑️ Remove Selected (${selectedIds.size})`}
          </button>
        )}
      </div>

      {/* Transactions Table */}
      <div className="parsed-table-wrap">
        {currentList.length === 0 ? (
          <div className="parsed-empty-tab">
            No {activeTab} found in this statement.
          </div>
        ) : (
          <table className="parsed-tx-table">
            <thead>
              <tr>
                <th style={{ width: '36px' }}>
                  <input
                    type="checkbox"
                    checked={selectableRows.length > 0 && selectableRows.every((t) => selectedIds.has(t.id))}
                    onChange={toggleSelectAll}
                    title="Select all"
                  />
                </th>
                <th>Date</th>
                <th>Payee / Description</th>
                <th>{activeTab === 'debits' ? 'Category' : 'Credit Category / Spend Offset'}</th>
                <th style={{ textAlign: 'right' }}>Amount</th>
                <th style={{ textAlign: 'center', width: '100px' }}>Action</th>
              </tr>
            </thead>
            <tbody>
              {currentList.map((tx) => {
                const isBusy = !!busyMap[tx.id];
                const isRemoved = !!tx.is_deleted;
                const creditSelectVal =
                  !tx.is_debit && !tx.deduct_from_spend
                    ? 'Income'
                    : tx.category || 'Other';

                return (
                  <tr key={tx.id} className={isRemoved ? 'parsed-row-removed' : ''}>
                    <td>
                      <input
                        type="checkbox"
                        disabled={isRemoved || isBusy}
                        checked={selectedIds.has(tx.id)}
                        onChange={() => toggleSelect(tx.id)}
                      />
                    </td>
                    <td className="parsed-date-cell">
                      {tx.date
                        ? new Date(tx.date).toLocaleDateString('en-IN', {
                            day: 'numeric',
                            month: 'short',
                          })
                        : '—'}
                    </td>
                    <td>
                      <div className="parsed-payee-name">
                        {tx.payee_name || tx.upi_id || 'Unknown'}
                        {tx.is_duplicate && (
                          <span className="parsed-dup-badge">Duplicate</span>
                        )}
                      </div>
                      {tx.remark && (
                        <div className="parsed-remark">{tx.remark}</div>
                      )}
                    </td>
                    <td>
                      {tx.is_debit ? (
                        <select
                          className="parsed-cat-select"
                          value={EXPENSE_CATEGORIES.includes(tx.category) ? tx.category : 'Other'}
                          disabled={isRemoved || isBusy}
                          onChange={(e) => handleCategoryChange(tx, e.target.value)}
                          aria-label="Debit category"
                        >
                          {EXPENSE_CATEGORIES.map((cat) => (
                            <option key={cat} value={cat}>
                              {cat}
                            </option>
                          ))}
                        </select>
                      ) : (
                        <div className="parsed-credit-cat-wrap">
                          <select
                            className="parsed-cat-select"
                            value={creditSelectVal}
                            disabled={isRemoved || isBusy}
                            onChange={(e) => handleCategoryChange(tx, e.target.value)}
                            aria-label="Credit category or spend offset"
                          >
                            <option value="Income">💰 Income (Keep as Inflow)</option>
                            <optgroup label="Minus from Overall & Category Spent">
                              {EXPENSE_CATEGORIES.map((cat) => (
                                <option key={cat} value={cat}>
                                  ➖ Minus from {cat}
                                </option>
                              ))}
                            </optgroup>
                          </select>
                          {tx.deduct_from_spend && !isRemoved && (
                            <span className="parsed-offset-pill">
                              −₹{parseFloat(tx.amount || 0).toFixed(0)} from {tx.category}
                            </span>
                          )}
                        </div>
                      )}
                    </td>
                    <td style={{ textAlign: 'right', fontWeight: 700 }}>
                      <span className={tx.is_debit ? 'parsed-amt-debit' : 'parsed-amt-credit'}>
                        {tx.is_debit ? '−' : '+'}₹{parseFloat(tx.amount || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 })}
                      </span>
                    </td>
                    <td style={{ textAlign: 'center' }}>
                      {isRemoved ? (
                        <button
                          type="button"
                          className="btn-parsed-restore"
                          disabled={isBusy}
                          onClick={() => handleRestoreTx(tx)}
                        >
                          🔄 Undo
                        </button>
                      ) : (
                        <button
                          type="button"
                          className="btn-parsed-remove"
                          disabled={isBusy}
                          onClick={() => handleRemoveTx(tx)}
                          title={tx.is_debit ? 'Remove debit from spent' : 'Remove credit'}
                        >
                          🗑️ Remove
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}

