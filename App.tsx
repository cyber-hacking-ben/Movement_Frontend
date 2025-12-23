
import React, { useState, useCallback, useEffect } from 'react';
import WalletBar from './components/WalletBar';
import CodeEditor from './components/CodeEditor';
import ModuleCard from './components/ModuleCard';
import { Network, MoveModule, DeploymentStatus, FunctionParam } from './types';
import { compileMoveCode } from './services/compiler';
import { connectWallet, disconnectWallet, publishPackage, executeEntryFunction } from './services/aptos';

const DEFAULT_CODE = `module 0x1::hello_blockchain {
    use std::string;
    use std::signer;
    use aptos_framework::event;

    struct MessageHolder has key {
        message: string::String,
        message_change_events: event::EventHandle<MessageChangeEvent>,
    }

    struct MessageChangeEvent has drop, store {
        from_message: string::String,
        to_message: string::String,
    }

    public entry fun set_message(account: signer, message: string::String)
    acquires MessageHolder {
        let account_addr = signer::address_of(&account);
        if (!exists<MessageHolder>(account_addr)) {
            move_to(&account, MessageHolder {
                message,
                message_change_events: account::new_event_handle<MessageChangeEvent>(&account),
            });
        } else {
            let old_holder = borrow_global_mut<MessageHolder>(account_addr);
            let from_message = old_holder.message;
            event::emit_event(&mut old_holder.message_change_events, MessageChangeEvent {
                from_message,
                to_message: message,
            });
            old_holder.message = message;
        }
    }
}`;

