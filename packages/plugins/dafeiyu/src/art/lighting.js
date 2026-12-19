// The journal also runs on file:// and offline. Keep the shader in the browser bundle.
const vertex = `#version 300 es
out vec2 uv;
void main() {
  vec2 p = vec2(gl_VertexID == 1 ? 2. : 0., gl_VertexID == 2 ? 2. : 0.);
  uv = vec2(p.x, 1. - p.y);
  gl_Position = vec4(p * 2. - 1., 0., 1.);
}`

const fragment = `#version 300 es
precision highp float;
in vec2 uv;
out vec4 color;
uniform sampler2D ground;
uniform sampler2D actors;
uniform sampler2D painting;
uniform vec4 crop;
uniform vec2 size;
uniform vec3 hunter;
uniform vec3 beast;
uniform vec3 horn;
uniform float scale;
uniform int scene;

float luma(vec3 v) { return dot(v, vec3(.27, .62, .11)); }
float glow(vec2 v) { return exp2(-dot(v,v)); }
float grain(vec2 p) {
  return fract(52.982 * fract(dot(p,vec2(.06711,.005837))));
}

// Short-range ambient occlusion. Sample just above the receiving stone in
// stage units so even a single claw can occlude light at its actual tip.
float contact(vec2 p, vec2 foot, float radius) {
  vec2 d = p - foot;
  if (abs(d.x) > radius || abs(d.y) > 12.) return 0.;
  vec2 u = scale / size;
  float near = texture(actors, uv - vec2(0.,1.3)*u).a * .4;
  near += (texture(actors, uv - vec2(1.6,2.)*u).a + texture(actors, uv - vec2(-1.6,2.)*u).a) * .2;
  near += (texture(actors, uv - vec2(4.,4.)*u).a + texture(actors, uv - vec2(-4.,4.)*u).a) * .1;
  return near * (1. - smoothstep(2.,12.,abs(d.y)));
}

// Project the silhouette about its own foot line. Break up the reflection on wet stones.
vec3 floorLight(vec3 base, vec2 foot, float radius, vec2 p) {
  vec2 d = p - foot;
  if (d.y < -3. || d.y > 85. || abs(d.x) > radius + 55.) return base;
  float ripple = grain(vec2(floor(p.x*.13),floor(p.y))) - .5;
  vec2 reflected = (foot + vec2(d.x + ripple*d.y*.21,-d.y*1.52)) * scale/size;
  vec4 mirror = texture(actors, reflected);
  vec2 shadowUV = (foot + vec2(d.x + d.y*.86, -d.y*3.3)) * scale/size;
  vec2 penumbra = vec2(1.,1.9) * (1.5 + max(0., d.y)*.27) * scale / size;
  float shadow = (texture(actors, shadowUV + penumbra).a + texture(actors, shadowUV - penumbra).a +
    texture(actors, shadowUV + vec2(penumbra.x,-penumbra.y)).a +
    texture(actors, shadowUV + vec2(-penumbra.x,penumbra.y)).a)*.25;
  float fade = glow(d / vec2(radius,36.));
  if (scene == 0) base = mix(base,mirror.rgb,fade * (.19 + .21*ripple) * mirror.a);
  return base * (1. - shadow * fade * .31 * smoothstep(-3.,2.,d.y));
}

void main() {
  vec2 p = uv * size / scale;
  vec2 texel = 1. / size;
  vec2 map = crop.xy + uv * crop.zw;
  vec3 floorColor = texture(painting, map).rgb;
  vec4 markings = texture(ground,uv);
  vec4 art = texture(actors, uv);
  vec3 sky = scene == 1 ? vec3(1.,.81,.50) : vec3(.47,.86,1.);
  vec3 shade = scene == 1 ? vec3(.11,.095,.14) : vec3(.045,.087,.145);
  float light = 0.;
  if (scene == 0) {
    // Lanterns and pools on the wet pavement stay attached to the painting when it crops.
    light = glow((map-vec2(.315,.71))*vec2(22.,12.)) + glow((map-vec2(.918,.71))*vec2(22.,12.))
          + glow((map-vec2(.43,.63))*vec2(14.,8.))*.52 + glow((map-vec2(.68,.57))*vec2(25.,15.))*.7
          + glow((map-vec2(.81,.57))*vec2(25.,15.))*.7;
    float lamp = smoothstep(.23,.67,floorColor.r - floorColor.b);
    float value = luma(floorColor);
    vec3 night = mix(floorColor, vec3(value), .65 + .35*lamp) * vec3(.64,.94,1.21);
    float wash = glow((map-vec2(.5,.818))*vec2(2.5,11.));
    floorColor = night + lamp * vec3(.05,.16,.18) + vec3(.026,.049,.058)
       + vec3(.012,.065,.122) * wash * (.45 + value*3.);
  } else if (scene == 1) {
    light = glow((map-vec2(.59,.67))*vec2(5.,2.8))*.7;
    floorColor = mix(floorColor,shade,.10);
  }
  floorColor = floorLight(floorColor,hunter.xy,42.,p);
  floorColor = floorLight(floorColor,beast.xy,94.,p);
  floorColor = mix(floorColor, markings.rgb, markings.a);
  // Light the upward facing contour, keeping the lower half in the ground's bounce light.
  vec3 body = art.rgb;
  if (art.a > .001) {
    float rim = 1. - texture(actors, uv - texel * vec2(1.,2.)).a;
    float soft = 1. - texture(actors, uv - texel * vec2(3.,7.)).a;
    vec3 tint = scene == 0 ? vec3(.62,.77,.93) : scene == 1 ? vec3(.91,.81,.69) : vec3(.85,.87,.98);
    body = mix(body,vec3(luma(body)),.24) * tint;
    // The charged horn emits warm light even in the blue night wash.
    vec2 d = (p - horn.xy) / max(1.,horn.z);
    float gold = smoothstep(.06,.38,art.r-art.b) * smoothstep(.32,.81,art.g);
    float ember = min(1.,horn.z) * glow(d / vec2(27.,34.));
    body += vec3(.53,.18,.015) * gold * ember + vec3(.13,.06,.0)*ember;
    body += shade*.28 + sky*(rim*.24 + soft*.075);
    body = mix(body, floorColor, .04);
  }
  vec3 col = mix(floorColor,body,art.a);
  col += vec3(.15,.072,.008)*min(1.,horn.z)*glow((p-horn.xy)/(vec2(16.,25.)*max(1.,horn.z)));
  col += sky * light * (.103 + col*.10);
  float occlusion = max(contact(p,hunter.xy,48.),contact(p,beast.xy,210.));
  col *= 1. - occlusion * mix(.65,.15,art.a);
  float hit = pow(clamp(beast.z/.18,0.,1.),2.);
  float hurt = pow(clamp(hunter.z/.32,0.,1.),3.);
  col += vec3(.14,.43,.64) * hit * glow((p-beast.xy+vec2(0.,24.))/vec2(67.,38.));
  col += vec3(.60,.23,.08) * hurt * glow((p-hunter.xy+vec2(0.,28.))/vec2(46.,44.));
  vec2 pos = (uv-.5)*vec2(1.32,1.);
  col *= 1. - .29*smoothstep(.22,.85,length(pos));
  col += (grain(gl_FragCoord.xy)-.5) * .017;
  color = vec4(col,1.);
}`

