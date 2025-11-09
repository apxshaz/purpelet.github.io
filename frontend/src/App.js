import React from "react";
import "@/App.css";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { AuthProvider } from './context/AuthContext';
import ProtectedRoute from './components/ProtectedRoute';

// Pages
import LoginPage from './pages/LoginPage';
import DashboardPageNew from './pages/DashboardPageNew';
import PackSelectionPage from './pages/PackSelectionPage';
import InventoryPage from './pages/InventoryPage';
import BazaarPage from './pages/BazaarPage';
import TradingPage from './pages/TradingPage';
import ProfilePage from './pages/ProfilePage';

function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<LoginPage />} />
          <Route 
            path="/dashboard" 
            element={
              <ProtectedRoute>
                <DashboardPageNew />
              </ProtectedRoute>
            } 
          />
          <Route 
            path="/packs" 
            element={
              <ProtectedRoute>
                <PackSelectionPage />
              </ProtectedRoute>
            } 
          />
          <Route 
            path="/inventory" 
            element={
              <ProtectedRoute>
                <InventoryPage />
              </ProtectedRoute>
            } 
          />
          <Route 
            path="/bazaar" 
            element={
              <ProtectedRoute>
                <BazaarPage />
              </ProtectedRoute>
            } 
          />
          <Route 
            path="/trading" 
            element={
              <ProtectedRoute>
                <TradingPage />
              </ProtectedRoute>
            } 
          />
          <Route 
            path="/profile" 
            element={
              <ProtectedRoute>
                <ProfilePage />
              </ProtectedRoute>
            } 
          />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}

export default App;
