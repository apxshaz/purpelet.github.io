import React from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

const DashboardPage = () => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/');
  };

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
            <div className="flex items-center gap-6">
              <div className="flex items-center gap-2 bg-slate-900/50 px-4 py-2 rounded-lg border border-yellow-500/30">
                <span className="text-2xl">🪙</span>
                <span className="text-yellow-400 font-bold text-lg">{user?.currency || 0}</span>
              </div>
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
        <div className="mb-8">
          <h2 className="text-4xl font-bold text-white mb-2">Welcome, {user?.username}! 👋</h2>
          <p className="text-gray-400">Ready to open some packs and collect rare items?</p>
        </div>

        {/* Stats Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-12">
          <div className="bg-slate-800/50 backdrop-blur-xl rounded-xl p-6 border border-purple-500/20">
            <div className="flex items-center gap-3 mb-2">
              <span className="text-3xl">🪙</span>
              <h3 className="text-gray-400 text-sm font-medium">Current Balance</h3>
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
              <h3 className="text-gray-400 text-sm font-medium">Account Level</h3>
            </div>
            <p className="text-3xl font-bold text-blue-400">{Math.floor((user?.packs_opened || 0) / 10) + 1}</p>
          </div>
        </div>

        {/* Action Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Open Packs */}
          <div
            onClick={() => navigate('/packs')}
            className="bg-gradient-to-br from-purple-600/20 to-pink-600/20 backdrop-blur-xl rounded-2xl p-8 border border-purple-500/30 cursor-pointer hover:scale-[1.02] transition-all transform group"
          >
            <div className="flex items-center gap-4 mb-4">
              <div className="text-6xl group-hover:scale-110 transition-transform">📦</div>
              <div>
                <h3 className="text-2xl font-bold text-white">Open Packs</h3>
                <p className="text-purple-300">50 coins per pack</p>
              </div>
            </div>
            <p className="text-gray-300">Open packs to discover rare items and build your collection!</p>
            <div className="mt-4 inline-flex items-center text-purple-400 font-semibold">
              Start Opening →
            </div>
          </div>

          {/* View Inventory */}
          <div
            onClick={() => navigate('/inventory')}
            className="bg-gradient-to-br from-blue-600/20 to-cyan-600/20 backdrop-blur-xl rounded-2xl p-8 border border-blue-500/30 cursor-pointer hover:scale-[1.02] transition-all transform group"
          >
            <div className="flex items-center gap-4 mb-4">
              <div className="text-6xl group-hover:scale-110 transition-transform">🎒</div>
              <div>
                <h3 className="text-2xl font-bold text-white">Inventory</h3>
                <p className="text-blue-300">View your collection</p>
              </div>
            </div>
            <p className="text-gray-300">Check out all the items you've collected so far!</p>
            <div className="mt-4 inline-flex items-center text-blue-400 font-semibold">
              View Collection →
            </div>
          </div>
        </div>

        {/* Rarity Guide */}
        <div className="mt-12 bg-slate-800/50 backdrop-blur-xl rounded-2xl p-8 border border-purple-500/20">
          <h3 className="text-2xl font-bold text-white mb-6">🎯 Rarity Guide</h3>
          <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
            <div className="text-center p-4 bg-slate-700/30 rounded-lg">
              <p className="text-gray-400 font-bold mb-1">Common</p>
              <p className="text-green-400 text-2xl font-bold">50%</p>
            </div>
            <div className="text-center p-4 bg-slate-700/30 rounded-lg">
              <p className="text-gray-400 font-bold mb-1">Uncommon</p>
              <p className="text-blue-400 text-2xl font-bold">30%</p>
            </div>
            <div className="text-center p-4 bg-slate-700/30 rounded-lg">
              <p className="text-gray-400 font-bold mb-1">Rare</p>
              <p className="text-purple-400 text-2xl font-bold">15%</p>
            </div>
            <div className="text-center p-4 bg-slate-700/30 rounded-lg">
              <p className="text-gray-400 font-bold mb-1">Epic</p>
              <p className="text-pink-400 text-2xl font-bold">4%</p>
            </div>
            <div className="text-center p-4 bg-slate-700/30 rounded-lg">
              <p className="text-gray-400 font-bold mb-1">Legendary</p>
              <p className="text-yellow-400 text-2xl font-bold">1%</p>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
};

export default DashboardPage;