import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import axios from 'axios';

const API_URL = process.env.REACT_APP_BACKEND_URL + '/api';

const rarityColors = {
  Common: 'from-green-500 to-green-600',
  Uncommon: 'from-blue-500 to-blue-600',
  Rare: 'from-purple-500 to-purple-600',
  Epic: 'from-pink-500 to-pink-600',
  Legendary: 'from-yellow-500 to-orange-600'
};

const PacksPage = () => {
  const { user, token, updateUserCurrency, fetchUserProfile } = useAuth();
  const navigate = useNavigate();
  const [opening, setOpening] = useState(false);
  const [showResults, setShowResults] = useState(false);
  const [packedItems, setPackedItems] = useState([]);

  const openPack = async () => {
    if (user.currency < 50) {
      alert('Not enough coins! You need 50 coins to open a pack.');
      return;
    }

    setOpening(true);
    setShowResults(false);

    try {
      const response = await axios.post(
        `${API_URL}/packs/open`,
        {},
        { headers: { Authorization: `Bearer ${token}` } }
      );

      // Update currency immediately
      updateUserCurrency(response.data.new_currency);
      
      // Refresh full profile to get updated packs_opened count
      await fetchUserProfile();

      // Show results after a delay
      setTimeout(() => {
        setPackedItems(response.data.items);
        setShowResults(true);
        setOpening(false);
      }, 2000);
    } catch (error) {
      console.error('Failed to open pack:', error);
      alert(error.response?.data?.detail || 'Failed to open pack');
      setOpening(false);
    }
  };

  const closeResults = () => {
    setShowResults(false);
    setPackedItems([]);
  };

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

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="text-center mb-12">
          <h2 className="text-5xl font-bold text-white mb-4">Open Packs 📦</h2>
          <p className="text-gray-400 text-lg">Each pack contains 3 random items!</p>
        </div>

        {/* Pack Opening Area */}
        <div className="flex flex-col items-center justify-center">
          {!opening && !showResults && (
            <div className="relative group cursor-pointer" onClick={openPack}>
              <div className="absolute -inset-4 bg-gradient-to-r from-purple-600 to-pink-600 rounded-3xl blur-2xl opacity-50 group-hover:opacity-75 transition-opacity animate-pulse"></div>
              <div className="relative bg-slate-800/90 backdrop-blur-xl rounded-3xl p-16 border-4 border-purple-500/50 group-hover:border-purple-400 transition-all transform group-hover:scale-105">
                <div className="text-9xl mb-6">📦</div>
                <div className="text-center">
                  <p className="text-3xl font-bold text-white mb-2">Mystery Pack</p>
                  <p className="text-yellow-400 font-bold text-2xl mb-4">50 🪙</p>
                  <button className="bg-gradient-to-r from-purple-600 to-pink-600 hover:from-purple-700 hover:to-pink-700 text-white font-bold py-4 px-8 rounded-xl transition-all transform group-hover:scale-105 shadow-lg shadow-purple-500/50">
                    Open Pack
                  </button>
                </div>
              </div>
            </div>
          )}

          {opening && (
            <div className="text-center">
              <div className="text-9xl mb-6 animate-bounce">📦</div>
              <p className="text-3xl font-bold text-white animate-pulse">Opening pack...</p>
            </div>
          )}

          {showResults && (
            <div className="w-full max-w-4xl">
              <div className="bg-slate-800/90 backdrop-blur-xl rounded-3xl p-8 border-4 border-purple-500/50">
                <h3 className="text-3xl font-bold text-white text-center mb-8">✨ You got:</h3>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
                  {packedItems.map((item, index) => (
                    <div
                      key={index}
                      className={`bg-gradient-to-br ${rarityColors[item.rarity]} rounded-2xl p-6 text-center transform hover:scale-105 transition-all shadow-xl`}
                    >
                      <div className="text-6xl mb-4">{item.emoji}</div>
                      <p className="text-white font-bold text-xl mb-2">{item.name}</p>
                      <p className="text-white/90 text-sm mb-2">{item.rarity}</p>
                      <p className="text-white/70 text-xs">{item.description}</p>
                    </div>
                  ))}
                </div>
                <div className="flex gap-4 justify-center">
                  <button
                    onClick={openPack}
                    className="bg-gradient-to-r from-purple-600 to-pink-600 hover:from-purple-700 hover:to-pink-700 text-white font-bold py-3 px-8 rounded-xl transition-all shadow-lg shadow-purple-500/50"
                  >
                    Open Another Pack
                  </button>
                  <button
                    onClick={closeResults}
                    className="bg-slate-700 hover:bg-slate-600 text-white font-bold py-3 px-8 rounded-xl transition-all"
                  >
                    Close
                  </button>
                  <button
                    onClick={() => navigate('/inventory')}
                    className="bg-blue-600 hover:bg-blue-700 text-white font-bold py-3 px-8 rounded-xl transition-all"
                  >
                    View Inventory
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Info Section */}
        {!opening && !showResults && (
          <div className="mt-16 max-w-2xl mx-auto">
            <div className="bg-slate-800/50 backdrop-blur-xl rounded-2xl p-8 border border-purple-500/20">
              <h3 className="text-2xl font-bold text-white mb-4">📊 Pack Info</h3>
              <ul className="space-y-2 text-gray-300">
                <li>✅ Contains 3 random items</li>
                <li>✅ Chance to get Legendary items!</li>
                <li>✅ All items are added to your inventory</li>
                <li>✅ Duplicate items increase your quantity</li>
              </ul>
            </div>
          </div>
        )}
      </main>
    </div>
  );
};

export default PacksPage;