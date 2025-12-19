
export interface ScriptConfig {
  extrusionDepth: number;
  targetZ: number;
  useFixedBaseline: boolean;
  flattenScale: boolean;
  detachSides: boolean;
  applySideMaterial: boolean;
}

export interface ChatMessage {
  role: 'user' | 'model';
  content: string;
}
