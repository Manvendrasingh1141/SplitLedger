import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Search, UserPlus } from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../api';

export const Groups: React.FC = () => {
  const [groups, setGroups] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [newGroupName, setNewGroupName] = useState('');
  
  // Search state
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<any[]>([]);
  const [searchLoading, setSearchLoading] = useState(false);

  useEffect(() => {
    fetchGroups();
  }, []);

  const fetchGroups = async () => {
    try {
      const res = await api.get('/groups');
      setGroups(res.data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!searchQuery.trim()) return;
    setSearchLoading(true);
    try {
      const res = await api.get(`/groups/search?name=${encodeURIComponent(searchQuery)}`);
      setSearchResults(res.data);
    } catch (err) {
      console.error(err);
    } finally {
      setSearchLoading(false);
    }
  };

  const handleJoinRequest = async (groupId: string) => {
    try {
      await api.post(`/groups/${groupId}/join`);
      toast.success('Join request sent!');
    } catch (err: any) {
      toast.error(err.response?.data?.error || 'Failed to send request');
    }
  };

  const handleCreateGroup = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const userRes = await api.get('/auth/me');
      await api.post('/groups', {
        name: newGroupName,
        members: [{ userId: userRes.data.user.id, joinedAt: new Date().toISOString() }]
      });
      setIsModalOpen(false);
      setNewGroupName('');
      fetchGroups();
    } catch (err: any) {
      toast.error(err.response?.data?.error || 'Failed to create group');
    }
  };

  return (
    <div className="max-w-5xl mx-auto space-y-12">
      <section>
        <div className="flex justify-between items-center mb-8">
          <h1 className="text-3xl font-bold">Your Groups</h1>
          <button className="btn-primary" onClick={() => setIsModalOpen(true)}>
            New Group
          </button>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {[1, 2, 3].map((i) => <div key={i} className="skeleton h-32 w-full"></div>)}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {groups.map((group) => (
              <Link key={group.id} to={`/groups/${group.id}`} className="card p-6 block hover:border-accent transition-colors">
                <h3 className="text-xl font-bold mb-2">{group.name}</h3>
                <div className="flex justify-between text-sm text-text-secondary">
                  <span>{group.members.length} members</span>
                  <span>{group._count.expenses} expenses</span>
                </div>
                <div className="mt-4 flex -space-x-2 overflow-hidden">
                  {group.members.slice(0, 5).map((m: any) => (
                    <div key={m.userId} className="inline-block h-8 w-8 rounded-full ring-2 ring-surface bg-border flex items-center justify-center text-xs font-bold text-text-primary">
                      {m.user.name.charAt(0).toUpperCase()}
                    </div>
                  ))}
                </div>
              </Link>
            ))}
            {groups.length === 0 && (
              <div className="col-span-3 text-center text-text-secondary py-12">
                You are not part of any groups yet.
              </div>
            )}
          </div>
        )}
      </section>

      <section className="pt-8 border-t border-border">
        <h2 className="text-2xl font-bold mb-6">Discover Groups</h2>
        <form onSubmit={handleSearch} className="flex gap-4 mb-6">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-text-secondary" size={20} />
            <input
              type="text"
              placeholder="Search for a group to join..."
              className="input w-full pl-10"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>
          <button type="submit" className="btn-secondary" disabled={searchLoading}>
            {searchLoading ? 'Searching...' : 'Search'}
          </button>
        </form>

        {searchResults.length > 0 && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {searchResults.map((group) => {
              const isMember = groups.some(g => g.id === group.id);
              return (
                <div key={group.id} className="card p-4 flex justify-between items-center">
                  <div>
                    <h4 className="font-semibold">{group.name}</h4>
                    <p className="text-xs text-text-secondary">{group._count.members} members</p>
                  </div>
                  {isMember ? (
                    <span className="text-xs font-medium text-accent">Joined</span>
                  ) : (
                    <button
                      onClick={() => handleJoinRequest(group.id)}
                      className="btn-primary text-xs py-1.5 px-3 flex items-center gap-1"
                    >
                      <UserPlus size={14} /> Request
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      {isModalOpen && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-surface border border-border rounded-lg p-6 w-full max-w-md shadow-lg">
            <h2 className="text-xl font-bold mb-4">Create New Group</h2>
            <form onSubmit={handleCreateGroup}>
              <div className="mb-4">
                <label className="block text-sm font-medium mb-1">Group Name</label>
                <input
                  type="text"
                  required
                  className="input w-full"
                  value={newGroupName}
                  onChange={(e) => setNewGroupName(e.target.value)}
                />
              </div>
              <div className="flex justify-end gap-3">
                <button type="button" className="btn-secondary" onClick={() => setIsModalOpen(false)}>
                  Cancel
                </button>
                <button type="submit" className="btn-primary">
                  Create
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
