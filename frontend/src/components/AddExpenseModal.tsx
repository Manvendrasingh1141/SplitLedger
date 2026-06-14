import React, { useState } from 'react';
import { X, Plus, Trash2 } from 'lucide-react';
import api from '../api';
import toast from 'react-hot-toast';

interface AddExpenseModalProps {
  groupId: string;
  members: any[];
  onClose: () => void;
  onSuccess: () => void;
}

export const AddExpenseModal: React.FC<AddExpenseModalProps> = ({ groupId, members, onClose, onSuccess }) => {
  const [description, setDescription] = useState('');
  const [amount, setAmount] = useState('');
  const [currency, setCurrency] = useState('INR');
  const [date, setDate] = useState(new Date().toISOString().split('T')[0]);
  const [paidById, setPaidById] = useState(members[0]?.userId || '');
  const [loading, setLoading] = useState(false);

  // Equal split logic for simplicity
  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!description || !amount || !paidById) return;
    
    setLoading(true);
    
    // Default EQUAL split
    const splitAmount = (Number(amount) / members.length).toFixed(2);
    const splits = members.map(m => ({
      userId: m.userId,
      shareAmount: Number(splitAmount),
      sharePct: null,
      shareUnits: null
    }));

    try {
      await api.post(`/groups/${groupId}/expenses`, {
        paidById,
        amount: Number(amount),
        currency,
        description,
        date: new Date(date).toISOString(),
        splitType: 'EQUAL',
        splits
      });
      onSuccess();
      onClose();
    } catch (err) {
      toast.error('Failed to add expense');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
      <div className="bg-surface border border-border w-full max-w-lg rounded-xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        <div className="px-6 py-4 border-b border-border flex justify-between items-center bg-background">
          <h2 className="text-xl font-bold text-text-primary">Add Expense</h2>
          <button onClick={onClose} className="text-text-secondary hover:text-text-primary">
            <X size={20} />
          </button>
        </div>
        
        <form onSubmit={handleSave} className="p-6 flex-1 overflow-y-auto space-y-4">
          <div>
            <label className="block text-sm font-medium text-text-primary mb-1">Description</label>
            <input 
              type="text" 
              required
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full bg-background border border-border rounded-lg px-3 py-2 focus:ring-2 focus:ring-accent outline-none" 
              placeholder="E.g., Dinner at central..."
            />
          </div>

          <div className="flex gap-4">
            <div className="flex-1">
              <label className="block text-sm font-medium text-text-primary mb-1">Amount</label>
              <input 
                type="number" 
                step="0.01"
                required
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className="w-full bg-background border border-border rounded-lg px-3 py-2 focus:ring-2 focus:ring-accent outline-none" 
                placeholder="0.00"
              />
            </div>
            <div className="w-32">
              <label className="block text-sm font-medium text-text-primary mb-1">Currency</label>
              <select
                value={currency}
                onChange={(e) => setCurrency(e.target.value)}
                className="w-full bg-background border border-border rounded-lg px-3 py-2 focus:ring-2 focus:ring-accent outline-none"
              >
                <option value="INR">INR</option>
                <option value="USD">USD</option>
                <option value="EUR">EUR</option>
                <option value="GBP">GBP</option>
              </select>
            </div>
          </div>

          <div className="flex gap-4">
            <div className="flex-1">
              <label className="block text-sm font-medium text-text-primary mb-1">Paid By</label>
              <select
                value={paidById}
                onChange={(e) => setPaidById(e.target.value)}
                className="w-full bg-background border border-border rounded-lg px-3 py-2 focus:ring-2 focus:ring-accent outline-none"
              >
                {members.map(m => (
                  <option key={m.userId} value={m.userId}>{m.user.name}</option>
                ))}
              </select>
            </div>
            <div className="flex-1">
              <label className="block text-sm font-medium text-text-primary mb-1">Date</label>
              <input 
                type="date" 
                required
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full bg-background border border-border rounded-lg px-3 py-2 focus:ring-2 focus:ring-accent outline-none" 
              />
            </div>
          </div>

          <div className="bg-hover p-4 rounded-lg border border-border mt-6">
            <p className="text-sm font-medium text-text-primary mb-2">Split: Equally</p>
            <p className="text-xs text-text-secondary">
              The amount will be split equally among all {members.length} active members.
            </p>
          </div>

          <div className="pt-4 flex justify-end gap-3 border-t border-border mt-4">
            <button type="button" onClick={onClose} className="px-4 py-2 text-sm font-medium text-text-secondary hover:text-text-primary">
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading}
              className="px-4 py-2 bg-accent text-white rounded-lg text-sm font-medium hover:bg-accent/90 disabled:opacity-50"
            >
              {loading ? 'Saving...' : 'Save Expense'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
