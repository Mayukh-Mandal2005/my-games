// The background: flat bands of colour that spread out from the crew, like rings on water.
// It uses the same drops as crew.js, so when they swim apart the rings split up and follow them.
// It covers the whole screen, so it is drawn at half size: soft shapes don't need more, and it stays cheap.

const VERTEX = 'attribute vec2 at; void main() { gl_Position = vec4(at, 0.0, 1.0); }';

const fragment = (count) => `
precision highp float;
uniform float tall;            // height of the canvas
uniform vec3 drops[${count}];  // x, y, radius
uniform vec3 colours[${count}];
uniform float step_;           // how wide one band is
uniform float time;
uniform float strength;

void main() {
  vec2 p = vec2(gl_FragCoord.x, tall - gl_FragCoord.y);
  float melt = step_ * 0.75;
  float total = 0.0;
  vec3 colour = vec3(0.0);
  for (int i = 0; i < ${count}; i++) {
    float w = exp(clamp((drops[i].z - length(p - drops[i].xy)) / melt, -60.0, 60.0));
    total += w;
    colour += w * colours[i];
  }
  // How far away the crew is, counted in bands. Adding time makes the bands travel outwards.
  float away = max(0.0, -melt * log(total)) / step_;
  float band = away - time;
  float inside = fract(band);
  float edge = 1.4 / step_;
  float ring = floor(band) + time + smoothstep(1.0 - edge, 1.0, inside);
  float alpha = strength * exp(-max(ring, 0.0) * 0.42);
  gl_FragColor = vec4(sqrt(colour / total) * alpha, alpha);
}`;

export function createRipples(canvas, colours) {
  const gl = canvas?.getContext('webgl', { alpha: true, antialias: false, powerPreference: 'low-power' });
  if (!gl) return null;
  const count = colours.length / 3;
  const where = {};
  let lost = false;

  function setUp() {
    const program = gl.createProgram();
    for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, fragment(count)]]) {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      gl.attachShader(program, shader);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return false;
    gl.useProgram(program);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const at = gl.getAttribLocation(program, 'at');
    gl.enableVertexAttribArray(at);
    gl.vertexAttribPointer(at, 2, gl.FLOAT, false, 0, 0);
    for (const name of ['tall', 'drops', 'colours', 'step_', 'time', 'strength']) where[name] = gl.getUniformLocation(program, name);
    gl.uniform3fv(where.colours, colours);
    return true;
  }
  if (!setUp()) return null;
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); lost = true; });
  canvas.addEventListener('webglcontextrestored', () => { lost = !setUp(); });

  const dark = matchMedia('(prefers-color-scheme: dark)');
  const data = new Float32Array(count * 3);

  return {
    // drops: [{ x, y, r }] in screen pixels. scale: canvas pixels per screen pixel.
    draw(drops, time, scale = 0.5) {
      const w = Math.round(canvas.clientWidth * scale);
      const h = Math.round(canvas.clientHeight * scale);
      if (lost || !w || !h) return;
      if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
      let size = 0;
      drops.forEach((d, i) => { data.set([d.x * scale, d.y * scale, d.r * scale], i * 3); size += d.r / count; });
      gl.viewport(0, 0, w, h);
      gl.uniform1f(where.tall, h);
      gl.uniform1f(where.time, time * 0.16);
      gl.uniform1f(where.step_, (26 + size * 0.8) * scale);
      gl.uniform1f(where.strength, dark.matches ? 0.42 : 0.4);
      gl.uniform3fv(where.drops, data);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
  };
}
