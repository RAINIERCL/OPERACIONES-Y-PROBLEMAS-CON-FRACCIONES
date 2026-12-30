import React, { useMemo, useRef, useLayoutEffect, useState } from 'react';
import { FactorNode } from '../types';
import { ZoomIn, ZoomOut, Maximize, Focus } from 'lucide-react';

// --- Logic ---

const getFactors = (n: number): number[] => {
  const factors = [];
  let d = 2;
  let temp = n;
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

// Build a simple tree structure for visualization
const buildTree = (n: number, idPrefix = 'root'): FactorNode => {
  let d = 2;
  let foundFactor = false;
  let factor = 0;

  // Find first factor
  while (d * d <= n) {
    if (n % d === 0) {
      foundFactor = true;
      factor = d;
      break;
    }
    d++;
  }

  if (!foundFactor) {
    return { value: n, id: idPrefix, isPrime: true };
  }

  const remainder = n / factor;
  return {
    value: n,
    id: idPrefix,
    isPrime: false,
    left: { value: factor, id: `${idPrefix}-L`, isPrime: true }, // Smallest factor found is prime
    right: buildTree(remainder, `${idPrefix}-R`)
  };
};

const getTreeMetrics = (
  node: FactorNode,
  x: number,
  y: number,
  dx: number,
  dy: number
): { minX: number; maxX: number; minY: number; maxY: number } => {
  let minX = x;
  let maxX = x;
  let minY = y;
  let maxY = y;

  if (node.left) {
    const leftBounds = getTreeMetrics(node.left, x - dx, y + dy, dx, dy);
    minX = Math.min(minX, leftBounds.minX);
    maxX = Math.max(maxX, leftBounds.maxX);
    minY = Math.min(minY, leftBounds.minY);
    maxY = Math.max(maxY, leftBounds.maxY);
  }
  if (node.right) {
    const rightBounds = getTreeMetrics(node.right, x + dx, y + dy, dx, dy);
    minX = Math.min(minX, rightBounds.minX);
    maxX = Math.max(maxX, rightBounds.maxX);
    minY = Math.min(minY, rightBounds.minY);
    maxY = Math.max(maxY, rightBounds.maxY);
  }

  return { minX, maxX, minY, maxY };
};

// --- Components ---

interface NodeProps {
  node: FactorNode;
  x: number;
  y: number;
  dx: number;
  dy: number;
}

const TreeNode: React.FC<NodeProps> = ({ node, x, y, dx, dy }) => {
  const radius = 24;
  
  // Children positions
  // Zig-Zag / Ladder layout:
  // Left child moves left, Right child moves right
  const childY = y + dy;
  const leftX = x - dx;
  const rightX = x + dx;

  return (
    <g>
      {/* Lines to children */}
      {node.left && (
        <line x1={x} y1={y + radius} x2={leftX} y2={childY - radius} stroke="#6366f1" strokeWidth="3" />
      )}
      {node.right && (
        <line x1={x} y1={y + radius} x2={rightX} y2={childY - radius} stroke="#6366f1" strokeWidth="3" />
      )}

      {/* The Node */}
      <circle 
        cx={x} 
        cy={y} 
        r={radius} 
        fill={node.isPrime ? "#ec4899" : "#334155"} 
        stroke={node.isPrime ? "#f472b6" : "#818cf8"}
        strokeWidth="3"
      />
      <text 
        x={x} 
        y={y} 
        dy=".3em" 
        textAnchor="middle" 
        fill="white" 
        fontSize="16" 
        fontWeight="bold"
        style={{ pointerEvents: 'none' }}
      >
        {node.value}
      </text>

      {/* Recursive Children */}
      {node.left && <TreeNode node={node.left} x={leftX} y={childY} dx={dx} dy={dy} />}
      {node.right && <TreeNode node={node.right} x={rightX} y={childY} dx={dx} dy={dy} />}
    </g>
  );
};

export const FactorTreeVisualizer: React.FC<{ number: number }> = ({ number }) => {
  const scrollRef = useRef<HTMLDivElement>(null);
  const tree = useMemo(() => buildTree(number), [number]);
  const factors = useMemo(() => getFactors(number), [number]);
  const [zoom, setZoom] = useState(1);

  const levelHeight = 76;
  const levelWidth = 60;
  const padding = 40;

  const { svgWidth, svgHeight, startX, startY } = useMemo(() => {
    const bounds = getTreeMetrics(tree, 0, 0, levelWidth, levelHeight);
    return {
      svgWidth: bounds.maxX - bounds.minX + padding * 2,
      svgHeight: bounds.maxY - bounds.minY + padding * 2,
      startX: -bounds.minX + padding,
      startY: -bounds.minY + padding,
    };
  }, [tree]);

  // Center function
  const centerView = () => {
    if (scrollRef.current) {
      const container = scrollRef.current;
      const scrollLeft = Math.max(0, (container.scrollWidth - container.clientWidth) / 2);
      const scrollTop = Math.max(0, (container.scrollHeight - container.clientHeight) / 2);
      container.scrollTo({ left: scrollLeft, top: scrollTop, behavior: 'smooth' });
    }
  };

  // Reset zoom and center when number changes
  useLayoutEffect(() => {
    if (scrollRef.current) {
      const container = scrollRef.current;
      const scrollLeft = Math.max(0, (container.scrollWidth - container.clientWidth) / 2);
      const scrollTop = Math.max(0, (container.scrollHeight - container.clientHeight) / 2);
      container.scrollLeft = scrollLeft;
      container.scrollTop = scrollTop;
    }
  }, [number, svgWidth, svgHeight, zoom]);

  if (number < 2) return <div className="text-center p-4 text-gray-400">Ingresa un número &gt; 1</div>;

  return (
    <div className="relative w-full h-full flex flex-col border border-gray-800/70 rounded-2xl overflow-hidden bg-slate-900/50 shadow-inner">
      {/* Controls */}
      <div className="absolute top-3 right-3 flex flex-col gap-2 z-10">
        <button 
          onClick={() => setZoom(z => Math.min(Number((z + 0.15).toFixed(2)), 2.2))}
          className="p-2 bg-surface/90 text-white rounded-full shadow-lg border border-gray-700 hover:bg-gray-700 active:scale-95"
          title="Acercar"
        >
          <ZoomIn size={18} />
        </button>
        <button 
          onClick={() => setZoom(z => Math.max(Number((z - 0.15).toFixed(2)), 0.4))}
          className="p-2 bg-surface/90 text-white rounded-full shadow-lg border border-gray-700 hover:bg-gray-700 active:scale-95"
          title="Alejar"
        >
          <ZoomOut size={18} />
        </button>
        <button 
          onClick={centerView}
          className="p-2 bg-primary text-white rounded-full shadow-lg hover:bg-indigo-500 active:scale-95"
          title="Centrar"
        >
          <Focus size={18} />
        </button>
      </div>

      {/* Scrollable Tree Area */}
      <div 
        ref={scrollRef}
        className="flex-1 min-h-0 w-full overflow-auto touch-pan-x touch-pan-y scrollbar-visible"
      >
        <div className="min-w-full min-h-full flex items-center justify-center p-4 sm:p-6">
          <svg
            width={svgWidth * zoom}
            height={svgHeight * zoom}
            viewBox={`0 0 ${svgWidth} ${svgHeight}`}
            className="block shrink-0"
          >
            <TreeNode node={tree} x={startX} y={startY} dx={levelWidth} dy={levelHeight} />
          </svg>
        </div>
      </div>

      {/* Result Equation Footer */}
      <div className="shrink-0 bg-surface/90 backdrop-blur-md border-t border-secondary/30 px-4 sm:px-16 py-3 flex flex-col items-center gap-0.5 z-20">
        <span className="text-gray-400 text-[10px] sm:text-xs font-bold tracking-widest uppercase">
          Resultado Final
        </span>
        <div className="flex flex-wrap justify-center items-center gap-x-2 gap-y-1 text-base sm:text-xl md:text-2xl font-mono text-white text-center">
          <span className="opacity-75">Factores de {number} =</span>
          <span className="text-secondary font-bold tracking-wider">
            ( {factors.join(' × ')} )
          </span>
        </div>
      </div>
    </div>
  );
};

export const LCMVisualizer: React.FC<{ numbers: number[] }> = ({ numbers }) => {
  // Helpers
  const gcd = (x: number, y: number): number => (!y ? x : gcd(y, x % y));
  const lcmTwo = (x: number, y: number): number => (!x || !y) ? 0 : Math.abs((x * y) / gcd(x, y));

  const validNumbers = numbers.filter(n => !isNaN(n) && n > 0);
  
  // Calculate LCM of array
  const result = validNumbers.length > 0
    ? validNumbers.reduce((acc, curr) => lcmTwo(acc, curr), 1)
    : 0;

  if (validNumbers.length < 2) {
    return <div className="text-gray-500 text-center mt-4">Ingresa al menos dos números completos</div>;
  }

  return (
    <div className="flex flex-col items-center space-y-4 p-4 bg-surface rounded-xl border border-gray-700 w-full max-w-2xl mx-auto">
      <div className="flex flex-wrap justify-center gap-4 w-full">
        {validNumbers.map((num, idx) => (
          <div key={idx} className="text-center p-3 bg-background/50 rounded-lg min-w-[80px] border border-gray-800">
            <div className="text-2xl font-bold text-secondary mb-1">{num}</div>
            <div className="text-xs text-gray-400 break-all">
              {getFactors(num).join(' × ')}
            </div>
          </div>
        ))}
      </div>
      
      <div className="w-full h-px bg-gray-600 my-2"></div>
      
      <div className="text-center animate-pulse">
        <div className="text-sm text-gray-300 mb-1">Mínimo Común Múltiplo</div>
        <div className="text-5xl font-black text-transparent bg-clip-text bg-gradient-to-r from-primary to-secondary">
          {result}
        </div>
      </div>
    </div>
  );
};