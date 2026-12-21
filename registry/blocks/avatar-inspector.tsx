"use client";

import { useEffect, useRef, useState } from "react";

const views = ["Front", "Three-quarter", "Profile"] as const;
type View = { still: string; caption: string };
type Props = { name: string; views: [View, View, View] };

// A single fullscreen triangle. The fragment shader traces the shell, visor and ear pieces.
const vertex = `#version 300 es
void main() {
  vec2 p = vec2(gl_VertexID == 1 ? 3.0 : -1.0, gl_VertexID == 2 ? 3.0 : -1.0);
  gl_Position = vec4(p, 0., 1.);
}`;

const fragment = `#version 300 es
precision highp float;
uniform float angle;
out vec4 color;
float rounded(vec3 p, vec3 halfSize, float radius) {
  vec3 d = abs(p) - halfSize + radius;
  return length(max(d, 0.)) + min(max(d.x,max(d.y,d.z)), 0.) - radius;
}
vec2 scene(vec3 p) {
  p.xz *= mat2(cos(angle), -sin(angle), sin(angle), cos(angle));
  p.x = abs(p.x);
  vec2 hit = vec2(rounded(p, vec3(.83,.73,.66), .32), 0.);
  float visor = rounded(p-vec3(0,.035,.5), vec3(.72,.46,.22), .21);
  float eye = rounded(p-vec3(.265,.06,.71), vec3(.064,.154,.03), .028);
  float ear = length(vec2(length(p.yz)-.326, max(abs(p.x-.84)-.079,0.))) - .048;
  float disc = max(length(p.yz)-.33, abs(p.x-.84)-.068);
  if (visor < hit.x) hit = vec2(visor, 1.);
  if (eye < hit.x) hit = vec2(eye, 2.);
  if (ear < hit.x) hit = vec2(ear, 3.);
  if (disc < hit.x) hit = vec2(disc, 4.);
  return hit;
}
void main() {
  vec2 uv = (gl_FragCoord.xy-vec2(360.,270.))/228.;
  vec3 p = vec3(uv, 2.);
  p.yz *= mat2(.989,.148,-.148,.989);
  vec3 ray = normalize(vec3(0.,-.148,-.989));
  vec2 hit;
  for(int i=0; i<64; i++) {
    hit = scene(p);
    if(hit.x < .001 || p.z < -1.4) break;
    p += ray*hit.x;
  }
  if(hit.x >= .001) { color = vec4(0.); return; }
  vec2 e = vec2(.002,0.);
  vec3 n = normalize(vec3(scene(p+e.xyy).x-scene(p-e.xyy).x,
    scene(p+e.yxy).x-scene(p-e.yxy).x, scene(p+e.yyx).x-scene(p-e.yyx).x));
  vec3 light = normalize(vec3(-.5,.85,.63));
  vec3 base = hit.y == 0. ? vec3(.96,.97,1.) : hit.y == 1. ? vec3(.058,.09,.17) :
    hit.y == 3. ? vec3(1.,.305,.11) : vec3(.32,.4,.55);
  float shine = pow(max(0., dot(n, normalize(light-ray))), 42.);
  vec3 shaded = base * (.53 + .52*max(dot(light,n),0.)) + .32*shine;
  color = vec4(hit.y == 2. ? vec3(.52,1.,.91) : shaded, 1.);
}`;

function inspector(gl: WebGL2RenderingContext) {
  const program = gl.createProgram();
  if (!program) return null;
  for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]] as const) {
    const shader = gl.createShader(type);
    if (!shader) {
      gl.deleteProgram(program);
      return null;
    }
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    gl.deleteProgram(program);
    return null;
  }
  gl.useProgram(program);
  const angle = gl.getUniformLocation(program, "angle");
  return {
    draw(index: number) {
      gl.uniform1f(angle, [0, .72, Math.PI / 2][index]);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
    dispose() {
      gl.useProgram(null);
      gl.deleteProgram(program);
    },
  };
}

export function AvatarInspector({ name, views: frames }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const renderer = useRef<ReturnType<typeof inspector>>(null);
  const [index, setIndex] = useState(0);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const element = canvas.current!;
    const start = () => {
      const gl = element.getContext("webgl2", { preserveDrawingBuffer: true });
      renderer.current = gl && inspector(gl);
      setReady(!!renderer.current);
    };
    const lost = (event: Event) => {
      event.preventDefault();
      renderer.current = null;
      setReady(false);
    };
    element.addEventListener("webglcontextlost", lost);
    element.addEventListener("webglcontextrestored", start);
    start();
    return () => {
      element.removeEventListener("webglcontextlost", lost);
      element.removeEventListener("webglcontextrestored", start);
      renderer.current?.dispose();
    };
  }, []);
  useEffect(() => { if (ready) renderer.current?.draw(index); }, [ready, index]);

  return (
    <figure data-hero-artifact={name} className="bg-[var(--bg)] text-[color:var(--ink)]">
      <div className="relative aspect-[4/3] overflow-hidden rounded-[var(--radius)] bg-[var(--surface)]">
        <canvas ref={canvas} width={720} height={540} hidden={!ready} role="img"
          aria-label={name + ", " + views[index]} className="h-full w-full" />
        {!ready && <img src={frames[index].still} alt={name + ", " + views[index]} className="h-full w-full object-contain" />}
      </div>
      <figcaption className="mt-5 grid gap-3">
        <strong className="text-2xl">{name}</strong>
        <div role="group" aria-label="Inspect avatar" className="flex flex-wrap gap-2">
          {views.map((view, i) => <button type="button" key={view} aria-pressed={i === index}
            onClick={() => setIndex(i)}
            className="min-h-11 border-b-2 border-transparent px-3 text-sm aria-pressed:border-[var(--accent)] aria-pressed:font-bold">
            {view}
          </button>)}
        </div>
        <span aria-live="polite">{frames[index].caption}</span>
      </figcaption>
    </figure>
  );
}
