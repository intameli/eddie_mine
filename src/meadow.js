import * as T from 'three'
import { canvas } from './art.js'

// Two instanced wings per butterfly. Their paths stay anchored to the meadow
// as the camera moves, with a slow drift and short bursts of quicker flapping.
function makeWings(scene) {
  const c = canvas(8)
  const g = c.getContext('2d')
  for (const [y, row] of [
    '....###.',
    '..##oo##',
    '.#ooooo#',
    '#oooo##.',
    '#ooo#...',
    '#oooo#..',
    '.#oo#...',
    '..##....',
  ].entries()) {
    for (const [x, v] of [...row].entries()) {
      if (v === '.') continue
      g.fillStyle = v === '#' ? '#542f40' : '#ffffff'
      g.fillRect(x, y, 1, 1)
    }
  }
  const tex = new T.CanvasTexture(c)
  tex.colorSpace = T.SRGBColorSpace
  tex.magFilter = tex.minFilter = T.NearestFilter
  const wing = new T.PlaneGeometry(0.19, 0.24)
  wing.translate(0.095, 0, 0)
  wing.rotateX(-Math.PI / 2)
  const batch = new T.InstancedMesh(
    wing,
    new T.MeshBasicMaterial({
      map: tex,
      side: T.DoubleSide,
      alphaTest: 0.5,
    }),
    32,
  )
  batch.frustumCulled = false
  for (let j = 0; j < batch.count; j++) {
    batch.setColorAt(j, new T.Color([0xffb12b, 0xfff6bb, 0x67e7ff, 0xff8462][(j >> 1) % 4]))
  }
  scene.add(batch)
  return batch
}

// One draw for floating pollen, fireflies, and the glow around lanterns.
function makeLights(scene) {
  const geo = new T.BufferGeometry()
  for (const a of ['position', 'tint', 'size']) {
    geo.setAttribute(
      a,
      new T.BufferAttribute(new Float32Array(256 * 3), 3).setUsage(T.DynamicDrawUsage),
    )
  }
  const lights = new T.Points(
    geo,
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      uniforms: { screenHeight: { value: 1 } },
      vertexShader: `
      attribute vec3 tint, size;
      uniform float screenHeight;
      varying vec3 vTint;
      varying float core;
      void main(){
        vec4 view=modelViewMatrix*vec4(position,1.);
        // Bring the halo just forward of the lantern's front face.
        view.xyz*=max(.1,1.-size.z/max(.1,length(view.xyz)));
        gl_Position=projectionMatrix*view;
        gl_PointSize=clamp(size.x*screenHeight*projectionMatrix[1][1]/max(.1,-view.z),1.,240.);
        vTint=tint;
        core=size.y;
      }`,
      fragmentShader: `
      varying vec3 vTint;
      varying float core;
      void main() {
        float r=length(gl_PointCoord-.5)*2.;
        float glow=pow(max(0.,1.-r),3.);
        float bright=1.-smoothstep(.0,core,r);
        gl_FragColor=vec4(vTint,glow+bright*.6);
        #include <colorspace_fragment>
      }`,
    }),
  )
  lights.frustumCulled = false
  scene.add(lights)
  return lights
}

export function meadow(scene) {
  const wings = makeWings(scene),
    lights = makeLights(scene)
  const { position, tint, size } = lights.geometry.attributes
  const pose = new T.Object3D()
  return (land, cam, t, day, storm, under, height) => {
    let count = 0,
      wing = 0
    const { x, y, z } = cam.position
    const cx = Math.floor(x / 16),
      cz = Math.floor(z / 16)
    for (let a = cx - 3; a <= cx + 3; a++) {
      for (let b = cz - 3; b <= cz + 3; b++) {
        const chunk = land.data.get(a + ',' + b)
        if (!chunk) continue
        for (const [i, h, j] of chunk.lights) {
          const distance = Math.hypot(i + 0.5 - x, h + 0.5 - y, j + 0.5 - z)
          if (count >= 192 || distance > 50 || distance < 1) continue
          const blue = land.get(i, h, j) === 34
          const gain =
            (1 - day * 0.76) *
            Math.min(1, (50 - distance) / 13) *
            (0.93 + 0.07 * Math.sin(t * 4 + i))
          position.setXYZ(count, i + 0.5, h + 0.5, j + 0.5)
          const strength = Math.min(1, (distance - 1) * 0.55)
          tint.setXYZ(
            count,
            (blue ? 0.12 : 1) * strength,
            (blue ? 0.9 : 0.37) * strength,
            (blue ? 1 : 0.065) * strength,
          )
          size.setXYZ(count++, 2.5 * gain + 0.71, 0.1, 0.87)
        }
      }
    }
    if (!under && storm < 0.8) {
      const gx = Math.floor(x / 4),
        gz = Math.floor(z / 4)
      for (let a = gx - 4; a <= gx + 4; a++) {
        for (let b = gz - 4; b <= gz + 4; b++) {
          const r = land.rand(a, b, 500),
            phase = 2 * Math.PI * r
          const i = Math.floor(4 * a + 4 * r),
            j = Math.floor(4 * b + 4 * land.rand(a, b, 501))
          const chunk = land.data.get((i >> 4) + ',' + (j >> 4))
          if (!chunk) continue
          const h = chunk.top[(i & 15) + 16 * (j & 15)]
          if (chunk.blocks[(i & 15) + 16 * (j & 15) + 256 * h] !== 1) continue
          const u = t * 0.7 + phase * 3
          const px = i + 0.5 + Math.cos(u) * 0.8,
            py = h + 2.1 + 0.49 * Math.sin(u * 1.56),
            pz = j + 0.5 + Math.sin(u) * 0.86
          const d = Math.hypot(px - x, py - y, pz - z)
          if (d > 16 || d < 1.8) continue
          const fade = Math.min(1, (16 - d) / 4, (d - 1.8) * 0.9) * (1 - storm)
          if (day > 0.55 && r < 0.19 && wing < 32) {
            const scale = fade * Math.min(1, (day - 0.55) * 5, d * 0.22)
            pose.position.set(px, py + 0.09 * Math.sin(t * 5), pz)
            pose.scale.setScalar(scale)
            const angle = 0.68 + 0.62 * Math.sin(t * 19 + phase + Math.sin(u) * 3)
            for (let side = 0; side < 2; side++) {
              pose.rotation.set(0.12, -u + side * Math.PI, angle, 'YXZ')
              pose.scale.z = scale * (side ? -1 : 1)
              pose.updateMatrix()
              wings.setMatrixAt(wing++, pose.matrix)
            }
          } else if (count < 256) {
            const pulse = (0.61 + 0.39 * Math.sin(phase * 5 + t * 2.3)) * fade
            position.setXYZ(count, px, py + 0.8 * r, pz)
            tint.setXYZ(count, 1, 0.87, 0.29)
            size.setXYZ(count++, (0.32 - 0.25 * day) * Math.min(1, d * 0.18) * pulse, 0.2, 0)
          }
        }
      }
    }
    wings.count = wing
    wings.instanceMatrix.needsUpdate = true
    lights.material.uniforms.screenHeight.value = height
    lights.geometry.setDrawRange(0, count)
    position.needsUpdate = tint.needsUpdate = size.needsUpdate = true
  }
}
