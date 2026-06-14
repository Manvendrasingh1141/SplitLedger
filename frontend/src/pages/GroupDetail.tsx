import React, { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import api from '../api';
import { format } from 'date-fns';
import { BalanceGraph } from '../components/BalanceGraph';

export const GroupDetail: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const [group, setGroup] = useState<any>(null);
  const [activeTab, setActiveTab] = useState('balances');
  const [loading, setLoading] = useState(true);

  // Data states
  const [expenses, setExpenses] = useState<any[]>([]);
  const [balances, setBalances] = useState<any>(null);
  const [settlements, setSettlements] = useState<any[]>([]);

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
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  if (loading) return <div className="text-center py-12">Loading group data...</div>;
  if (!group) return <div className="text-center py-12 text-danger">Group not found</div>;

  return (
    <div className="max-w-5xl mx-auto">
      <div className="mb-8">
        <h1 className="text-3xl font-bold mb-4">{group.name}</h1>
        <div className="flex gap-2 flex-wrap">
          {group.members.map((m: any) => (
            <span key={m.id} className="badge bg-border text-text-primary">
              {m.user.name} {m.leftAt ? '(Left)' : ''}
            </span>
          ))}
        </div>
      </div>

      <div className="border-b border-border mb-6 flex gap-6">
        {['expenses', 'balances', 'members', 'settlements'].map((tab) => (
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
          </button>
        ))}
      </div>

      {activeTab === 'balances' && balances && (
        <div className="card p-8 flex flex-col items-center">
          <BalanceGraph 
            members={balances.memberBalances} 
            settlements={balances.settlements} 
            onSettleUp={(s) => console.log('Settle up clicked', s)} 
          />
        </div>
      )}

      {activeTab === 'expenses' && (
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
                    ₹{Number(exp.amountInr).toFixed(2)}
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
                    ₹{Number(s.amount).toFixed(2)}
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
        <div className="card overflow-hidden">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-elevated border-b border-border">
                <th className="px-6 py-3 text-xs font-medium text-text-secondary uppercase">Member</th>
                <th className="px-6 py-3 text-xs font-medium text-text-secondary uppercase">Joined</th>
                <th className="px-6 py-3 text-xs font-medium text-text-secondary uppercase">Left</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {group.members.map((m: any) => (
                <tr key={m.id} className="hover:bg-hover transition-colors">
                  <td className="px-6 py-4 text-sm font-medium text-text-primary">
                    {m.user.name}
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
      )}
    </div>
  );
};
