import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import ChatPanel from '../components/ChatPanel';
import axios from 'axios';

const API_URL = process.env.REACT_APP_BACKEND_URL + '/api';

const DashboardPageNew = () => {
  const { user, token, logout, updateUserCurrency, fetchUserProfile } = useAuth();
  const navigate = useNavigate();
  const [showDailyReward, setShowDailyReward] = useState(false);
  const [dailyReward, setDailyReward] = useState(null);
  const [canClaim, setCanClaim] = useState(true);

  const handleLogout = () => {
    logout();
    navigate('/');
  };

  const claimDailyReward = async () => {
    try {
      const response = await axios.post(
        `${API_URL}/daily-reward`,
        {},
        { headers: { Authorization: `Bearer ${token}` } }
      );
      setDailyReward(response.data.reward);
      updateUserCurrency(response.data.new_currency);
      setShowDailyReward(true);
      setCanClaim(false);
    } catch (error) {
      alert(error.response?.data?.detail || 'Failed to claim daily reward');
      setCanClaim(false);
    }
  };

  const levelProgress = ((user?.xp || 0) % 100) / 100 * 100;

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-purple-900 to-slate-900">
      {/* Header */}
      <header className="bg-slate-800/50 backdrop-blur-xl border-b border-purple-500/20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-3xl font-black text-transparent bg-clip-text bg-gradient-to-r from-purple-400 to-pink-600">
                BLACKET
              </h1>
            </div>
            <div className="flex items-center gap-4">
              <div className="flex items-center gap-2 bg-slate-900/50 px-4 py-2 rounded-lg border border-blue-500/30">
                <span className="text-xl">⭐</span>
                <span className="text-blue-400 font-semibold">Level {user?.level || 1}</span>
              </div>
              <div className="flex items-center gap-2 bg-slate-900/50 px-4 py-2 rounded-lg border border-yellow-500/30">
                <span className="text-2xl">🪙</span>
                <span className="text-yellow-400 font-bold text-lg">{user?.currency || 0}</span>
              </div>
              <button
                onClick={() => navigate('/profile')}
                className="w-10 h-10 bg-slate-700 rounded-full flex items-center justify-center text-2xl hover:bg-slate-600 transition-all"
              >
                {user?.profile_picture ? user.profile_picture.emoji : '👤'}
              </button>
              <button
                onClick={handleLogout}
                className="px-4 py-2 bg-red-600/20 hover:bg-red-600/30 text-red-400 rounded-lg border border-red-500/30 transition-all"
              >
                Logout
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="mb-8 flex items-center justify-between">
          <div>
            <h2 className="text-4xl font-bold text-white mb-2">Welcome, {user?.username}! 👋</h2>
            <div className="flex items-center gap-4">
              <div className="bg-slate-800/50 rounded-lg px-4 py-2">
                <div className="text-xs text-gray-400 mb-1">XP Progress</div>
                <div className="w-48 bg-slate-700 rounded-full h-3 overflow-hidden">
                  <div className="bg-gradient-to-r from-purple-500 to-pink-500 h-full transition-all" style={{width: `${levelProgress}%`}}></div>
                </div>
                <div className="text-xs text-gray-400 mt-1">{user?.xp || 0} / {Math.ceil((user?.xp || 0) / 100) * 100} XP</div>
              </div>
            </div>
          </div>
          {canClaim && (
            <button
              onClick={claimDailyReward}
              className="bg-gradient-to-r from-green-500 to-emerald-500 hover:from-green-600 hover:to-emerald-600 text-white font-bold py-3 px-6 rounded-xl shadow-lg transition-all animate-pulse"
            >
              🎁 Claim Daily Reward
            </button>
          )}
        </div>

        {/* Stats Cards */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-12">
          <div className="bg-slate-800/50 backdrop-blur-xl rounded-xl p-6 border border-purple-500/20">
            <div className="flex items-center gap-3 mb-2">
              <span className="text-3xl">🪙</span>
              <h3 className="text-gray-400 text-sm font-medium">Coins</h3>
            </div>
            <p className="text-3xl font-bold text-yellow-400">{user?.currency || 0}</p>
          </div>

          <div className="bg-slate-800/50 backdrop-blur-xl rounded-xl p-6 border border-purple-500/20">
            <div className="flex items-center gap-3 mb-2">
              <span className="text-3xl">📦</span>
              <h3 className="text-gray-400 text-sm font-medium">Packs Opened</h3>
            </div>
            <p className="text-3xl font-bold text-purple-400">{user?.packs_opened || 0}</p>
          </div>

          <div className="bg-slate-800/50 backdrop-blur-xl rounded-xl p-6 border border-purple-500/20">
            <div className="flex items-center gap-3 mb-2">
              <span className="text-3xl">⭐</span>
              <h3 className="text-gray-400 text-sm font-medium">Level</h3>
            </div>
            <p className="text-3xl font-bold text-blue-400">{user?.level || 1}</p>
          </div>

          <div className="bg-slate-800/50 backdrop-blur-xl rounded-xl p-6 border border-purple-500/20">
            <div className="flex items-center gap-3 mb-2">
              <span className="text-3xl">💬</span>
              <h3 className="text-gray-400 text-sm font-medium">Messages</h3>
            </div>
            <p className="text-3xl font-bold text-green-400">{user?.chat_message_count || 0}</p>
          </div>
        </div>

        {/* Main Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Left Column - Actions */}
          <div className="lg:col-span-2 space-y-6">
            {/* Action Cards */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div
                onClick={() => navigate('/packs')}
                className="bg-gradient-to-br from-purple-600/20 to-pink-600/20 backdrop-blur-xl rounded-2xl p-6 border border-purple-500/30 cursor-pointer hover:scale-[1.02] transition-all group"
              >
                <div className="flex items-center gap-4 mb-4">
                  <div className="text-5xl group-hover:scale-110 transition-transform">📦</div>
                  <div>
                    <h3 className="text-xl font-bold text-white">Open Packs</h3>
                    <p className="text-purple-300 text-sm">Multiple themes!</p>
                  </div>
                </div>
                <p className="text-gray-300 text-sm">Choose from different pack types with unique odds!</p>
              </div>

              <div
                onClick={() => navigate('/inventory')}
                className="bg-gradient-to-br from-blue-600/20 to-cyan-600/20 backdrop-blur-xl rounded-2xl p-6 border border-blue-500/30 cursor-pointer hover:scale-[1.02] transition-all group"
              >
                <div className="flex items-center gap-4 mb-4">
                  <div className="text-5xl group-hover:scale-110 transition-transform">🎒</div>
                  <div>
                    <h3 className="text-xl font-bold text-white">Inventory</h3>
                    <p className="text-blue-300 text-sm">Your collection</p>
                  </div>
                </div>
                <p className="text-gray-300 text-sm">View all items you've collected!</p>
              </div>

              <div
                onClick={() => navigate('/bazaar')}
                className="bg-gradient-to-br from-green-600/20 to-emerald-600/20 backdrop-blur-xl rounded-2xl p-6 border border-green-500/30 cursor-pointer hover:scale-[1.02] transition-all group"
              >
                <div className="flex items-center gap-4 mb-4">
                  <div className="text-5xl group-hover:scale-110 transition-transform">🏪</div>
                  <div>
                    <h3 className="text-xl font-bold text-white">Bazaar</h3>
                    <p className="text-green-300 text-sm">Buy & Sell</p>
                  </div>
                </div>
                <p className="text-gray-300 text-sm">Trade items with other players!</p>
              </div>

              <div
                onClick={() => navigate('/trading')}
                className="bg-gradient-to-br from-yellow-600/20 to-orange-600/20 backdrop-blur-xl rounded-2xl p-6 border border-yellow-500/30 cursor-pointer hover:scale-[1.02] transition-all group"
              >
                <div className="flex items-center gap-4 mb-4">
                  <div className="text-5xl group-hover:scale-110 transition-transform">🤝</div>
                  <div>
                    <h3 className="text-xl font-bold text-white">Trading</h3>
                    <p className="text-yellow-300 text-sm">Direct trades</p>
                  </div>
                </div>
                <p className="text-gray-300 text-sm">Trade items and tokens directly!</p>
              </div>
            </div>
          </div>

          {/* Right Column - Chat */}
          <div>
            <ChatPanel />
          </div>
        </div>
      </main>

      {/* Daily Reward Modal */}
      {showDailyReward && (
        <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-50">
          <div className="bg-slate-800 rounded-2xl p-8 text-center max-w-md mx-4">
            <div className="text-7xl mb-4">🎁</div>
            <h3 className="text-3xl font-bold text-white mb-4">Daily Reward!</h3>
            <div className="bg-gradient-to-r from-yellow-500 to-orange-500 rounded-xl py-6 px-8 mb-6">
              <p className="text-5xl font-bold text-white">+{dailyReward} 🪙</p>
            </div>
            <button
              onClick={() => setShowDailyReward(false)}
              className="w-full bg-purple-600 hover:bg-purple-700 text-white font-bold py-3 rounded-xl transition-all"
            >
              Awesome!
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default DashboardPageNew;
