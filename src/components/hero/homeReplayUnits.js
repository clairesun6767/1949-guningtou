import { bindInfantry, pose } from "./homeReplayInfantry.js";
import { clone as cloneRig } from "three/addons/utils/SkeletonUtils.js";
import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";

// The containers retain the replay's positions, visibility and headings.
export function attachUnits(
  url,
  tanks,
  air,
  canvas,
  refresh,
  moving,
  fleet,
  anisotropy,
  shipBody,
) {
  const loader = new GLTFLoader(),
    loaded = new Map(),
    pending = new Set(),
    textures = new Set();
  let disposed = false;
  const extras = import.meta.glob("./replayModels/*.glb", {
    eager: true,
    query: "?url",
    import: "default",
  });
  const sizes = {
    lst: 87,
    type24: 7.4,
    type38: 8.2,
    m5a1: 19,
    p51: 36,
    p47: 38,
    "b-24": 55,
    "c-47": 48,
  };
  function request(id, source = url + id + ".glb") {
    if (pending.has(id)) return;
    pending.add(id);
    loader.load(
      source,
      ({ scene }) => {
        rigProps(scene, id);
        const wrapper = new T.Group();
        const soldier = id === "roc" || id === "pla",
          boat = id === "junk";
        if (soldier) scene = bindInfantry(scene, id === "pla");
        scene.rotation.y +=
          id === "lst"
            ? -Math.PI / 2
            : soldier || boat
              ? 0
              : id === "p47"
                ? Math.PI + 0.89
                : Math.PI;
        wrapper.add(scene);
        const box = new T.Box3().setFromObject(wrapper, true),
          size = box.getSize(new T.Vector3()),
          center = box.getCenter(new T.Vector3());
        if (id === "m5a1" || soldier) center.y = box.min.y;
        if (id === "lst") center.y = box.min.y + 0.15 * size.y;
        if (boat) center.y = box.min.y + 0.105 * size.y;
        periodPaint(scene, id, box, textures);
        scene.position.sub(center);
        wrapper.scale.setScalar(
          soldier
            ? 11 / size.y
            : boat
              ? 14 / size.z
              : sizes[id] /
                (id === "lst" || id === "m5a1" || id.startsWith("type")
                  ? size.z
                  : size.x),
        );
        scene.traverse((o) => {
          if (!o.isMesh) return;
          o.castShadow = true;
          o.receiveShadow = true;
          const m = o.material;
          if (boat && !m.userData.hullLift) {
            m.userData.hullLift = {
              base: m.color.clone(),
              light: m.emissive.clone(),
              strength: m.emissiveIntensity,
            };
          }
          if (id === "m5a1") {
            m.emissive.setHex(0);
            m.emissiveIntensity = 0;
            m.metalness = 0.05;
            m.roughness = 0.86;
            // Recover olive paint detail from the baked shadows before scene lighting.
            m.onBeforeCompile = (shader) => {
              shader.fragmentShader = shader.fragmentShader.replace(
                "#include <map_fragment>",
                `
 #include <map_fragment>
 float paintLuma=dot(diffuseColor.rgb,vec3(.2126,.7152,.0722));
 float wash=smoothstep(.001,.045,paintLuma);
 vec3 basePaint=pow(max(diffuseColor.rgb,vec3(.0)),vec3(.76));
 diffuseColor.rgb=mix(basePaint,vec3(.17,.196,.113),.38*wash)*vec3(.94,1.16,1.);
 `,
              );
            };
          }
          if (id === "lst") {
            m.emissive.setHex(0x272d31);
            m.color.multiplyScalar(1.55);
          }
          for (const item of Object.values(m))
            if (item?.isTexture) {
              item.anisotropy = Math.min(8, anisotropy);
              textures.add(item);
            }
          if (id !== "m5a1" && m.isMeshStandardMaterial) {
            m.metalness = Math.min(0.28, m.metalness);
            m.roughness = Math.max(0.4, m.roughness);
          }
        });
        if (boat) {
          // Find the walking surface below the rigging, once per shared hull.
          wrapper.updateMatrixWorld(true);
          wrapper.userData.deck = Array.from({ length: 6 }, (_, i) => {
            const x = i % 2 ? 0.92 : -0.92,
              z = (Math.floor(i / 2) - 1) * 2.45 + 0.3;
            const cast = new T.Raycaster(
              new T.Vector3(x, 3.1, z),
              new T.Vector3(0, -1, 0),
            );
            const hit = cast
              .intersectObject(wrapper, true)
              .find((h) => h.point.y > 0.18 && h.point.y < 2.5);
            return [x, hit?.point.y ?? 1.13, z];
          });
          canvas.dataset.deck = JSON.stringify(wrapper.userData.deck);
        }
        loaded.set(id, wrapper);
        if (disposed) {
          release();
          return;
        }
        canvas.dataset.models = Array.from(loaded.keys()).join(",");
        refresh();
      },
      undefined,
      (err) => console.warn("Model unavailable", id, err),
    );
  }
  function use(parent, id) {
    if (parent.userData.model === id) return;
    if (!loaded.has(id)) {
      if (parent.userData.model) {
        const previous = Object.values(parent.userData.variants);
        parent.children.forEach(
          (child) => (child.visible = !previous.includes(child)),
        );
        parent.userData.model = null;
      }
      return;
    }
    if (!parent.userData.variants) {
      parent.children.forEach((child) => (child.visible = false));
      parent.userData.variants = {};
    }
    const variants = parent.userData.variants;
    if (!variants[id]) {
      variants[id] = cloneRig(loaded.get(id));
      parent.add(variants[id]);
    }
    Object.entries(variants).forEach(([k, obj]) => (obj.visible = k === id));
    parent.userData.model = id;
  }
  function update(t) {
    use(shipBody, "lst");
    tanks.forEach((g) => use(g, "m5a1"));
    if (loaded.has("junk")) fleet.forEach(({ o }) => use(o, "junk"));
    for (const { enemy, group, paths } of moving) {
      const id = enemy ? "pla" : "roc";
      if (!group.visible) continue;
      const path = paths.find((p) => p.end >= t);
      const walk =
        path && path.c.getLength() > 0.1
          ? T.MathUtils.smoothstep(
              Math.min(t - path.start, path.end - t),
              0,
              0.38,
            )
          : 0;
      const prop = enemy ? "type38" : "type24";
      if (loaded.has(prop))
        group.children.forEach((man) => {
          const weapon = man.children[7];
          use(weapon, prop);
          weapon.userData.tip = sizes[prop] / 2;
        });
      if (loaded.has(id))
        group.children.forEach((o, j) => {
          use(o, id);
          pose(
            o.userData.variants[id],
            t,
            group.userData.transport && t > 62
              ? T.MathUtils.smoothstep(
                  t,
                  67 + group.userData.transport * 0.25 + j * 0.044,
                  67.18 + group.userData.transport * 0.25 + j * 0.044,
                )
              : walk,
            enemy,
            j,
            (group.userData.transport && t >= 67) ||
              (t >= 16 &&
                t < 83 &&
                path &&
                path.c.getLength() / (path.end - path.start) > 3),
          );
          o.children[7].rotation.x =
            -0.08 + 0.05 * walk * Math.sin(t * 9.7 + j * 2.23);
          o.children[8].visible = true;
          o.children[7].visible = !enemy || t < 83;
        });
    }
    air.forEach((g, i) => {
      const id = t < 63 ? "p51" : t < 70 ? "c-47" : i === 0 ? "b-24" : "p47";
      if (!g.visible) return;
      use(g, id);
      const variant = g.userData.variants?.[id];
      if (variant) {
        let n = 0;
        variant.traverse((o) => {
          if (o.name === "propeller") o.rotation.z = t * 12.8 + n++ * 0.57;
        });
      }
    });
  }
  function release() {
    for (const { group } of moving)
      group.traverse((o) => o.skeleton?.dispose());
    loaded.forEach((g) =>
      g.traverse((o) => {
        if (o.isMesh) {
          o.geometry.dispose();
          o.material.dispose();
        }
      }),
    );
    textures.forEach((t) => {
      t.dispose();
      t.image?.close?.();
    });
    loaded.clear();
    textures.clear();
  }
  for (const id of Object.keys(sizes))
    if (id !== "lst" && !id.startsWith("type")) request(id);
  for (const id of ["lst", "roc", "pla", "junk", "type24", "type38"]) {
    const source = extras["./replayModels/" + id + ".glb"];
    if (source) request(id, source);
  }
  return {
    update,
    dispose() {
      disposed = true;
      release();
    },
  };
}

