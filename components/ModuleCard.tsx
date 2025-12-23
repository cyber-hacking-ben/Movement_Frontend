
import React, { useState } from 'react';
import { MoveModule } from '../types';

interface ModuleCardProps {
  module: MoveModule;
}

const ModuleCard: React.FC<ModuleCardProps> = ({ module }) => {
  const [copied, setCopied] = useState(false);

  const copyToClipboard = () => {
    navigator.clipboard.writeText(module.bytecode_base64);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-lg overflow-hidden">
      <div className="px-4 py-2 bg-slate-800/50 flex justify-between items-center border-b border-slate-700">
        <h4 className="text-xs font-bold text-slate-400 code-font">Module: {module.name}</h4>
        <button 
          onClick={copyToClipboard}
          className="text-[10px] text-blue-400 hover:text-blue-300 font-bold uppercase tracking-wider transition-colors"
        >
          {copied ? 'Copied!' : 'Copy Bytecode'}
        </button>
      </div>
      <div className="p-3">
        <div className="bg-black/40 p-3 rounded border border-slate-800/50 max-h-32 overflow-y-auto custom-scrollbar">
          <code className="text-[10px] text-slate-500 break-all leading-tight block">
            {module.bytecode_base64}
          </code>
        </div>
      </div>
    </div>
  );
};

export default ModuleCard;