const App: React.FC = () => {
  const [address, setAddress] = useState<string | null>(null);
  const [code, setCode] = useState(DEFAULT_CODE);
  const [modules, setModules] = useState<MoveModule[]>([]);
  const [isCompiling, setIsCompiling] = useState(false);
  const [network, setNetwork] = useState<Network>(Network.MOVEMENT_TESTNET);
  const [deployment, setDeployment] = useState<DeploymentStatus>({
    hash: null,
    status: 'Idle',
    error: null
  });

  // Interaction State
  const [interactModule, setInteractModule] = useState('');
  const [interactFunc, setInteractFunc] = useState('');
  const [interactParams, setInteractParams] = useState<FunctionParam[]>([]);

  useEffect(() => {
    // Check if wallet is already connected
    const checkWallet = async () => {
      try {
        const wallet = (window as any).aptos || (window as any).martian;
        if (wallet && await wallet.isConnected()) {
          const acc = await wallet.account();
          setAddress(acc.address);
        }
      } catch (e) {}
    };
    checkWallet();
  }, []);

  const handleConnect = async () => {
    try {
      const addr = await connectWallet();
      setAddress(addr);
    } catch (err: any) {
      alert(err.message);
    }
  };

  const handleDisconnect = async () => {
    await disconnectWallet();
    setAddress(null);
  };

  const handleCompile = async () => {
    setIsCompiling(true);
    setDeployment({ hash: null, status: 'Idle', error: null });
    try {
      const res = await compileMoveCode(code);
      setModules(res.modules);
      if (res.modules.length > 0) {
        setInteractModule(res.modules[0].name);
      }
    } catch (err: any) {
      let errorMessage = `Compilation error: ${err.message}`;
      // Catch network-level failures specifically
      if (err.message === 'Failed to fetch') {
        errorMessage = 'Network Error: Unable to reach the compiler service. The backend might be waking up from sleep (Render free tier). Please wait ~30 seconds and click Compile again.';
      }
      setDeployment({ hash: null, status: 'Failed', error: errorMessage });
    } finally {
      setIsCompiling(false);
    }
  };

  const handleDeploy = async () => {
    if (!address) return alert('Please connect wallet first');
    if (modules.length === 0) return alert('No compiled modules to deploy');

    setDeployment({ hash: null, status: 'Pending', error: null });
    try {
      const tx = await publishPackage(address, modules, network);
      setDeployment({ hash: tx.hash, status: 'Success', error: null });
    } catch (err: any) {
      setDeployment({ hash: null, status: 'Failed', error: `Deployment failed: ${err.message}` });
    }
  };

  const addParam = () => {
    setInteractParams([...interactParams, { id: Math.random().toString(), type: 'string', value: '' }]);
  };

  const updateParam = (id: string, field: 'type' | 'value', val: string) => {
    setInteractParams(interactParams.map(p => p.id === id ? { ...p, [field]: val } : p));
  };

  const removeParam = (id: string) => {
    setInteractParams(interactParams.filter(p => p.id !== id));
  };

  const handleExecute = async () => {
    if (!address) return alert('Connect wallet');
    if (!interactFunc) return alert('Function name required');

    setDeployment({ hash: null, status: 'Pending', error: null });
    try {
      const args = interactParams.map(p => {
        if (p.type === 'u64' || p.type === 'u8' || p.type === 'u128') return parseInt(p.value);
        if (p.type === 'bool') return p.value.toLowerCase() === 'true';
        return p.value;
      });

      const tx = await executeEntryFunction(address, address, interactModule, interactFunc, args);
      setDeployment({ hash: tx.hash, status: 'Success', error: null });
    } catch (err: any) {
      setDeployment({ hash: null, status: 'Failed', error: err.message });
    }
  };

  return (
    <div className="min-h-screen flex flex-col">
      <WalletBar 
        address={address} 
        onConnect={handleConnect} 
        onDisconnect={handleDisconnect} 
      />

      <main className="flex-1 grid grid-cols-1 lg:grid-cols-12 gap-8 p-8 max-w-[1600px] mx-auto w-full">
        {/* Left Column: Editor */}
        <div className="lg:col-span-7 flex flex-col min-h-[600px]">
          <CodeEditor 
            code={code} 
            setCode={setCode} 
            isCompiling={isCompiling} 
            onCompile={handleCompile} 
          />
        </div>

        {/* Right Column: Deployment & Modules */}
        <div className="lg:col-span-5 flex flex-col gap-6">
          
          {/* Status Panel */}
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-6 shadow-xl">
            <h3 className="text-lg font-bold mb-4 flex items-center gap-2">
              <span className="w-2 h-2 bg-blue-500 rounded-full animate-pulse"></span>
              Network Configuration
            </h3>
            
            <div className="grid grid-cols-1 gap-4 mb-6">
              <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Select Network</label>
              <div className="grid grid-cols-3 gap-2">
                {[
                  { name: 'Movement Test', val: Network.MOVEMENT_TESTNET },
                  { name: 'Aptos Test', val: Network.APTOS_TESTNET },
                  { name: 'Aptos Main', val: Network.APTOS_MAINNET }
                ].map((n) => (
                  <button
                    key={n.name}
                    onClick={() => setNetwork(n.val)}
                    className={`text-[10px] font-bold py-2 rounded-lg border transition-all ${
                      network === n.val 
                        ? 'bg-blue-600/10 border-blue-600 text-blue-400' 
                        : 'bg-slate-800/50 border-slate-800 text-slate-500 hover:border-slate-700'
                    }`}
                  >
                    {n.name}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-col gap-4">
              <button
                disabled={modules.length === 0 || !address || deployment.status === 'Pending'}
                onClick={handleDeploy}
                className={`w-full py-4 rounded-xl font-bold transition-all shadow-lg flex items-center justify-center gap-3 ${
                  modules.length === 0 || !address || deployment.status === 'Pending'
                    ? 'bg-slate-800 text-slate-600 cursor-not-allowed border border-slate-700'
                    : 'bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white shadow-blue-900/20 active:scale-[0.98]'
                }`}
              >
                {deployment.status === 'Pending' ? (
                   <svg className="animate-spin h-5 w-5 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path></svg>
                ) : null}
                Deploy to {network === Network.MOVEMENT_TESTNET ? 'Movement' : 'Aptos'}
              </button>

              {/* Status Indicator */}
              {deployment.status !== 'Idle' && (
                <div className={`mt-2 p-4 rounded-lg border flex flex-col gap-1 ${
                  deployment.status === 'Success' ? 'bg-emerald-500/10 border-emerald-500/50 text-emerald-400' :
                  deployment.status === 'Failed' ? 'bg-red-500/10 border-red-500/50 text-red-400' :
                  'bg-blue-500/10 border-blue-500/50 text-blue-400'
                }`}>
                  <div className="flex justify-between items-center">
                    <span className="text-xs font-bold uppercase tracking-widest">{deployment.status}</span>
                    {deployment.hash && (
                       <a 
                        href={`${network === Network.MOVEMENT_TESTNET ? 'https://explorer.movementlabs.xyz/txn' : 'https://explorer.aptoslabs.com/txn'}/${deployment.hash}?network=testnet`} 
                        target="_blank" 
                        className="text-[10px] underline hover:no-underline"
                       >
                        View Transaction
                       </a>
                    )}
                  </div>
                  {deployment.error && <p className="text-xs mt-1 opacity-90 leading-relaxed whitespace-pre-wrap">{deployment.error}</p>}
                </div>
              )}
            </div>
          </div>

          {/* Interaction Panel */}
          {modules.length > 0 && (
            <div className="bg-slate-900 border border-slate-800 rounded-xl p-6 shadow-xl">
              <h3 className="text-lg font-bold mb-4 flex items-center gap-2">
                <span className="w-2 h-2 bg-purple-500 rounded-full"></span>
                Interact (Entry Functions)
              </h3>
              
              <div className="flex flex-col gap-4">
                <div className="grid grid-cols-2 gap-4">
                  <div className="flex flex-col gap-1">
                    <label className="text-[10px] font-bold text-slate-500 uppercase">Module</label>
                    <select 
                      value={interactModule} 
                      onChange={(e) => setInteractModule(e.target.value)}
                      className="bg-slate-800 border border-slate-700 rounded p-2 text-sm text-slate-300"
                    >
                      {modules.map(m => <option key={m.name} value={m.name}>{m.name}</option>)}
                    </select>
                  </div>
                  <div className="flex flex-col gap-1">
                    <label className="text-[10px] font-bold text-slate-500 uppercase">Function</label>
                    <input 
                      placeholder="init"
                      value={interactFunc}
                      onChange={(e) => setInteractFunc(e.target.value)}
                      className="bg-slate-800 border border-slate-700 rounded p-2 text-sm text-slate-300"
                    />
                  </div>
                </div>

                <div className="flex flex-col gap-3">
                  <div className="flex justify-between items-center">
                    <label className="text-[10px] font-bold text-slate-500 uppercase">Arguments</label>
                    <button onClick={addParam} className="text-xs text-blue-400 font-bold hover:text-blue-300">+ Add Argument</button>
                  </div>
                  {interactParams.map((p, idx) => (
                    <div key={p.id} className="flex gap-2 items-center">
                      <select 
                        value={p.type} 
                        onChange={(e) => updateParam(p.id, 'type', e.target.value)}
                        className="bg-slate-800 border border-slate-700 rounded px-2 py-1 text-xs text-slate-400"
                      >
                        <option value="string">String</option>
                        <option value="u64">u64</option>
                        <option value="address">Address</option>
                        <option value="bool">Bool</option>
                      </select>
                      <input 
                        placeholder={`Value ${idx + 1}`}
                        value={p.value}
                        onChange={(e) => updateParam(p.id, 'value', e.target.value)}
                        className="bg-slate-800 border border-slate-700 rounded px-2 py-1 text-xs text-slate-300 flex-1"
                      />
                      <button onClick={() => removeParam(p.id)} className="text-red-500 hover:text-red-400 text-sm">×</button>
                    </div>
                  ))}
                </div>

                <button 
                  onClick={handleExecute}
                  className="mt-2 py-2 bg-purple-600 hover:bg-purple-500 text-white rounded font-bold text-sm transition-colors"
                >
                  Sign & Execute Call
                </button>
              </div>
            </div>
          )}

          {/* Compiled Modules Display */}
          <div className="flex flex-col gap-4">
            <h3 className="text-xs font-bold text-slate-500 uppercase tracking-widest px-2">
              Compiled Modules ({modules.length})
            </h3>
            {modules.length === 0 ? (
              <div className="bg-slate-900/50 border border-dashed border-slate-800 rounded-lg py-12 flex flex-col items-center justify-center text-slate-600 text-center px-4">
                <p className="text-sm">No modules compiled yet.</p>
                <p className="text-[10px] mt-1 opacity-50">Click 'Compile Contract' to begin.</p>
              </div>
            ) : (
              <div className="flex flex-col gap-4 max-h-[400px] overflow-y-auto pr-2 custom-scrollbar">
                {modules.map((mod, idx) => (
                  <ModuleCard key={idx} module={mod} />
                ))}
              </div>
            )}
          </div>

        </div>
      </main>

      <footer className="p-8 text-center text-slate-600 text-xs border-t border-slate-900 mt-12">
        <p>&copy; 2024 Learn Movement Platform. Bytecode-only deployment support enabled.</p>
        <div className="mt-2 flex justify-center gap-4">
           <a href="#" className="hover:text-slate-400">Documentation</a>
           <a href="#" className="hover:text-slate-400">GitHub</a>
           <a href="#" className="hover:text-slate-400">Movement Labs</a>
        </div>
      </footer>
    </div>
  );
};

export default App;
