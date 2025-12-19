
import React, { useState, useEffect } from 'react';
import { ScriptConfig } from './types';
import { generateBlenderScript } from './services/scriptGenerator';
import { getScriptExplanation } from './services/geminiService';
import JSZip from 'jszip';
import { 
  Settings2, 
  Copy, 
  Check, 
  Play, 
  MessageSquare, 
  Loader2,
  Terminal,
  FileArchive,
  Zap,
  ShieldCheck,
  Layers,
  User,
  Scissors,
  Palette,
  ShieldAlert
} from 'lucide-react';

const App: React.FC = () => {
  const [config, setConfig] = useState<ScriptConfig>({
    extrusionDepth: 400,
    targetZ: 0,
    useFixedBaseline: true,
    flattenScale: true,
    detachSides: true,
    applySideMaterial: true
  });

  const [script, setScript] = useState('');
  const [explanation, setExplanation] = useState('');
  const [isLoadingExplanation, setIsLoadingExplanation] = useState(false);
  const [isZipping, setIsZipping] = useState(false);
  const [copied, setCopied] = useState(false);
  const [chatInput, setChatInput] = useState('');

  useEffect(() => {
    setScript(generateBlenderScript(config));
  }, [config]);

  const handleCopy = () => {
    navigator.clipboard.writeText(script);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleDownloadZip = async () => {
    setIsZipping(true);
    try {
      const zip = new JSZip();
      const folder = zip.folder("extruder_pro_v2_6");
      if (folder) {
        folder.file("__init__.py", script);
        const content = await zip.generateAsync({ type: "blob" });
        const url = URL.createObjectURL(content);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'Extruder_Pro_v2.6_Fix.zip';
        a.click();
        URL.revokeObjectURL(url);
      }
    } catch (err) {
      console.error("Zipping failed", err);
    } finally {
      setIsZipping(false);
    }
  };

  const fetchExplanation = async (query?: string) => {
    setIsLoadingExplanation(true);
    try {
      const res = await getScriptExplanation(script, query);
      setExplanation(res || 'No response from AI.');
    } catch (err) {
      setExplanation('Error fetching AI explanation.');
    } finally {
      setIsLoadingExplanation(false);
    }
  };

  const handleChatSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (chatInput.trim()) {
      fetchExplanation(chatInput);
      setChatInput('');
    }
  };

  return (
    <div className="flex flex-col h-screen overflow-hidden bg-gray-950 text-gray-100 font-sans">
      <header className="bg-gray-900 border-b border-gray-800 p-4 flex items-center justify-between shadow-2xl z-10">
        <div className="flex items-center gap-4">
          <div className="bg-gradient-to-br from-blue-500 to-indigo-600 p-2.5 rounded-xl shadow-lg shadow-blue-900/20">
            <ShieldCheck className="text-white w-6 h-6" />
          </div>
          <div>
            <h1 className="text-xl font-bold tracking-tight bg-clip-text text-transparent bg-gradient-to-r from-white to-gray-400">
              Extruder Pro
            </h1>
            <div className="flex items-center gap-2">
               <p className="text-[10px] text-blue-400 font-mono uppercase tracking-widest">v2.6 Stability Fix</p>
               <span className="text-[10px] text-gray-600">|</span>
               <div className="flex items-center gap-1">
                 <User className="w-2.5 h-2.5 text-gray-500" />
                 <p className="text-[10px] text-gray-500 font-medium">Earthcape</p>
               </div>
            </div>
          </div>
        </div>
        
        <div className="flex items-center gap-3">
          <button 
            onClick={handleCopy}
            className="flex items-center gap-2 px-4 py-2 bg-gray-800 hover:bg-gray-700 rounded-lg transition-all text-sm font-semibold border border-gray-700"
          >
            {copied ? <Check className="w-4 h-4 text-green-400" /> : <Copy className="w-4 h-4 text-gray-400" />}
            {copied ? '已复制' : '复制代码'}
          </button>
          
          <button 
            onClick={handleDownloadZip}
            disabled={isZipping}
            className="flex items-center gap-2 px-5 py-2 bg-blue-600 hover:bg-blue-500 rounded-lg transition-all text-sm font-bold shadow-xl shadow-blue-900/40 disabled:opacity-50 group"
          >
            {isZipping ? <Loader2 className="w-4 h-4 animate-spin" /> : <FileArchive className="w-4 h-4" />}
            下载 Extruder Pro v2.6 (.zip)
          </button>
        </div>
      </header>

      <main className="flex-1 flex overflow-hidden">
        <aside className="w-80 bg-gray-900 border-r border-gray-800 p-6 overflow-y-auto flex flex-col gap-8">
          <section>
            <div className="flex items-center gap-2 mb-5 text-blue-400">
              <Settings2 className="w-4 h-4" />
              <h2 className="font-bold uppercase text-[10px] tracking-[0.2em]">默认参数配置</h2>
            </div>

            <div className="space-y-6">
              <div className="p-4 bg-gray-800/40 rounded-xl border border-gray-800 space-y-4">
                 <div className="flex items-center justify-between">
                  <label className="text-xs font-bold text-gray-400 uppercase tracking-wider">绝对坐标模式</label>
                  <button 
                    onClick={() => setConfig({ ...config, useFixedBaseline: !config.useFixedBaseline })}
                    className={`w-10 h-5 rounded-full transition-colors relative ${config.useFixedBaseline ? 'bg-blue-600' : 'bg-gray-700'}`}
                  >
                    <div className={`absolute top-1 w-3 h-3 rounded-full bg-white transition-all ${config.useFixedBaseline ? 'left-6' : 'left-1'}`}></div>
                  </button>
                </div>

                {config.useFixedBaseline ? (
                   <div>
                    <label className="block text-[10px] font-bold text-gray-500 uppercase mb-2 tracking-widest">Z 轴基线 (毫米)</label>
                    <div className="relative">
                      <input 
                        type="number" 
                        value={config.targetZ}
                        onChange={(e) => setConfig({ ...config, targetZ: Number(e.target.value) })}
                        className="w-full bg-gray-900 border border-gray-700 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-blue-500"
                      />
                    </div>
                  </div>
                ) : (
                  <div>
                    <label className="block text-[10px] font-bold text-gray-500 uppercase mb-2 tracking-widest">挤出深度 (毫米)</label>
                    <div className="relative">
                      <input 
                        type="number" 
                        value={config.extrusionDepth}
                        onChange={(e) => setConfig({ ...config, extrusionDepth: Number(e.target.value) })}
                        className="w-full bg-gray-900 border border-gray-700 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-blue-500"
                      />
                    </div>
                  </div>
                )}

                <div className="flex items-center justify-between pt-2 border-t border-gray-800/50">
                  <div className="flex flex-col">
                    <label className="text-xs font-bold text-gray-400 uppercase tracking-wider">分离侧面</label>
                    <span className="text-[10px] text-gray-500 font-mono tracking-tighter">Suffix: _S</span>
                  </div>
                  <button 
                    onClick={() => setConfig({ ...config, detachSides: !config.detachSides })}
                    className={`w-10 h-5 rounded-full transition-colors relative ${config.detachSides ? 'bg-blue-600' : 'bg-gray-700'}`}
                  >
                    <div className={`absolute top-1 w-3 h-3 rounded-full bg-white transition-all ${config.detachSides ? 'left-6' : 'left-1'}`}></div>
                  </button>
                </div>

                {config.detachSides && (
                  <div className="flex items-center justify-between pt-2">
                    <div className="flex flex-col">
                      <label className="text-xs font-bold text-gray-400 uppercase tracking-wider">自动赋予材质</label>
                      <span className="text-[10px] text-gray-500 font-mono tracking-tighter">Name: 侧面</span>
                    </div>
                    <button 
                      onClick={() => setConfig({ ...config, applySideMaterial: !config.applySideMaterial })}
                      className={`w-10 h-5 rounded-full transition-colors relative ${config.applySideMaterial ? 'bg-blue-600' : 'bg-gray-700'}`}
                    >
                      <div className={`absolute top-1 w-3 h-3 rounded-full bg-white transition-all ${config.applySideMaterial ? 'left-6' : 'left-1'}`}></div>
                    </button>
                  </div>
                )}
              </div>
            </div>
          </section>

          <section className="mt-auto">
            <div className="bg-gradient-to-br from-indigo-900/20 to-gray-900 rounded-2xl p-5 border border-indigo-500/20 shadow-inner">
              <div className="flex items-center gap-2 mb-3 text-indigo-400">
                <ShieldAlert className="w-4 h-4" />
                <h3 className="text-xs font-bold uppercase tracking-wider">v2.6 关键修复</h3>
              </div>
              <ul className="text-[11px] text-gray-400 space-y-3 leading-relaxed">
                <li className="flex gap-2 text-white">
                  <span className="font-bold text-blue-500">ISOLATED UV:</span>
                  <span>现在投影 UV 仅作用于分离出的 "_S" 物体，原物体 UV 完美保留。</span>
                </li>
                <li className="flex gap-2 text-white">
                  <span className="font-bold text-blue-500">BATCH STABLE:</span>
                  <span>重构了批处理逻辑，解决“赋材质时仅处理部分面”的上下文冲突。</span>
                </li>
                <li className="flex gap-2">
                  <span className="font-bold text-blue-500">CLEAN UP:</span>
                  <span>优化了模式切换频率，减少 Blender 重绘开销。</span>
                </li>
              </ul>
            </div>
          </section>
        </aside>

        <section className="flex-1 bg-gray-950 overflow-hidden flex flex-col">
          <div className="bg-gray-900/80 backdrop-blur-md px-6 py-3 flex items-center justify-between border-b border-gray-800">
            <div className="flex items-center gap-3">
              <Terminal className="w-4 h-4 text-blue-500" />
              <span className="text-xs font-mono font-bold text-gray-400">__init__.py (v2.6 Stable Fix)</span>
            </div>
          </div>
          
          <div className="flex-1 overflow-auto p-8 font-mono text-[13px] leading-relaxed selection:bg-blue-500/30">
            <pre className="text-blue-50/90 whitespace-pre-wrap">
              {script.split('\n').map((line, i) => (
                <div key={i} className="flex gap-6 hover:bg-white/5 transition-colors px-2 rounded">
                  <span className="w-8 text-gray-700 text-right select-none">{i + 1}</span>
                  <span>{line || ' '}</span>
                </div>
              ))}
            </pre>
          </div>
        </section>

        <aside className="w-96 bg-gray-900 border-l border-gray-800 flex flex-col overflow-hidden shadow-2xl">
          <div className="p-4 bg-gray-800/50 border-b border-gray-800">
            <div className="flex items-center gap-2 text-blue-400">
              <Zap className="w-4 h-4" />
              <h2 className="font-bold text-xs uppercase tracking-widest">修复说明 (v2.6)</h2>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-6 space-y-6">
            {isLoadingExplanation ? (
              <div className="flex flex-col items-center justify-center h-full gap-4 text-gray-500">
                <Loader2 className="w-12 h-12 animate-spin text-blue-500" />
                <p className="text-xs font-bold uppercase tracking-widest animate-pulse">正在验证修复...</p>
              </div>
            ) : (
              <div className="bg-gray-800/50 rounded-2xl p-6 border border-gray-800/50 text-gray-300 leading-relaxed text-sm">
                {explanation || "v2.6 版本已针对您反馈的两个关键问题进行了深度优化：\n\n1. **UV 隔离投影**：投影操作现在只在分离出来的 `_S` 物体被选中且设为激活时运行。通过严格的 `deselect_all` 和 `select_set` 确保原物体的 UV 空间不被触碰。\n\n2. **批处理稳定性修复**：此前批处理在赋材质后失败是因为材质关联操作改变了物体引用。新版本采用预存列表 + 严格的对象选择隔离策略，确保每个选中的 Mesh 都能完整执行挤出、对齐、分离、赋材质及 UV 投影这一整套流程。\n\n作者：Earthcape。"}
              </div>
            )}
          </div>

          <div className="p-6 bg-gray-900 border-t border-gray-800">
            <form onSubmit={handleChatSubmit} className="relative">
              <input 
                type="text"
                placeholder="这次运行完美了吗？..."
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                className="w-full bg-gray-800 border border-gray-700 rounded-xl pl-5 pr-12 py-3.5 text-xs focus:outline-none focus:ring-2 focus:ring-blue-500/50 transition-all"
              />
              <button 
                type="submit"
                className="absolute right-3 top-1/2 -translate-y-1/2 w-8 h-8 rounded-lg bg-blue-600 flex items-center justify-center"
              >
                <Play className="w-4 h-4 fill-current" />
              </button>
            </form>
          </div>
        </aside>
      </main>
    </div>
  );
};

export default App;
