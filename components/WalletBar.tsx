
import React from 'react';

interface WalletBarProps {
  address: string | null;
  onConnect: () => void;
  onDisconnect: () => void;
}

const WalletBar: React.FC<WalletBarProps> = ({ address, onConnect, onDisconnect }) => {
  return (
    <nav className="flex items-center justify-between px-8 py-4 bg-slate-900 border-b border-slate-800 sticky top-0 z-50">
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 bg-blue-600 rounded-lg flex items-center justify-center font-bold text-xl shadow-lg shadow-blue-900/20">M</div>
        <h1 className="text-xl font-bold tracking-tight">Learn <span className="text-blue-500">Movement</span></h1>
      </div>
      
      <div className="flex items-center gap-4">
        {address ? (
          <div className="flex items-center gap-4">
            <div className="bg-slate-800 px-4 py-2 rounded-full text-sm border border-slate-700">
              <span className="text-slate-400 mr-2">Address:</span>
              <span className="code-font">{address.slice(0, 6)}...{address.slice(-4)}</span>
            </div>
            <button 
              onClick={onDisconnect}
              className="px-4 py-2 text-sm font-medium text-slate-300 hover:text-white hover:bg-slate-800 rounded-lg transition-colors"
            >
              Disconnect
            </button>
          </div>
        ) : (
          <button 
            onClick={onConnect}
            className="px-6 py-2.5 bg-blue-600 hover:bg-blue-500 rounded-lg font-semibold text-sm transition-all shadow-lg shadow-blue-600/20 active:scale-95"
          >
            Connect Wallet
          </button>
        )}
      </div>
    </nav>
  );
};

export default WalletBar;
