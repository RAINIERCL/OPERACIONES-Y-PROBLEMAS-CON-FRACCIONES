import React, { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { RefreshCw, CheckCircle2, Plus, Wand2, Trash2, Edit3, Save, Minus, X, Merge, Calculator, ArrowLeft, Divide, ArrowDown, BookOpen, HelpCircle, Pencil, Eraser, ZoomIn, ZoomOut, Maximize2 } from 'lucide-react';
import { LCMVisualizer } from './Visualizers';
import { DrawingCanvas, DrawingDock, DrawingTool } from './DrawingTools';
import { ProblemImageCategory } from '../types';
import { getProblemImage } from '../services/geminiService';

// --- Types ---
export type FractionGameMode = 'addition' | 'mixed' | 'multiplication' | 'division';

interface Fraction {
  id: string;
  num: number;
  den: number;
  isSolved: boolean;
}

interface SpawnedToken {
  id: string;
  value: number; 
  color: string;
  x: number; // Initial random offset
  y: number;
}

interface CustomProblemData {
    story: string;
    fractions: { num: number; den: number }[];
    topic?: string;
    imageCategory?: ProblemImageCategory;
}

interface SelectedFactor {
    fracId: string;
    side: 'num' | 'den';
    index: number;
    value: number;
}

interface CancelAnimation {
    id: string;
    fracId: string;
    value: number;
    numIndex: number;
    denIndex: number;
    fromNum: { x: number; y: number };
    fromDen: { x: number; y: number };
    mid: { x: number; y: number };
}

interface FractionGameProps {
    mode?: FractionGameMode;
    onComplete?: () => void; // Callback for Evaluation/App mode
    isEvaluation?: boolean;
    customProblem?: CustomProblemData | null; // For Application Mode
}

// --- Helpers ---
const gcd = (a: number, b: number): number => {
  return b === 0 ? a : gcd(b, a % b);
};

const generateProblem = (mode: FractionGameMode): Fraction[] => {
  const fractions: Fraction[] = [];
  const timestamp = Date.now();
  const pool = [2, 3, 4, 5, 6, 8, 10]; // Common denominators

  if (mode === 'division') {
      // DIVISION MODE: 2 Fractions
      for (let i = 0; i < 2; i++) {
          const den = Math.floor(Math.random() * 8) + 2; 
          const num = Math.floor(Math.random() * (den * 1.5)) + 1;
          fractions.push({ id: `div-${i}-${timestamp}`, num, den, isSolved: false });
      }
  } else if (mode === 'multiplication') {
      // MULTIPLICATION MODE: 3 or 4 simple fractions
      const count = Math.floor(Math.random() * 2) + 3; // 3 or 4
      for (let i = 0; i < count; i++) {
          // Keep numbers small for multiplication so result isn't massive
          const den = Math.floor(Math.random() * 5) + 2; // 2 to 6
          const num = Math.floor(Math.random() * (den * 1.5)) + 1;
          fractions.push({ id: `mult-${i}-${timestamp}`, num, den, isSolved: false });
      }
  } else if (mode === 'mixed') {
      // MIXED MODE: ( A + B ) + ( -C - D )
      // Generate 2-3 positive fractions
      const countPos = Math.floor(Math.random() * 2) + 2; // 2 or 3
      const countNeg = Math.floor(Math.random() * 2) + 2; // 2 or 3

      // Positives
      for (let i = 0; i < countPos; i++) {
          const den = pool[Math.floor(Math.random() * pool.length)];
          // Allow improper fractions slightly for variety
          const num = Math.floor(Math.random() * (den * 1.5)) + 1;
          fractions.push({ id: `pos-${i}-${timestamp}`, num, den, isSolved: false });
      }

      // Negatives
      for (let i = 0; i < countNeg; i++) {
          const den = pool[Math.floor(Math.random() * pool.length)];
          const num = Math.floor(Math.random() * (den * 1.5)) + 1;
          // IMPORTANT: Store as negative numerator
          fractions.push({ id: `neg-${i}-${timestamp}`, num: -num, den, isSolved: false });
      }

  } else {
      // ADDITION MODE: Simple list of 2-4 fractions
      const count = Math.floor(Math.random() * 3) + 2; 
      const shouldRequireSimplification = Math.random() < 0.4;

      if (shouldRequireSimplification) {
          for (let i = 0; i < count; i++) {
              const baseNum = Math.floor(Math.random() * 3) + 1;
              const baseDen = baseNum + Math.floor(Math.random() * 3) + 1; 
              const multiplier = Math.floor(Math.random() * 3) + 2;

              fractions.push({
                id: `frac-${i}-${timestamp}`,
                num: baseNum * multiplier,
                den: baseDen * multiplier,
                isSolved: false
              });
          }
      } else {
          for (let i = 0; i < count; i++) {
              const den = pool[Math.floor(Math.random() * pool.length)];
              const num = Math.floor(Math.random() * (den - 1)) + 1;
              fractions.push({
                  id: `frac-${i}-${timestamp}`,
                  num,
                  den,
                  isSolved: false
              });
          }
      }
  }

  return fractions;
};

const getPrimeFactors = (n: number): number[] => {
  const absN = Math.abs(n); // Handle negative numbers
  const factors = [];
  let d = 2;
  let temp = absN;
  while (d * d <= temp) {
    while (temp % d === 0) {
      factors.push(d);
      temp /= d;
    }
    d++;
  }
  if (temp > 1) factors.push(temp);
  return factors;
};

const PRESET_VALUES = [1, 2, 3, 4, 5, 6];
const COLORS = ['bg-slate-500', 'bg-red-500', 'bg-blue-500', 'bg-green-500', 'bg-yellow-500', 'bg-purple-500'];

const PROBLEM_ZOOM_KEY = 'fracciones_problem_zoom_idx';
const FRACTION_ZOOM_KEY = 'fracciones_workspace_zoom_idx';

const PROBLEM_ZOOM_STEPS = [
  { label: '85%', title: 'text-sm sm:text-base md:text-lg', story: 'text-base sm:text-lg md:text-xl leading-snug', modalStory: 'text-lg sm:text-xl md:text-2xl leading-snug' },
  { label: '100%', title: 'text-base sm:text-lg md:text-xl', story: 'text-lg sm:text-xl md:text-2xl lg:text-[26px] leading-snug', modalStory: 'text-xl sm:text-2xl md:text-3xl leading-snug' },
  { label: '125%', title: 'text-lg sm:text-xl md:text-2xl', story: 'text-xl sm:text-2xl md:text-3xl leading-snug', modalStory: 'text-2xl sm:text-3xl md:text-4xl leading-snug' },
  { label: '150%', title: 'text-xl sm:text-2xl md:text-3xl', story: 'text-2xl sm:text-3xl md:text-4xl leading-tight', modalStory: 'text-3xl sm:text-4xl md:text-[42px] leading-tight' },
] as const;

const FRACTION_ZOOM_STEPS = [
  {
    label: '85%',
    card: 'p-2.5 md:p-3 rounded-xl min-w-[88px] sm:min-w-[104px] min-h-[108px] md:min-h-[120px]',
    digit: 'text-3xl sm:text-4xl',
    one: 'text-4xl sm:text-5xl',
    op: 'text-2xl sm:text-3xl mx-1',
    factorBtn: 'w-10 h-10 sm:w-11 sm:h-11 text-lg sm:text-xl border-2',
    factorSingle: 'text-2xl sm:text-3xl',
    factorRow: 'min-h-[2.75rem] gap-1.5',
    divider: 'h-1 my-1.5',
    input: 'w-14 h-10 text-xl sm:text-2xl',
    groupGap: 'gap-x-4 gap-y-6',
    tokenBox: 'w-20 h-20 sm:w-24 sm:h-24',
    tokenDigit: 'text-2xl sm:text-3xl leading-none',
    tokenBar: 'w-10 h-[2px] my-0.5',
    tokenHint: 'text-xs -top-7',
  },
  {
    label: '100%',
    card: 'p-3 md:p-4 rounded-2xl min-w-[108px] sm:min-w-[128px] md:min-w-[144px] min-h-[128px] md:min-h-[156px]',
    digit: 'text-4xl sm:text-5xl md:text-6xl',
    one: 'text-5xl sm:text-6xl md:text-7xl',
    op: 'text-3xl md:text-4xl mx-1.5 md:mx-2',
    factorBtn: 'w-12 h-12 sm:w-14 sm:h-14 md:w-16 md:h-16 text-xl sm:text-2xl md:text-3xl border-[3px]',
    factorSingle: 'text-3xl md:text-4xl',
    factorRow: 'min-h-[3.25rem] md:min-h-[4.25rem] gap-2 md:gap-2.5',
    divider: 'h-1.5 my-2 md:my-2.5',
    input: 'w-16 md:w-20 h-11 md:h-14 text-2xl md:text-3xl',
    groupGap: 'gap-x-5 gap-y-8',
    tokenBox: 'w-24 h-24 sm:w-28 sm:h-28 md:w-32 md:h-32',
    tokenDigit: 'text-3xl sm:text-4xl md:text-5xl leading-none',
    tokenBar: 'w-12 sm:w-14 md:w-16 h-[3px] my-1',
    tokenHint: 'text-xs sm:text-sm -top-8',
  },
  {
    label: '125%',
    card: 'p-4 md:p-5 rounded-2xl min-w-[128px] sm:min-w-[152px] md:min-w-[172px] min-h-[150px] md:min-h-[184px]',
    digit: 'text-5xl sm:text-6xl md:text-7xl',
    one: 'text-6xl sm:text-7xl md:text-8xl',
    op: 'text-4xl md:text-5xl mx-2 md:mx-3',
    factorBtn: 'w-14 h-14 sm:w-16 sm:h-16 md:w-[74px] md:h-[74px] text-2xl sm:text-3xl md:text-4xl border-[3px]',
    factorSingle: 'text-4xl md:text-5xl',
    factorRow: 'min-h-[3.75rem] md:min-h-[4.75rem] gap-2.5 md:gap-3',
    divider: 'h-1.5 md:h-2 my-2.5 md:my-3',
    input: 'w-20 md:w-24 h-12 md:h-16 text-3xl md:text-4xl',
    groupGap: 'gap-x-6 gap-y-10',
    tokenBox: 'w-28 h-28 sm:w-32 sm:h-32 md:w-40 md:h-40',
    tokenDigit: 'text-4xl sm:text-5xl md:text-6xl leading-none',
    tokenBar: 'w-14 sm:w-16 md:w-20 h-1 my-1',
    tokenHint: 'text-sm -top-9',
  },
  {
    label: '150%',
    card: 'p-5 md:p-6 rounded-3xl min-w-[148px] sm:min-w-[178px] md:min-w-[200px] min-h-[172px] md:min-h-[212px]',
    digit: 'text-6xl sm:text-7xl md:text-8xl',
    one: 'text-7xl sm:text-8xl md:text-9xl',
    op: 'text-5xl md:text-6xl mx-2.5 md:mx-3.5',
    factorBtn: 'w-16 h-16 sm:w-[76px] sm:h-[76px] md:w-[88px] md:h-[88px] text-3xl sm:text-4xl md:text-5xl border-4',
    factorSingle: 'text-5xl md:text-6xl',
    factorRow: 'min-h-[4.5rem] md:min-h-[5.75rem] gap-3 md:gap-3.5',
    divider: 'h-2 my-3 md:my-4',
    input: 'w-24 md:w-28 h-14 md:h-[4.5rem] text-4xl md:text-5xl',
    groupGap: 'gap-x-8 gap-y-12',
    tokenBox: 'w-32 h-32 sm:w-40 sm:h-40 md:w-48 md:h-48',
    tokenDigit: 'text-5xl sm:text-6xl md:text-7xl leading-none',
    tokenBar: 'w-16 sm:w-20 md:w-24 h-1.5 my-1.5',
    tokenHint: 'text-sm sm:text-base -top-10',
  },
  {
    label: '175%',
    card: 'p-6 md:p-7 rounded-3xl min-w-[168px] sm:min-w-[204px] md:min-w-[232px] min-h-[196px] md:min-h-[244px]',
    digit: 'text-7xl sm:text-8xl md:text-9xl',
    one: 'text-8xl sm:text-9xl',
    op: 'text-6xl md:text-7xl mx-3 md:mx-4',
    factorBtn: 'w-[74px] h-[74px] sm:w-[86px] sm:h-[86px] md:w-[100px] md:h-[100px] text-4xl sm:text-5xl md:text-[54px] border-4',
    factorSingle: 'text-6xl md:text-7xl',
    factorRow: 'min-h-[5rem] md:min-h-[6.5rem] gap-3.5 md:gap-4',
    divider: 'h-2 md:h-2.5 my-3.5 md:my-4',
    input: 'w-28 md:w-32 h-16 md:h-20 text-5xl md:text-6xl',
    groupGap: 'gap-x-10 gap-y-14',
    tokenBox: 'w-36 h-36 sm:w-48 sm:h-48 md:w-56 md:h-56',
    tokenDigit: 'text-6xl sm:text-7xl md:text-8xl leading-none',
    tokenBar: 'w-20 sm:w-24 md:w-28 h-1.5 my-1.5',
    tokenHint: 'text-base -top-10',
  },
] as const;

const readStoredIndex = (key: string, fallback: number, maxIdx: number): number => {
  try {
    const raw = window.localStorage.getItem(key);
    if (raw === null) return fallback;
    const parsed = Number.parseInt(raw, 10);
    if (Number.isFinite(parsed) && parsed >= 0 && parsed <= maxIdx) return parsed;
  } catch {
    // Ignore storage access errors in restricted environments
  }
  return fallback;
};

export const FractionGame: React.FC<FractionGameProps> = ({ mode = 'addition', onComplete, isEvaluation = false, customProblem = null }) => {
  const [fractions, setFractions] = useState<Fraction[]>([]);
  
  // Trigger generation on mount or mode change or customProblem change
  useEffect(() => {
      resetGame();
  }, [mode, customProblem]);

  const [isComplete, setIsComplete] = useState(false);
  const [finalFraction, setFinalFraction] = useState<{n: number, d: number} | null>(null);
  
  // New "Spawner" State
  const [spawnedTokens, setSpawnedTokens] = useState<SpawnedToken[]>([]);
  const [customTokenValue, setCustomTokenValue] = useState('');
  
  // Modes
  const [isFactorMode, setIsFactorMode] = useState(false);
  const [isEditMode, setIsEditMode] = useState(false);
  const [showTutorial, setShowTutorial] = useState(false);
  
  // Division "Sandwich" State
  const [sandwichState, setSandwichState] = useState<{top: Fraction, bottom: Fraction} | null>(null);

  // LCM Helper Tool State
  const [showLCMTool, setShowLCMTool] = useState(false);
  const [lcmHelpNumbers, setLcmHelpNumbers] = useState<number[]>([]);
  const [lcmInput, setLcmInput] = useState('');

  // Interaction State
  const [hoveredFractionId, setHoveredFractionId] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState<{text: string, color: string} | null>(null);

  // Drawing Overlay State (3 Markers + Eraser + Clear All)
  const [activeDrawingTool, setActiveDrawingTool] = useState<DrawingTool>(null);
  const [clearDrawSignal, setClearDrawSignal] = useState(0);
  const [hasDrawStrokes, setHasDrawStrokes] = useState(false);

  // Mobile long-press button hint state
  const [buttonHint, setButtonHint] = useState<{ title: string; description: string } | null>(null);
  const buttonHintTimeoutRef = useRef<number | null>(null);

  const showButtonHint = (title: string, description: string) => {
    setButtonHint({ title, description });
    if (buttonHintTimeoutRef.current !== null) {
      window.clearTimeout(buttonHintTimeoutRef.current);
    }
    buttonHintTimeoutRef.current = window.setTimeout(() => {
      setButtonHint(null);
    }, 3500);
  };

  useEffect(() => {
    return () => {
      if (buttonHintTimeoutRef.current !== null) {
        window.clearTimeout(buttonHintTimeoutRef.current);
      }
    };
  }, []);

  // Two-click animated simplification state
  const [selectedFactor, setSelectedFactor] = useState<SelectedFactor | null>(null);
  const [cancelAnim, setCancelAnim] = useState<CancelAnimation | null>(null);
  const [isImageZoomed, setIsImageZoomed] = useState(false);

  // Classroom projector zoom controls (persisted across problems)
  const [problemZoomIdx, setProblemZoomIdx] = useState<number>(() =>
    readStoredIndex(PROBLEM_ZOOM_KEY, 1, PROBLEM_ZOOM_STEPS.length - 1)
  );
  const [fractionZoomIdx, setFractionZoomIdx] = useState<number>(() =>
    readStoredIndex(FRACTION_ZOOM_KEY, 1, FRACTION_ZOOM_STEPS.length - 1)
  );

  useEffect(() => {
    try {
      window.localStorage.setItem(PROBLEM_ZOOM_KEY, String(problemZoomIdx));
    } catch {
      // Ignore storage access errors
    }
  }, [problemZoomIdx]);

  useEffect(() => {
    try {
      window.localStorage.setItem(FRACTION_ZOOM_KEY, String(fractionZoomIdx));
    } catch {
      // Ignore storage access errors
    }
  }, [fractionZoomIdx]);

  const problemZoom = PROBLEM_ZOOM_STEPS[problemZoomIdx];
  const fractionZoom = FRACTION_ZOOM_STEPS[fractionZoomIdx];

  // Refs
  const fractionRefs = useRef<Map<string, HTMLDivElement>>(new Map());
  const factorBtnRefs = useRef<Map<string, HTMLButtonElement>>(new Map());
  const containerRef = useRef<HTMLDivElement>(null);
  const cancelTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (cancelTimerRef.current !== null) {
        window.clearTimeout(cancelTimerRef.current);
      }
    };
  }, []);

  // Clear selection whenever factor mode toggles off
  useEffect(() => {
    if (!isFactorMode) {
      setSelectedFactor(null);
    }
  }, [isFactorMode]);

  // --- Win condition check ---
  useEffect(() => {
    if (isEditMode || sandwichState || fractions.length === 0 || cancelAnim) return;
    
    // Check if we are down to 1 fraction
    if (fractions.length === 1) {
      const frac = fractions[0];
      const absNum = Math.abs(frac.num);
      const absDen = Math.abs(frac.den);

      // Handle 0/den -> simplify straight to 0/1 and complete
      if (absNum === 0) {
        if (frac.den !== 1) {
          setFractions([{ ...frac, num: 0, den: 1 }]);
          return;
        }
        if (!isComplete) {
          setIsComplete(true);
          setFinalFraction({ n: 0, d: 1 });
          setSpawnedTokens([]);
          setIsFactorMode(false);
          setSelectedFactor(null);
        }
        return;
      }

      const common = gcd(absNum, absDen);
      
      if (common === 1) {
        // Fully simplified -> WIN (also normalizes negative denominator if any)
        const normNum = frac.den < 0 ? -frac.num : frac.num;
        const normDen = absDen;
        if (!isComplete) {
            setIsComplete(true);
            setFinalFraction({ n: normNum, d: normDen });
            setSpawnedTokens([]); 
            setIsFactorMode(false);
            setSelectedFactor(null);
        }
      } else {
        // Not simplified -> Force Simplification Mode
        setIsComplete(false);
        setFinalFraction(null);
        
        // Auto-trigger factor mode if not already active to guide user
        if (!isFactorMode) {
            setIsFactorMode(true);
            showToast(
              absNum === absDen
                ? "¡Simplifica hasta llegar a 1!"
                : "¡Toca el mismo número arriba y abajo!",
              'info'
            );
        }
      }
    } else {
      setIsComplete(false);
      setFinalFraction(null);
    }
  }, [fractions, isEditMode, isFactorMode, isComplete, sandwichState, cancelAnim]);

  // Toast Helper
  const showToast = (text: string, type: 'success' | 'info' = 'success') => {
      setToastMessage({
          text,
          color: type === 'success' ? 'bg-green-500' : 'bg-blue-500'
      });
      setTimeout(() => setToastMessage(null), 2000);
  };

  // --- Interaction Logic ---

  const checkHit = (point: { x: number, y: number }, excludeId?: string) => {
    let targetId: string | null = null;
    fractionRefs.current.forEach((el, id) => {
      if (id === excludeId) return; // Don't hit self
      const rect = el.getBoundingClientRect();
      const hitMargin = 30; // Slightly tighter margin for merging
      if (
        point.x >= rect.left - hitMargin &&
        point.x <= rect.right + hitMargin &&
        point.y >= rect.top - hitMargin &&
        point.y <= rect.bottom + hitMargin
      ) {
        targetId = id;
      }
    });
    return targetId;
  };

  const handleDrag = (point: { x: number, y: number }) => {
    if (isComplete || isFactorMode || isEditMode || sandwichState) return;
    const id = checkHit(point);
    if (id !== hoveredFractionId) {
        setHoveredFractionId(id);
    }
  };

  // --- TOKEN LOGIC ---
  const spawnToken = (value: number) => {
      const colorIndex = (value - 1) % COLORS.length;
      const color = value <= 6 ? COLORS[colorIndex] : COLORS[Math.floor(Math.random() * COLORS.length)];
      
      const newToken: SpawnedToken = {
          id: `token-${Date.now()}-${Math.random()}`,
          value,
          color: value === 1 ? 'bg-orange-500' : color, 
          x: (Math.random() - 0.5) * 50,
          y: 0
      };
      setSpawnedTokens(prev => [...prev, newToken]);
  };

  const removeToken = (id: string) => {
      setSpawnedTokens(prev => prev.filter(t => t.id !== id));
  };

  const applyMultiplication = (fracId: string, factor: number) => {
    setFractions(prev => prev.map(f => {
      if (f.id === fracId) {
        return {
          ...f,
          num: f.num * factor,
          den: f.den * factor
        };
      }
      return f;
    }));

    if (factor === 1) {
        showToast("x1: ¡Mismo valor!", 'info');
    } else {
        showToast(`¡Multiplicado por ${factor}!`, 'success');
    }
  };

  const handleTokenDrop = (tokenId: string, tokenVal: number, point: { x: number, y: number }) => {
    setHoveredFractionId(null);
    if (isComplete || isFactorMode || isEditMode) return; 

    const targetId = checkHit(point);
    if (targetId) {
        applyMultiplication(targetId, tokenVal);
        removeToken(tokenId);
    }
  };

  // --- FRACTION MERGE LOGIC ---
  const handleFractionDrop = (draggedId: string, point: { x: number, y: number }) => {
     setHoveredFractionId(null);
     const targetId = checkHit(point, draggedId);
     
     if (targetId) {
         const draggedFrac = fractions.find(f => f.id === draggedId);
         const targetFrac = fractions.find(f => f.id === targetId);
         
         if (draggedFrac && targetFrac) {
             // DIVISION LOGIC
             if (mode === 'division') {
                 // Dragged (B) goes onto Target (A). Structure: A / B.
                 setSandwichState({ top: targetFrac, bottom: draggedFrac });
                 // Hide temporary
                 setFractions([]); 
                 showToast("¡Sándwich armado!", 'success');
                 return;
             }

             // MULTIPLICATION LOGIC
             if (mode === 'multiplication') {
                 const newFrac: Fraction = {
                     id: `merged-${Date.now()}`,
                     num: draggedFrac.num * targetFrac.num,
                     den: draggedFrac.den * targetFrac.den,
                     isSolved: false
                 };
                 const remaining = fractions.filter(f => f.id !== draggedId && f.id !== targetId);
                 setFractions([...remaining, newFrac]);
                 showToast("¡Multiplicado!", 'success');
                 return;
             }

             // ADDITION LOGIC
             if (draggedFrac.den === targetFrac.den) {
                 // MERGE SUCCESS
                 const newFrac: Fraction = {
                     id: `merged-${Date.now()}`,
                     num: draggedFrac.num + targetFrac.num,
                     den: draggedFrac.den,
                     isSolved: false
                 };
                 
                 // Remove old two, add new one
                 const remaining = fractions.filter(f => f.id !== draggedId && f.id !== targetId);
                 setFractions([...remaining, newFrac]);
                 showToast("¡Suma realizada!", 'success');
             } else {
                 showToast("Denominadores distintos", 'info');
             }
         }
     }
  };

  // --- SANDWICH LOGIC (DIVISION) ---
  const resolveSandwich = () => {
    if(!sandwichState) return;
    const { top, bottom } = sandwichState;
    // Extremes: Top.num * Bottom.den
    const newNum = top.num * bottom.den;
    // Means: Top.den * Bottom.num
    const newDen = top.den * bottom.num;

    const resultFrac: Fraction = {
        id: `result-${Date.now()}`,
        num: newNum,
        den: newDen,
        isSolved: false
    };

    setSandwichState(null);
    setFractions([resultFrac]);
    // Simplification check happens in useEffect
  };

  const handleSimplify = (fracId: string, factor: number) => {
    setFractions(prev => prev.map(f => {
      if (f.id === fracId) {
        if (f.num % factor === 0 && f.den % factor === 0) {
           return {
             ...f,
             num: f.num / factor,
             den: f.den / factor
           };
        }
      }
      return f;
    }));
  };

  const handleFactorClick = (
    frac: Fraction,
    side: 'num' | 'den',
    index: number,
    value: number
  ) => {
    if (cancelAnim) return;

    const oppositeSideFactors =
      side === 'num' ? getPrimeFactors(frac.den) : getPrimeFactors(frac.num);

    // If clicking a factor that has no match on the opposite side
    if (!oppositeSideFactors.includes(value)) {
      if (selectedFactor && selectedFactor.fracId === frac.id && selectedFactor.side !== side) {
        showToast(`Busca un ${selectedFactor.value} ${side === 'den' ? 'abajo' : 'arriba'}`, 'info');
      } else {
        showToast(`El ${value} no se repite ${side === 'num' ? 'abajo' : 'arriba'}`, 'info');
      }
      return;
    }

    // First selection
    if (!selectedFactor || selectedFactor.fracId !== frac.id) {
      setSelectedFactor({ fracId: frac.id, side, index, value });
      return;
    }

    // Clicking the same chip toggles it off
    if (selectedFactor.side === side && selectedFactor.index === index) {
      setSelectedFactor(null);
      return;
    }

    // Clicking another chip on the same side switches selection
    if (selectedFactor.side === side) {
      setSelectedFactor({ fracId: frac.id, side, index, value });
      return;
    }

    // Clicking the opposite side with a different value guides the student
    if (selectedFactor.value !== value) {
      showToast(
        `Elige el mismo número: busca un ${selectedFactor.value} ${side === 'den' ? 'abajo' : 'arriba'}`,
        'info'
      );
      return;
    }

    // MATCH! Launch flying merge-to-1 animation
    const numIndex = side === 'num' ? index : selectedFactor.index;
    const denIndex = side === 'den' ? index : selectedFactor.index;
    const numEl = factorBtnRefs.current.get(`${frac.id}-num-${numIndex}`);
    const denEl = factorBtnRefs.current.get(`${frac.id}-den-${denIndex}`);
    const rootRect = containerRef.current?.getBoundingClientRect();

    if (numEl && denEl && rootRect) {
      const nRect = numEl.getBoundingClientRect();
      const dRect = denEl.getBoundingClientRect();
      const fromNum = {
        x: nRect.left + nRect.width / 2 - rootRect.left,
        y: nRect.top + nRect.height / 2 - rootRect.top,
      };
      const fromDen = {
        x: dRect.left + dRect.width / 2 - rootRect.left,
        y: dRect.top + dRect.height / 2 - rootRect.top,
      };
      const mid = {
        x: (fromNum.x + fromDen.x) / 2,
        y: (fromNum.y + fromDen.y) / 2,
      };

      setSelectedFactor(null);
      setCancelAnim({
        id: `cancel-${Date.now()}`,
        fracId: frac.id,
        value,
        numIndex,
        denIndex,
        fromNum,
        fromDen,
        mid,
      });

      if (cancelTimerRef.current !== null) {
        window.clearTimeout(cancelTimerRef.current);
      }
      cancelTimerRef.current = window.setTimeout(() => {
        handleSimplify(frac.id, value);
        setCancelAnim(null);
        cancelTimerRef.current = null;
      }, 1050);
    } else {
      setSelectedFactor(null);
      handleSimplify(frac.id, value);
    }
  };

  const resetGame = () => {
    if (cancelTimerRef.current !== null) {
      window.clearTimeout(cancelTimerRef.current);
      cancelTimerRef.current = null;
    }
    setCancelAnim(null);
    setSelectedFactor(null);
    setIsImageZoomed(false);
    setIsComplete(false);
    setFinalFraction(null);
    
    // Custom Problem Logic or Random Generation
    if (customProblem) {
        // Fix: Ensure fractions array exists before mapping to avoid "Cannot read properties of undefined (reading 'map')"
        const safeFractions = customProblem.fractions || [];
        setFractions(safeFractions.map((f, i) => ({
            id: `custom-${i}-${Date.now()}`,
            num: f.num,
            den: f.den,
            isSolved: false
        })));
        
        // If empty fractions for some reason, fallback to basic gen to prevent broken state
        if (safeFractions.length === 0) {
           setFractions(generateProblem(mode as FractionGameMode));
        }

    } else {
        setFractions(generateProblem(mode as FractionGameMode));
    }
    
    setIsFactorMode(false);
    setIsEditMode(false);
    setHoveredFractionId(null);
    setSpawnedTokens([]);
    setSandwichState(null);
    setActiveDrawingTool(null);
    setClearDrawSignal(prev => prev + 1);
  };

  // --- Edit Mode Handlers ---
  const updateFraction = (id: string, field: 'num' | 'den', value: string) => {
    const val = parseInt(value) || 0;
    setFractions(prev => prev.map(f => f.id === id ? { ...f, [field]: val } : f));
  };

  const addNewFraction = () => {
    if (fractions.length < 8) { // Increased limit for mixed mode possibility
      setFractions(prev => [...prev, { id: `frac-${Date.now()}`, num: 1, den: 2, isSolved: false }]);
    }
  };

  const removeFraction = (id: string) => {
    if (fractions.length > 2) {
      setFractions(prev => prev.filter(f => f.id !== id));
    }
  };

  // --- LCM Tool Handlers ---
  const addLcmHelpNumber = () => {
      const val = parseInt(lcmInput);
      if (val > 0 && lcmHelpNumbers.length < 5) {
          setLcmHelpNumbers([...lcmHelpNumbers, val]);
          setLcmInput('');
      }
  };

  // --- Helper to render a single fraction component ---
  const renderFractionComponent = (frac: Fraction, index: number, showOperator: boolean) => {
    const isHovered = hoveredFractionId === frac.id;
    
    // MODIFIED: Only allow dragging if NOT in Division mode OR if it's the second fraction (index 1) in division mode.
    // This forces the order: Drag 2nd -> Drop on 1st.
    const isDraggable = (!isFactorMode && !isEditMode) && !(mode === 'division' && index === 0);
    
    const isNegative = frac.num < 0;
    
    // For rendering, we want absolute value for the digits, but maybe color the number red if negative
    const displayNum = Math.abs(frac.num);
    const displayDen = frac.den;

    // Check if it simplifies to 1 or -1
    // ONLY show big "1" if it is strictly 1/1. 4/4 or 5/5 should render as fractions to allow "expansion".
    const isOne = displayNum === displayDen && displayDen === 1;
    
    return (
        <React.Fragment key={frac.id}>
             {/* Operator Logic */}
             {showOperator && (
               mode === 'multiplication' 
                ? <span className={`${fractionZoom.op} text-yellow-400 font-bold`}>×</span>
                : mode === 'division'
                  ? <span className={`${fractionZoom.op} text-purple-400 font-bold`}>÷</span>
                  : !isNegative && <span className={`${fractionZoom.op} text-gray-500 font-bold`}>+</span>
             )}
             
             {/* Negative Sign: Always show if negative. 
                 If not multiplication and showOperator is true, this acts as the subtraction. */}
             {isNegative && <span className={`${fractionZoom.op} text-red-500 font-bold`}>-</span>}

             <div 
                ref={el => {
                  if (el) fractionRefs.current.set(frac.id, el);
                  else fractionRefs.current.delete(frac.id);
                }}
                className={`relative group transition-all duration-300 
                    ${isFactorMode ? 'scale-105' : ''} 
                    ${isHovered ? 'z-20' : ''}
                `}
              >
                <motion.div 
                  layout
                  drag={isDraggable}
                  dragMomentum={false}
                  whileDrag={{ scale: 1.1, zIndex: 100, cursor: 'grabbing' }}
                  dragSnapToOrigin={true}
                  onDragStart={() => setHoveredFractionId(frac.id)}
                  onDragEnd={(e, info) => {
                      if (isDraggable) handleFractionDrop(frac.id, info.point);
                  }}
                  className={`flex flex-col items-center bg-surface border-2 ${
                    isNegative ? 'border-red-900/50 bg-red-900/10' : ''
                  } ${
                    isFactorMode 
                      ? 'border-purple-500/70 shadow-[0_0_24px_rgba(168,85,247,0.2)]' 
                      : isHovered 
                        ? 'border-yellow-400 bg-yellow-400/10 shadow-[0_0_30px_rgba(250,204,21,0.4)]' 
                        : isEditMode ? 'border-green-500 border-dashed' : isNegative ? 'border-red-800' : 'border-gray-700'
                  } ${fractionZoom.card} justify-center shadow-xl transition-all duration-200 cursor-grab active:cursor-grabbing`}
                >
                  {isEditMode ? (
                      // ... Edit inputs (scaled for classroom zoom) ...
                      <>
                        <input 
                            type="number" 
                            value={frac.num}
                            onChange={(e) => updateFraction(frac.id, 'num', e.target.value)}
                            className={`${fractionZoom.input} text-center font-mono font-bold bg-gray-800 rounded-lg border border-gray-600 text-white focus:border-green-500 outline-none`}
                        />
                        <div className={`w-full ${fractionZoom.divider} bg-gray-500 rounded-full`}></div>
                        <input 
                            type="number" 
                            value={frac.den}
                            onChange={(e) => updateFraction(frac.id, 'den', e.target.value)}
                            className={`${fractionZoom.input} text-center font-mono font-bold bg-gray-800 rounded-lg border border-gray-600 text-white focus:border-green-500 outline-none`}
                        />
                         {fractions.length > 1 && (
                            <button onClick={() => removeFraction(frac.id)} className="absolute -top-2 -right-2 bg-red-500 text-white rounded-full p-1 shadow">
                                <Minus size={14} />
                            </button>
                        )}
                      </>
                  ) : (
                      // GAME DISPLAY
                      isOne && !isFactorMode ? (
                          <span className={`${fractionZoom.one} font-mono font-bold ${isNegative ? 'text-red-400' : 'text-white'}`}>1</span>
                      ) : (
                          <>
                           {/* NUMERATOR */}
                           <div className={`${fractionZoom.factorRow} flex items-center justify-center flex-wrap`}>
                              {isFactorMode ? (
                                  getPrimeFactors(displayNum).length === 0 ? (
                                    <span className={`${fractionZoom.factorSingle} font-mono font-bold text-gray-300`}>
                                      {displayNum === 0 ? '0' : '1'}
                                    </span>
                                  ) : (
                                      getPrimeFactors(displayNum).map((factor, i) => {
                                          const denFactors = getPrimeFactors(displayDen);
                                          const canCancel = denFactors.includes(factor);
                                          const isSelected =
                                            selectedFactor?.fracId === frac.id &&
                                            selectedFactor.side === 'num' &&
                                            selectedFactor.index === i;
                                          const isMatchingPartner =
                                            selectedFactor?.fracId === frac.id &&
                                            selectedFactor.side === 'den' &&
                                            selectedFactor.value === factor;
                                          const isAnimatingOut =
                                            cancelAnim?.fracId === frac.id &&
                                            cancelAnim.numIndex === i;

                                          return (
                                              <button
                                                  key={`n-${i}`}
                                                  ref={(el) => {
                                                    const k = `${frac.id}-num-${i}`;
                                                    if (el) factorBtnRefs.current.set(k, el);
                                                    else factorBtnRefs.current.delete(k);
                                                  }}
                                                  type="button"
                                                  onClick={() => handleFactorClick(frac, 'num', i, factor)}
                                                  className={`${fractionZoom.factorBtn} rounded-full flex items-center justify-center font-mono font-bold shadow-md transition-all duration-200 ${
                                                    isAnimatingOut
                                                      ? 'opacity-15 scale-75 border-yellow-300 bg-yellow-400/20 text-yellow-200'
                                                      : isSelected
                                                      ? 'bg-yellow-400 border-white text-slate-950 scale-[1.15] shadow-[0_0_24px_rgba(250,204,21,0.85)] ring-4 ring-yellow-200/70 z-10'
                                                      : isMatchingPartner
                                                      ? 'bg-cyan-400/35 border-cyan-300 text-cyan-50 scale-110 animate-pulse ring-4 ring-cyan-300/60 cursor-pointer'
                                                      : canCancel
                                                      ? 'bg-pink-500/30 border-pink-400 text-pink-100 cursor-pointer hover:scale-110 hover:bg-pink-500/45'
                                                      : 'bg-gray-700/80 border-gray-500 text-gray-300 cursor-default'
                                                  }`}
                                              >
                                                  {factor}
                                              </button>
                                          );
                                      })
                                  )
                              ) : (
                                  <span className={`${fractionZoom.digit} font-mono font-bold transition-all ${isNegative ? 'text-red-400' : 'text-white'}`}>
                                    {displayNum}
                                  </span>
                              )}
                           </div>
                           
                           {/* DIVIDER */}
                           <div className={`w-full ${fractionZoom.divider} rounded-full transition-colors ${isFactorMode ? 'bg-purple-400' : 'bg-gray-400'}`}></div>

                           {/* DENOMINATOR */}
                           <div className={`${fractionZoom.factorRow} flex items-center justify-center flex-wrap`}>
                              {isFactorMode ? (
                                   getPrimeFactors(displayDen).length === 0 ? (
                                    <span className={`${fractionZoom.factorSingle} font-mono font-bold text-gray-300`}>1</span>
                                   ) : (
                                    getPrimeFactors(displayDen).map((factor, i) => {
                                        const numFactors = getPrimeFactors(displayNum);
                                        const canCancel = numFactors.includes(factor);
                                        const isSelected =
                                          selectedFactor?.fracId === frac.id &&
                                          selectedFactor.side === 'den' &&
                                          selectedFactor.index === i;
                                        const isMatchingPartner =
                                          selectedFactor?.fracId === frac.id &&
                                          selectedFactor.side === 'num' &&
                                          selectedFactor.value === factor;
                                        const isAnimatingOut =
                                          cancelAnim?.fracId === frac.id &&
                                          cancelAnim.denIndex === i;

                                        return (
                                            <button
                                                key={`d-${i}`}
                                                ref={(el) => {
                                                  const k = `${frac.id}-den-${i}`;
                                                  if (el) factorBtnRefs.current.set(k, el);
                                                  else factorBtnRefs.current.delete(k);
                                                }}
                                                type="button"
                                                onClick={() => handleFactorClick(frac, 'den', i, factor)}
                                                className={`${fractionZoom.factorBtn} rounded-full flex items-center justify-center font-mono font-bold shadow-md transition-all duration-200 ${
                                                  isAnimatingOut
                                                    ? 'opacity-15 scale-75 border-yellow-300 bg-yellow-400/20 text-yellow-200'
                                                    : isSelected
                                                    ? 'bg-yellow-400 border-white text-slate-950 scale-[1.15] shadow-[0_0_24px_rgba(250,204,21,0.85)] ring-4 ring-yellow-200/70 z-10'
                                                    : isMatchingPartner
                                                    ? 'bg-cyan-400/35 border-cyan-300 text-cyan-50 scale-110 animate-pulse ring-4 ring-cyan-300/60 cursor-pointer'
                                                    : canCancel
                                                    ? 'bg-pink-500/30 border-pink-400 text-pink-100 cursor-pointer hover:scale-110 hover:bg-pink-500/45'
                                                    : 'bg-gray-700/80 border-gray-500 text-gray-300 cursor-default'
                                                }`}
                                            >
                                                {factor}
                                            </button>
                                        );
                                    })
                                   )
                              ) : (
                                  <span className={`${fractionZoom.digit} font-mono font-bold text-cyan-300 transition-all`}>
                                    {displayDen}
                                  </span>
                              )}
                           </div>
                          </>
                      )
                  )}
                </motion.div>
                
                {/* Visual Hints */}
                {isDraggable && (
                    <div className="absolute -top-6 left-1/2 -translate-x-1/2 opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none">
                       {mode === 'division' ? <ArrowDown size={16} className="text-purple-400" /> : <Merge size={16} className="text-gray-500" />}
                    </div>
                )}
             </div>
        </React.Fragment>
    );
  };

  const getTitle = () => {
      switch(mode) {
          case 'multiplication': return "Multiplicación de Fracciones";
          case 'division': return "División de Fracciones";
          case 'mixed': return "Operaciones Mixtas";
          default: return "Suma de Fracciones";
      }
  };

  return (
    <div ref={containerRef} className="flex flex-col h-full bg-background relative overflow-hidden">
      
      {/* Toast Notification */}
      <AnimatePresence>
          {toastMessage && (
              <motion.div 
                initial={{ opacity: 0, y: -20 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                className={`absolute top-20 left-1/2 -translate-x-1/2 z-[100] ${toastMessage.color} text-white px-6 py-2 rounded-full font-bold shadow-lg flex items-center gap-2`}
              >
                  <CheckCircle2 size={18} />
                  {toastMessage.text}
              </motion.div>
          )}
      </AnimatePresence>

      {/* Tutorial / Button Guide Overlay */}
      <AnimatePresence>
        {showTutorial && (
          <motion.div 
            initial={{ opacity: 0 }} 
            animate={{ opacity: 1 }} 
            exit={{ opacity: 0 }}
            className="absolute inset-0 z-[100] bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 sm:p-6 h-full"
            onClick={() => setShowTutorial(false)}
          >
             <div className="bg-surface border border-gray-600 rounded-3xl p-5 sm:p-6 max-w-md w-full max-h-[90vh] overflow-y-auto shadow-2xl space-y-5" onClick={(e) => e.stopPropagation()}>
                <div className="flex items-center justify-between">
                  <h3 className="text-xl font-bold text-white flex items-center gap-2">
                    <HelpCircle className="text-primary" size={22} /> Cómo Jugar y Botones
                  </h3>
                  <button
                    onClick={() => setShowTutorial(false)}
                    className="p-1.5 rounded-full bg-gray-800 text-gray-300 hover:text-white"
                    aria-label="Cerrar ayuda"
                  >
                    <X size={18} />
                  </button>
                </div>

                <div className="space-y-2 text-sm text-gray-200 bg-background/50 p-3.5 rounded-2xl border border-gray-700/70">
                  {mode === 'division' ? (
                       <>
                          <p>1. <b>Sándwich:</b> Arrastra la segunda fracción encima de la primera.</p>
                          <p>2. <b>Resuelve:</b> Usa la regla "Extremos por Extremos" y "Medios por Medios".</p>
                          <p>3. <b>Simplifica:</b> Toca un factor arriba y el mismo abajo para que se junten, formen un 1 y se simplifique.</p>
                       </>
                  ) : mode === 'multiplication' ? (
                      <>
                          <p>1. <b>Multiplica:</b> Arrastra una fracción encima de otra para multiplicarlas.</p>
                          <p>2. <b>Reduce:</b> Repite hasta que quede solo una.</p>
                          <p>3. <b>Simplifica:</b> Toca un factor arriba y el mismo abajo para que se junten, formen un 1 y se simplifique.</p>
                      </>
                  ) : (
                      <>
                          <p>1. <b>Iguala:</b> Crea fichas abajo y arrástralas sobre cada fracción para igualar denominadores.</p>
                          <p>2. <b>Suma/Resta:</b> Cuando los números de abajo sean iguales, <b>arrastra una fracción encima de la otra</b>.</p>
                          <p>3. <b>Gana:</b> ¡Combina todas hasta que quede solo una simplificada!</p>
                      </>
                  )}
                </div>

                <div className="space-y-2.5">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-gray-400">
                    Para qué sirve cada botón
                  </h4>
                  <div className="grid gap-2 text-xs sm:text-sm text-gray-200">
                    {(mode === 'addition' || mode === 'mixed') && !isEvaluation && !customProblem && (
                      <div className="flex items-center gap-3 bg-background/40 p-2 rounded-xl border border-gray-700/50">
                        <span className="p-1.5 rounded-full bg-secondary/80 text-white shrink-0"><Calculator size={15} /></span>
                        <span><b>MCM:</b> Calcula el mínimo común múltiplo de tus denominadores.</span>
                      </div>
                    )}
                    {!isEvaluation && !customProblem && (
                      <div className="flex items-center gap-3 bg-background/40 p-2 rounded-xl border border-gray-700/50">
                        <span className="p-1.5 rounded-full bg-green-600/80 text-white shrink-0"><Edit3 size={15} /></span>
                        <span><b>Editar / Guardar:</b> Escribe o cambia tus propias fracciones.</span>
                      </div>
                    )}
                    <div className="flex items-center gap-3 bg-background/40 p-2 rounded-xl border border-gray-700/50">
                      <span className="p-1.5 rounded-full bg-purple-600 text-white shrink-0"><Wand2 size={15} /></span>
                      <span><b>Simplificar:</b> Descompone en factores primos; toca una pareja igual (arriba y abajo) para formar un 1 y eliminarla.</span>
                    </div>
                    {!isEvaluation && (
                      <div className="flex items-center gap-3 bg-background/40 p-2 rounded-xl border border-gray-700/50">
                        <span className="p-1.5 rounded-full bg-gray-700 text-white shrink-0"><RefreshCw size={15} /></span>
                        <span><b>Nuevo:</b> Genera otro ejercicio distinto y limpia la pizarra.</span>
                      </div>
                    )}
                    <div className="flex items-center gap-3 bg-background/40 p-2 rounded-xl border border-gray-700/50">
                      <span className="p-1.5 rounded-full bg-red-500/20 text-red-400 shrink-0"><Pencil size={15} /></span>
                      <span><b>Plumones (izquierda):</b> Raya en rojo, azul o verde sobre el ejercicio.</span>
                    </div>
                    <div className="flex items-center gap-3 bg-background/40 p-2 rounded-xl border border-gray-700/50">
                      <span className="p-1.5 rounded-full bg-pink-500/20 text-pink-300 shrink-0"><Eraser size={15} /></span>
                      <span><b>Goma / Bote:</b> Borra trazos sueltos o limpia todo de un golpe.</span>
                    </div>
                  </div>
                  <p className="text-[11px] text-gray-400 text-center">
                    Tip: En celular, mantén presionado un botón para ver su explicación.
                  </p>
                </div>

                <button onClick={() => setShowTutorial(false)} className="w-full bg-primary hover:bg-indigo-500 py-3 rounded-xl font-bold text-white transition-colors active:scale-95">
                  ¡Entendido!
                </button>
             </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Mobile Long-Press Button Hint Banner */}
      <AnimatePresence>
        {buttonHint && (
          <motion.div
            initial={{ opacity: 0, y: -12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -12 }}
            onClick={() => setButtonHint(null)}
            className="absolute top-24 left-1/2 -translate-x-1/2 z-[110] bg-slate-900/95 backdrop-blur border border-primary/60 text-white px-4 py-2.5 rounded-2xl shadow-2xl max-w-[90vw] text-center cursor-pointer"
          >
            <div className="text-xs font-bold text-primary">{buttonHint.title}</div>
            <div className="text-xs text-gray-200">{buttonHint.description}</div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* NEW HEADER LAYOUT - Classroom projector readable */}
      <div className={`w-full py-3 md:py-4 z-[60] shrink-0 bg-surface/40 backdrop-blur-sm border-b border-white/10 flex flex-col lg:flex-row items-center justify-between gap-3 md:gap-4 shadow-lg ${!isEvaluation && !customProblem ? 'pl-36 sm:pl-60 pr-16' : 'px-4 md:px-6'}`}>
        <div className="text-center lg:text-left w-full lg:flex-1 min-w-0">
            {/* Custom Story Display with Matching Illustration for Application Problems */}
            {customProblem ? (
                <div className="flex flex-col sm:flex-row items-center sm:items-start gap-3 sm:gap-5 w-full max-w-5xl mx-auto lg:mx-0">
                  <button
                    type="button"
                    onClick={() => setIsImageZoomed(true)}
                    className="group relative shrink-0 w-32 h-24 sm:w-40 sm:h-28 md:w-44 md:h-32 rounded-2xl overflow-hidden border-2 border-yellow-400/40 bg-surface shadow-xl hover:border-yellow-400 transition-all active:scale-95"
                    title="Toca para proyectar la imagen y el problema en grande"
                    aria-label="Ampliar imagen y texto del problema"
                  >
                    <img
                      src={getProblemImage(customProblem)}
                      alt={customProblem.topic || 'Ilustración del problema'}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    />
                    <span className="absolute bottom-1.5 right-1.5 px-2 py-0.5 rounded-full bg-slate-950/85 text-yellow-300 text-[11px] font-bold flex items-center gap-1 border border-yellow-400/30">
                      <Maximize2 size={12} /> Ver
                    </span>
                  </button>
                  <div className="flex-1 min-w-0 text-center sm:text-left">
                    <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2 mb-1.5">
                      <h2 className={`${problemZoom.title} font-bold text-yellow-400 flex items-center gap-2`}>
                        <BookOpen size={20} className="shrink-0" />
                        <span>{customProblem.topic || 'Problema de Aplicación'}</span>
                      </h2>

                      {/* Compact Problem Text Zoom Controls */}
                      <div className="inline-flex items-center gap-0.5 bg-slate-900/75 border border-gray-600/80 rounded-full px-1.5 py-0.5 shadow-sm">
                        <button
                          type="button"
                          onClick={() => setProblemZoomIdx(i => Math.max(0, i - 1))}
                          disabled={problemZoomIdx === 0}
                          className="px-1.5 py-0.5 text-xs font-bold text-gray-200 hover:text-yellow-300 disabled:opacity-35 transition-colors"
                          title="Reducir texto del problema"
                          aria-label="Reducir texto del problema"
                        >
                          A−
                        </button>
                        <button
                          type="button"
                          onClick={() => setProblemZoomIdx(1)}
                          className="px-1 text-[11px] font-mono text-gray-300 hover:text-white"
                          title="Restablecer tamaño de texto"
                        >
                          {problemZoom.label}
                        </button>
                        <button
                          type="button"
                          onClick={() => setProblemZoomIdx(i => Math.min(PROBLEM_ZOOM_STEPS.length - 1, i + 1))}
                          disabled={problemZoomIdx === PROBLEM_ZOOM_STEPS.length - 1}
                          className="px-1.5 py-0.5 text-xs font-bold text-gray-200 hover:text-yellow-300 disabled:opacity-35 transition-colors"
                          title="Agrandar texto del problema"
                          aria-label="Agrandar texto del problema"
                        >
                          A+
                        </button>
                      </div>

                      <button
                        type="button"
                        onClick={() => setIsImageZoomed(true)}
                        className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-yellow-400/15 hover:bg-yellow-400/25 border border-yellow-400/40 text-yellow-200 text-xs font-bold transition-colors"
                        title="Abrir el problema en pantalla grande para proyectar"
                      >
                        <Maximize2 size={12} /> Pantalla grande
                      </button>
                    </div>
                    <div className="max-h-[30vh] overflow-y-auto pr-1">
                      <p className={`${problemZoom.story} font-medium text-white tracking-wide`}>
                        {customProblem.story}
                      </p>
                    </div>
                  </div>
                </div>
            ) : !isEvaluation ? (
              <h2 className="text-lg md:text-2xl font-bold text-transparent bg-clip-text bg-gradient-to-r from-cyan-400 to-blue-500 leading-tight">
              {getTitle()}
              </h2>
            ) : null}
            
            {!customProblem && (
                <p className="text-xs md:text-sm text-gray-300 mt-1">
                {isEditMode 
                    ? "EDITANDO: Escribe tus fracciones" 
                    : isFactorMode 
                        ? selectedFactor
                          ? `Ahora toca un ${selectedFactor.value} ${selectedFactor.side === 'num' ? 'abajo' : 'arriba'} para formar un 1`
                          : "SIMPLIFICAR: Toca un factor arriba y su pareja abajo"
                        : fractions.length === 1 && !isComplete
                        ? "¡FINAL! Simplifica el resultado"
                        : mode === 'division' && sandwichState
                            ? "SÁNDWICH: Resuelve la fracción compleja"
                            : mode === 'division'
                            ? "ARRASTRA: La 2ª sobre la 1ª"
                            : mode === 'multiplication'
                                ? "ARRASTRA: Junta para multiplicar"
                                : "IGUALA Y ARRASTRA: Junta las iguales"}
                </p>
            )}
        </div>
        
        <div className="flex gap-1.5 sm:gap-2.5 flex-wrap justify-center items-start w-full lg:w-auto shrink-0">
            {/* Show LCM Helper only for addition modes */}
            {(mode === 'addition' || mode === 'mixed') && !isEvaluation && !customProblem ? (
              <MenuToolButton
                icon={<Calculator size={17} />}
                label="MCM"
                tooltipTitle="Calculadora MCM"
                tooltipDescription="Encuentra el mínimo común múltiplo de tus denominadores."
                onClick={() => setShowLCMTool(true)}
                onLongPress={showButtonHint}
                buttonClassName="bg-secondary/85 text-white border-pink-500 hover:bg-secondary"
              />
            ) : null}

            {!isEvaluation && !customProblem && (
              <MenuToolButton
                icon={isEditMode ? <Save size={17} /> : <Edit3 size={17} />}
                label={isEditMode ? 'Guardar' : 'Editar'}
                tooltipTitle={isEditMode ? 'Guardar cambios' : 'Editar fracciones'}
                tooltipDescription={
                  isEditMode
                    ? 'Aplica los números que escribiste y vuelve al juego.'
                    : 'Escribe tus propias fracciones para practicar.'
                }
                onClick={() => {
                  if (isEditMode) {
                    const valid = fractions.every(f => f.den > 0);
                    if (valid) setIsEditMode(false);
                  } else {
                    setIsEditMode(true);
                    setIsFactorMode(false);
                    setIsComplete(false);
                    setSandwichState(null);
                  }
                }}
                onLongPress={showButtonHint}
                buttonClassName={
                  isEditMode
                    ? 'bg-green-600 border-green-400 text-white animate-pulse'
                    : 'bg-surface border-gray-700 text-gray-200 hover:text-white hover:border-gray-500'
                }
              />
            )}

            <MenuToolButton
              icon={<Wand2 size={17} />}
              label="Simplificar"
              tooltipTitle="Simplificar (factores)"
              tooltipDescription="Toca un número arriba y el mismo abajo para ver cómo forman un 1 y se cancelan."
              onClick={() => setIsFactorMode(!isFactorMode)}
              onLongPress={showButtonHint}
              disabled={isEditMode || !!sandwichState}
              buttonClassName={
                isFactorMode
                  ? 'bg-purple-600 border-purple-400 text-white shadow-[0_0_15px_rgba(168,85,247,0.5)]'
                  : 'bg-surface border-gray-700 text-gray-200 hover:text-white hover:border-purple-400/60'
              }
            />

            {!isEvaluation && (
              <MenuToolButton
                icon={<RefreshCw size={17} />}
                label="Nuevo"
                tooltipTitle="Nuevo ejercicio"
                tooltipDescription="Genera otro problema y borra los trazos de la pizarra."
                onClick={resetGame}
                onLongPress={showButtonHint}
                alignTooltip="right"
                buttonClassName="bg-surface border-gray-700 text-gray-200 hover:text-white hover:border-gray-500"
              />
            )}

            <MenuToolButton
              icon={<HelpCircle size={17} />}
              label="Ayuda"
              tooltipTitle="Guía de uso"
              tooltipDescription="Mira cómo jugar y para qué sirve cada botón."
              onClick={() => setShowTutorial(true)}
              onLongPress={showButtonHint}
              alignTooltip="right"
              buttonClassName="bg-indigo-600/30 border-indigo-400/50 text-indigo-200 hover:bg-indigo-600/50 hover:text-white"
            />
        </div>
      </div>

      {/* --- Workspace (Main Area + Drawing Canvas Overlay) --- */}
      <div className="flex-1 min-h-0 relative w-full overflow-hidden flex flex-col">
      <div className="flex-1 min-h-0 relative w-full overflow-auto bg-gradient-to-b from-background to-surface/50">
        <div className="min-h-full w-full flex flex-col items-center justify-center p-3 sm:p-4 pb-16 sm:pb-6">
        
        {/* Win Animation */}
        <AnimatePresence>
          {isComplete && finalFraction && (
            <motion.div 
              initial={{ opacity: 0, scale: 0.5 }}
              animate={{ opacity: 1, scale: 1 }}
              className="absolute top-0 bottom-0 m-auto h-fit left-0 right-0 w-max max-w-[92vw] z-50 flex flex-col items-center bg-surface/95 backdrop-blur-xl p-8 md:p-10 rounded-3xl border-2 border-green-500 shadow-[0_0_50px_rgba(34,197,94,0.4)]"
            >
              <h3 className="text-2xl md:text-4xl font-bold text-white mb-5">¡Problema Resuelto!</h3>
              <div className="flex items-center gap-4 text-6xl md:text-7xl font-mono font-bold">
                 {finalFraction.n === 0 ? (
                     <span className="text-green-400">0</span>
                 ) : finalFraction.d === 1 || Math.abs(finalFraction.n) === Math.abs(finalFraction.d) ? (
                     <span className={`${finalFraction.n * finalFraction.d < 0 ? 'text-red-400' : 'text-green-400'}`}>
                         {Math.abs(finalFraction.n) === Math.abs(finalFraction.d)
                           ? (finalFraction.n * finalFraction.d < 0 ? -1 : 1)
                           : finalFraction.n}
                     </span>
                 ) : (
                     <div className="flex flex-col items-center">
                        <span className={`${finalFraction.n < 0 ? 'text-red-400' : 'text-green-400'}`}>{finalFraction.n}</span>
                        <div className="w-12 h-1 bg-white rounded-full my-1"></div>
                        <span className="text-white">{finalFraction.d}</span>
                     </div>
                 )}
              </div>
              
              {/* Conditional Button: Next Level (Reset) or Next Question (Evaluation) */}
              <button 
                onClick={() => {
                   if (onComplete) {
                       onComplete();
                   } else {
                       resetGame();
                   }
                }}
                className="mt-8 bg-green-600 hover:bg-green-500 text-white px-6 py-3 rounded-full font-bold flex items-center gap-2"
              >
                {onComplete ? (
                    <>Siguiente Problema <ArrowLeft className="rotate-180" size={20}/></>
                ) : (
                    <><RefreshCw size={20} /> Siguiente Nivel</>
                )}
              </button>
            </motion.div>
          )}
        </AnimatePresence>

        {/* --- SANDWICH VISUALIZER (DIVISION MODE - Compact & Responsive for Phone/Tablet/Desktop) --- */}
        <AnimatePresence>
            {sandwichState && (
                <motion.div
                    initial={{ scale: 0.9, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    exit={{ scale: 0.85, opacity: 0 }}
                    className="flex flex-col md:flex-row items-center justify-center gap-4 md:gap-8 w-full max-w-4xl py-1"
                >
                    {/* 3-Column Layout: [Extremos arc LEFT | Stacked Fractions | Medios arc RIGHT] */}
                    <div className="grid grid-cols-[74px_auto_74px] sm:grid-cols-[120px_auto_120px] items-stretch select-none">
                        {/* LEFT ARC: EXTREMOS (Top Numerator <-> Bottom Denominator) */}
                        <div className="relative flex items-center justify-end pr-1 sm:pr-2">
                            <svg
                                viewBox="0 0 100 100"
                                preserveAspectRatio="none"
                                className="absolute inset-0 w-full h-full pointer-events-none"
                            >
                                <path
                                    d="M 98 12 C 12 12, 12 88, 98 88"
                                    fill="none"
                                    stroke="#ef4444"
                                    strokeWidth="3.5"
                                    vectorEffect="non-scaling-stroke"
                                    strokeDasharray="8 5"
                                    strokeLinecap="round"
                                />
                            </svg>
                            <span className="relative z-10 -mr-1 sm:mr-2 px-1.5 sm:px-2.5 py-0.5 rounded-full bg-surface border border-red-400/70 text-red-500 text-[11px] sm:text-sm font-bold shadow-sm">
                                Extremos
                            </span>
                        </div>

                        {/* CENTER: Top Fraction / Main Bar / Bottom Fraction */}
                        <div className="flex flex-col items-center">
                            <div className="flex flex-col items-center justify-center bg-gray-800 px-5 sm:px-7 py-2 sm:py-2.5 rounded-2xl border-2 border-red-400/60 shadow-md min-w-[96px] sm:min-w-[120px]">
                                <span className="text-3xl sm:text-4xl md:text-5xl leading-none font-mono text-red-400 font-bold">
                                    {sandwichState.top.num}
                                </span>
                                <div className="w-14 sm:w-[4.5rem] h-1 sm:h-1.5 bg-gray-500 rounded-full my-1.5"></div>
                                <span className="text-3xl sm:text-4xl md:text-5xl leading-none font-mono text-blue-500 font-bold">
                                    {sandwichState.top.den}
                                </span>
                            </div>

                            <div className="w-32 sm:w-44 h-1.5 sm:h-2 bg-white rounded-full my-2 sm:my-2.5 shadow-sm"></div>

                            <div className="flex flex-col items-center justify-center bg-gray-800 px-5 sm:px-7 py-2 sm:py-2.5 rounded-2xl border-2 border-blue-400/60 shadow-md min-w-[96px] sm:min-w-[120px]">
                                <span className="text-3xl sm:text-4xl md:text-5xl leading-none font-mono text-blue-500 font-bold">
                                    {sandwichState.bottom.num}
                                </span>
                                <div className="w-14 sm:w-[4.5rem] h-1 sm:h-1.5 bg-gray-500 rounded-full my-1.5"></div>
                                <span className="text-3xl sm:text-4xl md:text-5xl leading-none font-mono text-red-400 font-bold">
                                    {sandwichState.bottom.den}
                                </span>
                            </div>
                        </div>

                        {/* RIGHT ARC: MEDIOS (Top Denominator <-> Bottom Numerator) */}
                        <div className="relative flex items-center justify-start pl-1 sm:pl-2">
                            <svg
                                viewBox="0 0 100 100"
                                preserveAspectRatio="none"
                                className="absolute inset-0 w-full h-full pointer-events-none"
                            >
                                <path
                                    d="M 2 34 C 82 34, 82 66, 2 66"
                                    fill="none"
                                    stroke="#3b82f6"
                                    strokeWidth="3.5"
                                    vectorEffect="non-scaling-stroke"
                                    strokeDasharray="8 5"
                                    strokeLinecap="round"
                                />
                            </svg>
                            <span className="relative z-10 -ml-1 sm:ml-2 px-1.5 sm:px-2.5 py-0.5 rounded-full bg-surface border border-blue-400/70 text-blue-500 text-[11px] sm:text-sm font-bold shadow-sm">
                                Medios
                            </span>
                        </div>
                    </div>

                    {/* Action Column (right side on desktop/laptop to prevent vertical clipping) */}
                    <div className="flex flex-col items-center gap-2.5 shrink-0">
                        <div className="hidden md:flex flex-col gap-1.5 text-sm font-mono bg-surface border border-gray-700 rounded-2xl px-4 py-3 shadow-md">
                            <div className="text-red-400 font-bold">
                                Extremos: {sandwichState.top.num} × {sandwichState.bottom.den}
                            </div>
                            <div className="h-0.5 w-full bg-gray-500/60 rounded-full"></div>
                            <div className="text-blue-500 font-bold">
                                Medios: {sandwichState.top.den} × {sandwichState.bottom.num}
                            </div>
                        </div>

                        <button 
                            type="button"
                            onClick={resolveSandwich}
                            className="bg-purple-600 hover:bg-purple-500 text-white px-7 py-3 rounded-full text-base sm:text-lg font-bold shadow-xl active:scale-95 transition-all"
                        >
                            Calcular Sándwich
                        </button>
                    </div>
                </motion.div>
            )}
        </AnimatePresence>


        {/* Fractions Container (Standard) */}
        {!sandwichState && (
            <div className={`flex flex-wrap ${fractionZoom.groupGap} justify-center items-center w-full transition-all duration-300 ${isComplete ? 'opacity-20 blur-sm' : ''}`}>
            {/* If we are in Mixed mode, we try to visually group them */}
            {mode === 'mixed' && !isEditMode && fractions.length > 2 ? (
                    <>
                        {/* Positive Group */}
                        <div className="flex items-center gap-2 border border-gray-700/50 bg-gray-800/20 p-2 md:p-4 rounded-3xl flex-wrap justify-center relative">
                            <span className="absolute -top-3 left-4 text-xs font-bold text-gray-500 bg-background px-2">Grupo 1</span>
                            <span className="text-4xl text-gray-600 font-light">(</span>
                            {fractions.filter(f => f.num >= 0).map((frac, i) => renderFractionComponent(frac, i, i > 0))}
                            {fractions.filter(f => f.num >= 0).length === 0 && <span className="text-gray-500 text-sm italic">Vacío</span>}
                            <span className="text-4xl text-gray-600 font-light">)</span>
                        </div>
                        
                        {/* Plus Operator */}
                        <Plus className="text-gray-500 w-8 h-8 shrink-0" />

                        {/* Negative Group */}
                        <div className="flex items-center gap-2 border border-red-900/30 bg-red-900/10 p-2 md:p-4 rounded-3xl flex-wrap justify-center relative">
                            <span className="absolute -top-3 left-4 text-xs font-bold text-red-400 bg-background px-2">Grupo 2 (Negativos)</span>
                            <span className="text-4xl text-gray-600 font-light">(</span>
                            {fractions.filter(f => f.num < 0).map((frac, i) => renderFractionComponent(frac, i, i > 0))}
                            {fractions.filter(f => f.num < 0).length === 0 && <span className="text-gray-500 text-sm italic">Vacío</span>}
                            <span className="text-4xl text-gray-600 font-light">)</span>
                        </div>
                    </>
            ) : (
                // Standard Linear Rendering (or fallback if simplified down)
                fractions.map((frac, i) => renderFractionComponent(frac, i, i > 0))
            )}
            
            {/* ADD FRACTION BUTTON (EDIT MODE ONLY) */}
            {isEditMode && fractions.length < 8 && (
                <button onClick={addNewFraction} className="p-3 md:p-4 rounded-full border-2 border-dashed border-green-500 text-green-500 hover:bg-green-500/20">
                    {/* Fixed md:size error by removing invalid prop */}
                    <Plus size={24} />
                </button>
            )}
            </div>
        )}

        {/* --- SPAWNED TOKENS AREA --- */}
        <AnimatePresence>
          {spawnedTokens.map((token) => (
             <DraggableFloatingToken 
                key={token.id}
                token={token}
                sizeClass={fractionZoom.tokenBox}
                digitClass={fractionZoom.tokenDigit}
                barClass={fractionZoom.tokenBar}
                hintClass={fractionZoom.tokenHint}
                onDrag={handleDrag}
                onDrop={handleTokenDrop}
                onRemove={() => removeToken(token.id)}
             />
          ))}
        </AnimatePresence>

        </div>
      </div>

        {/* Drawing Canvas Overlay */}
        <DrawingCanvas
          activeTool={activeDrawingTool}
          clearSignal={clearDrawSignal}
          onHasStrokesChange={setHasDrawStrokes}
        />

        {/* Floating Left-Edge Drawing Dock (Red, Blue, Green + Eraser + Clear All) */}
        <DrawingDock
          activeTool={activeDrawingTool}
          hasStrokes={hasDrawStrokes}
          onSelectTool={setActiveDrawingTool}
          onClearAll={() => setClearDrawSignal(prev => prev + 1)}
        />

        {/* Floating Bottom-Right Classroom Zoom Control for Fractions & Simplification */}
        {!sandwichState && (
          <div
            className="absolute bottom-3 right-3 sm:bottom-4 sm:right-4 z-[48] flex items-center gap-1 bg-surface/90 backdrop-blur-md border border-gray-600/80 rounded-full px-2 py-1.5 shadow-[0_8px_24px_rgba(0,0,0,0.45)]"
            aria-label="Zoom de fracciones"
          >
            <button
              type="button"
              onClick={() => setFractionZoomIdx(i => Math.max(0, i - 1))}
              disabled={fractionZoomIdx === 0}
              className="p-1.5 rounded-full text-gray-200 hover:bg-white/10 hover:text-white disabled:opacity-35 transition-colors"
              title="Reducir tamaño de fracciones"
              aria-label="Reducir tamaño de fracciones"
            >
              <ZoomOut size={18} />
            </button>
            <button
              type="button"
              onClick={() => setFractionZoomIdx(1)}
              className="px-2 py-0.5 rounded-full font-mono text-xs sm:text-sm font-bold text-cyan-200 hover:bg-white/10 transition-colors min-w-[3.25rem] text-center"
              title="Restablecer zoom al 100%"
            >
              {fractionZoom.label}
            </button>
            <button
              type="button"
              onClick={() => setFractionZoomIdx(i => Math.min(FRACTION_ZOOM_STEPS.length - 1, i + 1))}
              disabled={fractionZoomIdx === FRACTION_ZOOM_STEPS.length - 1}
              className="p-1.5 rounded-full text-gray-200 hover:bg-white/10 hover:text-white disabled:opacity-35 transition-colors"
              title="Agrandar fracciones para proyectar"
              aria-label="Agrandar fracciones para proyectar"
            >
              <ZoomIn size={18} />
            </button>
          </div>
        )}
      </div>

      {/* --- GENERATOR BAR (Footer) - HIDE ON MULTIPLICATION/DIVISION MODE --- */}
      {!isFactorMode && !isEditMode && mode !== 'multiplication' && mode !== 'division' && !sandwichState && (
        <div 
            className="shrink-0 bg-surface border-t border-gray-700 px-3 sm:px-4 pt-2.5 pb-3 md:pb-4 z-40 flex flex-col gap-1.5 shadow-[0_-10px_40px_rgba(0,0,0,0.35)]"
        >
            <div className="flex justify-between items-center text-gray-400 text-[10px] sm:text-xs font-bold uppercase tracking-wider">
                <span>
                  Multiplicar por <span className="font-math text-sm sm:text-base normal-case font-bold text-primary">1</span>
                  <span className="hidden sm:inline"> — Fracciones Equivalentes</span>
                </span>
                {spawnedTokens.length > 0 && (
                    <button onClick={() => setSpawnedTokens([])} className="text-red-400 flex items-center gap-1 hover:opacity-80">
                        <Trash2 size={14} /> Limpiar Mesa
                    </button>
                )}
            </div>
            
            <div className="flex gap-2 items-center justify-between">
                {/* PRESETS: Stacked LaTeX-style 1/1, 2/2, 3/3, 4/4, 5/5, 6/6 */}
                <div className="flex gap-2 sm:gap-2.5 items-center overflow-x-auto pt-2 pb-1 scrollbar-hide w-full">
                    {PRESET_VALUES.map((val) => {
                        const isOne = val === 1;
                        return (
                        <button
                            key={val}
                            type="button"
                            onClick={() => spawnToken(val)}
                            title={`Multiplicar por ${val}/${val} (= 1)`}
                            aria-label={`Agregar ficha ${val} sobre ${val}, equivalente a 1`}
                            className={`
                                relative shrink-0 rounded-2xl shadow-lg active:scale-90 transition-all border-b-4 active:border-b-0 active:translate-y-0.5 flex flex-col items-center justify-center font-math font-bold select-none
                                ${isOne 
                                    ? 'w-14 h-16 md:w-16 md:h-[72px] bg-orange-500 border-orange-700 text-white hover:bg-orange-400' 
                                    : 'w-12 h-14 md:w-14 md:h-16 bg-gray-700 border-gray-900 text-white hover:bg-gray-600'}
                            `}
                        >
                            <span className={`${isOne ? 'text-xl md:text-2xl' : 'text-lg md:text-xl'} leading-none`}>
                              {val}
                            </span>
                            <span className={`${isOne ? 'w-7 md:w-8 h-[2px] bg-white' : 'w-6 md:w-7 h-[2px] bg-current opacity-85'} my-0.5 rounded-full`}></span>
                            <span className={`${isOne ? 'text-xl md:text-2xl' : 'text-lg md:text-xl'} leading-none`}>
                              {val}
                            </span>
                            {isOne && (
                              <span className="absolute -top-2 -right-2 bg-white text-orange-600 text-[9px] font-sans font-bold px-1.5 py-0.5 rounded-full shadow border border-orange-200 hidden md:block">
                                = 1
                              </span>
                            )}
                        </button>
                    )})}
                </div>

                {/* DIVIDER */}
                <div className="w-px h-12 md:h-14 bg-gray-700 mx-1 md:mx-2 shrink-0"></div>

                {/* CUSTOM n/n EQUIVALENT FRACTION INPUT */}
                <div className="flex flex-col gap-1 items-center shrink-0">
                    <div className="flex items-center gap-1">
                      <input 
                          type="number" 
                          value={customTokenValue}
                          onChange={(e) => setCustomTokenValue(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              const val = parseInt(customTokenValue);
                              if (val > 0) {
                                spawnToken(val);
                                setCustomTokenValue('');
                              }
                            }
                          }}
                          placeholder="n"
                          aria-label="Número para crear ficha n sobre n"
                          className="w-11 md:w-12 h-8 rounded-lg bg-background border border-gray-600 text-center text-white focus:outline-none focus:border-primary text-sm font-math font-bold"
                      />
                      <span className="text-[11px] font-math font-bold text-gray-400 hidden sm:inline">
                        {customTokenValue && parseInt(customTokenValue) > 0 ? `= ${customTokenValue}/${customTokenValue}` : 'n/n'}
                      </span>
                    </div>
                    <button 
                        type="button"
                        onClick={() => {
                            const val = parseInt(customTokenValue);
                            if (val > 0) {
                                spawnToken(val);
                                setCustomTokenValue('');
                            }
                        }}
                        disabled={!customTokenValue}
                        title="Crear ficha n sobre n (= 1)"
                        className="bg-primary text-white rounded-lg p-1 w-full min-w-[44px] h-7 flex items-center justify-center disabled:opacity-45 active:scale-95"
                    >
                        <Plus size={16} />
                    </button>
                </div>
            </div>
        </div>
      )}

      {/* Edit Mode Helper Text */}
      {isEditMode && (
        <div className="absolute bottom-8 w-full text-center z-50 pointer-events-none">
            <span className="bg-green-600 text-white px-6 py-2 rounded-full font-bold shadow-lg text-xs md:text-base">
                Edita los números y pulsa Guardar
            </span>
        </div>
      )}

      {/* --- IN-GAME LCM TOOL OVERLAY --- */}
      <AnimatePresence>
        {showLCMTool && (
            <motion.div 
                initial={{ y: '100%' }}
                animate={{ y: 0 }}
                exit={{ y: '100%' }}
                transition={{ type: "spring", bounce: 0, duration: 0.3 }}
                className="absolute inset-0 z-[200] bg-background flex flex-col"
            >
                {/* Overlay Header */}
                <div className="bg-surface py-4 pl-36 sm:pl-60 pr-4 border-b border-gray-700 flex items-center justify-between gap-2 shadow-lg">
                    <h3 className="text-xl font-bold text-secondary flex items-center gap-2">
                        <Calculator className="text-secondary" /> Calculadora MCM
                    </h3>
                    <button 
                        onClick={() => setShowLCMTool(false)}
                        className="bg-gray-800 text-white px-4 py-2 rounded-lg font-bold flex items-center gap-2 hover:bg-gray-700 active:scale-95 transition-all"
                    >
                        <ArrowLeft size={20} /> Volver al Juego
                    </button>
                </div>

                {/* Overlay Body */}
                <div className="flex-1 overflow-auto p-4 flex flex-col items-center">
                    <p className="text-gray-400 text-center text-sm mb-6 max-w-sm">
                        Agrega los denominadores de tus fracciones para encontrar su Mínimo Común Múltiplo.
                    </p>

                    {/* Simple Input Area */}
                    <div className="flex gap-2 mb-6">
                        <input 
                            type="number" 
                            value={lcmInput}
                            onChange={(e) => setLcmInput(e.target.value)}
                            onKeyDown={(e) => e.key === 'Enter' && addLcmHelpNumber()}
                            placeholder="Ej. 4"
                            className="bg-surface border border-gray-600 rounded-xl px-4 py-3 text-2xl font-mono text-center w-24 focus:border-secondary focus:outline-none"
                        />
                        <button 
                            onClick={addLcmHelpNumber}
                            disabled={!lcmInput}
                            className="bg-secondary hover:bg-pink-600 text-white rounded-xl px-6 font-bold disabled:opacity-50"
                        >
                            <Plus size={24} />
                        </button>
                    </div>

                    {/* Number List */}
                    <div className="flex gap-3 flex-wrap justify-center mb-8 min-h-[60px]">
                        {lcmHelpNumbers.map((num, idx) => (
                            <div key={idx} className="bg-surface border border-gray-600 text-white text-2xl font-mono p-3 rounded-xl flex items-center gap-2 relative group animate-bounce-in">
                                {num}
                                <button 
                                    onClick={() => setLcmHelpNumbers(lcmHelpNumbers.filter((_, i) => i !== idx))}
                                    className="absolute -top-2 -right-2 bg-red-500 rounded-full p-1 opacity-0 group-hover:opacity-100 transition-opacity"
                                >
                                    <X size={12} />
                                </button>
                            </div>
                        ))}
                    </div>

                    {/* Result Visualizer */}
                    <div className="w-full">
                         <LCMVisualizer numbers={lcmHelpNumbers} />
                    </div>
                </div>
            </motion.div>
        )}
      </AnimatePresence>

      {/* --- ANIMATED TWO-CLICK FACTOR MERGE INTO "1" OVERLAY --- */}
      <AnimatePresence>
        {cancelAnim && (
          <div
            key={cancelAnim.id}
            className="absolute inset-0 pointer-events-none z-[130] overflow-hidden"
          >
            {/* Top factor orb flying down to meet midpoint */}
            <motion.div
              initial={{
                left: cancelAnim.fromNum.x,
                top: cancelAnim.fromNum.y,
                scale: 1.15,
                opacity: 1,
                x: '-50%',
                y: '-50%',
              }}
              animate={{
                left: [cancelAnim.fromNum.x, cancelAnim.mid.x, cancelAnim.mid.x],
                top: [cancelAnim.fromNum.y, cancelAnim.mid.y, cancelAnim.mid.y],
                scale: [1.15, 1.25, 0.3],
                opacity: [1, 1, 0],
              }}
              transition={{ duration: 0.45, times: [0, 0.8, 1], ease: 'easeInOut' }}
              className="absolute w-11 h-11 md:w-12 md:h-12 rounded-full bg-yellow-400 border-2 border-white text-slate-950 font-mono font-black text-lg md:text-xl flex items-center justify-center shadow-[0_0_25px_rgba(250,204,21,0.85)]"
            >
              {cancelAnim.value}
            </motion.div>

            {/* Bottom factor orb flying up to meet midpoint */}
            <motion.div
              initial={{
                left: cancelAnim.fromDen.x,
                top: cancelAnim.fromDen.y,
                scale: 1.15,
                opacity: 1,
                x: '-50%',
                y: '-50%',
              }}
              animate={{
                left: [cancelAnim.fromDen.x, cancelAnim.mid.x, cancelAnim.mid.x],
                top: [cancelAnim.fromDen.y, cancelAnim.mid.y, cancelAnim.mid.y],
                scale: [1.15, 1.25, 0.3],
                opacity: [1, 1, 0],
              }}
              transition={{ duration: 0.45, times: [0, 0.8, 1], ease: 'easeInOut' }}
              className="absolute w-11 h-11 md:w-12 md:h-12 rounded-full bg-cyan-400 border-2 border-white text-slate-950 font-mono font-black text-lg md:text-xl flex items-center justify-center shadow-[0_0_25px_rgba(34,211,238,0.85)]"
            >
              {cancelAnim.value}
            </motion.div>

            {/* Expanding luminous collision ring */}
            <motion.div
              initial={{
                left: cancelAnim.mid.x,
                top: cancelAnim.mid.y,
                scale: 0.2,
                opacity: 0,
                x: '-50%',
                y: '-50%',
              }}
              animate={{
                scale: [0.2, 2.2, 2.8],
                opacity: [0, 0.9, 0],
              }}
              transition={{ delay: 0.35, duration: 0.55, ease: 'easeOut' }}
              className="absolute w-14 h-14 rounded-full border-4 border-emerald-300 shadow-[0_0_30px_rgba(52,211,153,0.9)]"
            />

            {/* Formed "1" badge that pops and vanishes */}
            <motion.div
              initial={{
                left: cancelAnim.mid.x,
                top: cancelAnim.mid.y,
                scale: 0,
                opacity: 0,
                x: '-50%',
                y: '-50%',
              }}
              animate={{
                scale: [0, 1.35, 1.1, 1.1, 0.4],
                opacity: [0, 1, 1, 1, 0],
              }}
              transition={{ delay: 0.36, duration: 0.68, times: [0, 0.32, 0.48, 0.78, 1], ease: 'easeInOut' }}
              className="absolute flex flex-col items-center gap-1"
            >
              <div className="w-20 h-20 md:w-24 md:h-24 rounded-full bg-gradient-to-br from-amber-300 via-yellow-400 to-emerald-400 border-4 border-white text-slate-950 font-mono font-black text-5xl md:text-6xl flex items-center justify-center shadow-[0_0_45px_rgba(250,204,21,0.9)]">
                1
              </div>
              <span className="text-sm md:text-base font-mono font-bold text-white bg-slate-900/95 border border-emerald-400/60 px-3 py-1 rounded-full whitespace-nowrap shadow-lg">
                {cancelAnim.value} ÷ {cancelAnim.value} = 1
              </span>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* --- PROBLEM ILLUSTRATION & TEXT LIGHTBOX (Classroom Projector View) --- */}
      <AnimatePresence>
        {isImageZoomed && customProblem && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setIsImageZoomed(false)}
            className="fixed inset-0 z-[270] bg-black/90 backdrop-blur-sm flex items-center justify-center p-4 sm:p-8"
          >
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              onClick={(e) => e.stopPropagation()}
              className="relative max-w-4xl w-full max-h-[92vh] overflow-y-auto bg-surface border-2 border-yellow-400/40 rounded-3xl shadow-2xl flex flex-col"
            >
              <div className="flex items-center justify-between gap-3 px-4 sm:px-6 py-3 border-b border-gray-700 bg-slate-900/70">
                <div className="flex items-center gap-2 text-yellow-400 font-bold text-base sm:text-xl">
                  <BookOpen size={22} className="shrink-0" />
                  <span>{customProblem.topic || 'Problema de Aplicación'}</span>
                </div>
                <div className="flex items-center gap-2">
                  <div className="inline-flex items-center gap-1 bg-slate-800 border border-gray-600 rounded-full px-2 py-1">
                    <button
                      type="button"
                      onClick={() => setProblemZoomIdx(i => Math.max(0, i - 1))}
                      disabled={problemZoomIdx === 0}
                      className="px-1.5 text-sm font-bold text-gray-200 hover:text-yellow-300 disabled:opacity-35"
                      aria-label="Reducir texto"
                    >
                      A−
                    </button>
                    <span className="text-xs font-mono text-gray-300 min-w-[2.5rem] text-center">{problemZoom.label}</span>
                    <button
                      type="button"
                      onClick={() => setProblemZoomIdx(i => Math.min(PROBLEM_ZOOM_STEPS.length - 1, i + 1))}
                      disabled={problemZoomIdx === PROBLEM_ZOOM_STEPS.length - 1}
                      className="px-1.5 text-sm font-bold text-gray-200 hover:text-yellow-300 disabled:opacity-35"
                      aria-label="Agrandar texto"
                    >
                      A+
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() => setIsImageZoomed(false)}
                    className="p-2 rounded-full bg-slate-800 text-white hover:bg-slate-700 border border-gray-600"
                    aria-label="Cerrar vista ampliada"
                  >
                    <X size={22} />
                  </button>
                </div>
              </div>
              <img
                src={getProblemImage(customProblem)}
                alt={customProblem.topic || 'Ilustración del problema'}
                className="w-full max-h-[50vh] object-contain bg-[#1e293b]"
              />
              <div className="p-5 sm:p-8 border-t border-gray-700 text-center">
                <p className={`${problemZoom.modalStory} font-semibold text-white`}>
                  {customProblem.story}
                </p>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

    </div>
  );
};

// --- FLOATING TOKEN COMPONENT (Scales with workspace zoom + LaTeX-style n/n fraction) ---
const DraggableFloatingToken: React.FC<{ 
  token: SpawnedToken;
  sizeClass: string;
  digitClass: string;
  barClass: string;
  hintClass: string;
  onDrop: (id: string, val: number, point: {x: number, y: number}) => void;
  onDrag: (point: {x: number, y: number}) => void;
  onRemove: () => void;
}> = ({ token, sizeClass, digitClass, barClass, hintClass, onDrop, onDrag, onRemove }) => {
  return (
    <motion.div
        initial={{ scale: 0, opacity: 0, y: 100, x: token.x }}
        animate={{ scale: 1, opacity: 1, y: 0, x: token.x }}
        exit={{ scale: 0, opacity: 0 }}
        drag
        dragMomentum={false}
        onDrag={(e, info) => onDrag(info.point)}
        onDragEnd={(e, info) => onDrop(token.id, token.value, info.point)}
        className={`absolute bottom-14 sm:bottom-16 left-0 right-0 mx-auto ${sizeClass} z-40 cursor-grab active:cursor-grabbing touch-none transition-[width,height] duration-200`}
        style={{ touchAction: 'none' }}
    >
        <div className={`w-full h-full rounded-full ${token.color} shadow-2xl border-4 border-white flex flex-col items-center justify-center relative group font-math`}>
             <button 
                type="button"
                onClick={(e) => { e.stopPropagation(); onRemove(); }}
                aria-label="Quitar ficha"
                className="absolute -top-2 -right-2 bg-red-500 hover:bg-red-600 text-white rounded-full p-1.5 shadow-md opacity-85 hover:opacity-100 transition-opacity"
            >
                <X size={14} />
             </button>
             
             <span className={`${digitClass} font-bold text-white drop-shadow-md`}>{token.value}</span>
             <div className={`${barClass} bg-white rounded-full shadow-sm`}></div>
             <span className={`${digitClass} font-bold text-white drop-shadow-md`}>{token.value}</span>
        </div>
        
        {/* Helper Label */}
        <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1, y: [0, -8, 0] }}
            transition={{ repeat: 3, duration: 1 }}
            className={`absolute ${hintClass} left-1/2 -translate-x-1/2 text-gray-400 font-sans font-bold whitespace-nowrap pointer-events-none`}
        >
            ¡Arrástrame! (= 1)
        </motion.div>
    </motion.div>
  );
};

// --- TOP MENU BUTTON WITH LABEL, DESKTOP TOOLTIP & MOBILE LONG-PRESS HINT ---
const MenuToolButton: React.FC<{
  icon: React.ReactNode;
  label: string;
  tooltipTitle: string;
  tooltipDescription: string;
  onClick: () => void;
  onLongPress: (title: string, description: string) => void;
  disabled?: boolean;
  buttonClassName?: string;
  alignTooltip?: 'center' | 'right';
}> = ({
  icon,
  label,
  tooltipTitle,
  tooltipDescription,
  onClick,
  onLongPress,
  disabled = false,
  buttonClassName = '',
  alignTooltip = 'center',
}) => {
  const pressTimerRef = useRef<number | null>(null);
  const longPressFiredRef = useRef(false);

  const clearPressTimer = () => {
    if (pressTimerRef.current !== null) {
      window.clearTimeout(pressTimerRef.current);
      pressTimerRef.current = null;
    }
  };

  useEffect(() => clearPressTimer, []);

  const handleTouchStart = () => {
    longPressFiredRef.current = false;
    clearPressTimer();
    pressTimerRef.current = window.setTimeout(() => {
      longPressFiredRef.current = true;
      onLongPress(tooltipTitle, tooltipDescription);
    }, 420);
  };

  const handleClick = () => {
    if (longPressFiredRef.current) {
      longPressFiredRef.current = false;
      return;
    }
    if (!disabled) {
      onClick();
    }
  };

  return (
    <div className="relative group flex flex-col items-center">
      <button
        type="button"
        onClick={handleClick}
        onTouchStart={handleTouchStart}
        onTouchMove={clearPressTimer}
        onTouchEnd={clearPressTimer}
        onTouchCancel={clearPressTimer}
        onContextMenu={(e) => {
          if (longPressFiredRef.current) e.preventDefault();
        }}
        disabled={disabled}
        aria-label={tooltipTitle}
        className={`flex flex-col items-center justify-center gap-0.5 min-w-[46px] sm:min-w-[54px] px-2 py-1.5 rounded-2xl shadow border transition-all active:scale-95 disabled:opacity-35 select-none ${buttonClassName}`}
      >
        <span className="flex items-center justify-center">{icon}</span>
        <span className="text-[9px] sm:text-[10px] font-bold leading-none tracking-tight whitespace-nowrap">
          {label}
        </span>
      </button>

      {/* Instant Desktop Hover Tooltip */}
      <div
        className={`pointer-events-none hidden sm:block opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 transition-opacity duration-150 absolute top-full mt-2 z-[90] w-52 bg-slate-900/95 backdrop-blur border border-gray-600/80 rounded-xl p-2.5 shadow-2xl text-left ${
          alignTooltip === 'right' ? 'right-0' : 'left-1/2 -translate-x-1/2'
        }`}
      >
        <div className="text-xs font-bold text-white mb-0.5">{tooltipTitle}</div>
        <div className="text-[11px] text-gray-300 leading-snug">{tooltipDescription}</div>
      </div>
    </div>
  );
};