// Coordinates are in the source GLBs before the replay heading adjustment.
function rigProps(scene, id) {
  const hubs =
    id === "p51"
      ? [[0, 14.38, 25, 0, 0, "Object_11"]]
      : id === "p47"
        ? [[-3.655, 2.02, 1.48, -0.89, 0, "Cylinder21"]]
        : id === "b-24"
          ? [-1, 1].flatMap((sign) => [
              [3.38 * sign, 2.85, 5.72, 0, 0],
              [7.8 * sign, 3.06, 5.41, 0, 0],
            ])
          : id === "c-47"
            ? [-1, 1].map((sign) => [2.84 * sign, 2.81, 6.83, 0, -0.18])
            : [];
  if (!hubs.length) return;
  scene.updateMatrixWorld(true);
  const meshes = [];
  scene.traverse((o) => {
    if (o.isMesh) meshes.push(o);
  });
  for (const [x, y, z, yaw, pitch, name] of hubs) {
    const axis = new T.Group(),
      rotor = new T.Group();
    axis.position.set(x, y, z);
    axis.rotation.set(pitch, yaw, 0);
    scene.add(axis);
    axis.add(rotor);
    rotor.name = "propeller";
    axis.updateMatrixWorld(true);
    for (const mesh of meshes) {
      if (name) {
        if (mesh.name.startsWith(name)) rotor.attach(mesh);
        continue;
      }
      // Multi-engine models combine the blades and other parts in one mesh.
      if (
        mesh.material.name !==
        (id === "c-47" ? "PaletteMaterial001" : "PaletteMaterial002")
      )
        continue;
      const geom = mesh.geometry,
        idx = geom.index,
        pos = geom.attributes.position;
      const local = axis.matrixWorld
        .clone()
        .invert()
        .multiply(mesh.matrixWorld);
      const v = new T.Vector3(),
        keep = [],
        spin = [];
      for (let j = 0; j < idx.count; j += 3) {
        let blade = true;
        for (let k = 0; k < 3; k++) {
          v.fromBufferAttribute(pos, idx.getX(j + k)).applyMatrix4(local);
          if (
            Math.abs(v.z) > (id === "c-47" ? 0.145 : 0.115) ||
            Math.hypot(v.x, v.y) > 1.88
          ) {
            blade = false;
            break;
          }
        }
        (blade ? spin : keep).push(
          idx.getX(j),
          idx.getX(j + 1),
          idx.getX(j + 2),
        );
      }
      if (!spin.length) continue;
      const part = new T.BufferGeometry();
      for (const [key, attr] of Object.entries(geom.attributes))
        part.setAttribute(key, attr);
      part.setIndex(spin);
      geom.setIndex(keep);
      const blades = new T.Mesh(part, mesh.material);
      blades.applyMatrix4(local);
      rotor.add(blades);
    }
  }
}

