import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import './styles/index.css';

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);

console.log('Securitify LocalHub Desktop Shell initialized');
console.log('Electron version:', process.versions.electron);
console.log('Chrome version:', process.versions.chrome);
