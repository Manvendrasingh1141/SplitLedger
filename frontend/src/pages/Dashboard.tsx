import React, { useEffect, useState } from 'react';
import { useAuth } from '../hooks/useAuth';
import api from '../api';
import { format } from 'date-fns';

export const Dashboard: React.FC = () => {
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState({ totalOwed: 0, totalOwing: 0, net: 0 });
  const [recentExpenses, setRecentExpenses] = useState<any[]>([]);

  useEffect(() => {
    const fetchDashboard = async () => {
      try {
        const groupsRes = await api.get('/groups');
        const groups = groupsRes.data;
        
        let owed = 0;
        let owing = 0;
        let expenses: any[] = [];

        for (const group of groups) {
          const balRes = await api.get(`/groups/${group.id}/balances`);
          const userBal = balRes.data.memberBalances.find((m: any) => m.userId === user?.id);
          if (userBal) {
            if (userBal.net > 0) owed += userBal.net;
            else if (userBal.net < 0) owing += Math.abs(userBal.net);
          }

          const expRes = await api.get(`/groups/${group.id}/expenses?limit=5`);
          expenses = [...expenses, ...expRes.data.expenses.map((e: any) => ({ ...e, groupName: group.name }))];
        }

        setStats({ totalOwed: owed, totalOwing: owing, net: owed - owing });
        setRecentExpenses(expenses.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()).slice(0, 10));
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    };
    fetchDashboard();
  }, [user]);

  return (
    <div className="max-w-5xl mx-auto">
      <h1 className="text-3xl font-bold mb-8">Good morning, {user?.name}</h1>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-12">
        <div className="card p-6">
          <p className="text-text-secondary text-sm font-medium mb-2">Total Owed</p>
          <p className="text-3xl font-mono font-bold text-success">
            ₹{stats.totalOwed.toFixed(2)}
          </p>
        </div>
        <div className="card p-6">
          <p className="text-text-secondary text-sm font-medium mb-2">Total Owing</p>
          <p className="text-3xl font-mono font-bold text-danger">
            ₹{stats.totalOwing.toFixed(2)}
          </p>
        </div>
        <div className="card p-6">
          <p className="text-text-secondary text-sm font-medium mb-2">Net Balance</p>
          <p className={`text-3xl font-mono font-bold ${stats.net >= 0 ? 'text-success' : 'text-danger'}`}>
            {stats.net >= 0 ? '+' : '-'}₹{Math.abs(stats.net).toFixed(2)}
          </p>
        </div>
      </div>

      <h2 className="text-xl font-semibold mb-4">Recent Expenses</h2>
      {loading ? (
        <div className="space-y-4">
          {[1, 2, 3].map((i) => <div key={i} className="skeleton h-16 w-full"></div>)}
        </div>
      ) : (
        <div className="card overflow-hidden">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-elevated border-b border-border">
                <th className="px-6 py-3 text-xs font-medium text-text-secondary uppercase">Date</th>
                <th className="px-6 py-3 text-xs font-medium text-text-secondary uppercase">Description</th>
                <th className="px-6 py-3 text-xs font-medium text-text-secondary uppercase">Group</th>
                <th className="px-6 py-3 text-xs font-medium text-text-secondary uppercase">Paid By</th>
                <th className="px-6 py-3 text-xs font-medium text-text-secondary uppercase text-right">Amount</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {recentExpenses.map((exp) => (
                <tr key={exp.id} className="hover:bg-hover transition-colors">
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-text-secondary">
                    {format(new Date(exp.date), 'MMM d, yyyy')}
                  </td>
                  <td className="px-6 py-4 text-sm font-medium text-text-primary">
                    {exp.description}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-text-secondary">
                    <span className="badge bg-border">{exp.groupName}</span>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-text-secondary">
                    {exp.paidBy.name}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-right font-mono font-medium">
                    ₹{Number(exp.amountInr).toFixed(2)}
                  </td>
                </tr>
              ))}
              {recentExpenses.length === 0 && (
                <tr>
                  <td colSpan={5} className="px-6 py-8 text-center text-text-secondary">
                    No recent expenses found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};
