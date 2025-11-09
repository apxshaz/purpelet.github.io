import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import axios from 'axios';

const API_URL = process.env.REACT_APP_BACKEND_URL + '/api';

const TradingPage = () => {
  const { user, token, fetchUserProfile } = useAuth();
  const navigate = useNavigate();
  const [trades, setTrades] = useState([]);
  const [users, setUsers] = useState([]);
  const [myInventory, setMyInventory] = useState([]);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [selectedUser, setSelectedUser] = useState('');
  const [myItems, setMyItems] = useState([]);
  const [myTokens, setMyTokens] = useState(0);
  const [theirItems, setTheirItems] = useState([]);
  const [theirTokens, setTheirTokens] = useState(0);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchTrades();
    fetchUsers();
    fetchInventory();
  }, []);

  const fetchTrades = async () => {
    try {
      const response = await axios.get(`${API_URL}/trades`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setTrades(response.data);
    } catch (error) {
      console.error('Failed to fetch trades:', error);
    } finally {
      setLoading(false);
    }
  };

  const fetchUsers = async () => {
    try {
      const response = await axios.get(`${API_URL}/users`);
      setUsers(response.data.filter(u => u.id !== user?.id));
    } catch (error) {
      console.error('Failed to fetch users:', error);
    }
  };

  const fetchInventory = async () => {
    try {
      const response = await axios.get(`${API_URL}/inventory`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setMyInventory(response.data);
    } catch (error) {
      console.error('Failed to fetch inventory:', error);
    }
  };

  const handleCreateTrade = async () => {
    if (!selectedUser) {
      alert('Please select a user to trade with');
      return;
    }

    const selectedUserObj = users.find(u => u.username === selectedUser);

    try {
      await axios.post(
        `${API_URL}/trades/create`,
        {
          receiver_username: selectedUser,
          sender_items: myItems.map(i => i.id),
          sender_tokens: myTokens,
          receiver_items: theirItems.map(i => i.id),
          receiver_tokens: theirTokens
        },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      alert('Trade request sent!');
      setShowCreateModal(false);
      resetTradeForm();
      fetchTrades();
    } catch (error) {
      alert(error.response?.data?.detail || 'Failed to create trade');
    }
  };

  const resetTradeForm = () => {
    setSelectedUser('');
    setMyItems([]);
    setMyTokens(0);
    setTheirItems([]);
    setTheirTokens(0);
  };

  const handleAcceptTrade = async (tradeId) => {
    if (!window.confirm('Accept this trade?')) return;

    try {
      await axios.put(
        `${API_URL}/trades/${tradeId}/accept`,
        {},
        { headers: { Authorization: `Bearer ${token}` } }
      );
      alert('Trade accepted!');
      fetchTrades();
      fetchInventory();
      await fetchUserProfile();
    } catch (error) {
      alert(error.response?.data?.detail || 'Failed to accept trade');
    }
  };

  const handleDeclineTrade = async (tradeId) => {
    if (!window.confirm('Decline this trade?')) return;

    try {
      await axios.put(
        `${API_URL}/trades/${tradeId}/decline`,
        {},
        { headers: { Authorization: `Bearer ${token}` } }
      );
      alert('Trade declined');
      fetchTrades();
    } catch (error) {
      alert(error.response?.data?.detail || 'Failed to decline trade');
    }
  };

  const toggleMyItem = (item) => {
    const exists = myItems.find(i => i.id === item.id);
    if (exists) {
      setMyItems(myItems.filter(i => i.id !== item.id));
    } else {
      setMyItems([...myItems, item]);
    }
  };

  const pendingTrades = trades.filter(t => t.status === 'pending');
  const incomingTrades = pendingTrades.filter(t => t.receiver_id === user?.id);
  const outgoingTrades = pendingTrades.filter(t => t.sender_id === user?.id);

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-purple-900 to-slate-900">
      {/* Header */}
      <header className="bg-slate-800/50 backdrop-blur-xl border-b border-purple-500/20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <button
                onClick={() => navigate('/dashboard')}
                className="text-gray-400 hover:text-white transition-colors"
              >
                ← Back
              </button>
              <h1 className="text-3xl font-black text-transparent bg-clip-text bg-gradient-to-r from-purple-400 to-pink-600">
                BLACKET
              </h1>
            </div>
            <div className="flex items-center gap-2 bg-slate-900/50 px-4 py-2 rounded-lg border border-yellow-500/30">
              <span className="text-2xl">🪙</span>
              <span className="text-yellow-400 font-bold text-lg">{user?.currency || 0}</span>
            </div>
          </div>
        </div>
      </header>

      {/* Main */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="mb-8 flex items-center justify-between">
          <div>
            <h2 className="text-5xl font-bold text-white mb-2">🤝 Trading</h2>
            <p className="text-gray-400 text-lg">Trade items and tokens with other players</p>
          </div>
          <button
            onClick={() => setShowCreateModal(true)}
            className="px-6 py-3 bg-green-600 hover:bg-green-700 text-white font-bold rounded-xl transition-all"
          >
            + Create Trade
          </button>
        </div>

        {loading ? (
          <p className="text-gray-400 text-center py-20">Loading...</p>
        ) : (
          <div className="space-y-8">
            {/* Incoming Trades */}
            <div>
              <h3 className="text-2xl font-bold text-white mb-4">Incoming Trades ({incomingTrades.length})</h3>
              {incomingTrades.length === 0 ? (
                <p className="text-gray-400">No incoming trade requests</p>
              ) : (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  {incomingTrades.map((trade) => (
                    <div key={trade.id} className="bg-slate-800/50 rounded-xl p-6 border border-green-500/30">
                      <div className="flex justify-between items-center mb-4">
                        <h4 className="text-white font-bold">From: {trade.sender_username}</h4>
                        <span className="text-xs text-gray-400">
                          {new Date(trade.created_at).toLocaleDateString()}
                        </span>
                      </div>
                      <div className="grid grid-cols-2 gap-4 mb-4">
                        <div>
                          <p className="text-gray-400 text-sm mb-2">They Offer:</p>
                          <div className="bg-slate-700/50 rounded p-3 text-sm text-white">
                            {trade.sender_items.length} items + {trade.sender_tokens} 🪙
                          </div>
                        </div>
                        <div>
                          <p className="text-gray-400 text-sm mb-2">You Give:</p>
                          <div className="bg-slate-700/50 rounded p-3 text-sm text-white">
                            {trade.receiver_items.length} items + {trade.receiver_tokens} 🪙
                          </div>
                        </div>
                      </div>
                      <div className="flex gap-3">
                        <button
                          onClick={() => handleAcceptTrade(trade.id)}
                          className="flex-1 bg-green-600 hover:bg-green-700 text-white font-bold py-2 rounded-lg"
                        >
                          Accept
                        </button>
                        <button
                          onClick={() => handleDeclineTrade(trade.id)}
                          className="flex-1 bg-red-600 hover:bg-red-700 text-white font-bold py-2 rounded-lg"
                        >
                          Decline
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Outgoing Trades */}
            <div>
              <h3 className="text-2xl font-bold text-white mb-4">Outgoing Trades ({outgoingTrades.length})</h3>
              {outgoingTrades.length === 0 ? (
                <p className="text-gray-400">No outgoing trade requests</p>
              ) : (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  {outgoingTrades.map((trade) => (
                    <div key={trade.id} className="bg-slate-800/50 rounded-xl p-6 border border-blue-500/30">
                      <div className="flex justify-between items-center mb-4">
                        <h4 className="text-white font-bold">To: {trade.receiver_username}</h4>
                        <span className="text-xs text-gray-400">
                          {new Date(trade.created_at).toLocaleDateString()}
                        </span>
                      </div>
                      <div className="grid grid-cols-2 gap-4">
                        <div>
                          <p className="text-gray-400 text-sm mb-2">You Offer:</p>
                          <div className="bg-slate-700/50 rounded p-3 text-sm text-white">
                            {trade.sender_items.length} items + {trade.sender_tokens} 🪙
                          </div>
                        </div>
                        <div>
                          <p className="text-gray-400 text-sm mb-2">They Give:</p>
                          <div className="bg-slate-700/50 rounded p-3 text-sm text-white">
                            {trade.receiver_items.length} items + {trade.receiver_tokens} 🪙
                          </div>
                        </div>
                      </div>
                      <p className="text-yellow-400 text-sm mt-4 text-center">Waiting for response...</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </main>

      {/* Create Trade Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-50 p-4">
          <div className="bg-slate-800 rounded-2xl p-8 max-w-4xl w-full max-h-[90vh] overflow-y-auto">
            <h3 className="text-2xl font-bold text-white mb-6">Create Trade Request</h3>
            
            {/* Select User */}
            <div className="mb-6">
              <label className="text-white font-semibold mb-2 block">Trade with:</label>
              <select
                value={selectedUser}
                onChange={(e) => setSelectedUser(e.target.value)}
                className="w-full px-4 py-3 bg-slate-900/50 border border-purple-500/30 rounded-lg text-white"
              >
                <option value="">Select a player...</option>
                {users.map(u => (
                  <option key={u.id} value={u.username}>{u.username}</option>
                ))}
              </select>
            </div>

            {/* Your Offer */}
            <div className="mb-6">
              <h4 className="text-white font-semibold mb-3">Your Offer:</h4>
              <div className="bg-slate-700/30 rounded-lg p-4 mb-3">
                <label className="text-gray-400 text-sm mb-2 block">Tokens:</label>
                <input
                  type="number"
                  value={myTokens}
                  onChange={(e) => setMyTokens(parseInt(e.target.value) || 0)}
                  className="w-full px-4 py-2 bg-slate-900/50 border border-purple-500/30 rounded text-white"
                  min="0"
                  max={user?.currency || 0}
                />
              </div>
              <p className="text-gray-400 text-sm mb-2">Select Items:</p>
              <div className="grid grid-cols-3 sm:grid-cols-4 gap-3 max-h-48 overflow-y-auto">
                {myInventory.map(item => (
                  <button
                    key={item.id}
                    onClick={() => toggleMyItem(item)}
                    className={`p-3 rounded-lg text-center transition-all ${
                      myItems.find(i => i.id === item.id)
                        ? 'bg-purple-600 border-2 border-purple-400'
                        : 'bg-slate-700/50 hover:bg-slate-700'
                    }`}
                  >
                    <div className="text-3xl mb-1">{item.emoji}</div>
                    <p className="text-white text-xs">{item.name}</p>
                  </button>
                ))}
              </div>
            </div>

            {/* Request From Them */}
            <div className="mb-6">
              <h4 className="text-white font-semibold mb-3">Request From Them:</h4>
              <div className="bg-slate-700/30 rounded-lg p-4">
                <label className="text-gray-400 text-sm mb-2 block">Tokens:</label>
                <input
                  type="number"
                  value={theirTokens}
                  onChange={(e) => setTheirTokens(parseInt(e.target.value) || 0)}
                  className="w-full px-4 py-2 bg-slate-900/50 border border-purple-500/30 rounded text-white"
                  min="0"
                />
              </div>
              <p className="text-gray-400 text-xs mt-2">Note: You'll need to know what items they have to request specific items.</p>
            </div>

            <div className="flex gap-4">
              <button
                onClick={handleCreateTrade}
                className="flex-1 bg-green-600 hover:bg-green-700 text-white font-bold py-3 rounded-lg"
              >
                Send Trade Request
              </button>
              <button
                onClick={() => { setShowCreateModal(false); resetTradeForm(); }}
                className="flex-1 bg-slate-700 hover:bg-slate-600 text-white font-bold py-3 rounded-lg"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default TradingPage;