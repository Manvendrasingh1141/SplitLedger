import React, { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import api from '../api';
import { format } from 'date-fns';
import { BalanceGraph } from '../components/BalanceGraph';
import toast from 'react-hot-toast';
import { useAuth } from '../hooks/useAuth';
import { Check, X, UserPlus, Plus } from 'lucide-react';
import { AddExpenseModal } from '../components/AddExpenseModal';

export const GroupDetail: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const [group, setGroup] = useState<any>(null);
  const [activeTab, setActiveTab] = useState('balances');
  const [loading, setLoading] = useState(true);
  const { user } = useAuth();

  // Data states
  const [expenses, setExpenses] = useState<any[]>([]);
  const [balances, setBalances] = useState<any>(null);
  const [settlements, setSettlements] = useState<any[]>([]);
  const [requests, setRequests] = useState<any[]>([]);
  const [showAddExpense, setShowAddExpense] = useState(false);
  
  const [emailToAdd, setEmailToAdd] = useState('');

  useEffect(() => {
    fetchGroupData();
  }, [id]);

  const fetchGroupData = async () => {
    setLoading(true);
    try {
      const [groupRes, expRes, balRes, setRes] = await Promise.all([
        api.get(`/groups/${id}`),
        api.get(`/groups/${id}/expenses`),
        api.get(`/groups/${id}/balances`),
        api.get(`/groups/${id}/settlements`),
      ]);
      setGroup(groupRes.data);
      setExpenses(expRes.data.expenses);
      setBalances(balRes.data);
      setSettlements(setRes.data);

      const me = groupRes.data.members.find((m: any) => m.userId === user?.id);
      if (me?.isAdmin) {
        fetchRequests();
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const fetchRequests = async () => {
    try {
      const res = await api.get(`/groups/${id}/requests`);
      setRequests(res.data);
    } catch (err) {
      console.error(err);
    }
  };

  const handleApprove = async (reqId: string) => {
    try {
      await api.post(`/groups/${id}/requests/${reqId}/approve`);
      fetchRequests();
      // Refetch group data to update members
      api.get(`/groups/${id}`).then(res => setGroup(res.data));
    } catch (err) {
      console.error(err);
    }
  };

  const handleReject = async (reqId: string) => {
    try {
      await api.post(`/groups/${id}/requests/${reqId}/reject`);
      fetchRequests();
    } catch (err) {
      console.error(err);
    }
  };

  const handleAddByEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!emailToAdd.trim()) return;
    try {
      await api.post(`/groups/${id}/members/add-by-email`, { email: emailToAdd });
      setEmailToAdd('');
      toast.success('Member added successfully!');
      api.get(`/groups/${id}`).then(res => setGroup(res.data));
    } catch (err: any) {
      toast.error(err.response?.data?.error || 'Failed to add member');
    }
  };

  if (loading) return <div className="text-center py-12">Loading group data...</div>;
  if (!group) return <div className="text-center py-12 text-danger">Group not found</div>;

  const currentMember = group.members.find((m: any) => m.userId === user?.id);
  const isAdmin = currentMember?.isAdmin;

  const tabs = ['expenses', 'balances', 'members', 'settlements'];
  if (isAdmin) tabs.push('requests');

  const activeMembers = group.members.filter((m: any) => !m.leftAt);
  const userCurrency = user?.preferredCurrency || 'INR';
  const currencySymbol: Record<string, string> = { INR: '₹', USD: '$', EUR: '€', GBP: '£' };
  const sym = currencySymbol[userCurrency] || userCurrency;

  return (
    <div className="max-w-5xl mx-auto">
      <div className="mb-8">
        <h1 className="text-3xl font-bold mb-4 flex items-center gap-3">
          {group.name}
          {isAdmin && <span className="text-xs bg-accent text-white px-2 py-0.5 rounded-full font-medium">Admin</span>}
        </h1>
        <div className="flex gap-2 flex-wrap">
          {group.members.map((m: any) => (
            <span key={m.id} className="badge bg-border text-text-primary">
              {m.user.name} {m.isAdmin ? '👑' : ''} {m.leftAt ? '(Left)' : ''}
            </span>
          ))}
        </div>
      </div>

      <div className="border-b border-border mb-6 flex gap-6">
        {tabs.map((tab) => (
          <button
            key={tab}
            onClick={() => setActiveTab(tab)}
            className={`pb-3 font-medium text-sm capitalize transition-colors ${
              activeTab === tab
                ? 'text-accent border-b-2 border-accent'
                : 'text-text-secondary hover:text-text-primary'
            }`}
          >
            {tab}
            {tab === 'requests' && requests.length > 0 && (
              <span className="ml-2 bg-accent text-white text-[10px] px-1.5 py-0.5 rounded-full">
                {requests.length}
              </span>
            )}
          </button>
        ))}
      </div>

      {activeTab === 'balances' && balances && (
        <div className="card p-8 flex flex-col items-center">
          <BalanceGraph 
            members={balances.memberBalances} 
            settlements={balances.settlements} 
            currencySymbol={sym}
            onSettleUp={async (s) => {
              if (window.confirm(`Record a settlement of ${sym}${s.amount} from ${balances.memberBalances.find((m: any) => m.userId === s.from)?.name} to ${balances.memberBalances.find((m: any) => m.userId === s.to)?.name}?`)) {
                try {
                  await api.post(`/groups/${id}/settlements`, {
                    payerId: s.from,
                    payeeId: s.to,
                    amount: (s as any).baseAmount || s.amount,
                    date: new Date().toISOString()
                  });
                  // Refetch balances and settlements
                  api.get(`/groups/${id}/balances`).then(res => setBalances(res.data));
                  api.get(`/groups/${id}/settlements`).then(res => setSettlements(res.data));
                  toast.success('Settlement recorded!');
                } catch (err) {
                  toast.error('Failed to record settlement');
                }
              }
            }} 
          />
        </div>
      )}

      {activeTab === 'expenses' && (
        <div className="space-y-4">
          <div className="flex justify-end">
            <button 
              onClick={() => setShowAddExpense(true)}
              className="btn-primary flex items-center gap-2"
            >
              <Plus size={18} /> Add Expense
            </button>
          </div>
          <div className="card overflow-hidden">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-elevated border-b border-border">
                <th className="px-6 py-3 text-xs font-medium text-text-secondary uppercase">Date</th>
                <th className="px-6 py-3 text-xs font-medium text-text-secondary uppercase">Description</th>
                <th className="px-6 py-3 text-xs font-medium text-text-secondary uppercase">Paid By</th>
                <th className="px-6 py-3 text-xs font-medium text-text-secondary uppercase">Split Type</th>
                <th className="px-6 py-3 text-xs font-medium text-text-secondary uppercase text-right">Amount</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {expenses.map((exp) => (
                <tr key={exp.id} className="hover:bg-hover transition-colors cursor-pointer">
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-text-secondary">
                    {format(new Date(exp.date), 'MMM d, yyyy')}
                  </td>
                  <td className="px-6 py-4 text-sm font-medium text-text-primary">
                    {exp.description}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-text-secondary">
                    {exp.paidBy.name}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-text-secondary">
                    <span className="badge bg-border">{exp.splitType}</span>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-right font-mono font-medium">
                    <div className="flex flex-col items-end">
                      <span>{sym}{Number(exp.convertedAmount || exp.amountInr).toFixed(2)}</span>
                      {exp.currency !== userCurrency && (
                        <span className="text-[10px] text-text-secondary">({exp.currency} {Number(exp.amount).toFixed(2)})</span>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
              {expenses.length === 0 && (
                <tr>
                  <td colSpan={5} className="px-6 py-8 text-center text-text-secondary">
                    No expenses found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        </div>
      )}

      {activeTab === 'settlements' && (
        <div className="card overflow-hidden">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-elevated border-b border-border">
                <th className="px-6 py-3 text-xs font-medium text-text-secondary uppercase">Date</th>
                <th className="px-6 py-3 text-xs font-medium text-text-secondary uppercase">From</th>
                <th className="px-6 py-3 text-xs font-medium text-text-secondary uppercase">To</th>
                <th className="px-6 py-3 text-xs font-medium text-text-secondary uppercase text-right">Amount</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {settlements.map((s) => (
                <tr key={s.id} className="hover:bg-hover transition-colors">
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-text-secondary">
                    {format(new Date(s.date), 'MMM d, yyyy')}
                  </td>
                  <td className="px-6 py-4 text-sm font-medium text-text-primary">
                    {s.payer.name}
                  </td>
                  <td className="px-6 py-4 text-sm font-medium text-text-primary">
                    {s.payee.name}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-right font-mono font-medium text-success">
                    {sym}{Number(s.amount).toFixed(2)}
                  </td>
                </tr>
              ))}
              {settlements.length === 0 && (
                <tr>
                  <td colSpan={4} className="px-6 py-8 text-center text-text-secondary">
                    No settlements recorded.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {activeTab === 'members' && (
        <div className="space-y-6">
          {isAdmin && (
            <div className="card p-4 flex flex-col sm:flex-row gap-4 items-end bg-accent/5 border-accent/20">
              <div className="flex-1">
                <label className="block text-sm font-medium mb-1">Add Member by Email</label>
                <input
                  type="email"
                  className="input w-full"
                  placeholder="user@example.com"
                  value={emailToAdd}
                  onChange={(e) => setEmailToAdd(e.target.value)}
                />
              </div>
              <button onClick={handleAddByEmail} className="btn-primary flex items-center gap-2">
                <UserPlus size={18} /> Add
              </button>
            </div>
          )}

          <div className="card overflow-hidden">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-elevated border-b border-border">
                  <th className="px-6 py-3 text-xs font-medium text-text-secondary uppercase">Member</th>
                  <th className="px-6 py-3 text-xs font-medium text-text-secondary uppercase">Role</th>
                  <th className="px-6 py-3 text-xs font-medium text-text-secondary uppercase">Joined</th>
                  <th className="px-6 py-3 text-xs font-medium text-text-secondary uppercase">Left</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {group.members.map((m: any) => (
                  <tr key={m.id} className="hover:bg-hover transition-colors">
                    <td className="px-6 py-4 text-sm font-medium text-text-primary">
                      {m.user.name} <span className="text-xs text-text-secondary ml-1">({m.user.email})</span>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-text-secondary">
                      {m.isAdmin ? <span className="text-accent font-medium">Admin</span> : 'Member'}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-text-secondary">
                      {format(new Date(m.joinedAt), 'MMM d, yyyy')}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-text-secondary">
                      {m.leftAt ? format(new Date(m.leftAt), 'MMM d, yyyy') : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {activeTab === 'requests' && isAdmin && (
        <div className="card overflow-hidden">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-elevated border-b border-border">
                <th className="px-6 py-3 text-xs font-medium text-text-secondary uppercase">User</th>
                <th className="px-6 py-3 text-xs font-medium text-text-secondary uppercase">Date</th>
                <th className="px-6 py-3 text-xs font-medium text-text-secondary uppercase text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {requests.map((req) => (
                <tr key={req.id} className="hover:bg-hover transition-colors">
                  <td className="px-6 py-4 text-sm font-medium text-text-primary">
                    {req.user.name} <span className="text-xs text-text-secondary">({req.user.email})</span>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-text-secondary">
                    {format(new Date(req.createdAt), 'MMM d, yyyy')}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-right flex justify-end gap-2">
                    <button
                      onClick={() => handleApprove(req.id)}
                      className="p-1.5 bg-success/10 text-success rounded hover:bg-success/20 transition-colors"
                      title="Approve"
                    >
                      <Check size={18} />
                    </button>
                    <button
                      onClick={() => handleReject(req.id)}
                      className="p-1.5 bg-danger/10 text-danger rounded hover:bg-danger/20 transition-colors"
                      title="Reject"
                    >
                      <X size={18} />
                    </button>
                  </td>
                </tr>
              ))}
              {requests.length === 0 && (
                <tr>
                  <td colSpan={3} className="px-6 py-8 text-center text-text-secondary">
                    No pending requests.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {showAddExpense && (
        <AddExpenseModal
          groupId={id!}
          members={activeMembers}
          onClose={() => setShowAddExpense(false)}
          onSuccess={() => {
            api.get(`/groups/${id}/expenses`).then(res => setExpenses(res.data.expenses));
            api.get(`/groups/${id}/balances`).then(res => setBalances(res.data));
          }}
        />
      )}
    </div>
  );
};
