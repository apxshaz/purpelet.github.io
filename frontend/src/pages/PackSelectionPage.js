import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import axios from 'axios';

const API_URL = process.env.REACT_APP_BACKEND_URL + '/api';

const PackSelectionPage = () => {
  const { user, token, updateUserCurrency, fetchUserProfile } = useAuth();
  const navigate = useNavigate();
  const [packTypes, setPackTypes] = useState([]);
  const [opening, setOpening] = useState(false);
  const [showResults, setShowResults] = useState(false);
  const [packedItems, setPackedItems] = useState([]);
  const [xpGained, setXpGained] = useState(0);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchPackTypes();
  }, []);

  const fetchPackTypes = async () => {
    try {
      const response = await axios.get(`${API_URL}/packs/types`);
      setPackTypes(response.data);
    } catch (error) {
      console.error('Failed to fetch pack types:', error);
    } finally {
      setLoading(false);
    }
  };

  const openPack = async (packTypeId, packCost) => {
    if (user.currency < packCost) {
      alert('Not enough coins!');
      return;
    }

    setOpening(true);
    setShowResults(false);

    try {
      const response = await axios.post(
        `${API_URL}/packs/open/${packTypeId}`,
        {},
        { headers: { Authorization: `Bearer ${token}` } }
      );

      updateUserCurrency(response.data.new_currency);
      await fetchUserProfile();

      setTimeout(() => {
        setPackedItems(response.data.items);
        setXpGained(response.data.xp_gained);
        setShowResults(true);
        setOpening(false);
      }, 2000);
    } catch (error) {
      console.error('Failed to open pack:', error);
      alert(error.response?.data?.detail || 'Failed to open pack');
      setOpening(false);
    }
  };

  const rarityColors = {
    Common: 'from-green-500 to-green-600',
    Uncommon: 'from-blue-500 to-blue-600',
    Rare: 'from-purple-500 to-purple-600',
    Epic: 'from-pink-500 to-pink-600',
    Legendary: 'from-yellow-500 to-orange-600'
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-purple-900 to-slate-900">
      <header className="bg-slate-800/50 backdrop-blur-xl border-b border-purple-500/20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <button onClick={() => navigate('/dashboard')} className="text-gray-400 hover:text-white">← Back</button>
              <h1 className="text-3xl font-black text-transparent bg-clip-text bg-gradient-to-r from-purple-400 to-pink-600">BLACKET</h1>
            </div>
            <div className="flex items-center gap-2 bg-slate-900/50 px-4 py-2 rounded-lg border border-yellow-500/30">
              <span className="text-2xl">🪙</span>
              <span className="text-yellow-400 font-bold text-lg">{user?.currency || 0}</span>
            </div>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        {!opening && !showResults && (
          <>
            <div className="text-center mb-12">
              <h2 className="text-5xl font-bold text-white mb-4">Choose Your Pack 📦</h2>
              <p className="text-gray-400 text-lg">Different packs have different rarity odds!</p>
            </div>

            {loading ? (
              <p className="text-center text-gray-400">Loading packs...</p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                {packTypes.map((pack) => (
                  <div key={pack.id} className="bg-slate-800/50 backdrop-blur-xl rounded-2xl p-6 border-2 border-purple-500/20 hover:border-purple-500/50 transition-all">
                    <div className="text-center">
                      <div className="text-7xl mb-4">{pack.emoji}</div>
                      <h3 className="text-2xl font-bold text-white mb-2">{pack.name}</h3>
                      <p className="text-gray-400 text-sm mb-4">{pack.description}</p>
                      <div className="bg-slate-900/50 rounded-lg py-3 px-4 mb-4">
                        <p className="text-yellow-400 font-bold text-2xl">{pack.cost} 🪙</p>
                      </div>
                      <button onClick={() => openPack(pack.id, pack.cost)} className="w-full bg-gradient-to-r from-purple-600 to-pink-600 hover:from-purple-700 hover:to-pink-700 text-white font-bold py-3 rounded-xl transition-all shadow-lg">
                        Open Pack
                      </button>
                      <div className="mt-4 text-xs text-gray-400 space-y-1">
                        <p>Common: {pack.rarity_odds.Common}%</p>
                        <p>Uncommon: {pack.rarity_odds.Uncommon}%</p>
                        <p>Rare: {pack.rarity_odds.Rare}%</p>
                        <p>Epic: {pack.rarity_odds.Epic}%</p>
                        <p>Legendary: {pack.rarity_odds.Legendary}%</p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </>
        )}

        {opening && (
          <div className="text-center py-20">
            <div className="text-9xl mb-6 animate-bounce">📦</div>
            <p className="text-3xl font-bold text-white animate-pulse">Opening pack...</p>
          </div>
        )}

        {showResults && (
          <div className="w-full max-w-4xl mx-auto">
            <div className="bg-slate-800/90 backdrop-blur-xl rounded-3xl p-8 border-4 border-purple-500/50">
              <h3 className="text-3xl font-bold text-white text-center mb-4">✨ You got:</h3>
              <p className="text-center text-green-400 font-semibold mb-8">+{xpGained} XP</p>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
                {packedItems.map((item, index) => (
                  <div key={index} className={`bg-gradient-to-br ${rarityColors[item.rarity]} rounded-2xl p-6 text-center transform hover:scale-105 transition-all shadow-xl`}>
                    <div className="text-6xl mb-4">{item.emoji}</div>
                    <p className="text-white font-bold text-xl mb-2">{item.name}</p>
                    <p className="text-white/90 text-sm mb-2">{item.rarity}</p>
                    <p className="text-white/70 text-xs">{item.description}</p>
                  </div>
                ))}
              </div>
              <div className="flex gap-4 justify-center">
                <button onClick={() => setShowResults(false)} className="bg-slate-700 hover:bg-slate-600 text-white font-bold py-3 px-8 rounded-xl">
                  Choose Another Pack
                </button>
                <button onClick={() => navigate('/inventory')} className="bg-blue-600 hover:bg-blue-700 text-white font-bold py-3 px-8 rounded-xl">
                  View Inventory
                </button>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
};

export default PackSelectionPage;
