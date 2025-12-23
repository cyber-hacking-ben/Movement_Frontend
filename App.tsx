
import React, { useState, useCallback, useEffect } from 'react';
import WalletBar from './components/WalletBar';
import CodeEditor from './components/CodeEditor';
import ModuleCard from './components/ModuleCard';
import { Network, MoveModule, DeploymentStatus, FunctionParam } from './types';
import { compileMoveCode } from './services/compiler';
import { connectWallet, disconnectWallet, publishPackage, executeEntryFunction, getActiveWallet } from './services/aptos';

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
      // Small delay to ensure extension injection has occurred
      await new Promise(r => setTimeout(r, 500));
      
      try {
        const wallet = getActiveWallet();
        if (wallet && typeof wallet.isConnected === 'function') {
          const isConnected = await wallet.isConnected();
          if (isConnected) {
            const acc = await wallet.account();
            if (acc && acc.address) {
              setAddress(acc.address);
            }
          }
        }
      } catch (e) {
        console.warn("Auto-connect check failed", e);
      }
    };
    checkWallet();
  }, []);

  const handleConnect = async () => {
    try {
      const addr = await connectWallet();
      setAddress(addr);
    } catch (err: any) {
      console.error("Connection error in handleConnect:", err);
      // More descriptive alerts for common issues
      if (err.message.includes('not found')) {
        // Handled inside connectWallet service but as a fallback:
        alert("Petra Wallet extension not detected. Please ensure it's installed and enabled.");
      } else {
        alert(`Connection failed: ${err.message}`);
      }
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

      <main className="flex-1 grid grid-cols-1 lg:grid-cols-12 gap-6 p-4 max-w-[1800px] mx-auto w-full">
        {/* Left Column: Editor (Bigger) */}
        <div className="lg:col-span-9 flex flex-col min-h-[750px] lg:min-h-[85vh]">
          <CodeEditor 
            code={code} 
            setCode={setCode} 
            isCompiling={isCompiling} 
            onCompile={handleCompile} 
          />
        </div>

        {/* Right Column: Deployment & Modules (Reduced width) */}
        <div className="lg:col-span-3 flex flex-col gap-5">
          
          {/* Status Panel */}
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 shadow-xl">
            <h3 className="text-base font-bold mb-3 flex items-center gap-2">
              <span className="w-2 h-2 bg-blue-500 rounded-full animate-pulse"></span>
              Network
            </h3>
            
            <div className="grid grid-cols-1 gap-3 mb-4">
              <div className="flex flex-col gap-2">
                {[
                  { name: 'Movement Test', val: Network.MOVEMENT_TESTNET },
                  { name: 'Aptos Test', val: Network.APTOS_TESTNET },
                  { name: 'Aptos Main', val: Network.APTOS_MAINNET }
                ].map((n) => (
                  <button
                    key={n.name}
                    onClick={() => setNetwork(n.val)}
                    className={`text-[11px] font-bold py-2 px-3 rounded-lg border transition-all text-left flex justify-between items-center ${
                      network === n.val 
                        ? 'bg-blue-600/10 border-blue-600 text-blue-400' 
                        : 'bg-slate-800/50 border-slate-800 text-slate-500 hover:border-slate-700'
                    }`}
                  >
                    {n.name}
                    {network === n.val && <span className="w-1.5 h-1.5 bg-blue-400 rounded-full"></span>}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-col gap-3">
              <button
                disabled={modules.length === 0 || !address || deployment.status === 'Pending'}
                onClick={handleDeploy}
                className={`w-full py-3 rounded-xl font-bold transition-all shadow-lg flex items-center justify-center gap-3 ${
                  modules.length === 0 || !address || deployment.status === 'Pending'
                    ? 'bg-slate-800 text-slate-600 cursor-not-allowed border border-slate-700'
                    : 'bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white shadow-blue-900/20 active:scale-[0.98]'
                }`}
              >
                {deployment.status === 'Pending' ? (
                   <svg className="animate-spin h-4 w-4 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path></svg>
                ) : null}
                Deploy Package
              </button>

              {/* Status Indicator */}
              {deployment.status !== 'Idle' && (
                <div className={`p-3 rounded-lg border flex flex-col gap-1 ${
                  deployment.status === 'Success' ? 'bg-emerald-500/10 border-emerald-500/50 text-emerald-400' :
                  deployment.status === 'Failed' ? 'bg-red-500/10 border-red-500/50 text-red-400' :
                  'bg-blue-500/10 border-blue-500/50 text-blue-400'
                }`}>
                  <div className="flex justify-between items-center">
                    <span className="text-[10px] font-bold uppercase tracking-widest">{deployment.status}</span>
                    {deployment.hash && (
                       <a 
                        href={`${network === Network.MOVEMENT_TESTNET ? 'https://explorer.movementlabs.xyz/txn' : 'https://explorer.aptoslabs.com/txn'}/${deployment.hash}?network=testnet`} 
                        target="_blank" 
                        className="text-[9px] underline hover:no-underline"
                       >
                        Explorer
                       </a>
                    )}
                  </div>
                  {deployment.error && <p className="text-[10px] mt-1 opacity-90 leading-tight whitespace-pre-wrap">{deployment.error}</p>}
                </div>
              )}
            </div>
          </div>

          {/* Interaction Panel */}
          {modules.length > 0 && (
            <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 shadow-xl">
              <h3 className="text-base font-bold mb-3 flex items-center gap-2">
                <span className="w-2 h-2 bg-purple-500 rounded-full"></span>
                Interact
              </h3>
              
              <div className="flex flex-col gap-3">
                <div className="flex flex-col gap-1">
                  <label className="text-[9px] font-bold text-slate-500 uppercase">Module</label>
                  <select 
                    value={interactModule} 
                    onChange={(e) => setInteractModule(e.target.value)}
                    className="bg-slate-800 border border-slate-700 rounded p-1.5 text-xs text-slate-300"
                  >
                    {modules.map(m => <option key={m.name} value={m.name}>{m.name}</option>)}
                  </select>
                </div>
                <div className="flex flex-col gap-1">
                  <label className="text-[9px] font-bold text-slate-500 uppercase">Function</label>
                  <input 
                    placeholder="e.g. set_message"
                    value={interactFunc}
                    onChange={(e) => setInteractFunc(e.target.value)}
                    className="bg-slate-800 border border-slate-700 rounded p-1.5 text-xs text-slate-300"
                  />
                </div>

                <div className="flex flex-col gap-2">
                  <div className="flex justify-between items-center">
                    <label className="text-[9px] font-bold text-slate-500 uppercase">Args</label>
                    <button onClick={addParam} className="text-[10px] text-blue-400 font-bold hover:text-blue-300">+ Add</button>
                  </div>
                  <div className="max-h-[150px] overflow-y-auto flex flex-col gap-2 pr-1 custom-scrollbar">
                    {interactParams.map((p, idx) => (
                      <div key={p.id} className="flex gap-1.5 items-center">
                        <select 
                          value={p.type} 
                          onChange={(e) => updateParam(p.id, 'type', e.target.value)}
                          className="bg-slate-800 border border-slate-700 rounded px-1 py-1 text-[10px] text-slate-400"
                        >
                          <option value="string">Str</option>
                          <option value="u64">u64</option>
                          <option value="address">Add</option>
                          <option value="bool">Bool</option>
                        </select>
                        <input 
                          placeholder="Value"
                          value={p.value}
                          onChange={(e) => updateParam(p.id, 'value', e.target.value)}
                          className="bg-slate-800 border border-slate-700 rounded px-1.5 py-1 text-[11px] text-slate-300 flex-1"
                        />
                        <button onClick={() => removeParam(p.id)} className="text-red-500 hover:text-red-400 text-xs font-bold">×</button>
                      </div>
                    ))}
                  </div>
                </div>

                <button 
                  onClick={handleExecute}
                  className="mt-1 py-2 bg-purple-600 hover:bg-purple-500 text-white rounded-lg font-bold text-xs transition-colors"
                >
                  Execute Call
                </button>
              </div>
            </div>
          )}

          {/* Compiled Modules Display */}
          <div className="flex flex-col gap-3">
            <h3 className="text-[10px] font-bold text-slate-500 uppercase tracking-widest px-1">
              Bytecode ({modules.length})
            </h3>
            {modules.length === 0 ? (
              <div className="bg-slate-900/50 border border-dashed border-slate-800 rounded-lg py-8 flex flex-col items-center justify-center text-slate-600 text-center px-4">
                <p className="text-xs">No compiled modules.</p>
              </div>
            ) : (
              <div className="flex flex-col gap-3 max-h-[300px] overflow-y-auto pr-1 custom-scrollbar">
                {modules.map((mod, idx) => (
                  <ModuleCard key={idx} module={mod} />
                ))}
              </div>
            )}
          </div>

        </div>
      </main>

      <footer className="p-4 text-center text-slate-600 text-[10px] border-t border-slate-900 mt-6">
        <p>&copy; 2024 Learn Movement Platform. Optimized for large-scale contract development.</p>
      </footer>
    </div>
  );
};

export default App;
