
import { Network } from '../types';

declare global {
  interface Window {
    aptos?: any;
    martian?: any;
    petra?: any;
    pontem?: any;
  }
}

export const getActiveWallet = () => {
  return window.aptos || window.martian || window.petra || window.pontem;
};

export const connectWallet = async () => {
  const wallet = getActiveWallet();
  if (!wallet) {
    throw new Error('No compatible Move wallet found. Please install Martian, Petra, or Pontem.');
  }
  try {
    const response = await wallet.connect();
    return response.address;
  } catch (err: any) {
    throw new Error(err.message || 'Connection rejected');
  }
};

export const disconnectWallet = async () => {
  const wallet = getActiveWallet();
  if (wallet) {
    await wallet.disconnect();
  }
};

export const publishPackage = async (
  accountAddress: string,
  modules: { bytecode_base64: string }[],
  networkUrl: string
) => {
  const wallet = getActiveWallet();
  if (!wallet) throw new Error('Wallet not connected');

  // Convert base64 bytecode to Uint8Array hex for the payload
  const bytecodes = modules.map(m => {
    const binary = atob(m.bytecode_base64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    // Return as hex string for standard wallet payload compatibility
    return Array.from(bytes)
      .map(b => b.toString(16).padStart(2, '0'))
      .join('');
  });

  // Note: Bytecode-only deployment usually uses a generic publishing entry function
  // since metadata (BCS) is often missing in these legacy compilation pipelines.
  // This uses a raw transaction payload.
  const payload = {
    type: "entry_function_payload",
    function: "0x1::code::publish_package_txn",
    type_arguments: [],
    arguments: [
      "0x", // Empty metadata as requested
      bytecodes.map(hex => `0x${hex}`)
    ],
  };

  try {
    const pendingTx = await wallet.signAndSubmitTransaction(payload);
    return pendingTx;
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
    return await wallet.signAndSubmitTransaction(payload);
  } catch (err: any) {
    throw new Error(err.message || 'Execution failed');
  }
};
