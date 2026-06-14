import React from 'react';
import { NavLink } from 'react-router-dom';
import { LayoutDashboard, Users, Receipt, Scale, UploadCloud, LogOut, Wallet, Bell, CheckCircle } from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import { useNotifications } from '../context/NotificationContext';
import { ProfileSettings } from './ProfileSettings';

export const Sidebar: React.FC = () => {
  const { user, logout } = useAuth();
  const { notifications, unreadCount, markAsRead } = useNotifications();
  const [showNotifications, setShowNotifications] = React.useState(false);
  const [showSettings, setShowSettings] = React.useState(false);

  const links = [
    { to: '/', icon: <LayoutDashboard size={20} />, label: 'Dashboard' },
    { to: '/groups', icon: <Users size={20} />, label: 'Groups' },
    { to: '/settlements', icon: <Wallet size={20} />, label: 'Settlements' },
    { to: '/import', icon: <UploadCloud size={20} />, label: 'Import' },
  ];

  return (
    <div className="w-[240px] flex-shrink-0 bg-surface border-r border-border flex flex-col h-screen fixed top-0 left-0 z-40">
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

      <div className="p-4 border-t border-border mt-auto relative">
        <button
          onClick={() => setShowNotifications(!showNotifications)}
          className="flex items-center justify-between w-full px-3 py-2 text-sm font-medium text-text-secondary hover:text-text-primary transition-colors rounded-md hover:bg-hover mb-2"
        >
          <div className="flex items-center gap-2">
            <Bell size={18} />
            Notifications
          </div>
          {unreadCount > 0 && (
            <span className="bg-accent text-white text-xs font-bold px-2 py-0.5 rounded-full">
              {unreadCount}
            </span>
          )}
        </button>

        {showNotifications && (
          <div className="absolute bottom-full left-4 right-4 mb-2 bg-surface border border-border rounded-lg shadow-lg overflow-hidden max-h-80 flex flex-col z-50">
            <div className="p-3 border-b border-border font-medium text-sm">Notifications</div>
            <div className="overflow-y-auto flex-1 p-2 space-y-2">
              {notifications.length === 0 ? (
                <p className="text-xs text-text-secondary text-center py-4">No notifications</p>
              ) : (
                notifications.map((n) => (
                  <div
                    key={n.id}
                    className={`text-xs p-2 rounded border ${n.isRead ? 'border-transparent text-text-secondary' : 'border-accent/20 bg-accent/5 text-text-primary'}`}
                  >
                    <p className="mb-1">{n.message}</p>
                    <div className="flex items-center justify-between mt-2">
                      <span className="opacity-50">{new Date(n.createdAt).toLocaleDateString()}</span>
                      {!n.isRead && (
                        <button
                          onClick={() => markAsRead(n.id)}
                          className="text-accent hover:underline flex items-center gap-1"
                        >
                          <CheckCircle size={12} /> Read
                        </button>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        <button 
          className="flex items-center gap-3 mb-4 px-2 py-2 mt-4 w-full text-left rounded-md hover:bg-hover transition-colors"
          onClick={() => setShowSettings(true)}
        >
          <div className="w-8 h-8 flex-shrink-0 rounded-full bg-border flex items-center justify-center font-bold text-sm text-text-primary">
            {user?.name?.charAt(0).toUpperCase()}
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-medium text-text-primary truncate">{user?.name}</p>
            <p className="text-xs text-text-secondary truncate">{user?.preferredCurrency || 'INR'} • Profile</p>
          </div>
        </button>
        <button
          onClick={logout}
          className="flex items-center gap-2 w-full px-3 py-2 text-sm font-medium text-text-secondary hover:text-danger transition-colors rounded-md hover:bg-hover"
        >
          <LogOut size={16} />
          Sign Out
        </button>
      </div>
      
      {showSettings && <ProfileSettings onClose={() => setShowSettings(false)} />}
    </div>
  );
};
