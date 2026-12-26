// Điểm vào của giao diện React: gắn <App /> vào thẻ #root trong index.html.
import React from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import './index.css';
import App from './App';
import { AuthProvider } from './auth';

// BrowserRouter: định tuyến theo URL; AuthProvider: cung cấp thông tin đăng nhập cho mọi trang
createRoot(document.getElementById('root')).render(
  <BrowserRouter>
    <AuthProvider>
      <App />
    </AuthProvider>
  </BrowserRouter>,
);
