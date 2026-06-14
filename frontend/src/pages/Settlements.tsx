import React, { useEffect, useState } from 'react';
import api from '../api';
import { format } from 'date-fns';

export const Settlements: React.FC = () => {
  const [settlements, setSettlements] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchSettlements();
  }, []);

  const fetchSettlements = async () => {
    try {
      const res = await api.get('/settlements');
      setSettlements(res.data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-5xl mx-auto">
      <h1 className="text-3xl font-bold mb-8">Your Settlements</h1>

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
                <th className="px-6 py-3 text-xs font-medium text-text-secondary uppercase">Group</th>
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
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-text-secondary">
                    <span className="badge bg-border">{s.group.name}</span>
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
                  <td colSpan={5} className="px-6 py-8 text-center text-text-secondary">
                    No settlements found.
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
