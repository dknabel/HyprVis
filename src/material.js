import * as THREE from 'three';

export const finishes = ['Iridescent', 'Chrome', 'Satin', 'Clay'];

export function surfaceMaterial() {
  return new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    uniforms: {
      tint: { value: new THREE.Color() },
      finish: { value: 0 },
      mode: { value: 0 },
      opacity: { value: 1 },
    },
    vertexShader: `
      attribute float occlusion;
      varying vec3 vNormal, vEye;
      varying vec2 vUv;
      varying float vAO;
      void main() {
        vec4 view = modelViewMatrix * vec4(position, 1.);
        vNormal = normalMatrix * normal;
        vEye = -view.xyz;
        vUv = uv;
        vAO = occlusion;
        gl_Position = projectionMatrix * view;
      }
    `,
    fragmentShader: `
      varying vec3 vNormal, vEye;
      varying vec2 vUv;
      varying float vAO;
      uniform vec3 tint;
      uniform float opacity;
      uniform int finish, mode;

      float band(float x, float width) {
        return exp(-x*x/(width*width));
      }

      vec3 hueShift(vec3 c, float angle) {
        vec3 axis = vec3(0.57735);
        return c*cos(angle) + cross(axis, c)*sin(angle) + axis*dot(axis, c)*(1.-cos(angle));
      }

      void main() {
        vec3 n = normalize(vNormal);
        vec3 eye = normalize(vEye);
        if (dot(n, eye) < 0.) n = -n;
        float facing = max(0., dot(n, eye));
        float edge = pow(1.-facing, 2.);
        vec3 r = reflect(-eye, n);
        float light = dot(n, normalize(vec3(-0.45,0.76,0.55)));
        float soft = 0.5 + 0.5*light;
        float key = dot(r, normalize(vec3(-0.45,0.72,0.53)));
        float spec = smoothstep(0.62,1.,key);
        float ribbon = r.y + 0.28*r.x + 0.15*r.z;
        float strip = band(ribbon - 0.6, 0.17) * smoothstep(-0.6,0.8,r.z);
        float rim = band(r.x - 0.85,0.12) * smoothstep(-0.8,0.4,r.y);
        float bounce = band(ribbon + 0.85, 0.22);
        vec3 col;
        if (finish == 0) {
          float phase = 0.12 + 0.55*r.x - 0.26*r.y + 0.4*sin(12.566*vUv.x);
          vec3 film = clamp(hueShift(tint,phase),0.,1.);
          col = film*(0.23 + 0.76*soft) + vec3(0.045,0.024,0.08);
          col *= 0.62 + 0.38*smoothstep(-0.5,0.2,ribbon);
          col = mix(col,vec3(1.,0.76,0.64),bounce*(0.58+0.27*r.x));
          col += vec3(0.31,0.15,0.13)*band(ribbon+0.83,0.055);
          col = mix(col,vec3(1.0,0.78,0.86),0.78*rim);
          col = mix(col,vec3(0.71,0.96,1.),0.74*band(r.x+0.92,0.12));
          col += vec3(0.55,0.62,0.98)*spec*0.65;
          col = mix(col,vec3(1.,0.97,1.),0.83*strip);
          col += 0.25*band(ribbon-0.6,0.045)*spec;
          col += edge*vec3(0.8,0.82,1.);
          // Fine parallel striations follow the surface parameterization.
          float grain = vUv.y * 92.;
          float amount = 1.-smoothstep(0.22,0.55,fwidth(grain));
          col += amount * (0.078+strip*0.05) * sin(6.283185*grain);
        } else if (finish == 1) {
          float env = 0.08 + 0.82*smoothstep(-0.18,0.08,ribbon)
             + 0.64*bounce + 0.45*rim - 0.62*band(ribbon-0.3,0.08);
          col = mix(vec3(1.),tint,0.53)*env + strip*0.58 + edge*0.65 + 0.22*spec;
        } else if (finish == 2) {
          col = tint*(0.25+0.75*soft)+0.4*spec+0.12*strip+0.16*bounce+edge*0.55;
        } else {
          col = tint*(0.25+0.76*soft)+0.09*spec+0.12*edge;
        }
        col *= 1.-0.88*vAO;
        if (mode != 0) {
          vec2 grid = vUv * vec2(72.,28.);
          vec2 dist = abs(fract(grid-0.5)-0.5) / max(fwidth(grid),vec2(0.0001));
          float line = 1.-smoothstep(0.25,1.25,min(dist.x,dist.y));
          if (mode == 1) {
            if (line < 0.05) discard;
            gl_FragColor = vec4(tint*(0.55+0.45*soft),opacity*line);
            return;
          }
          col = mix(col,vec3(0.04),0.54*line);
        }
        gl_FragColor = vec4(col,opacity);
      }
    `,
  });
}

export function applyMaterial(material, { color, finish, viewMode, opacity }) {
  const uniforms = material.uniforms;
  uniforms.tint.value.set(color).convertLinearToSRGB();
  uniforms.finish.value = finishes.indexOf(finish);
  uniforms.mode.value = ['solid', 'wire', 'overlay'].indexOf(viewMode);
  uniforms.opacity.value = opacity;
  material.transparent = opacity < 1 || viewMode === 'wire';
  material.depthWrite = !material.transparent;
}