// Reuse the context across hunts, even when the journal switches monsters.
const lights = new WeakMap()

export function lighting(canvas) {
  if (lights.has(canvas)) return lights.get(canvas)
  const output = document.createElement("canvas")
  const gl = output.getContext("webgl2", { alpha: false, antialias: false, depth: false })
  if (!gl) {
    lights.set(canvas, null)
    return
  }
  const program = gl.createProgram()
  for (const [type, source] of [
    [gl.VERTEX_SHADER, vertex],
    [gl.FRAGMENT_SHADER, fragment],
  ]) {
    const shader = gl.createShader(type)
    gl.shaderSource(shader, source)
    gl.compileShader(shader)
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) console.warn(gl.getShaderInfoLog(shader))
    gl.attachShader(program, shader)
    gl.deleteShader(shader)
  }
  gl.linkProgram(program)
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    console.warn(gl.getProgramInfoLog(program))
    lights.set(canvas, null)
    return
  }
  gl.useProgram(program)
  const uniform = (name) => gl.getUniformLocation(program, name)
  const hunter = uniform("hunter")
  const beast = uniform("beast")
  const horn = uniform("horn")
  const scale = uniform("scale")
  const scene = uniform("scene")
  const size = uniform("size")
  const crop = uniform("crop")
  for (const [i, name] of ["ground", "actors", "painting"].entries()) {
    gl.uniform1i(uniform(name), i)
    gl.activeTexture(gl.TEXTURE0 + i)
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture())
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
  }
  const ground = document.createElement("canvas").getContext("2d")
  const actors = document.createElement("canvas").getContext("2d")
  let painting
  const pass = {
    ground,
    actors,
    begin(image) {
      if (painting !== image) {
        painting = image
        gl.activeTexture(gl.TEXTURE2)
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image)
        gl.generateMipmap(gl.TEXTURE_2D)
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR)
      }
      if (output.width !== canvas.width || output.height !== canvas.height) {
        for (const surface of [output, ground.canvas, actors.canvas]) {
          surface.width = canvas.width
          surface.height = canvas.height
        }
        gl.viewport(0, 0, output.width, output.height)
        gl.uniform2f(size, output.width, output.height)
      }
      for (const ctx of [ground, actors]) {
        ctx.resetTransform()
        ctx.clearRect(0, 0, output.width, output.height)
      }
    },
    render(field, fish, boss, focus, crest) {
      const matrix = ground.getTransform()
      const ratio = canvas.width / canvas.height / (painting.naturalWidth / painting.naturalHeight)
      const width = Math.min(1, ratio)
      const height = Math.min(1, 1 / ratio)
      gl.uniform4f(crop, (1 - width) * focus, 1 - height, width, height)
      const z = matrix.a
      gl.uniform1f(scale, z)
      gl.uniform1i(scene, field === "thunderhorn" ? 0 : field === "cloudwing" ? 2 : 1)
      if (crest) gl.uniform3f(horn, boss.x + matrix.e / z + crest.x, boss.y + matrix.f / z + crest.y, crest.scale)
      else gl.uniform3f(horn, 0, 0, 0)
      for (const [location, actor] of [
        [hunter, fish],
        [beast, boss],
      ]) {
        gl.uniform3f(location, actor.x + matrix.e / z, actor.y + matrix.f / z, actor.hp ? (actor.flash ?? 0) : 0)
      }
      for (const [i, c] of [ground, actors].entries()) {
        gl.activeTexture(gl.TEXTURE0 + i)
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c.canvas)
      }
      gl.drawArrays(gl.TRIANGLES, 0, 3)
      const ctx = canvas.getContext("2d")
      ctx.resetTransform()
      ctx.drawImage(output, 0, 0)
    },
  }
  output.addEventListener("webglcontextrestored", () => lights.delete(canvas))
  lights.set(canvas, pass)
  return pass
}
