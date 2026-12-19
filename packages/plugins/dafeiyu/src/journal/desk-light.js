// Bake the light once. The laptop sits in the upper-right 512px tile of the 1536×1024 painting.
export function deskLight() {
  const canvas = document.createElement("canvas")
  canvas.id = "desk-light"
  canvas.width = canvas.height = 512
  const gl = canvas.getContext("webgl2", { antialias: false, depth: false })
  if (!gl) return canvas
  const program = gl.createProgram()
  function attach(type, source) {
    const shader = gl.createShader(type)
    gl.shaderSource(shader, source)
    gl.compileShader(shader)
    gl.attachShader(program, shader)
    gl.deleteShader(shader)
  }
  attach(
    gl.VERTEX_SHADER,
    `#version 300 es
    void main() {
      vec2 p = vec2(gl_VertexID == 1 ? 4. : 0., gl_VertexID == 2 ? 4. : 0.);
      gl_Position = vec4(p - 1., 0., 1.);
    }`,
  )
  attach(
    gl.FRAGMENT_SHADER,
    `#version 300 es
    precision highp float;
    out vec4 color;
    void main() {
      vec2 p = vec2(gl_FragCoord.x, 512. - gl_FragCoord.y);
      // Distance to the rectangular emitter in the tilted screen's local axes.
      vec2 d = p - vec2(236., 286.);
      vec2 q = abs(mat2(.89, -.46, .46, .89) * d) - vec2(47., 34.);
      float halo = length(max(q, 0.));
      vec2 keys = mat2(.84, -.54, .54, .84) * (p - vec2(174., 349.)) / vec2(104., 39.);
      float light = .56 * exp(-halo / 27.) + .47 * exp(-dot(keys, keys));
      color = vec4(vec3(.37, .78, 1.) * light, light);
    }`,
  )
  gl.linkProgram(program)
  if (gl.getProgramParameter(program, gl.LINK_STATUS)) {
    gl.useProgram(program)
    gl.drawArrays(gl.TRIANGLES, 0, 3)
  }
  gl.deleteProgram(program)
  return canvas
}
