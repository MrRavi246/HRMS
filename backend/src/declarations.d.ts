declare module 'pngjs' {
  export class PNG {
    static sync: {
      read(buffer: Buffer): { width: number; height: number; data: Buffer };
    };
  }
}

declare module 'onnxruntime-node' {
  export namespace InferenceSession {
    export function create(path: string, options?: any): Promise<any>;
  }
  export type InferenceSession = any;
  export class Tensor {
    constructor(type: string, data: any, dims: number[]);
  }
}
