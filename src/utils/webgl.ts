let cached: boolean | undefined;
/** True when the browser can create a WebGL 2 context (Three.js requires it). */
export function hasWebGL() {
  if (cached === undefined) {
    try {
      const gl = document.createElement('canvas').getContext('webgl2');
      cached = !!gl;
      gl?.getExtension('WEBGL_lose_context')?.loseContext();
    } catch {
      cached = false;
    }
  }
  return cached;
}
