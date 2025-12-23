
import { CompileResponse } from '../types';

const COMPILER_URL = 'https://movement-sqto.onrender.com/compile';

const delay = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

export const compileMoveCode = async (code: string, retries = 3): Promise<CompileResponse> => {
  let lastError: Error | null = null;
  
  for (let i = 0; i < retries; i++) {
    try {
      const response = await fetch(COMPILER_URL, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ code }),
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.error || `Compilation failed with status ${response.status}`);
      }

      return await response.json();
    } catch (error: any) {
      lastError = error;
      
      // If it's a network error (Failed to fetch), it might be a cold start on Render free tier.
      // We retry to give the server time to wake up.
      if (error.message === 'Failed to fetch' && i < retries - 1) {
        console.warn(`Attempt ${i + 1} failed. Backend might be waking up... retrying in ${2 * (i + 1)}s`);
        await delay(2000 * (i + 1));
        continue;
      }
      
      throw error;
    }
  }
  
  throw lastError || new Error('Unknown compilation error');
};
