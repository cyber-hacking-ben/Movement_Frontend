
import React from 'react';

interface CodeEditorProps {
  code: string;
  setCode: (code: string) => void;
  isCompiling: boolean;
  onCompile: () => void;
}

const CodeEditor: React.FC<CodeEditorProps> = ({ code, setCode, isCompiling, onCompile }) => {
  return (
    <div className="flex flex-col h-full bg-slate-950 rounded-xl border border-slate-800 overflow-hidden shadow-2xl">
      <div className="px-4 py-3 bg-slate-900 flex justify-between items-center border-b border-slate-800">
        <div className="flex gap-2">
          <div className="w-3 h-3 rounded-full bg-red-500/80"></div>
          <div className="w-3 h-3 rounded-full bg-yellow-500/80"></div>
          <div className="w-3 h-3 rounded-full bg-green-500/80"></div>
          <span className="ml-4 text-xs font-mono text-slate-500">contract.move</span>
        </div>
        <button 
          onClick={onCompile}
          disabled={isCompiling || !code.trim()}
          className={`px-4 py-1.5 rounded-md text-xs font-bold transition-all flex items-center gap-2 ${
            isCompiling || !code.trim() 
              ? 'bg-slate-800 text-slate-500 cursor-not-allowed' 
              : 'bg-emerald-600 hover:bg-emerald-500 text-white shadow-lg shadow-emerald-900/20'
          }`}
        >
          {isCompiling ? (
            <>
              <svg className="animate-spin h-3 w-3 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path></svg>
              Compiling...
            </>
          ) : 'Compile Contract'}
        </button>
      </div>
      <textarea
        value={code}
        onChange={(e) => setCode(e.target.value)}
        spellCheck={false}
        className="flex-1 p-6 bg-transparent code-font text-sm leading-relaxed text-slate-300 outline-none resize-none placeholder:text-slate-700"
        placeholder={`module 0x1::MyContract {\n    public entry fun init() {\n        // Code here\n    }\n}`}
      />
    </div>
  );
};

export default CodeEditor;
