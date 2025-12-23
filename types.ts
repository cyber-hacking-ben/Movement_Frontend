
export interface MoveModule {
  name: string;
  bytecode_base64: string;
}

export interface CompileResponse {
  modules: MoveModule[];
  package_metadata_bcs: string | null;
}

export enum Network {
  MOVEMENT_TESTNET = 'https://testnet.movementlabs.xyz/v1',
  APTOS_TESTNET = 'https://fullnode.testnet.aptoslabs.com/v1',
  APTOS_MAINNET = 'https://fullnode.mainnet.aptoslabs.com/v1',
}

export interface DeploymentStatus {
  hash: string | null;
  status: 'Idle' | 'Compiling' | 'Pending' | 'Success' | 'Failed';
  error: string | null;
}

export interface FunctionParam {
  id: string;
  type: 'string' | 'u64' | 'u8' | 'u128' | 'bool' | 'address';
  value: string;
}

export interface EntryFunctionCall {
  moduleName: string;
  functionName: string;
  params: FunctionParam[];
}
