declare module 'react' {
  export function useState<T = any>(init?: T | (() => T)): [T, (v: T | ((p: T) => T)) => void];
  export function useRef<T = any>(init?: T): { current: T };
  export function useMemo<T = any>(fn: () => T, deps?: any[]): T;
  export function useCallback<T = any>(fn: T, deps?: any[]): T;
  export function useEffect(fn: () => any, deps?: any[]): void;
  export function useSyncExternalStore(sub: any, get: any): any;
  export class Component { props: any; state: any; setState: any; constructor(p?: any); render(): any; }
}
declare module 'react-dom/client' { export const createRoot: any; }
declare namespace JSX { interface IntrinsicElements { [k: string]: any } interface Element {} interface ElementClass { render: any } interface ElementAttributesProperty { props: {} } interface ElementChildrenAttribute { children: {} } interface IntrinsicAttributes { key?: any } }
