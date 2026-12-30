import React, { useState, useRef, useEffect } from 'react';
import { Camera, Image as ImageIcon, MessageCircle, MapPin, Calculator, BrainCircuit, X, Send, Search, Sparkles, Delete, Plus, Keyboard, ChevronDown, GripVertical, Divide, MinusCircle, XCircle, GraduationCap, ArrowRight, BookOpen, Loader2, Star, Trophy, Youtube, HelpCircle, Maximize2, Minimize2, Sun, Moon } from 'lucide-react';
import { Reorder, motion, AnimatePresence } from 'framer-motion';
import { AppMode, ChatMessage, GeneratedProblem } from './types';
import { FactorTreeVisualizer, LCMVisualizer } from './components/Visualizers';
import { FractionGame, FractionGameMode } from './components/FractionGame';
import { sendChatMessage, generateApplicationProblem, getRandomLocalProblem } from './services/geminiService';

// Definition for LCM Items to support reordering
interface LCMItem {
  id: string;
  value: string;
}

export default function App() {
  const [mode, setMode] = useState<AppMode>(AppMode.Home);
  
  // Factorization State
  const [num1, setNum1] = useState<string>('');
  
  // LCM State (Multiple Numbers)
  const [lcmItems, setLcmItems] = useState<LCMItem[]>([
    { id: '1', value: '' }, 
    { id: '2', value: '' }
  ]);
  const [activeItemId, setActiveItemId] = useState<string>('1');
  
  // Keypad Visibility State
  const [showKeypad, setShowKeypad] = useState<boolean>(true);

  // Gemini Helper State (Global)
  const [showGeminiChat, setShowGeminiChat] = useState(false);
  const [geminiHistory, setGeminiHistory] = useState<ChatMessage[]>([
     { id: '0', role: 'model', text: '¡Hola! ¿Tienes alguna duda con las operaciones? Pregúntame.' }
  ]);
  const [geminiInput, setGeminiInput] = useState('');
  const [isGeminiThinking, setIsGeminiThinking] = useState(false);

  // Evaluation (Quiz) State
  const [quizProblems, setQuizProblems] = useState<FractionGameMode[]>([]);
  const [quizIndex, setQuizIndex] = useState(0);
  const [quizComplete, setQuizComplete] = useState(false);

  // Application Problems State (with Prefetching & Scoring)
  const TOTAL_APP_PROBLEMS = 30;
  const [currentAppProblem, setCurrentAppProblem] = useState<GeneratedProblem | null>(null);
  const [nextAppProblem, setNextAppProblem] = useState<GeneratedProblem | null>(null); 
  const [isLoadingProblem, setIsLoadingProblem] = useState(false);
  const [appProblemIndex, setAppProblemIndex] = useState(0);
  const [appProblemsComplete, setAppProblemsComplete] = useState(false);
  
  // Refs for tracking history and prefetching status independently of renders
  const problemHistoryRef = useRef<string[]>([]);
  const isPrefetchingRef = useRef(false);

  // Fullscreen / Projection Mode State
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [fullscreenHint, setFullscreenHint] = useState<string | null>(null);
  const hintTimeoutRef = useRef<number | null>(null);

  // Dark / Light Theme State (persisted in localStorage)
  const [isLightMode, setIsLightMode] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem('mathgenius_theme') === 'light';
    } catch {
      return false;
    }
  });

  useEffect(() => {
    const root = document.documentElement;
    if (isLightMode) {
      root.classList.add('light-mode');
    } else {
      root.classList.remove('light-mode');
    }
    try {
      window.localStorage.setItem('mathgenius_theme', isLightMode ? 'light' : 'dark');
    } catch {
      // Ignore storage access errors
    }
  }, [isLightMode]);

  const toggleTheme = () => setIsLightMode((prev) => !prev);

  useEffect(() => {
    const getFullscreenElement = () => {
      const doc = document as Document & {
        webkitFullscreenElement?: Element | null;
        msFullscreenElement?: Element | null;
      };
      return doc.fullscreenElement || doc.webkitFullscreenElement || doc.msFullscreenElement || null;
    };

    const handleFullscreenChange = () => {
      setIsFullscreen(Boolean(getFullscreenElement()));
    };

    document.addEventListener('fullscreenchange', handleFullscreenChange);
    document.addEventListener('webkitfullscreenchange', handleFullscreenChange);
    document.addEventListener('MSFullscreenChange', handleFullscreenChange);
    handleFullscreenChange();

    return () => {
      document.removeEventListener('fullscreenchange', handleFullscreenChange);
      document.removeEventListener('webkitfullscreenchange', handleFullscreenChange);
      document.removeEventListener('MSFullscreenChange', handleFullscreenChange);
      if (hintTimeoutRef.current !== null) {
        window.clearTimeout(hintTimeoutRef.current);
      }
    };
  }, []);

  const showFullscreenHint = (message: string) => {
    setFullscreenHint(message);
    if (hintTimeoutRef.current !== null) {
      window.clearTimeout(hintTimeoutRef.current);
    }
    hintTimeoutRef.current = window.setTimeout(() => {
      setFullscreenHint(null);
    }, 4000);
  };

  const toggleFullscreen = async () => {
    const doc = document as Document & {
      webkitFullscreenElement?: Element | null;
      msFullscreenElement?: Element | null;
      webkitExitFullscreen?: () => Promise<void> | void;
      msExitFullscreen?: () => Promise<void> | void;
    };
    const rootEl = document.documentElement as HTMLElement & {
      webkitRequestFullscreen?: () => Promise<void> | void;
      msRequestFullscreen?: () => Promise<void> | void;
    };

    const activeEl = doc.fullscreenElement || doc.webkitFullscreenElement || doc.msFullscreenElement;

    const isTouchDevice =
      typeof window !== 'undefined' &&
      ('ontouchstart' in window || navigator.maxTouchPoints > 0);
    const unavailableMsg = isTouchDevice
      ? 'Tu navegador no permite pantalla completa automática. Agrégala a tu pantalla de inicio o gira el equipo para proyectar más grande.'
      : 'Pantalla completa bloqueada aquí. Presiona F11 o abre la app en una pestaña nueva para proyectar.';

    try {
      if (!activeEl) {
        if (rootEl.requestFullscreen) {
          await rootEl.requestFullscreen();
        } else if (rootEl.webkitRequestFullscreen) {
          await rootEl.webkitRequestFullscreen();
        } else if (rootEl.msRequestFullscreen) {
          await rootEl.msRequestFullscreen();
        } else {
          showFullscreenHint(unavailableMsg);
        }
      } else {
        if (doc.exitFullscreen) {
          await doc.exitFullscreen();
        } else if (doc.webkitExitFullscreen) {
          await doc.webkitExitFullscreen();
        } else if (doc.msExitFullscreen) {
          await doc.msExitFullscreen();
        }
      }
    } catch {
      showFullscreenHint(unavailableMsg);
    }
  };

  // Reset states when changing modes
  useEffect(() => {
    if (mode === AppMode.LCM) {
      setLcmItems([{ id: '1', value: '' }, { id: '2', value: '' }]);
      setActiveItemId('1');
      setShowKeypad(true);
    } else if (mode === AppMode.Factorization) {
      setNum1('');
      setShowKeypad(true);
    }
  }, [mode]);

  // --- Handlers ---

  const handleNumberInput = (num: string) => {
    if (mode === AppMode.Factorization) {
      if (num1.length < 5) setNum1(prev => prev + num);
    } else if (mode === AppMode.LCM) {
      setLcmItems(prev => prev.map(item => {
        if (item.id === activeItemId && item.value.length < 4) {
          return { ...item, value: item.value + num };
        }
        return item;
      }));
    }
  };

  const handleDelete = () => {
    if (mode === AppMode.Factorization) {
      setNum1(n => n.slice(0, -1));
    } else if (mode === AppMode.LCM) {
      setLcmItems(prev => prev.map(item => {
        if (item.id === activeItemId) {
          return { ...item, value: item.value.slice(0, -1) };
        }
        return item;
      }));
    }
  };

  const addLcmNumber = () => {
    if (lcmItems.length < 5) {
      const newId = Date.now().toString();
      setLcmItems([...lcmItems, { id: newId, value: '' }]);
      setActiveItemId(newId); 
      setShowKeypad(true);
    }
  };

  const removeLcmNumber = (idToRemove: string) => {
    if (lcmItems.length <= 2) {
      setLcmItems(prev => prev.map(item => item.id === idToRemove ? { ...item, value: '' } : item));
      return;
    }
    
    const newItems = lcmItems.filter(item => item.id !== idToRemove);
    setLcmItems(newItems);
    
    if (activeItemId === idToRemove) {
       setActiveItemId(newItems[newItems.length - 1].id);
    }
  };

  // --- Gemini Helper Handler ---
  const handleSendGeminiMessage = async () => {
    if (!geminiInput.trim()) return;

    const userMsg: ChatMessage = { id: Date.now().toString(), role: 'user', text: geminiInput };
    setGeminiHistory(prev => [...prev, userMsg]);
    setGeminiInput('');
    setIsGeminiThinking(true);
    
    // Prepare history
    const apiHistory = geminiHistory.map(m => ({ role: m.role, parts: [{ text: m.text }] }));
    // Simple instruction for quick doubts
    const responseText = await sendChatMessage(apiHistory, userMsg.text, false);

    setGeminiHistory(prev => [...prev, { id: (Date.now() + 1).toString(), role: 'model', text: responseText }]);
    setIsGeminiThinking(false);
  };

  // --- Evaluation Handlers ---
  const startEvaluation = () => {
      const problems: FractionGameMode[] = [];
      const types: FractionGameMode[] = ['mixed', 'multiplication', 'division'];
      for(let i=0; i<10; i++) {
          problems.push(types[Math.floor(Math.random() * types.length)]);
      }
      setQuizProblems(problems);
      setQuizIndex(0);
      setQuizComplete(false);
      setMode(AppMode.Evaluation);
  };

  const nextQuizQuestion = () => {
      if (quizIndex < 9) {
          setQuizIndex(prev => prev + 1);
      } else {
          setQuizComplete(true);
      }
  };

  // --- Application Problem Handlers (Hybrid Mode: Local + AI) ---

  // Helper to fetch unique problem from AI
  const fetchUniqueProblem = async () => {
      const problem = await generateApplicationProblem(problemHistoryRef.current);
      if (problem) {
          problemHistoryRef.current.push(problem.topic);
          return problem;
      }
      return null;
  };

  // Trigger background fetch for the "next" slot
  const triggerPrefetch = async () => {
      if (isPrefetchingRef.current) return;
      
      isPrefetchingRef.current = true;
      try {
          const problem = await fetchUniqueProblem();
          if (problem) {
              setNextAppProblem(problem);
          }
      } catch (e) {
          console.error("Prefetch failed", e);
      } finally {
          isPrefetchingRef.current = false;
      }
  };

  // Initial Entry
  const startApplicationProblems = async () => {
     setMode(AppMode.ApplicationProblems);
     if (appProblemsComplete) {
       problemHistoryRef.current = [];
       setCurrentAppProblem(null);
       setNextAppProblem(null);
     }
     setAppProblemIndex(0);
     setAppProblemsComplete(false);
     
     // STRATEGY: Instant load using Local Problem if no buffer
     if (!currentAppProblem || appProblemsComplete) {
        // 1. Load unique Local Problem Instantly (No waiting for AI)
        const localProblem = getRandomLocalProblem(problemHistoryRef.current);
        problemHistoryRef.current.push(localProblem.topic);
        setCurrentAppProblem(localProblem);
        setIsLoadingProblem(false);
        
        // 2. Start prefetching next one (AI) in background
        triggerPrefetch();
     } else {
         // Returning to screen, ensure buffer is valid
         if (!nextAppProblem) triggerPrefetch();
     }
  };

  // User completes current problem -> Move next
  const advanceToNextProblem = async () => {
      // Check if finished
      if (appProblemIndex + 1 >= TOTAL_APP_PROBLEMS) {
          setAppProblemsComplete(true);
          return;
      }

      setAppProblemIndex(prev => prev + 1);

      // 1. Priority: AI generated problem in buffer
      if (nextAppProblem) {
          setCurrentAppProblem(nextAppProblem);
          setNextAppProblem(null);
          // Refill buffer
          triggerPrefetch();
      } else {
          // 2. Fallback: If AI is too slow, use another unique Local Problem INSTANTLY
          const localProblem = getRandomLocalProblem(problemHistoryRef.current);
          problemHistoryRef.current.push(localProblem.topic);
          setCurrentAppProblem(localProblem);
          triggerPrefetch();
      }
  };

  const handleProblemError = () => {
       const fallback = getRandomLocalProblem();
       setCurrentAppProblem(fallback);
  };

  // --- Render Sections ---

  const renderKeypad = () => {
    if (!showKeypad) {
      return (
        <div className="absolute bottom-6 right-6 z-50">
           <button 
             onClick={() => setShowKeypad(true)}
             className="bg-primary text-white p-4 rounded-full shadow-lg hover:bg-indigo-500 transition-all active:scale-90 animate-bounce-in"
           >
             <Keyboard size={24} />
           </button>
        </div>
      );
    }

    return (
      <div className="bg-surface border-t border-gray-700 rounded-t-3xl shadow-2xl z-40 transition-transform duration-300">
        <div 
            className="w-full flex justify-center items-center py-2 cursor-pointer active:bg-white/5"
            onClick={() => setShowKeypad(false)}
        >
            <div className="w-12 h-1 bg-gray-600 rounded-full"></div>
            <ChevronDown size={20} className="text-gray-400 absolute right-6" />
        </div>

        <div className="grid grid-cols-3 gap-3 p-4 pb-8 max-w-md mx-auto w-full">
          {[1, 2, 3, 4, 5, 6, 7, 8, 9, '', 0, 'DEL'].map((k, i) => {
            if (k === '') return <div key={`empty-${i}`}></div>; 
            return (
              <button
                key={`key-${k}`}
                onClick={() => k === 'DEL' ? handleDelete() : handleNumberInput(k.toString())}
                className={`h-16 rounded-2xl text-2xl font-bold active:scale-95 transition-all shadow-lg flex items-center justify-center ${
                  k === 'DEL' 
                    ? 'bg-red-500/20 text-red-400 border border-red-500/30' 
                    : 'bg-surface text-white hover:bg-gray-700 border border-gray-700'
                }`}
              >
                {k === 'DEL' ? <Delete size={24} /> : k}
              </button>
            );
          })}
        </div>
      </div>
    );
  };

  const renderHome = () => (
    <div className="h-full w-full overflow-y-auto">
      <div className="min-h-full w-full flex flex-col items-center justify-start md:justify-center px-4 sm:px-6 pt-16 sm:pt-20 md:pt-14 pb-8 gap-6 md:gap-8">
        <div className="text-center shrink-0">
          <h1 className="text-4xl sm:text-5xl md:text-6xl font-sans font-bold tracking-tight text-transparent bg-clip-text bg-gradient-to-r from-primary to-secondary leading-tight">
            MathGenius
          </h1>
          <p className="text-sm sm:text-base md:text-lg text-gray-400 mt-1">
            Tu compañero inteligente para matemáticas
          </p>
        </div>
        
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 sm:gap-4 w-full max-w-sm md:max-w-4xl">
          <button onClick={() => setMode(AppMode.Factorization)} className="bg-surface hover:bg-gray-800 p-4 sm:p-5 md:p-6 rounded-2xl flex flex-col items-center justify-center gap-2.5 sm:gap-3 transition-all border border-gray-700 hover:scale-[1.03] active:scale-95">
            <Calculator className="w-8 h-8 md:w-10 md:h-10 text-primary" />
            <span className="font-bold text-sm sm:text-base">Factorizar</span>
          </button>
          <button onClick={() => setMode(AppMode.LCM)} className="bg-surface hover:bg-gray-800 p-4 sm:p-5 md:p-6 rounded-2xl flex flex-col items-center justify-center gap-2.5 sm:gap-3 transition-all border border-gray-700 hover:scale-[1.03] active:scale-95">
            <BrainCircuit className="w-8 h-8 md:w-10 md:h-10 text-secondary" />
            <span className="font-bold text-sm sm:text-base">MCM</span>
          </button>
          
          <button onClick={() => setMode(AppMode.FractionAddition)} className="bg-surface hover:bg-gray-800 p-4 sm:p-5 md:p-6 rounded-2xl flex flex-col items-center justify-center gap-2.5 sm:gap-3 transition-all border border-gray-700 hover:scale-[1.03] active:scale-95">
            <Plus className="w-8 h-8 md:w-10 md:h-10 text-cyan-400" />
            <span className="font-bold text-sm sm:text-base text-center">Suma Fracciones</span>
          </button>
          
          <button onClick={() => setMode(AppMode.FractionSubtraction)} className="bg-surface hover:bg-gray-800 p-4 sm:p-5 md:p-6 rounded-2xl flex flex-col items-center justify-center gap-2.5 sm:gap-3 transition-all border border-gray-700 hover:scale-[1.03] active:scale-95">
            <MinusCircle className="w-8 h-8 md:w-10 md:h-10 text-red-400" />
            <span className="font-bold text-sm sm:text-base text-center">Resta & Mixto</span>
          </button>

          <button onClick={() => setMode(AppMode.FractionMultiplication)} className="bg-surface hover:bg-gray-800 p-4 sm:p-5 md:p-6 rounded-2xl flex flex-col items-center justify-center gap-2.5 sm:gap-3 transition-all border border-gray-700 hover:scale-[1.03] active:scale-95">
            <XCircle className="w-8 h-8 md:w-10 md:h-10 text-yellow-400" />
            <span className="font-bold text-sm sm:text-base">Multiplicar</span>
          </button>

          <button onClick={() => setMode(AppMode.FractionDivision)} className="bg-surface hover:bg-gray-800 p-4 sm:p-5 md:p-6 rounded-2xl flex flex-col items-center justify-center gap-2.5 sm:gap-3 transition-all border border-gray-700 hover:scale-[1.03] active:scale-95">
            <Divide className="w-8 h-8 md:w-10 md:h-10 text-purple-400" />
            <span className="font-bold text-sm sm:text-base">Dividir</span>
          </button>

          {/* Evaluation Button */}
          <button onClick={startEvaluation} className="bg-gradient-to-r from-green-600 to-emerald-600 p-4 sm:p-5 md:p-6 rounded-2xl flex flex-col items-center justify-center gap-2.5 sm:gap-3 transition-all shadow-lg shadow-green-900/40 hover:scale-[1.03] active:scale-95">
            <GraduationCap className="w-9 h-9 md:w-10 md:h-10 text-white" />
            <span className="font-bold text-white text-sm sm:text-base md:text-lg text-center">Evaluación (Quiz)</span>
          </button>

          {/* Application Problems Button */}
          <button onClick={startApplicationProblems} className="bg-gradient-to-r from-yellow-600 to-orange-600 p-4 sm:p-5 md:p-6 rounded-2xl flex flex-col items-center justify-center gap-2.5 sm:gap-3 transition-all shadow-lg shadow-orange-900/40 hover:scale-[1.03] active:scale-95">
            <BookOpen className="w-9 h-9 md:w-10 md:h-10 text-white" />
            <span className="font-bold text-white text-sm sm:text-base md:text-lg text-center">Problemas Reales</span>
            <span className="text-[11px] font-bold text-white/90 bg-black/20 px-2 py-0.5 rounded-full">
              {TOTAL_APP_PROBLEMS} problemas
            </span>
          </button>

          {/* User Guide Button (YouTube) */}
          <a 
            href="https://www.youtube.com/watch?v=j4_r7ON7NBE" 
            target="_blank" 
            rel="noopener noreferrer"
            className="col-span-2 md:col-span-4 bg-red-600/20 hover:bg-red-600/30 p-3.5 sm:p-4 rounded-2xl flex items-center justify-center gap-4 transition-all border border-red-500/30 group"
          >
            <Youtube className="w-8 h-8 text-red-500 group-hover:scale-110 transition-transform shrink-0" />
            <div className="text-left">
              <span className="block font-bold text-white text-base sm:text-lg">Guía de Usuario</span>
              <span className="text-xs text-gray-400">Aprende a usar la App con este video</span>
            </div>
            <HelpCircle className="w-5 h-5 text-gray-500 ml-auto md:ml-4 shrink-0" />
          </a>
        </div>
      </div>
    </div>
  );

  const renderFactorization = () => (
    <div className="flex flex-col h-full bg-background relative overflow-hidden">
      <div className="flex-1 min-h-0 flex flex-col px-4 pt-3 pb-3 overflow-hidden">
        <h2 className="shrink-0 text-xl sm:text-2xl font-bold text-primary text-center py-2 px-36 sm:px-56">
          Árbol de Factores
        </h2>

        <div className="shrink-0 flex flex-col items-center w-full py-1 sm:py-2">
          <button
            type="button"
            onClick={() => setShowKeypad(true)}
            className="text-4xl sm:text-5xl md:text-6xl font-mono font-bold text-white tracking-widest cursor-pointer transition-transform active:scale-95 hover:text-indigo-200 leading-none py-1"
            title="Toca para editar el número"
          >
            {num1 || '_'}
          </button>
        </div>

        <div className="flex-1 min-h-0 w-full mt-2">
          {num1 && parseInt(num1) > 1 ? (
            <FactorTreeVisualizer number={parseInt(num1)} />
          ) : (
            <div className="h-full flex items-center justify-center text-gray-500 text-center px-4">
              Toca el número para escribir
            </div>
          )}
        </div>
      </div>
      {renderKeypad()}
    </div>
  );

  const renderLCM = () => (
    <div className="flex flex-col h-full bg-background relative">
      <div className="flex-1 overflow-auto p-4 flex flex-col items-center">
        <h2 className="text-xl sm:text-2xl font-bold mb-6 text-secondary text-center px-36 sm:px-56">Mínimo Común Múltiplo</h2>
        
        <div className="w-full mb-6 transition-all duration-300">
           <Reorder.Group 
             axis="x" 
             values={lcmItems} 
             onReorder={setLcmItems} 
             className="flex gap-3 overflow-x-auto pb-4 w-full px-4 snap-x justify-start md:justify-center items-center"
           >
             {lcmItems.map((item) => (
               <Reorder.Item
                 key={item.id}
                 value={item}
                 onClick={() => { setActiveItemId(item.id); setShowKeypad(true); }}
                 whileDrag={{ scale: 1.1, zIndex: 100 }}
                 className={`relative flex-shrink-0 w-24 h-24 rounded-2xl flex items-center justify-center text-3xl font-mono border-2 transition-shadow snap-center cursor-pointer select-none ${
                   activeItemId === item.id
                     ? 'border-secondary bg-secondary/20 text-white shadow-[0_0_15px_rgba(236,72,153,0.3)]'
                     : 'border-gray-700 bg-surface text-gray-400'
                 }`}
               >
                 {item.value || <span className="text-gray-600 text-xl">#</span>}
                 
                 <div className="absolute bottom-1 left-1/2 -translate-x-1/2 text-gray-700">
                    <GripVertical size={12} className="rotate-90" />
                 </div>

                 {lcmItems.length > 2 && (
                     <button
                       onClick={(e) => { e.stopPropagation(); removeLcmNumber(item.id); }}
                       className="absolute top-1 right-1 bg-red-500 hover:bg-red-600 text-white rounded-full p-1 w-6 h-6 flex items-center justify-center shadow-md z-10 transition-colors"
                     >
                       <X size={14} strokeWidth={3} />
                     </button>
                 )}
               </Reorder.Item>
             ))}
             {lcmItems.length < 5 && (
                 <button
                   onClick={addLcmNumber}
                   className="flex-shrink-0 w-24 h-24 rounded-2xl flex items-center justify-center border-2 border-dashed border-gray-600 text-gray-500 hover:bg-gray-800 hover:border-gray-400 transition-colors snap-center"
                 >
                   <Plus size={32} />
                 </button>
             )}
           </Reorder.Group>
        </div>

        {lcmItems.filter(n => n.value !== '').length < 2 && <div className="text-gray-500 text-center animate-pulse">Ingresa al menos 2 números</div>}

        <div className="w-full flex justify-center pb-24">
            <LCMVisualizer numbers={lcmItems.map(n => parseInt(n.value)).filter(n => !isNaN(n))} />
        </div>
      </div>
      {renderKeypad()}
    </div>
  );

  const renderEvaluation = () => (
    <div className="flex flex-col h-full min-h-0 bg-background relative overflow-hidden">
        <div className="shrink-0 w-full bg-surface py-3 md:py-4 pl-36 sm:pl-60 pr-16 border-b border-gray-700 flex justify-between items-center z-20 shadow-md">
            <h2 className="text-xl font-bold flex items-center gap-2 text-green-400">
                <GraduationCap /> Evaluación
            </h2>
            <div className="text-lg font-mono font-bold">
                {quizComplete ? "Completado" : `${quizIndex + 1} / 10`}
            </div>
        </div>

        {quizComplete ? (
            <div className="flex-1 min-h-0 overflow-y-auto flex flex-col items-center justify-center p-6 text-center animate-in zoom-in duration-500">
                <GraduationCap className="w-24 h-24 text-green-500 mb-6" />
                <h2 className="text-3xl font-bold text-white mb-2">¡Evaluación Terminada!</h2>
                <p className="text-gray-400 mb-8">Has practicado 10 ejercicios de operaciones mixtas.</p>
                <button 
                    onClick={() => setMode(AppMode.Home)}
                    className="bg-primary text-white px-8 py-4 rounded-xl font-bold text-xl hover:bg-indigo-600 shadow-lg active:scale-95"
                >
                    Volver al Inicio
                </button>
            </div>
        ) : (
            <div className="flex-1 min-h-0 relative overflow-hidden">
                {/* Re-use FractionGame but control the mode */}
                <FractionGame 
                    key={quizIndex} // Force re-mount on new question
                    mode={quizProblems[quizIndex]} 
                    onComplete={nextQuizQuestion}
                    isEvaluation={true}
                />
            </div>
        )}
    </div>
  );

  const renderApplicationProblems = () => {
    return (
      <div className="flex flex-col h-full min-h-0 bg-background relative overflow-hidden">
        {/* Header */}
        <div className="shrink-0 w-full bg-surface py-2.5 md:py-3 pl-36 sm:pl-60 pr-16 border-b border-gray-700 flex justify-between items-center gap-3 z-20 shadow-md">
            <h2 className="text-lg sm:text-xl md:text-2xl font-bold flex items-center gap-2 text-yellow-400 truncate">
                <BookOpen className="shrink-0" size={22} /> <span className="truncate">Problema de Aplicación</span>
            </h2>
            <div className="text-xs sm:text-sm md:text-base text-gray-200 font-mono flex items-center shrink-0">
                {appProblemsComplete 
                    ? "Resumen"
                    : <><span className="hidden sm:inline">Tema: {currentAppProblem?.topic || 'Cargando...'}</span><span className="ml-2 text-white/75 font-bold">({appProblemIndex + 1}/{TOTAL_APP_PROBLEMS})</span></>
                }
                {/* Visual debug for prefetching status: Green Dot if buffered */}
                {nextAppProblem && !appProblemsComplete && <span className="ml-2 w-2.5 h-2.5 rounded-full bg-green-500 animate-pulse" title="Siguiente listo"></span>}
            </div>
        </div>

        {/* Content */}
        <div className="flex-1 min-h-0 relative flex flex-col overflow-hidden">
            {appProblemsComplete ? (
                /* SCORE SCREEN */
                <div className="flex-1 flex flex-col items-center justify-center p-6 text-center animate-in zoom-in duration-500">
                    <div className="relative mb-6">
                        <Trophy className="w-32 h-32 text-yellow-400 drop-shadow-[0_0_30px_rgba(250,204,21,0.5)]" />
                        <Star className="absolute -top-2 -right-2 w-12 h-12 text-yellow-200 animate-spin-slow" />
                        <Star className="absolute -bottom-2 -left-2 w-10 h-10 text-yellow-200 animate-bounce" />
                    </div>
                    
                    <h2 className="text-3xl md:text-4xl font-bold text-white mb-2">¡Excelente Trabajo!</h2>
                    <p className="text-gray-300 mb-6 text-lg">Has completado los {TOTAL_APP_PROBLEMS} problemas reales.</p>
                    
                    <div className="bg-surface border border-gray-700 p-6 rounded-2xl w-full max-w-sm mb-8 shadow-inner">
                        <div className="text-gray-400 text-sm uppercase tracking-widest font-bold mb-2">Calificación Final</div>
                        <div className="text-6xl font-black text-green-400 font-mono">10/10</div>
                        <div className="text-green-500/80 text-sm mt-1">¡Eres un experto en matemáticas!</div>
                    </div>

                    <button 
                        onClick={() => setMode(AppMode.Home)}
                        className="bg-gradient-to-r from-yellow-600 to-orange-600 text-white px-8 py-4 rounded-xl font-bold text-xl hover:scale-105 shadow-lg active:scale-95 transition-all"
                    >
                        Volver al Inicio
                    </button>
                </div>
            ) : isLoadingProblem ? (
                <div className="flex-1 flex flex-col items-center justify-center gap-4 text-gray-400">
                    <Loader2 className="w-12 h-12 animate-spin text-primary" />
                    <p>Generando problema único...</p>
                </div>
            ) : currentAppProblem ? (
                <FractionGame 
                    key={currentAppProblem.story} // Force re-mount when problem changes
                    mode={currentAppProblem.operation} 
                    customProblem={currentAppProblem}
                    onComplete={() => advanceToNextProblem()}
                />
            ) : (
                <div className="flex-1 flex items-center justify-center">
                    <p>Error al cargar el problema.</p>
                </div>
            )}
        </div>
      </div>
    );
  };

  return (
    <div className="h-screen supports-[height:100dvh]:h-[100dvh] w-screen bg-background text-white flex flex-col font-sans overflow-hidden">
      {/* Back to Home Button (above submenu headers & drawing dock, below full-screen overlays) */}
      {mode !== AppMode.Home && (
        <div className="fixed top-4 left-4 z-[90]">
          <button
            type="button"
            onClick={() => { setMode(AppMode.Home); }}
            className="bg-surface/90 backdrop-blur p-2 rounded-full shadow-lg border border-gray-700 hover:bg-surface hover:border-gray-500 transition-colors"
            title="Volver al Inicio"
            aria-label="Volver al Inicio"
          >
            <X size={24} />
          </button>
        </div>
      )}

      {/* Persistent Global Projection & Theme Controls (always clickable in every submenu and overlay) */}
      <div
        className={`fixed top-4 z-[250] flex items-center gap-2 ${
          mode !== AppMode.Home ? 'left-16' : 'right-4'
        }`}
      >
        <button
          type="button"
          onClick={toggleFullscreen}
          className={`backdrop-blur rounded-full shadow-lg border transition-all active:scale-95 flex items-center gap-2 ${
            mode !== AppMode.Home ? 'p-2 sm:px-3.5 sm:py-2' : 'px-4 py-2.5'
          } ${
            isFullscreen
              ? 'bg-primary border-indigo-300 text-white hover:bg-indigo-500 shadow-indigo-900/50'
              : 'bg-surface/95 border-primary/50 text-white hover:bg-gray-800 hover:border-primary shadow-black/30'
          }`}
          title={isFullscreen ? 'Salir de pantalla completa' : 'Proyectar en pantalla completa'}
          aria-label={isFullscreen ? 'Salir de pantalla completa' : 'Proyectar en pantalla completa'}
        >
          {isFullscreen ? <Minimize2 size={mode !== AppMode.Home ? 20 : 18} /> : <Maximize2 size={mode !== AppMode.Home ? 20 : 18} />}
          <span className={`${mode !== AppMode.Home ? 'hidden sm:inline' : 'inline'} text-sm font-bold`}>
            {isFullscreen ? 'Salir' : 'Proyectar'}
          </span>
        </button>

        <button
          type="button"
          onClick={toggleTheme}
          className={`backdrop-blur rounded-full shadow-lg border transition-all active:scale-95 flex items-center gap-1.5 ${
            mode !== AppMode.Home ? 'p-2' : 'px-3.5 py-2.5'
          } ${
            isLightMode
              ? 'bg-surface/95 border-indigo-300 text-indigo-700 hover:bg-indigo-50 shadow-slate-300/60'
              : 'bg-surface/95 border-yellow-400/50 text-yellow-300 hover:bg-gray-800 hover:border-yellow-400 shadow-black/30'
          }`}
          title={isLightMode ? 'Cambiar a modo oscuro' : 'Cambiar a modo claro'}
          aria-label={isLightMode ? 'Cambiar a modo oscuro' : 'Cambiar a modo claro'}
        >
          {isLightMode ? <Moon size={mode !== AppMode.Home ? 20 : 18} /> : <Sun size={mode !== AppMode.Home ? 20 : 18} />}
          <span className={`${mode !== AppMode.Home ? 'hidden' : 'hidden sm:inline'} text-sm font-bold`}>
            {isLightMode ? 'Oscuro' : 'Claro'}
          </span>
        </button>
      </div>

      {/* Fullscreen Fallback Hint */}
      <AnimatePresence>
        {fullscreenHint && (
          <motion.div
            initial={{ opacity: 0, y: -12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -12 }}
            onClick={() => setFullscreenHint(null)}
            className="fixed top-20 left-1/2 -translate-x-1/2 z-[260] bg-surface/95 backdrop-blur border border-primary/60 text-white text-xs sm:text-sm px-4 py-2.5 rounded-2xl shadow-2xl max-w-[90vw] text-center cursor-pointer"
          >
            {fullscreenHint}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Main Content Area */}
      <div className="flex-1 min-h-0 w-full relative overflow-hidden">
        {mode === AppMode.Home && renderHome()}
        {mode === AppMode.Factorization && renderFactorization()}
        {mode === AppMode.LCM && renderLCM()}
        
        {/* Standalone Fraction Games */}
        {mode === AppMode.FractionAddition && <FractionGame mode="addition" />} 
        {mode === AppMode.FractionSubtraction && <FractionGame mode="mixed" />} 
        {mode === AppMode.FractionMultiplication && <FractionGame mode="multiplication" />}
        {mode === AppMode.FractionDivision && <FractionGame mode="division" />}
        
        {/* Evaluation Mode */}
        {mode === AppMode.Evaluation && renderEvaluation()}

        {/* Application Problems Mode */}
        {mode === AppMode.ApplicationProblems && renderApplicationProblems()}
      </div>

      {/* Global Gemini Chat Helper (Draggable Container) */}
      {mode !== AppMode.Home && (
        <motion.div 
            drag
            dragMomentum={false}
            initial={false}
            className="absolute top-4 right-4 z-[100] flex flex-col items-end gap-2 pointer-events-auto"
        >
            {/* Toggle Button */}
            <button 
                onClick={() => setShowGeminiChat(!showGeminiChat)}
                className="bg-purple-600 hover:bg-purple-500 text-white p-3 rounded-full shadow-lg border-2 border-purple-400 active:scale-90 transition-all cursor-grab active:cursor-grabbing"
            >
                {showGeminiChat ? <X size={24} /> : <MessageCircle size={24} />}
            </button>

            {/* Chat Overlay - Moves with the button */}
            <AnimatePresence>
                {showGeminiChat && (
                    <motion.div 
                        initial={{ opacity: 0, scale: 0.9, y: -10, originX: 1, originY: 0 }}
                        animate={{ opacity: 1, scale: 1, y: 0 }}
                        exit={{ opacity: 0, scale: 0.9, y: -10 }}
                        className="w-80 md:w-96 bg-surface border border-gray-700 rounded-2xl shadow-2xl flex flex-col max-h-[60vh] md:max-h-[500px] overflow-hidden"
                        // Prevent drag propagation when interacting with the chat content
                        onPointerDown={(e) => e.stopPropagation()}
                    >
                        <div 
                            className="p-3 border-b border-gray-700 bg-gray-800/50 rounded-t-2xl flex items-center gap-2 cursor-grab active:cursor-grabbing"
                        >
                            <Sparkles className="w-4 h-4 text-purple-400" />
                            <span className="font-bold text-sm">Asistente de Dudas</span>
                        </div>
                        
                        <div className="flex-1 overflow-y-auto p-3 space-y-3 bg-background/50">
                            {geminiHistory.map((msg) => (
                                <div key={msg.id} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                                    <div className={`max-w-[90%] rounded-xl p-3 text-sm ${msg.role === 'user' ? 'bg-primary text-white' : 'bg-gray-700 text-gray-200'}`}>
                                        {msg.text}
                                    </div>
                                </div>
                            ))}
                            {isGeminiThinking && (
                                <div className="text-xs text-gray-400 italic ml-2">Escribiendo...</div>
                            )}
                        </div>

                        <div className="p-3 border-t border-gray-700 flex gap-2 bg-surface">
                            <input
                                type="text"
                                value={geminiInput}
                                onChange={(e) => setGeminiInput(e.target.value)}
                                onKeyDown={(e) => e.key === 'Enter' && handleSendGeminiMessage()}
                                placeholder="Tengo una duda..."
                                className="flex-1 bg-background border border-gray-600 rounded-full px-3 py-2 text-sm text-white focus:border-primary focus:outline-none"
                            />
                            <button 
                                onClick={handleSendGeminiMessage}
                                className="bg-primary p-2 rounded-full text-white active:scale-95"
                            >
                                <Send size={16} />
                            </button>
                        </div>
                    </motion.div>
                )}
            </AnimatePresence>
        </motion.div>
      )}

    </div>
  );
}