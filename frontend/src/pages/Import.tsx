import React, { useState, useRef, useEffect } from 'react';
import { UploadCloud, CheckCircle, AlertTriangle, FileText, Info } from 'lucide-react';
import api from '../api';

export const Import: React.FC = () => {
  const [file, setFile] = useState<File | null>(null);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [session, setSession] = useState<any>(null);
  const [rows, setRows] = useState<any[]>([]);
  const [isPolling, setIsPolling] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleUpload = async () => {
    if (!file) return;
    const formData = new FormData();
    formData.append('file', file);

    try {
      const res = await api.post('/import/upload', formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });
      setSessionId(res.data.sessionId);
      setIsPolling(true);
    } catch (err) {
      console.error('Upload failed', err);
    }
  };

  useEffect(() => {
    if (!sessionId || !isPolling) return;

    const interval = setInterval(async () => {
      try {
        const res = await api.get(`/import/${sessionId}`);
        setSession(res.data);
        if (res.data.status === 'AWAITING_REVIEW' || res.data.status === 'COMPLETE' || res.data.status === 'FAILED') {
          setIsPolling(false);
          if (res.data.status === 'AWAITING_REVIEW') {
            const rowsRes = await api.get(`/import/${sessionId}/rows`);
            setRows(rowsRes.data);
          }
        }
      } catch (err) {
        console.error('Polling error', err);
      }
    }, 1000);

    return () => clearInterval(interval);
  }, [sessionId, isPolling]);

  const handleAction = async (rowId: string, action: 'approve' | 'reject') => {
    try {
      await api.post(`/import/${sessionId}/rows/${rowId}/${action}`);
      setRows(rows.filter(r => r.id !== rowId));
    } catch (err) {
      console.error(`Failed to ${action} row`, err);
    }
  };

  const handleConfirm = async () => {
    try {
      await api.post(`/import/${sessionId}/confirm`);
      const res = await api.get(`/import/${sessionId}`);
      setSession(res.data);
    } catch (err) {
      console.error('Failed to confirm import', err);
    }
  };

  const getAnomalyBadge = (type: string) => {
    if (type === 'DUPLICATE') return <span className="badge bg-warning-muted text-warning">Duplicate</span>;
    if (type === 'CURRENCY_CONVERTED') return <span className="badge bg-border text-text-primary">Currency</span>;
    if (type === 'SETTLEMENT_DETECTED') return <span className="badge bg-accent-muted text-accent">Settlement</span>;
    return <span className="badge bg-border">{type}</span>;
  };

  return (
    <div className="max-w-5xl mx-auto">
      <h1 className="text-3xl font-bold mb-8">Import Expenses</h1>

      {!sessionId && (
        <div className="card p-12 flex flex-col items-center justify-center border-dashed border-2 hover:border-accent transition-colors">
          <UploadCloud size={48} className="text-text-secondary mb-4" />
          <h3 className="text-lg font-medium mb-2">Upload CSV</h3>
          <p className="text-sm text-text-secondary mb-6 text-center max-w-md">
            Upload your spreadsheet exports. We will automatically detect duplicates, currency conversions, and settlements.
          </p>
          <input 
            type="file" 
            accept=".csv" 
            className="hidden" 
            ref={fileInputRef}
            onChange={(e) => setFile(e.target.files?.[0] || null)}
          />
          {!file ? (
            <button className="btn-secondary" onClick={() => fileInputRef.current?.click()}>
              Select File
            </button>
          ) : (
            <div className="flex flex-col items-center gap-4">
              <span className="font-medium text-accent">{file.name}</span>
              <button className="btn-primary" onClick={handleUpload}>
                Start Import
              </button>
            </div>
          )}
        </div>
      )}

      {sessionId && session && session.status === 'PROCESSING' && (
        <div className="card p-8">
          <h3 className="text-lg font-medium mb-4 flex items-center gap-2">
            <span className="animate-spin inline-block w-4 h-4 border-2 border-current border-t-transparent text-accent rounded-full"></span>
            Processing {session.filename}...
          </h3>
          <div className="w-full bg-base rounded-full h-2 mb-2">
            <div className="bg-accent h-2 rounded-full transition-all duration-500" style={{ width: `${(session.importedRows / session.totalRows) * 100}%` }}></div>
          </div>
          <p className="text-sm text-text-secondary text-right">Processed {session.importedRows} / {session.totalRows} rows</p>
        </div>
      )}

      {sessionId && session && session.status === 'AWAITING_REVIEW' && (
        <div>
          <div className="card p-6 mb-8 flex justify-between items-center bg-warning-muted border-warning/30">
            <div>
              <h3 className="text-lg font-bold text-warning flex items-center gap-2">
                <AlertTriangle size={20} /> Review Required
              </h3>
              <p className="text-sm text-text-primary mt-1">
                {session.importedRows} imported · {session.flaggedRows} flagged · {session.skippedRows} skipped
              </p>
            </div>
            <button 
              className="btn-primary"
              disabled={rows.some(r => r.status === 'PENDING_APPROVAL')}
              onClick={handleConfirm}
            >
              Confirm Import
            </button>
          </div>

          <div className="card overflow-hidden">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-elevated border-b border-border">
                  <th className="px-4 py-3 text-xs font-medium text-text-secondary uppercase">Row</th>
                  <th className="px-4 py-3 text-xs font-medium text-text-secondary uppercase">Data</th>
                  <th className="px-4 py-3 text-xs font-medium text-text-secondary uppercase">Anomaly</th>
                  <th className="px-4 py-3 text-xs font-medium text-text-secondary uppercase text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {rows.map(row => {
                  const data = JSON.parse(row.rawData);
                  return (
                    <tr key={row.id} className="hover:bg-hover">
                      <td className="px-4 py-4 text-sm font-mono text-text-secondary">{row.rowNumber}</td>
                      <td className="px-4 py-4 text-sm">
                        <div className="font-medium text-text-primary truncate max-w-[200px]">{data.description}</div>
                        <div className="text-text-secondary">{data.date} · {data.amount}</div>
                      </td>
                      <td className="px-4 py-4">
                        <div className="flex flex-col items-start gap-1">
                          {getAnomalyBadge(row.anomalyType)}
                          <span className="text-xs text-text-secondary">{row.anomalyDetail}</span>
                        </div>
                      </td>
                      <td className="px-4 py-4 text-right">
                        {row.status === 'PENDING_APPROVAL' ? (
                          <div className="flex justify-end gap-2">
                            <button className="btn-secondary text-xs py-1" onClick={() => handleAction(row.id, 'reject')}>Reject</button>
                            <button className="btn-primary text-xs py-1" onClick={() => handleAction(row.id, 'approve')}>Approve</button>
                          </div>
                        ) : (
                          <span className="badge bg-border">{row.actionTaken}</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {sessionId && session && session.status === 'COMPLETE' && (
        <div className="card p-12 flex flex-col items-center justify-center border-success/30 bg-success-muted">
          <CheckCircle size={48} className="text-success mb-4" />
          <h3 className="text-xl font-bold text-success mb-2">Import Complete</h3>
          <p className="text-sm text-text-primary text-center max-w-md">
            Successfully imported {session.importedRows} expenses. Skipped {session.skippedRows} rows.
          </p>
        </div>
      )}
    </div>
  );
};
