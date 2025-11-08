import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import axios from 'axios';

const API_URL = process.env.REACT_APP_BACKEND_URL + '/api';

const rarityColors = {
  Common: 'border-green-500 bg-green-500/10',
  Uncommon: 'border-blue-500 bg-blue-500/10',
  Rare: 'border-purple-500 bg-purple-500/10',
  Epic: 'border-pink-500 bg-pink-500/10',
  Legendary: 'border-yellow-500 bg-yellow-500/10'
};

const rarityTextColors = {
  Common: 'text-green-400',
  Uncommon: 'text-blue-400',
  Rare: 'text-purple-400',
  Epic: 'text-pink-400',
  Legendary: 'text-yellow-400'
};

const InventoryPage = () => {
  const { user, token } = useAuth();
  const navigate = useNavigate();
  const [inventory, setInventory] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedRarity, setSelectedRarity] = useState('All');

  useEffect(() => {
    fetchInventory();
  }, []);

  const fetchInventory = async () => {
    try {
      const response = await axios.get(`${API_URL}/inventory`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setInventory(response.data);
    } catch (error) {
      console.error('Failed to fetch inventory:', error);
    } finally {
      setLoading(false);
    }
  };

  const filteredInventory = selectedRarity === 'All'
    ? inventory
    : inventory.filter(item => item.rarity === selectedRarity);

  const rarityStats = {
    All: inventory.length,
    Legendary: inventory.filter(i => i.rarity === 'Legendary').length,
    Epic: inventory.filter(i => i.rarity === 'Epic').length,
    Rare: inventory.filter(i => i.rarity === 'Rare').length,
    Uncommon: inventory.filter(i => i.rarity === 'Uncommon').length,
    Common: inventory.filter(i => i.rarity === 'Common').length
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
        <div className="mb-8">
          <h2 className="text-5xl font-bold text-white mb-2">Your Inventory 🎒</h2>
          <p className="text-gray-400 text-lg">Total items collected: {inventory.length}</p>
        </div>

        {/* Rarity Filter */}
        <div className="flex flex-wrap gap-3 mb-8">
          {['All', 'Legendary', 'Epic', 'Rare', 'Uncommon', 'Common'].map((rarity) => (
            <button
              key={rarity}
              onClick={() => setSelectedRarity(rarity)}
              className={`px-6 py-3 rounded-xl font-semibold transition-all ${
                selectedRarity === rarity
                  ? 'bg-purple-600 text-white shadow-lg shadow-purple-500/50'
                  : 'bg-slate-800/50 text-gray-400 hover:bg-slate-700/50'
              }`}
            >
              {rarity} ({rarityStats[rarity]})
            </button>
          ))}
        </div>

        {/* Inventory Grid */}
        {loading ? (
          <div className="text-center py-20">
            <p className="text-gray-400 text-xl">Loading inventory...</p>
          </div>
        ) : filteredInventory.length === 0 ? (
          <div className="text-center py-20">
            <div className="text-6xl mb-4">📭</div>
            <p className="text-gray-400 text-xl mb-4">
              {selectedRarity === 'All' 
                ? 'Your inventory is empty!'
                : `No ${selectedRarity} items found`
              }
            </p>
            <button
              onClick={() => navigate('/packs')}
              className="bg-gradient-to-r from-purple-600 to-pink-600 hover:from-purple-700 hover:to-pink-700 text-white font-bold py-3 px-8 rounded-xl transition-all shadow-lg shadow-purple-500/50"
            >
              Open Your First Pack
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
            {filteredInventory.map((item) => (
              <div
                key={item.id}
                className={`bg-slate-800/50 backdrop-blur-xl rounded-xl p-6 border-2 ${rarityColors[item.rarity]} hover:scale-105 transition-all transform`}
              >
                <div className="text-center">
                  <div className="text-6xl mb-4">{item.emoji}</div>
                  <h3 className="text-white font-bold text-xl mb-2">{item.name}</h3>
                  <p className={`${rarityTextColors[item.rarity]} font-semibold mb-2`}>
                    {item.rarity}
                  </p>
                  <p className="text-gray-400 text-sm mb-3">{item.description}</p>
                  <div className="bg-slate-900/50 rounded-lg py-2 px-4">
                    <p className="text-gray-300 text-sm">
                      Quantity: <span className="text-white font-bold">{item.quantity}</span>
                    </p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </main>
    </div>
  );
};

export default InventoryPage;