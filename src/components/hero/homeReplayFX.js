import { boatHits } from "./homeReplayNaval.js";
import { bowSpray } from "./homeReplayDetail.js";
export function createBattleFX({
  T,
  scene,
  win,
  maps,
  fleet,
  tanks,
  height,
  beach,
  hits,
  smooth,
  ship,
  tankTrack,
}) {
  const canvas = win.document.createElement("canvas");
  canvas.width = canvas.height = 128;
  const ctx = canvas.getContext("2d");
  for (let j = 0; j < 90; j++) {
    const a = j * 2.4,
      r = 41 * Math.sqrt(j / 90),
      x = 64 + Math.cos(a) * r,
      y = 64 + Math.sin(a) * r;
    const grad = ctx.createRadialGradient(x, y, 0, x, y, 20);
    grad.addColorStop(0, "rgba(255,255,255,.46)");
    grad.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = grad;
    ctx.fillRect(x - 20, y - 20, 40, 40);
  }
  const tex = new T.CanvasTexture(canvas);
  maps.push(tex);
  const pool = [];
  let count = 0;
  function puff(x, y, z, w, h, color, opacity, hot = false) {
    if (opacity <= 0.005 || count >= 390) return;
    let obj = pool[count++];
    if (!obj) {
      obj = new T.Sprite(
        new T.SpriteMaterial({
          map: tex,
          transparent: true,
          depthWrite: false,
        }),
      );
      pool.push(obj);
      scene.add(obj);
    }
    obj.renderOrder = hot ? 35 : 32;
    obj.material.depthTest = !hot;
    obj.visible = true;
    obj.position.set(x, y, z);
    obj.scale.set(w, h, 1);
    obj.material.rotation = count * 1.73;
    obj.material.blending = hot ? T.AdditiveBlending : T.NormalBlending;
    obj.material.opacity = opacity;
    obj.material.color.set(color);
  }
  // Animated billboards use one turbulent heat field per hull, with a rising smoke cap.
  const flames = [];
  let used = 0;
  function ignite(p, age, scale, seed, clock = age) {
    if (age < 0 || age > 3.3) return;
    let m = flames[used++];
    if (!m) {
      const mat = new T.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        depthTest: false,
        uniforms: {
          clock: { value: 0 },
          age: { value: 0 },
          seed: { value: 0 },
        },
        vertexShader: `varying vec2 st;
 void main(){st=uv;vec4 eye=modelViewMatrix*vec4(0.,0.,0.,1.);
 eye.xy+=vec2(position.x,position.y+.5)*vec2(length(modelMatrix[0].xyz),length(modelMatrix[1].xyz));
 gl_Position=projectionMatrix*eye;}`,
        fragmentShader: `uniform float age,seed,clock;varying vec2 st;
 float h(vec2 p){vec3 q=fract(p.xyx*vec3(.1031,.103,.0973));q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
 float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}
 float turbulence(vec2 p){float v=0.,a=.53;for(int i=0;i<5;i++){v+=a*n(p);p=mat2(1.6,1.3,-1.3,1.6)*p+3.7;a*=.49;}return v;}
 void main(){
 vec2 p=vec2(st.x-.5,st.y);
 float burst=smoothstep(0.,.29,age)*(1.-smoothstep(.32,1.3,age));
 p.x+=p.y*(.13+.085*sin(clock*4.+seed+p.y*5.));
 vec2 q=p*vec2(6.,5.)+vec2(seed,-clock*2.6);
 float f=turbulence(q+1.45*turbulence(q*.83+clock));
 float body=length(vec2(p.x*1.28,p.y-.16-.16*burst));
 float curls=turbulence(q*1.85+vec2(f*2.,-clock*.76));
 float heat=.23+.16*burst-body+(f-.5)*.46+(curls-.5)*.22-.08*age;
 float alpha=(.48+.33*smoothstep(.015,.29,heat))*smoothstep(-.07,.095,heat)*smoothstep(0.,.08,st.y)*(1.-smoothstep(2.,3.3,age));
 vec3 col=mix(vec3(.19,.046,.015),vec3(.95,.31,.048),smoothstep(-.04,.08,heat));
 col=mix(col,vec3(1.,.63,.18),smoothstep(.055,.21,heat));
 col=mix(col,vec3(1.,.87,.54),smoothstep(.17,.34,heat));
 gl_FragColor=vec4(col,alpha*smoothstep(0.,.09,min(st.x,1.-st.x)));
 }`,
      });
      m = new T.Mesh(new T.PlaneGeometry(), mat);
      m.frustumCulled = false;
      m.renderOrder = 36;
      scene.add(m);
      flames.push(m);
    }
    m.visible = true;
    m.position.set(p.x - age * 1.1, p.y - 1, p.z);
    const w = scale * (7.5 + 14 * smooth(age / 0.24));
    m.scale.set(w, (w * (1 + age * 0.43) * scene.scale.x) / scene.scale.y, 1);
    m.material.uniforms.clock.value = clock;
    m.material.uniforms.age.value = age;
    m.material.uniforms.seed.value = seed * 7.38;
  }
  const droplets = bowSpray(T, scene);
  const wake = new T.Group();
  scene.add(wake);
  const foam = new T.InstancedMesh(
    new T.PlaneGeometry(1, 1),
    new T.MeshBasicMaterial({
      color: 0xc4edf0,
      transparent: true,
      map: tex,
      opacity: 0.083,
      depthWrite: false,
      side: T.DoubleSide,
    }),
    220 * (fleet.length + 1),
  );
  foam.frustumCulled = false;
  wake.add(foam);
  const dummy = new T.Object3D();
  const gun = tanks.map((g) =>
    g.children
      .filter(
        (o) => o.geometry?.type === "CylinderGeometry" && o.position.z < -8,
      )
      .map((o) => [o, o.position.z]),
  );
  const flameLight = new T.PointLight(0xff7723, 0, 46);
  scene.add(flameLight);
  const rounds = tanks.map(() => {
    const shell = new T.Mesh(
      new T.CylinderGeometry(0.24, 0.12, 1, 6),
      new T.MeshBasicMaterial({ color: 0xffdf81 }),
    );
    scene.add(shell);
    return shell;
  });
  const flareLight = new T.PointLight(0xffd693, 0, 160);
  scene.add(flareLight);
  const sparkGeo = new T.BufferGeometry(),
    capacity = 1800;
  const xyz = new T.BufferAttribute(new Float32Array(capacity * 3), 3).setUsage(
    T.DynamicDrawUsage,
  );
  const rgb = new T.BufferAttribute(new Float32Array(capacity * 3), 3).setUsage(
    T.DynamicDrawUsage,
  );
  sparkGeo.setAttribute("position", xyz);
  sparkGeo.setAttribute("color", rgb);
  const embers = new T.LineSegments(
    sparkGeo,
    new T.LineBasicMaterial({
      vertexColors: true,
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
    }),
  );
  embers.frustumCulled = false;
  embers.renderOrder = 12;
  scene.add(embers);
  let cursor = 0;
  function sparks(p, age, power = 1) {
    if (age < 0 || age > 0.46) return;
    for (let j = 0; j < 24 && cursor < capacity - 1; j++) {
      const seed = Math.sin(j * 693.43 + p.x * 0.11 + p.z * 0.03) * 851.73;
      const f = seed - Math.floor(seed),
        life = 0.17 + f * 0.29;
      if (age >= life) continue;
      const phi = j * 2.39996 + f,
        velocity = (11 + f * 22) * power,
        brightness = 1 - age / life;
      for (let k = 0; k < 2; k++) {
        const t = Math.max(0, age + 0.012 - k * 0.055);
        xyz.setXYZ(
          cursor,
          p.x + Math.cos(phi) * t * velocity - 4 * t * t,
          p.y + velocity * (0.22 + (j % 6) * 0.15) * t - 38 * t * t,
          p.z + Math.sin(phi) * t * velocity,
        );
        const b = brightness * (k ? 0.25 : 1.65);
        rgb.setXYZ(cursor++, b, b * (0.33 + f * 0.51), b * 0.09);
      }
    }
  }
  function flush() {
    sparkGeo.setDrawRange(0, cursor);
    xyz.needsUpdate = rgb.needsUpdate = true;
  }
  function illuminate(s, t) {
    flareLight.intensity = 0;
    if (s < 63 || s >= 70) return;
    for (let j = 0; j < 3; j++) {
      const age = s - 63 - j * 0.72;
      if (age < 0) continue;
      const x = 152 + j * 34 - age * 2,
        z = 36 + j * 4,
        y = 54 - age * 5;
      const f =
        (0.81 + 0.15 * Math.sin(t * 24 + j) + 0.09 * Math.sin(t * 35)) *
        smooth(age / 0.24) *
        smooth((70 - s) / 0.38);
      if (j === 2 || age < 0.72) {
        flareLight.position.set(x, y, z);
        flareLight.intensity = 4800 * f;
      }
      puff(x, y, z, 36, 39, 0xffac42, 0.32 * f, true);
      for (let k = 0; k < 9; k++) {
        const q = (t * 1.33 + k / 9) % 1;
        puff(
          x + q * Math.sin(14 * t + k) * 1.5,
          y + q * 9,
          z,
          3.8 * (1 - q),
          6 * (1 - q),
          q < 0.5 ? 0xfff8d7 : 0xff7020,
          f * (1 - q),
          true,
        );
        puff(
          x - q * 7,
          y + q * 17,
          z,
          3 + q * 8,
          6 + q * 8,
          0xc9b296,
          0.32 * f * (1 - q),
        );
        puff(
          x + Math.cos(k * 3) * q * 4,
          y - q * 11,
          z,
          1,
          1.7,
          0xffba4b,
          f * (1 - q),
          true,
        );
      }
    }
  }
  function fireRound(g, i, s, cinematic, cannon) {
    const shell = rounds[i];
    shell.visible = false;
    const coast = s >= 10 && s < 30;
    const elapsed = s - (coast ? 10 : 46) - i * 0.65;
    const cycle = coast ? 1.85 : 2.6,
      volley = Math.floor(elapsed / cycle),
      age = elapsed - cycle * volley;
    const fire = elapsed >= 0 && (coast || (s >= 46 && s < 63));
    const direct = i === 0 && volley === 0;
    const target = fleet[13].o.position.clone();
    if (!direct) {
      target.x += (i ? -1 : 1) * (29 + (volley % 3) * 5);
      target.z -= 24 + (volley % 4) * 6;
    }
    const heading = coast
      ? Math.atan2(g.position.x - target.x, g.position.z - target.z)
      : g.rotation.y;
    if (coast) g.rotation.y = heading;
    for (const [obj, z] of gun[i])
      obj.position.z = z + (fire ? 2 * (1 - smooth(age / 0.36)) : 0);
    if (!fire) return;
    const id = (coast ? 0 : 100) + volley * 2 + i;
    if (age < 0.26 && lastFire !== id) {
      cannon();
      lastFire = id;
    }
    const a = g.position
      .clone()
      .add(new T.Vector3(-Math.sin(heading) * 10, 7, -Math.cos(heading) * 10));
    const b = target.clone();
    b.y = 3;
    if (coast && age < 0.68) {
      const u = age / 0.68;
      const path = (q) =>
        a
          .clone()
          .lerp(b, q)
          .add(
            new T.Vector3(
              0,
              Math.sin(q * Math.PI) * Math.min(14, a.distanceTo(b) * 0.13),
              0,
            ),
          );
      const from = path(Math.max(0, u - 0.11)),
        to = path(Math.min(1, u + 0.035)),
        dir = to.clone().sub(from);
      shell.visible = true;
      shell.scale.setScalar(cinematic ? 1 : 1.3);
      shell.scale.y = dir.length();
      shell.quaternion.setFromUnitVectors(
        new T.Vector3(0, 1, 0),
        dir.normalize(),
      );
      shell.position.lerpVectors(from, to, 0.5);
      puff(to.x, to.y, to.z, 5, 5, 0xffc55c, 0.93, true);
    }
    if (coast && age >= 0.68 && age < 1.35) {
      const h = age - 0.68;
      if (direct) ignite(b, h, 0.46, i);
      else puff(b.x, 1 + h * 7, b.z, 5 + h * 10, 7 + h * 15, 0xb2cccf, 0.8 - h);
      puff(
        b.x - 3 * h,
        b.y + 7 * h,
        b.z,
        6 + 14 * h,
        9 + 11 * h,
        0x59483d,
        0.74 - h,
      );
    }
    if (age > 0.95) return;
    // A short, tapering flash along the bore, then smoke.
    if (age < 0.19) {
      const power = (1 - age / 0.19) ** 1.6;
      for (let n = 0; n < 6; n++) {
        const u = n / 5,
          d = u * (5 + age * 24),
          r = (3.1 - 1.9 * u) * (0.65 + 0.35 * power);
        puff(
          a.x - Math.sin(heading) * d,
          a.y + 0.22 * u,
          a.z - Math.cos(heading) * d,
          r * 1.45,
          r,
          n < 2 ? 0xffedac : 0xff7d20,
          power * (0.94 - 0.58 * u),
          true,
        );
      }
    }
    puff(
      a.x - age * 6,
      a.y + age * 6,
      a.z,
      6 + age * 12,
      6 + age * 10,
      0xb6a187,
      0.68 * (1 - age),
    );
    puff(
      g.position.x,
      g.position.y + 1,
      g.position.z,
      18,
      5,
      0xb58a61,
      0.5 * (1 - age),
    );
  }
  let lastFire = -1;
  function frame(s, cinematic, cannon) {
    for (const m of flames) m.visible = false;
    used = 0;
    cursor = 0;
    count = 0;
    foam.count = 0;
    droplets.reset();
    flameLight.intensity = 0;
    const t = win.performance.now() * 0.001;
    const waves =
      win.document.querySelector("[data-env=oceanMotion]").checked &&
      win.document.querySelector("#surface").value === "live";
    function trail(o, k, speed, wide) {
      const { x, z } = o.position,
        a = o.rotation.y,
        c = Math.cos(a),
        b = Math.sin(a);
      for (let j = 0; j < 110; j++)
        for (let side of [-1, 1]) {
          const noise = Math.sin(j * 456.7 + side * 48);
          const f = (j / 110 + t * 0.45 + Math.sin(j * 14.31) * 0.036 + 1) % 1,
            d = (wide * 0.12 + f * 36 * speed) * k;
          const l =
            k *
            (side * (wide * 0.28 + f * 1.6) +
              noise * (0.88 + 4.7 * f) +
              0.6 * Math.sin(f * 18 + t * 2));
          const X = x - b * d + c * l,
            Z = z - c * d - b * l,
            Y = Z * scene.scale.z;
          const swell =
            0.39 * Math.sin(0.34 * X - 0.29 * Y + t * 1.53) +
            0.21 * Math.sin(0.16 * X - 0.64 * Y + t * 1.94) +
            0.085 * Math.sin(0.96 * X - 0.3 * Y + t * 2.8);
          dummy.position.set(
            X,
            o.userData.waterY +
              (cinematic ? (-0.42 + 0.69 * swell) / scene.scale.y : 0.16),
            Z,
          );
          dummy.rotation.set(-Math.PI / 2, a + noise * 0.42, 0, "YXZ");
          dummy.scale.set(
            k * (1 - f) * (1.65 + 0.78 * noise),
            k * (1 - f) * (3.65 + noise),
            1,
          );
          dummy.updateMatrix();
          foam.setMatrixAt(foam.count++, dummy.matrix);
        }
    }
    fleet.forEach(({ o }, i) => {
      if (!o.visible) return;
      const { x, z } = o.position,
        k = o.scale.x,
        underway =
          s < 53
            ? s > 4.2 + (i % 5) * 0.18 && s < 14.8 + (i % 5) * 0.18
            : s >= 63 && s < 67.25 + i * 0.25;
      const roll = waves && underway ? 1 : 0;
      const a = 0.34 * x - 0.29 * z * scene.scale.z + t * 1.53;
      o.position.y -= cinematic ? 1.52 * (1 - smooth((s - 14) / 2)) : 0;
      o.position.y +=
        (roll *
          (0.17 * Math.sin(a) +
            0.11 * Math.sin(x * 0.16 - z * 0.64 * scene.scale.z + t * 1.94))) /
        scene.scale.y;
      o.rotation.x += roll * 0.036 * Math.sin(a);
      o.rotation.z += roll * 0.061 * Math.cos(a);
      if (underway && waves && s > 1) {
        droplets.emit(o, k, 6.6, s, i);
        trail(o, k, 1, 5);
        for (const side of [-1, 1]) {
          const b = o.rotation.y + side * 0.28;
          puff(
            x + 6 * k * Math.sin(b),
            1.1 + o.userData.waterY,
            z + 6 * k * Math.cos(b),
            k * 1.3,
            k * (0.42 + 0.35 * Math.sin(t * 5 + i)),
            0xe8fcff,
            0.23,
          );
        }
      }
      const strike =
        i === 13
          ? 10.68
          : i === 8 || i === 6
            ? 16 + ((3.6 + 1.08 + (i === 8 ? 2 : 3) * 0.47) * 47) / 69
            : 0;
      if (strike && s >= strike && s < 30) {
        const intensity = smooth((s - strike) * 8) * (1 - smooth((s - 21) / 9));
        for (let n = 0; n < 9; n++) {
          const q = (n / 9 + (s - strike) * 0.82) % 1;
          if (n === 0)
            ignite(
              o.position,
              0.8 + 0.11 * Math.sin(s * 9 + i),
              0.37 * intensity,
              i,
              s - strike,
            );
          puff(
            x - q * 6,
            5 + q * 17,
            z - q * 4,
            3 + 7 * q,
            4 + 8 * q,
            0x372c25,
            0.61 * intensity * (1 - q),
          );
        }
      }
      const since = s - (s >= 63 ? 68.35 + i * 0.43 : boatHits[i]);
      if (since >= 0 && k > 0.05 && s < 83) {
        const strength =
          (s >= 63 ? 0.26 : 1) *
          smooth(since * 3) *
          Math.min(1, k * 1.35) *
          (1 - smooth((since - 6) / 6));
        if (!strength) return;
        flameLight.position.set(x, 7, z);
        flameLight.intensity = 190 * strength;
        for (let j = 0; j < (s >= 63 ? 3 : 10); j++) {
          const f = (since * 0.33 + j * 0.1) % 1;
          puff(
            x - 13 * f + Math.sin(j * 9) * 2,
            4 + f * 36,
            z + 5 * f,
            8 + f * 17,
            10 + f * 18,
            0x303033,
            (1 - f) * strength * 0.79,
          );
          const q = (since * 1.82 + j * 0.31) % 1;
          if (j === 0 && since > 2.5)
            ignite(
              o.position,
              0.85 + 0.09 * Math.sin(s * 8 + i),
              0.5 * strength,
              i,
              since,
            );
          if (cinematic && j < 3)
            puff(
              x + j * 0.23,
              1,
              z - j * 1.4,
              5,
              0.8,
              0xff9933,
              strength * 0.5,
              true,
            );
        }
      }
    });
    if (ship.visible && waves) {
      trail(ship, 1, 0.95, 14);
      droplets.emit(ship, 1, 32, s, 10);
    }
    droplets.finish();
    foam.instanceMatrix.needsUpdate = true;
    hits.forEach(([at, x, z = beach(x) + 10], i) => {
      const a = s - at;
      if (a < 0 || a > 3.8) return;
      const water = at < 70,
        y = height(x, z);
      if (!water) {
        const flash = 1 - smooth(a / 0.77);
        if (a < 0.77) {
          puff(x, y + 3, z, 13 * flash, 12 * flash, 0xffb445, flash, true);
          puff(x, y + 2, z, 6, 6, 0xffedbe, flash, true);
        }
        for (let j = 0; j < 6; j++)
          puff(
            x + Math.cos(j * 2) * 3 - a,
            y + 2 + a * (3 + j),
            z + Math.sin(j * 2) * 3,
            5 + a * 2,
            7 + a * 2,
            0x574535,
            0.55 * (1 - a / 3.8),
          );
        return;
      }
      if (boatHits.includes(at)) return;
      ignite({ x, y, z }, a, 0.68, i);
      for (let j = 0; j < 13; j++) {
        const phi = j * 2.4,
          dist = (5 + (j % 5)) * Math.sqrt(a);
        puff(
          x + Math.sin(phi) * dist - 5 * a,
          y + 3 + 6 * a + (j % 4),
          z + Math.cos(phi) * dist,
          8 + a * 6,
          10 + a * 5,
          0x43392f,
          0.52 * (1 - a / 3.8),
        );
        if (water && a < 1.5 && !boatHits.includes(at)) {
          const h = (16 + (j % 5) * 5) * a - 22 * a * a;
          if (h > 0)
            puff(
              x + Math.cos(phi) * dist * 0.6,
              h,
              beach(x) - (at > 63 ? 13 : 47) + Math.sin(phi) * dist * 0.55,
              3 + a * 5,
              10,
              0xc6edff,
              0.82 * (1 - a / 1.5),
            );
        }
      }
    });
    illuminate(s, t);
    tanks.forEach((g, i) => {
      fireRound(g, i, s, cinematic, cannon);
      if (!g.visible || s <= 39 || s > 71.2) return;
      for (let j = 0; j < 12; j++) {
        const age = (s * 1.1 + j / 12 + i * 0.3) % 1,
          at = s - age;
        if (at <= 39 || at >= 70) continue;
        const side = i ? 1 : -1,
          a = tankTrack(at, side),
          b = tankTrack(Math.max(39, at - 0.08), side);
        const power = Math.min(1, Math.hypot(a.x - b.x, a.z - b.z) * 1.4);
        const heading =
          at === s
            ? g.rotation.y
            : 0.4 + smooth((at - 39) / 2) * (Math.atan2(-a.v.x, -a.v.z) - 0.4);
        puff(
          a.x + Math.sin(heading) * 5 - age * 2,
          g.position.y + 2 + age * 7,
          a.z + Math.cos(heading) * 5 + 0.48 * Math.sin(j * 23) * age,
          2 + age * 5,
          2.3 + age * 5,
          0x191918,
          0.51 * power * (1 - age),
        );
      }
    });
    for (let i = count; i < pool.length; i++) pool[i].visible = false;
  }
  return {
    frame,
    puff,
    ignite,
    sparks,
    flush,
    dispose() {
      for (const m of flames) {
        m.geometry.dispose();
        m.material.dispose();
      }
      droplets.dispose();
      foam.dispose();
    },
  };
}