// Model-space paint remains registered when the aircraft banks or the hull turns.
function periodPaint(scene, id, box, textures) {
  const ship = id === "lst";
  const wing = { p51: -0.13, p47: -0.14, "c-47": -0.108, "b-24": -0.085 }[id];
  if (!ship && wing === undefined) return;
  const size = box.getSize(new T.Vector3()),
    mid = box.getCenter(new T.Vector3());
  let number;
  if (ship) {
    const c = document.createElement("canvas");
    c.width = 256;
    c.height = 128;
    const ctx = c.getContext("2d");
    ctx.fillStyle = "white";
    ctx.font = "bold 108px Arial";
    ctx.textAlign = "center";
    ctx.fillText("210", 128, 103);
    number = new T.CanvasTexture(c);
    textures.add(number);
  }
  const paint = ship
    ? `
 float wear=dot(diffuseColor.rgb,vec3(.299,.587,.114));
 vec3 hull=mix(vec3(.072,.095,.118),vec3(.29,.335,.355),smoothstep(-.16,-.10,p.y));
 if(p.y<-.33)hull=vec3(.12,.038,.025);
 diffuseColor.rgb=hull*(.61+1.35*wear);
 vec2 lettering=vec2(-sign(p.x)*(p.z-.341)/.112,(p.y+.222)/.18)+.5;
 if(abs(p.x)>.36&&all(greaterThan(lettering,vec2(0.)))&&all(lessThan(lettering,vec2(1.))))
 diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.96),texture2D(hullDigits,lettering).a);
 `
    : `
 float shade=dot(diffuseColor.rgb,vec3(.299,.587,.114));
 vec3 blue=vec3(.009,.042,.225);
 vec3 aluminum=vec3(.59,.635,.66);
 float base=.74+.16*smoothstep(.01,.34,shade);
 diffuseColor.rgb=aluminum*base;
 if(p.y<-.245&&abs(p.x)<.23)diffuseColor.rgb*=.26;
 if(p.z>.407&&p.y>rudderBase&&abs(p.x)<rudderSpan)diffuseColor.rgb=mod(floor((p.y+.5)*17.),2.)<1.?blue:vec3(.93);
 if(p.z<-.325&&abs(p.x)<.084&&fighter){
 diffuseColor.rgb=p.z<-.351?blue:vec3(.89,.54,.047);
 }
 if(abs(p.x)<.043&&p.z>-.25&&p.z<.13&&p.y>.175&&fighter)
 diffuseColor.rgb=vec3(.067,.103,.118)*(.6+shade);
 vec2 disk=vec2(abs(p.x)-.336,(p.z-wingCenter)*ratio);
 if(abs(p.x)<.095&&abs(p.x)>.012){
 disk=vec2((p.z-.151)*ratio,(p.y-bodyHeight)*heightRatio)*1.52;
 }
 float radius=length(disk)/.056;
 if(radius<1.){
 float theta=mod(atan(disk.y,disk.x)+.2617994,.5235988)-.2617994;
 float ray=.394/cos(1.105-abs(theta));
 bool white=radius<.38||(radius>.43&&radius<ray);
 diffuseColor.rgb=white?vec3(.98):blue;
 }
 `;
  const seen = new Set();
  scene.traverse((o) => {
    if (!o.isMesh) return;
    if (
      /prop|glass|tyre|tire|wheel|blade/i.test(o.material.name) ||
      ["Object_11", "Cylinder21"].includes(o.name)
    )
      return;
    if (seen.has(o.geometry)) o.geometry = o.geometry.clone();
    seen.add(o.geometry);
    const pos = o.geometry.attributes.position,
      uv = new Float32Array(pos.count * 3),
      v = new T.Vector3();
    for (let j = 0; j < pos.count; j++)
      v.fromBufferAttribute(pos, j)
        .applyMatrix4(o.matrixWorld)
        .sub(mid)
        .divide(size)
        .toArray(uv, j * 3);
    o.geometry.setAttribute("paintCoord", new T.BufferAttribute(uv, 3));
    const m = o.material;
    m.customProgramCacheKey = () => id + "1949";
    m.onBeforeCompile = (shader) => {
      if (ship) shader.uniforms.hullDigits = { value: number };
      shader.vertexShader =
        "attribute vec3 paintCoord; varying vec3 paintPoint;\n" +
        shader.vertexShader.replace(
          "#include <begin_vertex>",
          "#include <begin_vertex>\npaintPoint=paintCoord;",
        );
      const params = ship
        ? "uniform sampler2D hullDigits;"
        : `const float ratio=${(size.z / size.x).toFixed(5)},heightRatio=${(size.y / size.x).toFixed(5)},wingCenter=${wing},bodyHeight=${{ p51: -0.062, p47: 0.105, "b-24": 0.02, "c-47": 0.02 }[id]}; const float rudderBase=${id === "p51" ? "-.082" : ".09"},rudderSpan=${id === "b-24" ? ".16" : ".043"}; const bool fighter=${id.startsWith("p")};`;
      shader.fragmentShader =
        "varying vec3 paintPoint; " +
        params +
        "\n" +
        shader.fragmentShader.replace(
          "#include <color_fragment>",
          "#include <color_fragment>\n{vec3 p=paintPoint;" + paint + "}\n",
        );
    };
  });
}
