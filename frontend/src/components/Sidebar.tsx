import React from 'react';
import { NavLink } from 'react-router-dom';
import { LayoutDashboard, Users, Receipt, Scale, UploadCloud, LogOut, Wallet } from 'lucide-react';
import { useAuth } from '../hooks/useAuth';

export const Sidebar: React.FC = () => {
  const { user, logout } = useAuth();

  const links = [
    { to: '/', icon: <LayoutDashboard size={20} />, label: 'Dashboard' },
    { to: '/groups', icon: <Users size={20} />, label: 'Groups' },
    { to: '/settlements', icon: <Wallet size={20} />, label: 'Settlements' },
    { to: '/import', icon: <UploadCloud size={20} />, label: 'Import' },
  ];

  return (
    <div className="w-[240px] flex-shrink-0 bg-surface border-r border-border flex flex-col h-screen fixed top-0 left-0">
      <div className="p-6">
        <h1 className="text-xl font-bold tracking-tight text-text-primary flex items-center gap-2">
          <Scale className="text-accent" />
          SplitLedger
        </h1>
      </div>

      <nav className="flex-1 px-4 space-y-1">
        {links.map((link) => (
          <NavLink
            key={link.to}
            to={link.to}
            className={({ isActive }) =>
              `flex items-center gap-3 px-3 py-2 rounded-md font-medium transition-colors ${
                isActive
                  ? 'bg-accent/10 text-accent'
                  : 'text-text-secondary hover:text-text-primary hover:bg-hover'
              }`
            }
          >
            {link.icon}
            {link.label}
          </NavLink>
        ))}
      </nav>

      <div className="p-4 border-t border-border mt-auto">
        <div className="flex items-center gap-3 mb-4 px-2">
          <div className="w-8 h-8 rounded-full bg-border flex items-center justify-center font-bold text-sm text-text-primary">
            {user?.name?.charAt(0).toUpperCase()}
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-medium text-text-primary truncate">{user?.name}</p>
            <p className="text-xs text-text-secondary truncate">{user?.email}</p>
          </div>
        </div>
        <button
          onClick={logout}
          className="flex items-center gap-2 w-full px-3 py-2 text-sm font-medium text-text-secondary hover:text-danger transition-colors rounded-md hover:bg-hover"
        >
          <LogOut size={16} />
          Sign Out
        </button>
      </div>
    </div>
  );
};
