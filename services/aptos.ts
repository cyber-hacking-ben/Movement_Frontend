
import { Network } from '../types';

declare global {
  interface Window {
    aptos?: any;
    martian?: any;
    petra?: any;
    pontem?: any;
    rise?: any;
  }
}

/**
 * Specifically seeks out the Petra wallet, either via window.petra 
 * or window.aptos if it identifies as Petra.
 */
export const getActiveWallet = () => {
  if (typeof window === 'undefined') return null;

  // 1. Direct Petra object
  if (window.petra) return window.petra;

  // 2. Aptos object that might be Petra
  if (window.aptos) {
    // Some versions of Petra only inject into window.aptos
    return window.aptos;
  }

  // 3. Other fallbacks if specifically requested
  return window.martian || window.pontem || window.rise;
};

export const connectWallet = async () => {
  const wallet = getActiveWallet();
  
  if (!wallet) {
    // If no wallet found, provide a direct link to Petra for better UX
    const installPetra = confirm('Petra Wallet not found. Would you like to install it from the Chrome Web Store?');
    if (installPetra) {
      window.open('https://chromewebstore.google.com/detail/petra-aptos-wallet/ejjciapejcopjgehlbbnddihglpbdeoc', '_blank');
    }
    throw new Error('Please install a Move wallet like Petra to continue.');
  }
  
  try {
    // Petra's standard connection method
    const response = await wallet.connect();
    
    // Petra returns { address: string, publicKey: string }
    if (response && response.address) {
      return response.address;
    }
    
    // Fallback for different wallet versions or other Aptos-standard wallets
    if (typeof response === 'string') return response;
    
    const account = await wallet.account();
    return account.address;
  } catch (err: any) {
    console.error("Petra connection error:", err);
    throw new Error(err.message || 'Connection to Petra was rejected or failed.');
  }
};

export const disconnectWallet = async () => {
  const wallet = getActiveWallet();
  if (wallet && typeof wallet.disconnect === 'function') {
    try {
      await wallet.disconnect();
    } catch (e) {
      console.warn("Wallet disconnect failed", e);
    }
  }
};

export const publishPackage = async (
  accountAddress: string,
  modules: { bytecode_base64: string }[],
  networkUrl: string
) => {
  const wallet = getActiveWallet();
  if (!wallet) throw new Error('Wallet not connected');

  const bytecodes = modules.map(m => {
    const binary = atob(m.bytecode_base64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return Array.from(bytes)
      .map(b => b.toString(16).padStart(2, '0'))
      .join('');
  });

  const payload = {
    type: "entry_function_payload",
    function: "0x1::code::publish_package_txn",
    type_arguments: [],
    arguments: [
      "0x", // Empty metadata
      bytecodes.map(hex => `0x${hex}`)
    ],
  };

  try {
    const result = await wallet.signAndSubmitTransaction(payload);
    return typeof result === 'string' ? { hash: result } : result;
  } catch (err: any) {
    throw new Error(err.message || 'Transaction failed or rejected');
  }
};

export const executeEntryFunction = async (
  accountAddress: string,
  moduleAddress: string,
  moduleName: string,
  functionName: string,
  args: any[],
  typeArgs: string[] = []
) => {
  const wallet = getActiveWallet();
  if (!wallet) throw new Error('Wallet not connected');

  const payload = {
    type: "entry_function_payload",
    function: `${moduleAddress}::${moduleName}::${functionName}`,
    type_arguments: typeArgs,
    arguments: args,
  };

  try {
    const result = await wallet.signAndSubmitTransaction(payload);
    return typeof result === 'string' ? { hash: result } : result;
  } catch (err: any) {
    throw new Error(err.message || 'Execution failed');
  }
};
