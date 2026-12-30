export enum AppMode {
  Home = 'HOME',
  Factorization = 'FACTORIZATION',
  LCM = 'LCM',
  FractionAddition = 'FRACTION_ADDITION',
  FractionSubtraction = 'FRACTION_SUBTRACTION',
  FractionMultiplication = 'FRACTION_MULTIPLICATION',
  FractionDivision = 'FRACTION_DIVISION',
  Evaluation = 'EVALUATION',
  ApplicationProblems = 'APPLICATION_PROBLEMS'
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'model';
  text: string;
  imageUri?: string; // For displayed images
  isThinking?: boolean;
}

export interface FactorNode {
  value: number;
  left?: FactorNode;
  right?: FactorNode;
  id: string;
  isPrime: boolean;
}

export interface GroundingResult {
  url: string;
  title: string;
  source: 'search' | 'maps';
}

export type ProblemImageCategory =
  | 'cake'
  | 'chocolate'
  | 'pizza'
  | 'carpentry'
  | 'water_tank'
  | 'running';

export interface GeneratedProblem {
  story: string;
  operation: 'addition' | 'mixed' | 'multiplication' | 'division';
  fractions: { num: number; den: number }[];
  topic: string;
  imageCategory?: ProblemImageCategory;
}