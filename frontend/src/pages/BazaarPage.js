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

const Bazaar Page = () => {
  const { user, token, updateUserCurrency, fetchUserProfile } = useAuth();
  const navigate = useNavigate();
  const [listings, setListings] = useState([]);
  const [myInventory, setMyInventory] = useState([]);
  const [showListModal, setShowListModal] = useState(false);
  const [selectedItem, setSelectedItem] = useState(null);
  const [listPrice, setListPrice] = useState('');
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState('browse'); // browse or myListings

  useEffect(() => {
    fetchListings();
    fetchInventory();
  }, []);

  const fetchListings = async () => {
    try {
      const response = await axios.get(`${API_URL}/bazaar/listings`);
      setListings(response.data);
    } catch (error) {
      console.error('Failed to fetch listings:', error);
    } finally {
      setLoading(false);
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

  const handleListItem = async () => {
    if (!listPrice || listPrice < 1) {
      alert('Please enter a valid price');
      return;
    }

    try {
      await axios.post(
        `${API_URL}/bazaar/list`,
        { item_id: selectedItem.id, price: parseInt(listPrice) },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      alert('Item listed successfully!');
      setShowListModal(false);
      setSelectedItem(null);
      setListPrice('');
      fetchListings();
      fetchInventory();
    } catch (error) {
      alert(error.response?.data?.detail || 'Failed to list item');
    }
  };

  const handleBuyItem = async (listingId, price) => {
    if (user.currency < price) {
      alert('Not enough tokens!');
      return;
    }

    if (!window.confirm('Are you sure you want to buy this item?')) return;

    try {
      const response = await axios.post(
        `${API_URL}/bazaar/buy/${listingId}`,
        {},
        { headers: { Authorization: `Bearer ${token}` } }
      );
      alert('Purchase successful!');
      updateUserCurrency(response.data.new_currency);
      fetchListings();
      fetchInventory();
      await fetchUserProfile();
    } catch (error) {
      alert(error.response?.data?.detail || 'Failed to buy item');
    }
  };

  const handleCancelListing = async (listingId) => {
    if (!window.confirm('Cancel this listing?')) return;

    try {
      await axios.delete(`${API_URL}/bazaar/listing/${listingId}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      alert('Listing cancelled');
      fetchListings();
      fetchInventory();
    } catch (error) {
      alert(error.response?.data?.detail || 'Failed to cancel listing');
    }
  };

  const myListings = listings.filter(l => l.seller_id === user?.id);
  const otherListings = listings.filter(l => l.seller_id !== user?.id);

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
        <div className="mb-8">
          <h2 className="text-5xl font-bold text-white mb-2">🏪 Bazaar</h2>
          <p className="text-gray-400 text-lg">Buy and sell items with other players!</p>
        </div>

        {/* Tabs */}
        <div className="flex gap-4 mb-8">
          <button
            onClick={() => setTab('browse')}
            className={`px-6 py-3 rounded-xl font-semibold transition-all ${
              tab === 'browse'
                ? 'bg-purple-600 text-white'
                : 'bg-slate-800/50 text-gray-400 hover:bg-slate-700/50'
            }`}
          >
            Browse ({otherListings.length})
          </button>
          <button
            onClick={() => setTab('myListings')}
            className={`px-6 py-3 rounded-xl font-semibold transition-all ${
              tab === 'myListings'
                ? 'bg-purple-600 text-white'
                : 'bg-slate-800/50 text-gray-400 hover:bg-slate-700/50'
            }`}
          >
            My Listings ({myListings.length})
          </button>
          <button
            onClick={() => setShowListModal(true)}
            className="px-6 py-3 bg-green-600 hover:bg-green-700 text-white font-semibold rounded-xl transition-all ml-auto"
          >
            + List Item
          </button>
        </div>

        {/* Listings */}
        {loading ? (
          <p className="text-gray-400 text-center py-20">Loading...</p>
        ) : tab === 'browse' ? (
          otherListings.length === 0 ? (
            <div className="text-center py-20">
              <p className="text-gray-400 text-xl">No items for sale yet!</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
              {otherListings.map((listing) => (
                <div
                  key={listing.id}
                  className={`bg-slate-800/50 backdrop-blur-xl rounded-xl p-6 border-2 ${rarityColors[listing.item.rarity]}`}
                >
                  <div className="text-center">
                    <div className="text-6xl mb-4">{listing.item.emoji}</div>
                    <h3 className="text-white font-bold text-xl mb-2">{listing.item.name}</h3>
                    <p className="text-gray-400 text-sm mb-3">{listing.item.description}</p>
                    <div className="bg-slate-900/50 rounded-lg py-3 px-4 mb-4">
                      <p className="text-yellow-400 font-bold text-2xl">{listing.price} 🪙</p>
                    </div>
                    <p className="text-gray-500 text-xs mb-4">Seller: {listing.seller_username}</p>
                    <button
                      onClick={() => handleBuyItem(listing.id, listing.price)}
                      className="w-full bg-green-600 hover:bg-green-700 text-white font-bold py-2 px-4 rounded-lg transition-all"
                    >
                      Buy Now
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )
        ) : (
          myListings.length === 0 ? (
            <div className="text-center py-20">
              <p className="text-gray-400 text-xl">You haven't listed any items yet!</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
              {myListings.map((listing) => (
                <div
                  key={listing.id}
                  className={`bg-slate-800/50 backdrop-blur-xl rounded-xl p-6 border-2 ${rarityColors[listing.item.rarity]}`}
                >
                  <div className="text-center">
                    <div className="text-6xl mb-4">{listing.item.emoji}</div>
                    <h3 className="text-white font-bold text-xl mb-2">{listing.item.name}</h3>
                    <p className="text-gray-400 text-sm mb-3">{listing.item.description}</p>
                    <div className="bg-slate-900/50 rounded-lg py-3 px-4 mb-4">
                      <p className="text-yellow-400 font-bold text-2xl">{listing.price} 🪙</p>
                    </div>
                    <button
                      onClick={() => handleCancelListing(listing.id)}
                      className="w-full bg-red-600 hover:bg-red-700 text-white font-bold py-2 px-4 rounded-lg transition-all"
                    >
                      Cancel Listing
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )
        )}
      </main>

      {/* List Item Modal */}
      {showListModal && (
        <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-50 p-4">
          <div className="bg-slate-800 rounded-2xl p-8 max-w-2xl w-full max-h-[80vh] overflow-y-auto">
            <h3 className="text-2xl font-bold text-white mb-6">List an Item for Sale</h3>
            
            {selectedItem ? (
              <div>
                <div className="bg-slate-700/50 rounded-xl p-6 mb-6 text-center">
                  <div className="text-6xl mb-4">{selectedItem.emoji}</div>
                  <h4 className="text-white font-bold text-xl">{selectedItem.name}</h4>
                  <p className="text-gray-400 text-sm">{selectedItem.description}</p>
                </div>
                <input
                  type="number"
                  value={listPrice}
                  onChange={(e) => setListPrice(e.target.value)}
                  placeholder="Enter price in tokens"
                  className="w-full px-4 py-3 bg-slate-900/50 border border-purple-500/30 rounded-lg text-white mb-4"
                  min="1"
                />
                <div className="flex gap-4">
                  <button
                    onClick={handleListItem}
                    className="flex-1 bg-green-600 hover:bg-green-700 text-white font-bold py-3 px-4 rounded-lg"
                  >
                    List Item
                  </button>
                  <button
                    onClick={() => { setSelectedItem(null); setListPrice(''); }}
                    className="flex-1 bg-slate-700 hover:bg-slate-600 text-white font-bold py-3 px-4 rounded-lg"
                  >
                    Back
                  </button>
                </div>
              </div>
            ) : (
              <div>
                <p className="text-gray-400 mb-4">Select an item from your inventory:</p>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 mb-6">
                  {myInventory.map((item) => (
                    <button
                      key={item.id}
                      onClick={() => setSelectedItem(item)}
                      className="bg-slate-700/50 hover:bg-slate-700 rounded-lg p-4 transition-all text-center"
                    >
                      <div className="text-4xl mb-2">{item.emoji}</div>
                      <p className="text-white text-sm font-semibold">{item.name}</p>
                      <p className="text-gray-400 text-xs">Qty: {item.quantity}</p>
                    </button>
                  ))}
                </div>
                <button
                  onClick={() => setShowListModal(false)}
                  className="w-full bg-slate-700 hover:bg-slate-600 text-white font-bold py-3 px-4 rounded-lg"
                >
                  Close
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default BazaarPage;