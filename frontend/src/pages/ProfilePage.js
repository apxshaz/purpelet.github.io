import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import axios from 'axios';

const API_URL = process.env.REACT_APP_BACKEND_URL + '/api';

const ProfilePage = () => {
  const { user, token, fetchUserProfile } = useAuth();
  const navigate = useNavigate();
  const [inventory, setInventory] = useState([]);
  const [selectedItem, setSelectedItem] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchInventory();
    if (user?.profile_picture_item_id) {
      setSelectedItem(user.profile_picture_item_id);
    }
  }, [user]);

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

  const updateProfilePicture = async () => {
    try {
      await axios.put(
        `${API_URL}/user/profile`,
        { profile_picture_item_id: selectedItem },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      alert('Profile picture updated!');
      await fetchUserProfile();
    } catch (error) {
      alert(error.response?.data?.detail || 'Failed to update profile');
    }
  };

  const levelProgress = ((user?.xp || 0) % 100) / 100 * 100;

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

      <main className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <h2 className="text-5xl font-bold text-white mb-8">⚙️ Profile Settings</h2>

        {/* User Stats */}
        <div className="bg-slate-800/50 backdrop-blur-xl rounded-2xl p-8 border border-purple-500/20 mb-8">
          <div className="flex items-center gap-6 mb-6">
            <div className="w-24 h-24 bg-slate-700 rounded-full flex items-center justify-center text-5xl">
              {user?.profile_picture ? user.profile_picture.emoji : '👤'}
            </div>
            <div className="flex-1">
              <h3 className="text-3xl font-bold text-white mb-2">{user?.username}</h3>
              <div className="flex items-center gap-4">
                <span className="text-blue-400 font-semibold">Level {user?.level || 1}</span>
                <span className="text-gray-400">{user?.xp || 0} XP</span>
              </div>
              <div className="mt-3 bg-slate-700 rounded-full h-4 overflow-hidden">
                <div className="bg-gradient-to-r from-purple-500 to-pink-500 h-full transition-all" style={{width: `${levelProgress}%`}}></div>
              </div>
              <p className="text-xs text-gray-400 mt-1">{100 - ((user?.xp || 0) % 100)} XP to next level</p>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-4">
            <div className="bg-slate-700/30 rounded-lg p-4 text-center">
              <p className="text-gray-400 text-sm">Coins</p>
              <p className="text-2xl font-bold text-yellow-400">{user?.currency || 0}</p>
            </div>
            <div className="bg-slate-700/30 rounded-lg p-4 text-center">
              <p className="text-gray-400 text-sm">Packs Opened</p>
              <p className="text-2xl font-bold text-purple-400">{user?.packs_opened || 0}</p>
            </div>
            <div className="bg-slate-700/30 rounded-lg p-4 text-center">
              <p className="text-gray-400 text-sm">Messages Sent</p>
              <p className="text-2xl font-bold text-blue-400">{user?.chat_message_count || 0}</p>
            </div>
          </div>
        </div>

        {/* Profile Picture Selection */}
        <div className="bg-slate-800/50 backdrop-blur-xl rounded-2xl p-8 border border-purple-500/20">
          <h3 className="text-2xl font-bold text-white mb-4">Choose Profile Picture</h3>
          <p className="text-gray-400 mb-6">Select any item you own as your profile picture</p>

          {loading ? (
            <p className="text-gray-400 text-center">Loading inventory...</p>
          ) : inventory.length === 0 ? (
            <p className="text-gray-400 text-center">You don't have any items yet. Open some packs!</p>
          ) : (
            <>
              <div className="grid grid-cols-4 sm:grid-cols-6 lg:grid-cols-8 gap-4 mb-6">
                {inventory.map((item) => (
                  <button
                    key={item.id}
                    onClick={() => setSelectedItem(item.id)}
                    className={`p-4 rounded-lg transition-all ${
                      selectedItem === item.id
                        ? 'bg-purple-600 border-2 border-purple-400 scale-110'
                        : 'bg-slate-700/50 hover:bg-slate-700 border-2 border-transparent'
                    }`}
                  >
                    <div className="text-4xl">{item.emoji}</div>
                  </button>
                ))}
              </div>
              <button
                onClick={updateProfilePicture}
                className="w-full bg-gradient-to-r from-purple-600 to-pink-600 hover:from-purple-700 hover:to-pink-700 text-white font-bold py-3 rounded-xl transition-all"
              >
                Save Profile Picture
              </button>
            </>
          )}
        </div>
      </main>
    </div>
  );
};

export default ProfilePage;
