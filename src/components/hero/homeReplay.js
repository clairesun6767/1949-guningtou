import { floatAt, boatStation, crossingStation, marchPose, marchingKit, deckPlaces, deckStep } from "./replayCrossing.js";
import { refineRidges } from "./replayRelief.js";
import { displayMetre as metre, correctBasis, replayGrid } from "./replayWorld.js";
import { createContextLayer } from "./ReplayContext.js";
import { landscape, pursuitRoad } from "./homeReplayLandscape.js";
import { navalAction, shoreSurface, boatHits } from "./homeReplayNaval.js";
import { whiteFlag, rifleFire, grip } from "./homeReplayDetail.js";
import { separate } from "./homeReplayInfantry.js";
import { unitBadge, createSorties } from "./homeReplayFlight.js";
import { attachUnits } from "./homeReplayUnits.js";
import { createCinema, waveCode, swashCode, hullContactCode } from "./homeReplayCinema.js";
import { createBattleFX } from "./homeReplayFX.js";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import * as T from "three";
import {
  createTerrainBundle,
  loadClassificationMasks,
  sampleTerrainSurfaceHeight,
} from "../../components/map/three/ThreeTerrainController.ts";
import { landPolygons } from "../../components/map/three/CartographicAsset.ts";
import { ThreeCartographicLayer } from "../../components/map/three/ThreeCartographicLayer.ts";
import { HistoricalTerrainStyle as style } from "../../components/map/three/HistoricalTerrainStyle.ts";
import { wgs84ToLocalMeters as project } from "../../battle-replay/visualization/adapters/threeAdapter.ts";
import { createRegionEnvironmentSystem } from "../../../v2/environment/RegionEnvironmentSystem.ts";
import { ENVIRONMENT_WEATHER } from "../../../v2/config/environment.ts";
import { waterAtlas } from "./replayWater.js";
import poi from "../../../data/poi.json";
import {duration,reviewSeconds,originalSeconds} from "./replayTiming.js";
export async function loadReplay(base, signal, progress) {
  let loaded = 0;
  const data = {};
  async function load(path, key) {
    const response = await fetch(base + "/" + path, { signal });
    if (!response.ok) throw Error(path);
    data[key] = await response.json();
    progress?.(Math.floor(++loaded * 30 / jobs.length), "讀取地圖與高程");
  }
  const jobs = [];
  for (const key of ["regional", "guningtou"]) {
    for (const layer of ["cartography", "coastline"])
      jobs.push(
        load("map-data/" + key + "-" + layer + ".geojson", key + layer),
      );
    for (const id of ["a", "b"])
      data[key + id] =
        base + "/map-data/" + key + "-classification-" + id + ".png";
  }
  for (const key of [
    "kinmen-xiamen-regional",
    "guningtou-local",
    "guningtou-local-coverage-mask",
  ])
    jobs.push(load("terrain/" + key + ".json", key));
  jobs.push(
    load("map-data/regional-composition-coastline.geojson", "composition"),
  );
  await Promise.all(jobs);
  data.regionalcoastline.features.push(
    ...data.composition.features.filter(
      (f) => f.geometry.coordinates[0].length > 1000,
    ),
  );
  // Open the former Cihu inlet through the later sea wall in both replay masks.
  const inlet = [
    [44, 207],
    [50, 181],
    [53, 155],
    [62, 143],
    [87, 138],
    [109, 144],
    [128, 132],
    [139, 143],
    [142, 185],
    [132, 202],
    [104, 208],
    [98, 223],
    [94, 242],
  ].map(([x, z]) => [118.289 + x * 0.000149, 24.4841 - z * 0.0000912]);
  const localShore = landPolygons(data.guningtoucoastline)[0];
  localShore.splice(27, 6, ...inlet.slice().reverse());
  // Hero-only shoreline simplification. Keep the shared source files intact.
  for (const feature of data.regionalcoastline.features) {
    const ring = feature.geometry.coordinates[0];
    // Trace of Dadeng on Landsat 5, 2011-02-04. Only the replay geometry is changed.
    if (
      ring.length === 96 &&
      Math.abs(Math.min(...ring.map((p) => p[0])) - 118.290127) < 0.00001
    ) {
      const outline = [
        [248, 375],
        [344, 301],
        [397, 285],
        [434, 330],
        [489, 326],
        [542, 361],
        [571, 348],
        [622, 377],
        [565, 401],
        [551, 440],
        [586, 452],
        [569, 507],
        [535, 523],
        [476, 525],
        [429, 509],
        [403, 461],
        [331, 417],
        [281, 404],
        [248, 375],
      ];
      data.dadeng = feature.geometry.coordinates[0] = outline.map(([u, v]) => [
        117.97 + ((960 + u / 2) * 0.61) / 2048,
        24.65 - ((130 + v / 2) * 0.31) / 1144,
      ]);
    }
    if (ring.length === 945 && Math.abs(ring[0][0] - 118.309168) < 0.00001) {
      ring.splice(922, 3, ...inlet);
      ring.splice(
        21,
        43,
        [118.2975, 24.421],
        [118.291, 24.416],
        [118.284, 24.414],
      );
    }
    if (ring.length === 242 && Math.abs(ring[0][0] - 118.267544) < 0.00001) {
      const natural = ring.slice(5, 183);
      feature.geometry.coordinates[0] = [
        ...natural,
        [118.261, 24.425],
        natural[0],
      ];
    }
  }
  // Short, bounded corner cuts keep narrow inlets and island extents intact.
  for (const ring of [
    ...landPolygons(data.regionalcoastline),
    ...landPolygons(data.guningtoucoastline),
  ]) {
    if (ring.length < 4) continue;
    if (
      ring.some((p) => Math.abs(p[0] - 118.309168) < 0.00001) &&
      ring.length > 500
    )
      data.kinmen = ring;
    const closed =
      ring[0][0] === ring.at(-1)[0] && ring[0][1] === ring.at(-1)[1];
    let points = closed ? ring.slice(0, -1) : ring.slice();
    for (let pass = 0; pass < 2; pass++) {
      const next = [];
      points.forEach(([x, y], i) => {
        const [a, b] = points[(i + 1) % points.length];
        const f = Math.min(
          0.23,
          0.00068 / Math.max(0.000001, Math.hypot(x - a, y - b)),
        );
        next.push(
          [x + (a - x) * f, y + (b - y) * f],
          [a + (x - a) * f, b + (y - b) * f],
        );
      });
      points = next;
    }
    // Keep the battle sampling line unchanged. Additional bends are scenic,
    // shared by the land and tidal meshes and never written to the source map.
    if(ring===localShore) data.landingLine=[...points,points[0]];
    const outline=[];
    for(let i=0;i<points.length;i++){
      const a=points[(i+points.length-1)%points.length], b=points[i],
        c=points[(i+1)%points.length], d=points[(i+2)%points.length];
      const dx=(c[0]-b[0])/.000149,dz=(c[1]-b[1])/.000136;
      const length=Math.hypot(dx,dz);
      outline.push(b);
      if(length<2.8) continue;
      const steps=Math.min(36,Math.ceil(length/3.6)+1);
      const tangent=(u,v)=>{
        const x=(v[0]-u[0])/.000149,z=(v[1]-u[1])/.000136;
        const scale=Math.min(.5,length/Math.max(.001,Math.hypot(x,z)));
        return [x*scale,z*scale];
      };
      const t0=tangent(a,c),t1=tangent(b,d);
      const phase=b[0]*1703+b[1]*2741;
      const landing=b[0]>118.28&&b[0]<118.37&&b[1]>24.469&&b[1]<24.5;
      const cap=Math.min(landing?.48:4.6,length*.093);
      for(let j=1;j<steps;j++){
        const t=j/steps,h=t*(1-t);
        const bend=h*((1-t)*((t0[1]-dz)*dx-(t0[0]-dx)*dz)-t*((t1[1]-dz)*dx-(t1[0]-dx)*dz))/length;
        const swell=h*h*16*(.63*Math.sin(phase+t*length*.091)+.24*Math.sin(phase*1.7+t*length*.28));
        const offset=cap*Math.tanh(bend/cap+swell);
        outline.push([b[0]+.000149*(dx*t-dz*offset/length),b[1]+.000136*(dz*t+dx*offset/length)]);
      }
    }
    ring.length=0;
    for(const point of outline)ring.push(point);
    ring.push(outline[0]);
  }

  data.colour = base + "/map-data/hero/field-soils.png";
  data.units = base + "/map-data/hero/units/";
  data.satellite = base + "/map-data/hero/sentinel-20261203.webp";
  data.audio = base + "/audio/hero/";
  data.poi = Object.fromEntries(
    poi.pois.map((p) => [p.name_chinese, [p.longitude, p.latitude]]),
  );
  return data;
}
export function startReplay(win, data, onFailure) {
  const document = win.document;

  const $ = (q) => document.querySelector(q),
    V = (...p) => new T.Vector3(...p),
    scene = new T.Scene(),
    camera = new T.OrthographicCamera(-300, 300, 200, -200, 1, 15000),
    renderer = new T.WebGLRenderer({ canvas: $("canvas"), antialias: !data.compact });
  renderer.setPixelRatio(Math.min(win.devicePixelRatio, data.compact ? 1.25 : 2));

  const A = data["kinmen-xiamen-regional"],
    B = data["guningtou-local"],
    mask = data["guningtou-local-coverage-mask"],
    origin = project([118.289, 24.4841]),
    dx = project([118.289149, 24.4841]).eastMetres - origin.eastMetres,
    dz = 10.15;
  const X = (lon) => (lon - 118.289) / 0.000149,
    Z = (lat) => (24.4841 - lat) / 0.0000912;
  const smooth = (x) =>
    Math.max(0, Math.min(1, x)) ** 2 * (3 - 2 * Math.max(0, Math.min(1, x)));
  const mat = (color) =>
    new T.MeshStandardMaterial({ color, side: T.DoubleSide });
  function mesh(g, m, parent = scene) {
    let o = new T.Mesh(g, m);
    parent.add(o);
    return o;
  }
  function curve(points) {
    return new T.CatmullRomCurve3(points.map(([x, z]) => V(x, 0, z)));
  }
  const grid = replayGrid(dx,dz);
  // Amplify measured inland relief, smoothly fading at the DEM seam.
  // Preserve shore and lake elevations and never modify the source DEM.
  function reliefGain(x,z){
    if(x<95||x>510||z<95||z>395)return 1;
    return 1+.68*smooth((x-95)/110)*smooth((510-x)/80)*
      smooth((z-95)/105)*smooth((395-z)/85)*smooth((z-northBank[Math.round(x)]-22)/56);
  }
  function height(x, z) {
    const [lon,lat] = grid.toLonLat({x,z});
    return (sampleTerrainSurfaceHeight(B, lon, lat, 3.45) * reliefGain(x,z) * 1000) / 12;
  }
  const dockOutline = data.dadeng.map(([lon, lat]) => [X(lon), Z(lat)]);
  function dadengEdge(x) {
    let edge = -Infinity;
    for (let i = 1; i < dockOutline.length; i++) {
      const [a, b] = dockOutline[i - 1],
        [c, d] = dockOutline[i];
      if (x >= a != x >= c)
        edge = Math.max(edge, b + ((d - b) * (x - a)) / (c - a));
    }
    return edge;
  }
  const coast = landPolygons(data.guningtoucoastline)[0];
  const landingLine=data.landingLine ?? coast;
  function beach(x) {
    let lon = 118.289 + x * 0.000149,
      lat = 24.44;
    for (let i = 1; i < landingLine.length; i++) {
      let [a, b] = landingLine[i - 1],
        [c, d] = landingLine[i];
      if (a <= lon != c <= lon)
        lat = Math.max(lat, b + ((lon - a) * (d - b)) / (c - a));
    }
    return Z(lat);
  }
  const northBank=Float32Array.from({length:512},(_,x)=>beach(x));
  const base = new T.Group();
  scene.add(base);
  base.scale.set(1000 / dx, 1000 / 12, 1000 / dz);
  base.position.set(-origin.eastMetres / dx, 0, origin.northMetres / dz);
  scene.scale.set(1, 12 / dx, dz / dx);
  scene.updateMatrix();
  scene.matrixAutoUpdate = false;
  let cartLayer;
  const blend = { value: 0 };
  scene.background = new T.Color(style.sea.color);
  let L = style.lighting;
  const hemi = new T.HemisphereLight(
    L.hemisphereSky,
    L.hemisphereGround,
    L.hemisphereIntensity * 0.72,
  );
  scene.add(hemi);
  let sun = new T.DirectionalLight(L.sunColor, L.sunIntensity);
  sun.position.set(-22, 42, 20);
  scene.add(sun, sun.target);
  renderer.shadowMap.enabled = !data.compact;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  sun.castShadow = !data.compact;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, {
    left: -160,
    right: 160,
    bottom: -160,
    top: 160,
    near: 1,
    far: 950,
  });
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.normalBias = 0.09;
  sun.shadow.bias = -0.00012;
  // Shuangli shoreline digitized from modern satellite imagery in replay coordinates.
  // This basin is independent from the coastal tide uniforms.
  const lakeOutline = [
    [112, 31],
    [119, 27],
    [127, 31],
    [131, 41],
    [136, 43],
    [139, 53],
    [144, 64],
    [151, 78],
    [152, 86],
    [145, 90],
    [139, 82],
    [136, 71],
    [132, 63],
    [129, 54],
    [126, 47],
    [119, 43],
    [116, 38],
  ];
  for (let pass = 0; pass < 3; pass++) {
    const curve = lakeOutline.flatMap(([x, z], i) => {
      const [a, b] = lakeOutline[(i + 1) % lakeOutline.length];
      return [0.25, 0.75].map((t) => [x + (a - x) * t, z + (b - z) * t]);
    });
    lakeOutline.splice(0, lakeOutline.length, ...curve);
  }
  const lakeEdges = lakeOutline.map(([a, b], i) => {
    const [c, e] = lakeOutline[(i + 1) % lakeOutline.length];
    return { a, b, e, vx: c - a, vz: e - b, len2: (c - a) ** 2 + (e - b) ** 2 };
  });
  function lakeDistance(x, z) {
    if (x < 100 || x > 164 || z < 15 || z > 102) return 100;
    let inside = false,
      min2 = 10000;
    for (const { a, b, e, vx, vz, len2 } of lakeEdges) {
      const rx = x - a, rz = z - b;
      if (b > z != e > z && x < a + (vx * rz) / vz) inside = !inside;
      const u = len2 ? Math.max(0, Math.min(1, (rx * vx + rz * vz) / len2)) : 0;
      min2 = Math.min(min2, (rx - u * vx) ** 2 + (rz - u * vz) ** 2);
    }
    const d = Math.sqrt(min2);
    return inside ? -d : d;
  }
  function lakeBasin(bundle) {
    const pos = bundle.terrainMesh.geometry.attributes.position;
    const uv = bundle.terrainMesh.geometry.attributes.uv;
    const lakeLevel = 1.15;
    renderer.domElement.dataset.lakeLevel = String(lakeLevel);
    for (let i = 0; i < pos.count; i++) {
      const x = X(118.285 + 0.085 * uv.getX(i)),
        z = Z(24.44 + 0.06 * uv.getY(i));
      const d = lakeDistance(x, z);
      pos.setY(i, pos.getY(i)*reliefGain(x,z) + 0.012 * headland(x, z));
      if (d < 6)
        pos.setY(
          i,
          T.MathUtils.lerp(
            (lakeLevel + 0.08) * 0.012,
            pos.getY(i),
            smooth((d - 1) / 5),
          ),
        );
    }
    pos.needsUpdate = true;
    bundle.terrainMesh.geometry.computeVertexNormals();
    const {canvas,wet}=waterAtlas(document,lakeOutline,data.compact);
    const map = new T.CanvasTexture(canvas);
    map.userData.wet=wet;
    maps.push(map);
    return map;
  }

  // Lift the whole headland from the village to a narrow seaward scarp.
  function headland(x, z) {
    const offset = x - cliff[0];
    if (offset < -62 || offset > 76 || z > north[1] + 8 || z < cliff[1] - 4)
      return 0;
    const shore = Math.max(
      beach(x - 7),
      beach(x - 3),
      beach(x),
      beach(x + 3),
      beach(x + 7),
    );
    const lip = Math.max(
      shore + 3.5,
      cliff[1] + 4 + 0.003 * offset * offset + 0.46 * Math.sin(x * 0.32),
    );
    const width = smooth((offset + 62) / 35) * smooth((76 - offset) / 41);
    const rise = smooth((north[1] + 8 - z) / Math.max(1, north[1] + 8 - lip));
    return (
      (8.5 / 3) *
      width *
      rise *
      smooth((z - lip) / 3.2) *
      smooth((lakeDistance(x, z) - 3) / 10)
    );
  }
  const study = { value: true };
  // One wet-sand fan across the land/tidal seam. The live waterline clips
  // the offshore portion instead of drawing a permanently flooded strip.
  const outletShader=`
  uniform vec2 outlets[3];
  float outletFan(vec2 p,float grit){
    float damp=0.;
    for(int i=0;i<3;i++){
      vec2 q=p-outlets[i];
      float reach=dot(q,vec2(.49,-.872));
      float lateral=dot(q,vec2(.872,.49))+.23*sin(reach*1.4)+.31*(grit-.5);
      float ribbon=1.-smoothstep(.1,1.05+.036*max(0.,reach),abs(lateral));
      damp=max(damp,ribbon*smoothstep(-1.5,-.05,reach)*(1.-smoothstep(4.,14.,reach)));
    }
    return damp;
  }`;

  let footing = height,
    land;
  const maps = [];
  // The terrain uses lit linear albedo, whereas the tide ribbon writes display
  // colour. Match only their narrow overlap, in display space on both sides.
  const strandShader = `
  // Alongshore grain and wind-broken ridges, shared by both dry and tidal surfaces.
  vec3 bankSand(vec2 p){
    float shore=p.y-.09*p.x+.28*sin(p.x*.39)+.075*sin(p.x*1.73+p.y*.45);
    vec2 q=vec2(p.x*.13,shore*.41);
    vec3 raw=textureGrad(surfaceAtlas,.018+.464*(1.-abs(mod(q,2.)-1.)),.464*dFdx(q),.464*dFdy(q)).rgb;
    float phase=shore*28.+.7*sin(shore*7.+p.x*.69);
    float ripple=sin(phase)*(1.-smoothstep(.65,3.,fwidth(phase)));
    return mix(vec3(.35,.298,.227),raw,.25)*(.94+.105*ripple);
  }
  float traffic(vec2 p){
    float extent=(1.-smoothstep(50.,65.,abs(p.x-278.)))*(1.-smoothstep(13.,23.,abs(p.y+451.)));
    if(extent<=0.)return 1.;
    float y=p.y+450.;
    float lane=p.x+.35*y+.44*sin(y*.31+p.x*.082);
    float channel=floor((lane-242.5)/11.);
    float u=mod(lane-242.5,11.)-5.5;
    float seed=fract(sin(channel*91.42+1.54)*672.8);
    float track=abs(u-1.1-1.7*seed-.66*sin(.29*y+channel*7.));
    float tread=1.-smoothstep(.018,.078,abs(track-.34));
    float drag=1.-smoothstep(.08,.68,abs(u+1.2+1.9*seed+.5*sin(y*.31+channel*3.)));
    float speck=fract(sin(dot(floor(p*27.),vec2(7.38,31.43)))*3412.4);
    float printMask=0.;
    for(int j=0;j<2;j++){
      float q=float(j);
      float path=lane+q*(.4*y-3.8)+.38*sin(.55*y+q*5.);
      float line=floor(path/.67);
      float f=sin(127.*line+q*32.);
      float stride=(y+.07*sin(1.1*y+line)+f)/(.341+.048*f);
      float stepId=floor(stride);
      float fade=fract(452.42*sin(83.*line+stepId*37.13));
      float foot=mod(path,.67)-.335+.083*sin(stepId*3.14+line)+.087*(fade-.5)+.09*sin(y*1.8+line);
      vec2 boot=vec2(foot/.044,(fract(stride)-.5)/.282);
      float stamp=1.-smoothstep(.32,1.31,length(boot));
      printMask=max(printMask,stamp*smoothstep(.29,.75,fade)*smoothstep(-.63,.32,sin(line*83.+y*.49)));
    }
    float scuff=.59+.16*sin(p.x*3.+p.y*2.)+.25*sin(y*.83+seed*11.);
    float wear=(.24*tread*scuff+.13*drag*(.5+.5*seed)+.32*printMask)*(.46+.86*speck);
    return 1.-extent*wear*(1.-smoothstep(.045,.26,length(fwidth(p))));
  }
  vec3 strandSand(vec2 xz, float daylight, float dawnLight){
    vec2 q=xz*vec2(.49,.61)+.085*sin(xz.yx*.57);
    vec2 uv=.018+.464*(1.-abs(mod(q,2.)-1.));
    vec3 sampleSand=textureGrad(surfaceAtlas,uv,.464*dFdx(q),.464*dFdy(q)).rgb;
    vec3 skyTint=mix(vec3(.44,.48,.55),vec3(1.),daylight)+dawnLight*vec3(.13,.063,.018);
    vec3 dry=mix(vec3(.661,.584,.455),sqrt(sampleSand)*vec3(1.06,1.,.9),.48);
    if(xz.y < -390. && xz.x>180. && xz.x<380.)
      dry=mix(vec3(.661,.584,.455),sqrt(bankSand(xz))*vec3(1.06,1.,.9),.72)*traffic(xz);
    return skyTint*dry;
  }
  `;
  async function setup() {
    const [rm, lm] = await Promise.all([
      loadClassificationMasks(data.regionala, data.regionalb),
      loadClassificationMasks(data.guningtoua, data.guningtoub),
    ]);
    const anisotropy = data.compact ? 2 : renderer.capabilities.getMaxAnisotropy();
    // Bake slope lighting and horizon occlusion from the elevation grid.
    function shade(bundle, field) {
      const { width: w, height: h } = field.grid,
        H = field.heights,
        pixels = new Uint8Array(w * h);
      const get = (x, y) =>
        H[
          Math.min(h - 1, Math.max(0, y)) * w + Math.min(w - 1, Math.max(0, x))
        ];
      const spacing = ((field.bounds.east - field.bounds.west) * 101300) / w;
      for (let y = 0; y < h; y++)
        for (let x = 0; x < w; x++) {
          const a = get(x, y),
            slope =
              (get(x + 1, y) - get(x - 1, y) + get(x, y + 1) - get(x, y - 1)) /
              spacing;
          let shade = 0;
          for (let j = 1; j <= 14; j++)
            shade = Math.max(shade, (get(x - j, y - j) - a) / (spacing * j));
          pixels[y * w + x] = Math.round(
            178 + 53 * Math.tanh(2 * slope) - 59 * Math.tanh(3 * shade),
          );
        }
      const map = new T.DataTexture(pixels, w, h, T.RedFormat);
      map.flipY = true;
      map.minFilter = map.magFilter = T.LinearFilter;
      map.needsUpdate = true;
      const mat = bundle.terrainMaterial,
        prev = mat.onBeforeCompile;
      mat.onBeforeCompile = (sh, r) => {
        prev.call(mat, sh, r);
        sh.uniforms.relief = { value: map };
        // Keep the fragment stage within WebGL2's 16 texture units on D3D.
        sh.vertexShader="uniform sampler2D relief;uniform sampler2D heights;varying vec2 terrainLight;\n"+
          sh.vertexShader.replace("#include <uv_vertex>","#include <uv_vertex>\nterrainLight=vec2(texture2D(relief,uv).r,texture2D(heights,uv).r);");
        sh.fragmentShader =
          "varying vec2 terrainLight;\n" +
          sh.fragmentShader.replace(
            "#include <metalnessmap_fragment>",
            "diffuseColor.rgb *= 0.16+1.23*terrainLight.x;\n#include <metalnessmap_fragment>",
          );
      };
      return map;
    }
    const r = createTerrainBundle(
      A,
      3.45,
      landPolygons(data.regionalcoastline),
      rm,
      false,
      B.bounds,
      mask,
    );
    const l = createTerrainBundle(
      B,
      3.45,
      // Clip both levels to the same continuous coastline. The local polygon's
      // artificial southern closure folds back across the sea at 24.44 N.
      data.kinmen ? [data.kinmen] : landPolygons(data.guningtoucoastline),
      lm,
      true,
    );
    const cart = new ThreeCartographicLayer(
      data.regionalcartography,
      data.guningtoucartography,
      data.regionalcoastline,
      data.guningtoucoastline,
      A,
      B,
      false,
      mask,
    );
    base.add(r.group, l.group, cart.group);
    cartLayer = cart;
    cart.updateVisibility(new Set(["land-cover", "vegetation", "settlements", "beaches"]));
    cart.tick(1, 1);
    // Lower the actual island vertices into a continuous foreshore before caching foot heights.
    base.updateMatrixWorld(true);
    const terrain = r.terrainMesh,
      verts = terrain.geometry.attributes.position;
    const local = scene.matrixWorld
        .clone()
        .invert()
        .multiply(terrain.matrixWorld),
      inv = local.clone().invert();
    const vertex = new T.Vector3();
    for (let i = 0; i < verts.count; i++) {
      vertex.fromBufferAttribute(verts, i).applyMatrix4(local);
      // Distant mainland ridges are outside both landing areas. Ease the
      // tactical 3.45x vertical exaggeration back to true scale there.
      if (vertex.z < -1050 && vertex.y > 0) {
        const farBank = smooth((-vertex.z - 1050) / 565);
        vertex.y *= 1 - (1 - 1 / 3.45) * farBank;
        vertex.applyMatrix4(inv);
        verts.setXYZ(i,vertex.x,vertex.y,vertex.z);
        continue;
      }
      if (
        vertex.x < 210 ||
        vertex.x > 350 ||
        vertex.z < -750 ||
        vertex.z > -590
      )
        continue;
      const inland = dadengEdge(vertex.x) - vertex.z;
      const weight =
        (1 - smooth((inland - 7) / 44)) *
        smooth((vertex.x - 210) / 22) *
        smooth((350 - vertex.x) / 22);
      vertex.y = T.MathUtils.lerp(
        vertex.y,
        0.42 + Math.min(26, Math.max(0, inland)) * 0.063,
        weight,
      );
      vertex.applyMatrix4(inv);
      verts.setXYZ(i, vertex.x, vertex.y, vertex.z);
    }
    verts.needsUpdate = true;
    renderer.domElement.dataset.ridgeSamples = String(refineRidges(terrain.geometry,A));
    r.terrainMesh.receiveShadow = l.terrainMesh.receiveShadow = true;
    const pond = lakeBasin(l);
    maps.push(shade(r, A), shade(l, B), ...rm, ...lm);
    // Fade the historic satellite surface into sand on the inland side of the tidal strip.
    const sandCanvas = document.createElement("canvas");
    sandCanvas.width = sandCanvas.height = 1024;
    const sand = sandCanvas.getContext("2d");
    sand.lineJoin = "round";
    sand.beginPath();
    for (const [lon, lat] of data.dadeng ?? [])
      sand.lineTo((lon - 118.28) * 10240, (24.59 - lat) * 10240);
    sand.closePath();
    for (let d = 27; d > 0; d--) {
      sand.strokeStyle = "rgba(255,255,255,.095)";
      sand.lineWidth = 2 * d;
      sand.stroke();
    }
    const fringe = new T.CanvasTexture(sandCanvas);
    maps.push(fringe);
    data.progress?.(36, "載入地表影像");
    const oldScene = await new T.TextureLoader().loadAsync(
      data.units + "../landsat-20110204.webp",
    );
    oldScene.colorSpace = T.SRGBColorSpace;
    oldScene.anisotropy = 4;
    maps.push(oldScene);
    const orthoPhoto={value:oldScene}, satellite = { value: null },
      modern = { value: false },
      reconstruction = { value: null },
      colour = { value: false };
    footing = shoreSurface(
      T,
      base,
      [l.terrainMesh, r.terrainMesh],
      cliff,
      height,
    );
    const coverImage = await new T.ImageLoader().loadAsync(data.satellite);
    data.progress?.(48, "建立島嶼與海岸");
    land = await landscape(
      T,
      document,
      scene,
      coast,
      data.guningtoucartography.features,
      footing,
      maps,
      moving,
      division,
      approach,
      data.regionalcartography.features,
      data.kinmen || coast,
      tankTrack,
      data.units + "../",
      lakeDistance,
      coverImage,
      study,
      islet,
      landPolygons(data.regionalcoastline),
      grid, pond.userData.wet, data.progress,
    );
    if (data.live) {
      const fields = land.strikeFields;
      for (const [i,hit] of hits.slice(-2).entries()) {
        const p=fields[i] ?? fields[0] ?? land.field;
        if (p) [hit[1],hit[2]]=[p.x,p.z];
      }
    } else if (land.field && land.field.gap > 15) {
      hits.at(-1)[1] = land.field.x;
      hits.at(-1)[2] = land.field.z;
    } else hits.pop();
    sorties = createSorties(scene, air, hits, beach, height, smooth);
    renderer.domElement.dataset.landscape = JSON.stringify(land.stats);
    land.group.visible = false;
    data.progress?.(67, "載入村落與地表材質");
    const fieldPhoto = await new T.TextureLoader().loadAsync(data.units+"../field-study.png");
    fieldPhoto.colorSpace = T.SRGBColorSpace;
    fieldPhoto.wrapS = fieldPhoto.wrapT = T.MirroredRepeatWrapping;
    fieldPhoto.anisotropy = Math.min(8, anisotropy);
    data.progress?.(72,"載入地表紋理");
    const surfaceAtlas = await new T.TextureLoader().loadAsync(data.units+"../kinmen-surfaces.png");
    surfaceAtlas.colorSpace=T.SRGBColorSpace;
    surfaceAtlas.anisotropy=Math.min(4,anisotropy);
    for (const band of tideBands) {
      const u=band.material.uniforms;
      u.surfaceAtlas.value=surfaceAtlas;
      land.stats.habitat.mouths.forEach(([x,z],i)=>u.outlets.value[i].set(x,z*scene.scale.z));
    }
    data.progress?.(77,"建立太武山地景");
    const taiwuAtlas=await new T.TextureLoader().loadAsync(data.units+"../taiwu-granite.png");
    taiwuAtlas.colorSpace=T.SRGBColorSpace;
    taiwuAtlas.wrapS=taiwuAtlas.wrapT=T.MirroredRepeatWrapping;
    taiwuAtlas.anisotropy=Math.min(8,anisotropy);
    maps.push(fieldPhoto,surfaceAtlas,taiwuAtlas);
    const rebuild = $("#rebuild");
    rebuild.disabled = false;
    rebuild.onclick = async () => {
      if (!reconstruction.value) {
        rebuild.disabled = true;
        rebuild.textContent = "載入中…";
        try {
          const tex = await new T.TextureLoader().loadAsync(data.colour);
          if (!ready) {
            tex.dispose();
            return;
          }
          tex.colorSpace = T.SRGBColorSpace;
          tex.anisotropy = anisotropy;
          tex.wrapS = tex.wrapT = T.RepeatWrapping;
          maps.push(tex);
          reconstruction.value = tex;
        } catch {
          rebuild.textContent = "重試農田材質";
          return;
        } finally {
          rebuild.disabled = false;
        }
      }
      colour.value = !colour.value;
      switchLayer();
    };
    function switchLayer() {
      // A hidden cartographic layer still visits all its vector nodes on
      // matrix updates. Keep the populated layer available for instant toggles.
      cart.group.visible = !modern.value && !colour.value;
      if (cart.group.visible && !cart.group.parent) base.add(cart.group);
      if (!cart.group.visible) cart.group.removeFromParent();
      land.group.visible = colour.value && !modern.value;
      rebuild.hidden = modern.value;
      rebuild.textContent = colour.value ? "地形底圖" : "立體地景重建";
      rebuild.setAttribute("aria-pressed", String(colour.value));
      toggle.setAttribute("aria-pressed", String(modern.value));
      toggle.textContent = modern.value ? "返回戰場" : "現代衛星圖";
      $("#source").textContent = modern.value
        ? "Sentinel-2 · 2026/12/03 · Contains modified Copernicus Sentinel data (2026)"
        : colour.value
          ? "路網 OpenFreeMap · 聚落 Sentinel-2 · 周邊 USGS Landsat 5（2011）· 示意"
          : "地形示意";
      $("#rebuildNote").hidden = modern.value || !colour.value;
      render();
    }
    for (const [bundle, field] of [
      [r, A],
      [l, B],
    ]) {
      const values = Uint8Array.from(field.heights, (x) =>
        Math.max(0, Math.min(255, x / 2)),
      );
      const heights = new T.DataTexture(
        values,
        field.grid.width,
        field.grid.height,
        T.RedFormat,
      );
      heights.flipY = true;
      heights.minFilter = heights.magFilter = T.LinearFilter;
      heights.needsUpdate = true;
      maps.push(heights);
      const material = bundle.terrainMaterial,
        previous = material.onBeforeCompile;
      const { west, south, east, north } = field.bounds;
      const rect = new T.Vector4(
        (west - 117.97) / 0.61,
        (south - 24.34) / 0.31,
        (east - west) / 0.61,
        (north - south) / 0.31,
      );
      material.customProgramCacheKey = () =>
        field === A ? "hero-region-s2" : "hero-local-s2";
      material.onBeforeCompile = (shader, gl) => {
        previous.call(material, shader, gl);
        const vary="varying vec3 coverA,coverB;\n";
        shader.vertexShader=vary+"uniform sampler2D classificationMaskA,classificationMaskB;\n"+
          shader.vertexShader.replace("#include <uv_vertex>","#include <uv_vertex>\ncoverA=texture2D(classificationMaskA,uv).rgb;coverB=texture2D(classificationMaskB,uv).rgb;");
        shader.fragmentShader=vary+shader.fragmentShader
          .replace("texture2D(classificationMaskA, vClassificationUv).rgb","coverA")
          .replace("texture2D(classificationMaskB, vClassificationUv).rgb","coverB");
        Object.assign(shader.uniforms, {
          dockDetail: tideBands[0].material.uniforms.immersive,
          shoreDay: tideBands[0].material.uniforms.brightness,
          shoreDawn: tideBands[0].material.uniforms.twilight,
          study,
          heights: { value: heights },
          pond: { value: pond },
          fringe: { value: fringe },
          taiwuAtlas:{value:taiwuAtlas},
          oldScene: orthoPhoto,
          regionalFields: { value: fieldPhoto },
          surfaceAtlas: { value: surfaceAtlas },
          trails: { value: land.trailMap },
          fields58: { value: land.map },
          outlets: tideBands[0].material.uniforms.outlets,
          bayFields: { value: land.bayFields },
          wildCover: { value: land.wildCover },
          reconstruction,
          colour,
          satellite,
          modern,
          satelliteRect: { value: rect },
        });
        shader.fragmentShader = shader.fragmentShader.replace(
          "#include <dithering_fragment>",
          `
 #include <dithering_fragment>
 if(dockDetail && !modern && colour){
 vec2 dockLL=(satelliteRect.xy+vClassificationUv*satelliteRect.zw)*vec2(.61,.31)+vec2(117.97,24.34);
 vec2 sandGrid=(dockLL-vec2(118.289,24.4841))/vec2(.000149,-.0000912);
 vec2 strandUV=(sandGrid+vec2(40.,120.))*3./2048.;
 if(all(greaterThan(strandUV,vec2(0.))) && all(lessThan(strandUV,vec2(1.)))){
   float highWater=(1.-texture2D(trails,vec2(strandUV.x,1.-strandUV.y)).a)*2.04;
   float fringeBlend=smoothstep(.54,.975,highWater+.083*(ridgeNoise(sandGrid*.81)-.5));
   if(fringeBlend>.001){
     vec3 seam= strandSand(sandGrid*vec2(1.,${scene.scale.z}),shoreDay,shoreDawn);
     gl_FragColor.rgb=mix(gl_FragColor.rgb,seam,fringeBlend*.88);
   }
 }
 vec2 dockUV=(dockLL-vec2(118.28,24.49))*10.;
 if(all(greaterThan(dockUV,vec2(0.))) && all(lessThan(dockUV,vec2(1.)))){
 float fade=texture2D(fringe,dockUV).a;
 float grain=ridgeNoise(dockUV*1700.)*.55+ridgeNoise(dockUV*5800.)*.45;
 vec3 shade=mix(vec3(.38,.445,.55),vec3(1.),shoreDay);
 gl_FragColor.rgb=mix(gl_FragColor.rgb,vec3(.72,.63,.455)*shade*(.87+.26*grain),smoothstep(.08,.96,fade+(grain-.5)*.12));
 gl_FragColor.rgb=mix(gl_FragColor.rgb,strandSand(sandGrid*vec2(1.,${scene.scale.z}),shoreDay,shoreDawn),smoothstep(.18,.82,fade));
 }
 }
 `,
        );
        shader.fragmentShader =
          "\n float ridgeHash(vec2 p){\n vec3 v=fract(p.xyx*vec3(.1031,.1030,.0973));\n v+=dot(v,v.yzx+33.33);\n return fract((v.x+v.y)*v.z);\n }\n float ridgeNoise(vec2 p){\n vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);\n return mix(mix(ridgeHash(i),ridgeHash(i+vec2(1,0)),f.x),mix(ridgeHash(i+vec2(0,1)),ridgeHash(i+1.),f.x),f.y);\n }\n " +
          `uniform sampler2D surfaceAtlas;
           vec3 soilDetail(vec2 p, vec2 cell, float weight) {
             vec2 dx=dFdx(p)*.466,dy=dFdy(p)*.466;
             if(weight<=0.)return vec3(.22);
             vec2 st=1.-abs(mod(p,2.)-1.);
             return textureGrad(surfaceAtlas,cell+.017+.466*st,dx,dy).rgb;
           }` +
          outletShader + strandShader +
          "uniform bool dockDetail; uniform float shoreDawn; uniform float shoreDay; uniform bool study; uniform sampler2D pond; uniform sampler2D fringe; uniform sampler2D taiwuAtlas; uniform sampler2D oldScene; uniform sampler2D regionalFields; uniform sampler2D trails; uniform sampler2D fields58; uniform sampler2D bayFields; uniform sampler2D wildCover; uniform sampler2D reconstruction; uniform bool colour; uniform bool modern; uniform vec4 satelliteRect;\n" +
          shader.fragmentShader
            .replace(
              "#include <metalnessmap_fragment>",
              `
 float reliefHeight=0.;
 vec3 shelter=vec3(0.);
 vec2 ll58=(satelliteRect.xy+vClassificationUv*satelliteRect.zw)*vec2(.61,.31)+vec2(117.97,24.34);
 vec2 ground58=(ll58-vec2(118.289,24.4841))/vec2(.000149,-.0000912);
 if(colour&&!modern){
 vec2 p=ground58*vec2(1.,.67);
 vec2 tile=p/48.+.024*sin(p.yx/17.);
 vec3 crops=texture2D(reconstruction,tile).rgb;
 vec3 grass=texture2D(reconstruction,mat2(.8,.6,-.6,.8)*tile*.83).rgb;
 float patches=smoothstep(-.7,.8,sin(p.x*.056)+cos(p.y*.084));
 diffuseColor.rgb=mix(crops,grass,.52*patches)*vec3(.83,1.14,.92);
 vec2 farmUV=(ground58+vec2(40.,120.))*3./2048.;
 vec4 parcel=texture2D(fields58,vec2(farmUV.x,1.-farmUV.y));
 float valid=step(0.,min(farmUV.x,farmUV.y))*step(max(farmUV.x,farmUV.y),1.);
 float lum=dot(diffuseColor.rgb,vec3(.26,.64,.1));
 // Irregular cultivation photographed in the study atlas, warped in terrain space.
 vec2 farmPoint=mat2(.967,.255,-.255,.967)*p+3.7*sin(p.yx*.046)+2.3*sin(p*.071);
 vec3 farmA=texture2D(regionalFields,farmPoint/139.).rgb;
 vec3 farmB=texture2D(regionalFields,mat2(.76,-.65,.65,.76)*farmPoint/106.+.32).rgb;
 float climate=smoothstep(.36,.65,ridgeNoise(p*.014+7.));
 vec3 farmland=mix(farmA,farmB,climate);
 shelter=parcel.rgb*valid;
 vec3 soil=vec3(1.07,1.,.61)*parcel.a*parcel.a*(.55+clamp(lum*1.65,.08,.9));
 diffuseColor.rgb=mix(diffuseColor.rgb,soil,.24*valid*smoothstep(.0,.13,parcel.a));
 float localDirt=texture2D(trails,vec2(farmUV.x,1.-farmUV.y)).r*valid;
 vec2 roadUV=(ground58+vec2(640.,560.))/2048.;
 float outerDirt=texture2D(trails,vec2(roadUV.x,1.-roadUV.y)).g;
 outerDirt=smoothstep(.10,.87,outerDirt)*step(0.,min(roadUV.x,roadUV.y))*step(max(roadUV.x,roadUV.y),1.);
 float dirt=max(localDirt,outerDirt);
 float scuff=ridgeNoise(p*2.13+.43*ridgeNoise(p*.86));
 dirt=smoothstep(.16,.95,dirt+(scuff-.5)*.32);
 diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.52,.325,.15)*(.75+.43*ridgeNoise(p*3.)),dirt*.86);
 {
 // The same parcel subdivision drives hedgerow placement in landscape().
 vec2 plot=mat2(.92,.392,-.392,.92)*p;
 plot+=vec2(4.1,3.4)*sin(p.yx*.057)+1.45*sin(p*.129)+.58*ridgeNoise(p*.28);
 float strip=floor(plot.y/25.);
 float width=24.+8.*sin(strip*7.63+1.);
 vec2 span=vec2(width,25.);
 vec2 coord=vec2(plot.x+12.*sin(strip*2.76),plot.y);
 vec2 block=floor(coord/span), localPlot=mod(coord,span);
 float division=sin(dot(block,vec2(7.31,3.72)));
 float splitX=width*(.5+.16*division);
 float splitY=11.8+3.8*cos(block.x*3.23+strip*5.1);
 float bank=splitY+.12*division*(localPlot.x-splitX);
 float cut=step(bank,localPlot.y);
 float narrow=step(.22,division+cut*.6);
 float seed=ridgeHash(block*3.+vec2(narrow*step(splitX,localPlot.x),cut));
 vec2 borders=min(localPlot,span-localPlot);
 // Preserve the nearest bank axis for orientation-dependent coverage.
 vec2 bankGap=min(borders,vec2(mix(50.,abs(localPlot.x-splitX),narrow),abs(localPlot.y-bank)));
 float edgeDist=min(bankGap.x,bankGap.y);
 float angle=step(.54,seed)*1.571+.65*division+.48*(seed-.5);
 vec2 bayUV=(ground58+vec2(0.,64.))/256.;
 vec4 parcelAxis=texture2D(bayFields,bayUV);
 float bayWeight=1.-smoothstep(.78,1.,length((ground58-vec2(133.,55.))/vec2(106.,112.)));
 vec2 useUV=(ground58-vec2(48.,-64.))/512.;
 float wild=texture2D(wildCover,useUV).r*step(.0,min(useUV.x,useUV.y))*step(max(useUV.x,useUV.y),1.);
 float uncultivated=smoothstep(.08,.55,wild);
 float baySeed=max(.22,parcelAxis.b);
 float margin=parcelAxis.a*255./64.;
 // Fade the two patterns independently instead of interpolating distant phases.
 float bayAxis=step(.5,bayWeight);
 float continuity=1.-4.*bayWeight*(1.-bayWeight);
 seed=mix(seed,baySeed,bayWeight);
 division=mix(division,2.*baySeed-1.,bayWeight);
 edgeDist=mix(edgeDist,abs(margin-.64),bayWeight);
 vec2 normalBay=normalize(parcelAxis.rg*2.-1.);
 float rows=mix(dot(plot,vec2(cos(angle),sin(angle))),dot(p,normalBay),bayAxis);
 // Physical detail follows the displayed soldier scale, independent of map extent.
 float pixelSpan=length(fwidth(p));
 vec2 plotFootprint=fwidth(plot);
 float bankPixel=mix(plotFootprint.y,plotFootprint.x,step(bankGap.x,bankGap.y));
 float aa=clamp(bankPixel*.5,.014,1.8);
 float berm=(1.-smoothstep(.052-aa,.106+aa,edgeDist))*min(1.,.115/aa);
 float verge=(1.-smoothstep(.08,.49+aa,edgeDist))*min(1.,.29/aa);
 float roadLip=(1.-smoothstep(.10,.38+aa,abs(margin-.64)))*(1.-dirt);
 berm=mix(berm,roadLip*.75,bayWeight);
 verge=mix(verge,1.-smoothstep(.59,1.14+aa,margin),bayWeight);
 float cloud=ridgeNoise(p*.035);
 float flecks=mix(.5,ridgeNoise(p*4.65),1.-smoothstep(.08,.35,pixelSpan));
 // Some fields are fallow, others stubble or still cultivated. Keep furrows
 // inside individual banks and fade fine lines below the pixel footprint.
 berm*=1.-uncultivated;
 verge*=1.-uncultivated;
 float tilled=(1.-uncultivated)*continuity*smoothstep(.33,.64,seed)*(1.-verge);
 float furrowStrength=tilled*smoothstep(.09,.52,cloud+.18*flecks);
 // Use continuous plot derivatives so the seed jump at a boundary cannot blur a whole row.
 vec2 rowAxis=vec2(cos(angle),sin(angle));
 float pitch=mix(.55,.37,seed)*${metre.toFixed(3)};
 float wave=6.2831853/pitch;
 float phase=rows*wave+.49*flecks+.8*sin(plot.y*.41+division);
 float footprint=wave*length(vec2(dot(dFdx(plot),rowAxis),dot(dFdy(plot),rowAxis)));
 footprint=mix(footprint,wave*length(vec2(dot(dFdx(p),normalBay),dot(dFdy(p),normalBay))),bayAxis);
 float rowFade=smoothstep(1.15,3.05,footprint);
 float ridges=furrowStrength*sin(phase)*(1.-rowFade);
 // Bundles of harvested rows remain legible when individual furrows fall below a pixel.
 // Only the albedo varies at this scale. The relief retains the fine physical pitch.
 float bundle=5.+floor(seed*4.);
 float swath=sin(rows*wave/bundle+seed*17.+.48*sin(plot.x*.74+plot.y*.43));
 float swathWeight=tilled*rowFade*(1.-smoothstep(1.15,3.05,footprint/bundle));
 vec2 atlas=p*.197;
 vec2 dxSoil=dFdx(atlas)*.47,dySoil=dFdy(atlas)*.47;
 vec2 uvSoil=.015+fract(atlas)*.47;
 vec2 quadrant=seed<.4?vec2(0.,.5):(seed<.72?vec2(.5):vec2(0.));
 vec3 grains=textureGrad(reconstruction,uvSoil+quadrant,dxSoil,dySoil).rgb;
 vec3 gravel=textureGrad(reconstruction,uvSoil+vec2(.5,0.),dxSoil,dySoil).rgb;
 vec3 hue=seed<.4?mix(vec3(.065,.091,.032),vec3(.19,.21,.081),seed*2.5):
 mix(vec3(.34,.266,.112),vec3(.17,.098,.052),smoothstep(.55,1.,seed));
 vec3 harvest=mix(hue,grains,.34)*(.71+.45*cloud+.22*ridges+.14*(flecks-.5));
 harvest=mix(harvest,vec3(.049,.063,.022)*(.53+flecks),verge*.84);
 harvest=mix(harvest,vec3(.151,.136,.056)*(.64+flecks*.7),berm);
 float grainLight=dot(farmland,vec3(.24,.66,.1));
 vec3 ochre=mix(farmland,grainLight*vec3(1.23,1.06,.62),.38);
 vec3 fallow=mix(vec3(.115,.134,.057),vec3(.246,.195,.097),cloud);
 vec3 parcelTone=mix(fallow,mix(vec3(.208,.108,.066),vec3(.335,.256,.151),division*.5+.5),tilled);
 harvest=mix(harvest,ochre*(.68+.38*cloud+.19*flecks),(.32+.095*tilled)*(1.-.85*bayWeight));
 harvest=mix(harvest,parcelTone*(.82+.35*flecks),.23*(1.-verge));
 // Keep soil grain and stubble visible under low cameras without distant shimmer.
 float nearGround=1.-smoothstep(.052,.37,pixelSpan);
 vec2 courses=vec2(rows,dot(plot,vec2(-sin(angle),cos(angle))));
 courses.y=mix(courses.y,dot(p,vec2(-normalBay.y,normalBay.x)),bayWeight);
 vec2 fineUV=courses*(.81+.36*seed)+seed*3.6+.062*sin(p.yx*1.64);
 float meadow=max(max(1.-tilled,verge),smoothstep(.09,.42,shelter.g));
 vec3 micro=soilDetail(fineUV,vec2(.5*step(.5,meadow),.5),1.);
 float mulch=dot(micro,vec3(.26,.61,.13));
 float clump=mix(.5,ridgeNoise(p*12.4),1.-smoothstep(.029,.129,pixelSpan));
 vec3 rawSoil=micro*mix(vec3(.94,1.02,.94),vec3(.72,1.04,.67),meadow);
 harvest=mix(harvest,rawSoil*(.76+.45*cloud+.24*ridges),(.13+.48*nearGround)*(1.-.63*berm));
 harvest*=1.+nearGround*clamp((mulch-.19)*1.45+(clump-.5)*.3,-.31,.35);
 // Use field identity, independent of the moving camera, for dry/fallow colour.
 vec3 cropTint=mix(vec3(.85,1.03,.89),vec3(1.09,1.01,.92),smoothstep(.28,.68,seed));
 float fieldValue=.87+.25*ridgeHash(block*5.+vec2(cut,seed));
 fieldValue=mix(fieldValue,.91+.17*baySeed,bayWeight);
 float fieldCover=(1.-smoothstep(.08,.65,dirt))*(1.-smoothstep(.12,.64,shelter.b));
 harvest*=mix(vec3(1.),cropTint*fieldValue*(1.+.145*swathWeight*swath),fieldCover);
 // Accumulate the narrow grassy lip and shaded ditch over the projected pixel.
 float ditch=1.-smoothstep(.11-aa,.28+aa,edgeDist);
 ditch=mix(ditch,1.-smoothstep(.06,.29+aa,abs(margin-.98)),bayWeight);
 ditch*=1.-uncultivated;
 ditch*=min(1.,.24/aa)*fieldCover*(.76+.36*flecks);
 harvest=mix(harvest,vec3(.048,.058,.029)*(.74+.46*cloud),ditch*.58);
 harvest+=vec3(.043,.035,.018)*berm*fieldCover;
 float thicket=smoothstep(.7,.98,wild);
 float tufts=.51*ridgeNoise(p*.41)+.28*ridgeNoise(p*1.9)+.21*flecks;
 vec3 heath=mix(vec3(.077,.096,.031),vec3(.262,.216,.095),smoothstep(.28,.72,tufts*.72+.28*cloud));
 heath=mix(heath,vec3(.058,.075,.027)*(.6+.87*tufts),thicket*.82);
 harvest=mix(harvest,heath*(.72+.41*flecks+.37*mulch),uncultivated);
 // Ground wear follows the road coverage, independently of adjacent crop
 // rotations. Keep compacted soil visible through the broken shoulders.
 float roadPatch=ridgeNoise(p*.79+.27*flecks);
 float chippedEdge=(roadPatch-.5)*.54+(clump-.5)*.19+(flecks-.5)*.21;
 float worn=clamp(dirt+chippedEdge*(1.-abs(2.*dirt-1.)),0.,1.);
 float rut=(1.-smoothstep(.025,.21,abs(worn-.72)))*(.37+.63*roadPatch);
 float wornCore=smoothstep(.65,.99,worn);
 vec3 trackDust=mix(vec3(.227,.169,.107),vec3(.413,.321,.218),.34*roadPatch+.66*wornCore);
 vec3 lane=mix(trackDust,gravel,.22)*(.73+.31*flecks+.14*clump+.16*roadPatch-.19*rut);
 // Reddish sand, crushed granite and tufts breaking through the wheel strip.
 vec2 chipUV=mat2(.8,.6,-.6,.8)*p*2.67+cloud*.6;
 vec3 chips=soilDetail(chipUV,vec2(.5,0.),1.);
 float gritValue=dot(chips,vec3(.3,.6,.1));
 float pebbles=smoothstep(.25,.49,gritValue)*nearGround;
 float weeds=smoothstep(.55,.82,scuff*.65+roadPatch*.35)*(1.-.76*rut);
 lane*=vec3(.9,.86,.79)*(.84+.32*scuff+.36*(gritValue-.17)*nearGround);
 lane=mix(lane,vec3(.094,.108,.035)*(.67+flecks),weeds*.8);
 lane+=vec3(.17,.148,.117)*pebbles;
 harvest*=1.+nearGround*.34*(gritValue-.19);
 // Worn paths taper into earth and straw instead of running beneath the eaves.
 float wearNoise=.52*flecks+.28*clump+.2*cloud;
 float apron=smoothstep(.042,.79,shelter.b*(.68+.67*wearNoise));
 float roadside=smoothstep(.045,.38,worn)*(1.-smoothstep(.38,.89,worn));
 vec3 compact=mix(vec3(.218,.161,.108),vec3(.39,.305,.201),clump);
 // Carry the same fine mineral grain from the fields into yards and thresholds.
 compact*=.84+.22*wearNoise+.22*clamp(mulch,.0,.55);
 harvest=mix(harvest,compact,apron*.89);
 harvest=mix(harvest,vec3(.139,.132,.055)*(.65+.75*flecks),roadside*.49);
 lane=mix(lane,compact,apron*.68);
 diffuseColor.rgb=mix(mix(harvest,diffuseColor.rgb,.11),lane,smoothstep(.34,.94,worn)*(.68+.21*flecks))*(.63+.47*cloud);
 reliefHeight=nearGround*(.021*mulch+.008*clump)+.14*mix(grainLight,tufts*.43,uncultivated)+.044*berm-.027*ditch+.013*ridges*(1.-dirt)+.022*flecks-.06*rut;
 reliefHeight=mix(reliefHeight,.012*clump+.011*flecks+.013*mulch+.017*roadPatch-.014*rut,max(apron,dirt*.94));
 reliefHeight+=.019*pebbles+.016*weeds*dirt+.013*nearGround*(gritValue-.17);
 roughnessFactor=.94-.13*dirt;

 }
 }
 if(!modern){
 vec2 histUV=satelliteRect.xy+vClassificationUv*satelliteRect.zw;
 vec2 ll=histUV*vec2(.61,.31)+vec2(117.97,24.34);
 float mainland=max(smoothstep(24.530,24.533,ll.y),1.-smoothstep(118.20,118.211,ll.x));
 if(ll.x>118.285&&ll.x<118.385&&ll.y>24.534)mainland=1.;
 float coverage=step(0.,min(histUV.x,histUV.y))*step(max(histUV.x,histUV.y),1.);
 vec3 historical=texture2D(oldScene,histUV).rgb;
 diffuseColor.rgb=mix(diffuseColor.rgb,historical*vec3(1.1,1.17,1.04),coverage*mainland);
 vec2 dune=(ll-vec2(118.28,24.49))*10.;
 float shore=dockDetail?texture2D(fringe,dune).a:0.;

 vec2 gritUV=ground58*vec2(1.,.67);
 float grit=.55*ridgeNoise(gritUV*3.)+.3*ridgeNoise(gritUV*14.)+.15*ridgeNoise(gritUV*42.);
 float dockLand=smoothstep(24.535,24.54,ll.y)*(1.-smoothstep(.047,.053,abs(ll.x-118.332)));
 vec3 dockGrass=texture2D(reconstruction,gritUV/14.+.017*ridgeNoise(gritUV)).rgb;
 diffuseColor.rgb=mix(diffuseColor.rgb,dockGrass*vec3(.93,1.05,.83),dockLand*(.08+.47*(1.-smoothstep(10.,85.,cameraPosition.y))));
 diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.64,.49,.28)*(.67+grit*.59),shore);
 diffuseColor.rgb*=1.+dockLand*((grit-.5)*.86-.33*smoothstep(.58,.76,ridgeNoise(gritUV*vec2(.76,3.3))));
 diffuseColor.rgb*=mix(vec3(1.),vec3(.082,.126,.19),dockLand*(1.-shoreDay)*(.78+.084*shore));

 }
 if(!modern){
 // Foliated granite outcrops on the higher ridges, using metric terrain height.
 vec2 reliefUV=vClassificationUv;
 float meters=terrainLight.y*512.;
 float slopeFacing=abs(inverseTransformDirection(normalize(vNormal),viewMatrix).y);
 float rocky=smoothstep(14.,39.,meters)*(1.-smoothstep(.93,.994,slopeFacing));
 // Warm sun-facing shoulders, cool the lee without moving surveyed vertices.
 vec3 terrainN=inverseTransformDirection(normalize(vNormal),viewMatrix);
 float exposure=dot(terrainN.xz,normalize(vec2(-1.,-.67)));
 float shoulder=smoothstep(4.,24.,meters)*(1.-smoothstep(.94,1.,slopeFacing));
 diffuseColor.rgb*=1.+shoulder*abs(exposure)*(exposure>0.?vec3(.24,.15,.05):vec3(-.14,-.08,.025));
 float outcrop=max(smoothstep(54.,145.,meters),rocky*.86);
 vec2 canopyUV=(ground58+vec2(128.,560.))/vec2(1536.,1792.);
 float treeBase=texture2D(wildCover,canopyUV).g;
 float woodedGround=smoothstep(.03,.67,treeBase)*step(0.,min(canopyUV.x,canopyUV.y))*step(max(canopyUV.x,canopyUV.y),1.);
 diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.047,.061,.019)*(.76+.5*ridgeNoise(ground58*.72)),woodedGround*.69);

 vec2 slopeUV=mat2(.79,.61,-.61,.79)*(ground58*vec2(1.,.67))*.054;
 float warp=ridgeNoise(slopeUV*.68);
 vec2 vein=slopeUV*vec2(2.4,.68)+warp*1.7;
 float chip=ridgeNoise(vein*5.8);
 float strata=.62*ridgeNoise(vein)+.26*ridgeNoise(vein*2.6)+.12*chip;
 float canopy=.66*ridgeNoise(slopeUV*3.)+.34*ridgeNoise(slopeUV*8.);
 vec3 grove=mix(vec3(.022,.035,.012),vec3(.145,.18,.048),canopy);
 vec3 slab=soilDetail(slopeUV*3.1+warp*.8,vec2(.5,0.),outcrop);
 vec3 granite=slab*vec3(.91,.84,.71)*(.67+.57*chip);
 reliefHeight+=outcrop*(slab.g-.22)*.32;
 diffuseColor.rgb=mix(diffuseColor.rgb,mix(grove,granite,smoothstep(.39,.61,strata+rocky*.12)),outcrop);
 // Three projections of the photo-guided outcrop atlas follow the slope.
 // Change scale and bearing across the ridge without drawing patch borders.
 vec2 summit=(ground58-vec2(860.,225.))*vec2(1.,.6724);
 float massif=(1.-smoothstep(.56,1.,length(summit/vec2(178.,144.))))*smoothstep(36.,95.,meters);
 if(massif>.001){
   vec2 bed=summit+vec2(.052,.087)*meters;
   vec2 bend=vec2(ridgeNoise(bed*.042),ridgeNoise(bed*.035+11.))-.5;
   vec2 site=bed+bend*2.3;
   vec3 ledges=texture2D(taiwuAtlas,site/29.).rgb;
   vec3 blocks=texture2D(taiwuAtlas,mat2(.6,.8,-.8,.6)*site/17.7+.35).rgb;
   vec3 talus=texture2D(taiwuAtlas,mat2(.91,-.414,.414,.91)*site/10.3+.12).rgb;
   float zones=ridgeNoise(bed*.053+.22*bend);
   vec3 surfaceRock=mix(ledges,blocks,smoothstep(.34,.6,zones));
   surfaceRock=mix(surfaceRock,talus,smoothstep(.53,.79,ridgeNoise(.084*bed+6.3))*.84);
   float cover=smoothstep(.06,.46,surfaceRock.r);
   vec3 shrubs=mix(vec3(.029,.045,.012),vec3(.085,.105,.037),canopy);
   surfaceRock=mix(surfaceRock*vec3(.92,.93,.89),shrubs,(1.-cover)*(.27+.48*woodedGround));
   diffuseColor.rgb=mix(diffuseColor.rgb,surfaceRock,massif);
   reliefHeight=mix(reliefHeight,.17*surfaceRock.g+.034*chip,massif);
 }
 }
 if(!modern){
 vec2 lakeUv=(ground58+vec2(550.,412.))/vec2(2048.,1536.);
 vec4 hydro=texture2D(pond,vec2(lakeUv.x,1.-lakeUv.y));
 float pondMask=smoothstep(.04,.85,hydro.r*hydro.a);
 float ripple=sin(ground58.y*9.+sin(ground58.x*1.7)+.4*sin(ground58.x*6.3));
 float glint=.006*ripple+.008*pow(max(0.,ripple),10.)+.006*sin(ground58.x*1.8+ground58.y*.41);
 vec3 waterColour=mix(vec3(.24,.29,.17),vec3(.082,.139,.153)+glint,smoothstep(.35,1.,pondMask));
 // Expose ochre strata only on the steep sea-facing slope.
 vec2 bluffDelta=ground58-vec2(${cliff[0].toFixed(3)},${cliff[1].toFixed(3)});
 float scarp=(1.-smoothstep(.49,.997,abs(inverseTransformDirection(normalize(vNormal),viewMatrix).y)))*(1.-smoothstep(.8,1.,length(bluffDelta/vec2(70.,36.))));
 float erosion=.6*ridgeNoise(ground58*vec2(.64,1.4))+.4*ridgeNoise(ground58*4.);
 vec2 rimUV=ground58/4096.+.5;
 float rim=texture2D(trails,vec2(rimUV.x,1.-rimUV.y)).b;
 float fleck=ridgeNoise(ground58*2.8);
 float mottling=.44*ridgeNoise(ground58*.18)+.33*erosion+.23*fleck;
 vec3 turf=mix(vec3(.072,.098,.038),vec3(.346,.31,.138),mottling);
 float band=smoothstep(.02,.94,rim+.13*(mottling-.5));
 reliefHeight=mix(reliefHeight,.025*fleck,band);
 diffuseColor.rgb=mix(diffuseColor.rgb,turf,band*.72);
 if(colour){
   vec2 beachUV=(ground58+vec2(40.,120.))*3./2048.;
   float reachMask=(1.-texture2D(trails,vec2(beachUV.x,1.-beachUV.y)).a)*2.04;
   reachMask*=smoothstep(.0,.018,min(min(beachUV.x,beachUV.y),1.-max(beachUV.x,beachUV.y)));
   // Wind-blown patches interrupt the sharp transition from field to upper beach.
   float windbreak=ridgeNoise(ground58*vec2(.095,.25)+.7*erosion);
   float lower=reachMask+.25*(mottling-.5)+.19*(windbreak-.5)*smoothstep(.015,.18,reachMask);
   float wrack=smoothstep(.06,.43,lower)*(1.-smoothstep(.42,.61,lower));
   vec3 drift=mix(vec3(.39,.305,.198),vec3(.415,.311,.193),smoothstep(.43,.97,lower));
   vec3 shells=soilDetail(ground58*vec2(.25,.17)+.17*erosion,vec2(0.),lower-.12);
   drift=mix(drift,shells*vec3(1.12,1.,.83),.39)*(.71+.33*fleck+.16*erosion);
   float duneBand=smoothstep(.025,.16,lower)*(1.-smoothstep(.18,.47,lower));
   vec3 dryGrass=mix(vec3(.13,.139,.054),vec3(.34,.251,.103),windbreak);
   diffuseColor.rgb=mix(diffuseColor.rgb,dryGrass*(.66+.57*erosion),duneBand*.71);
   diffuseColor.rgb=mix(diffuseColor.rgb,drift,smoothstep(.10,.53,lower));
   diffuseColor.rgb*=1.-wrack*(.13+.15*windbreak);
   diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.13,.115,.074)*(.76+.46*fleck),outletFan(ground58*vec2(1.,.67),fleck)*.84);
 }
 float weathered=smoothstep(.018,.55,scarp*(.84+.32*erosion));
 float cliffY=abs(inverseTransformDirection(normalize(vNormal),viewMatrix).y);
 float strata=ridgeNoise(vec2(ground58.x*.31,ground58.y*2.4)+erosion*.45);
 float grainRed=.45*erosion+.34*strata+.21*fleck;
 vec3 stone=mix(vec3(.12,.022,.009),vec3(.62,.16,.058),grainRed);
 vec3 fissure=soilDetail(ground58*vec2(.19,.31)+erosion*.18,vec2(.5,0.),weathered);
 stone=mix(stone,fissure*vec3(1.12,.76,.56),.52);
 reliefHeight+=weathered*.17*(fissure.g-.24);

 // Dusty loess and dry stubble, leaving exposed red earth and water distinct.
 float dryLuma=dot(diffuseColor.rgb,vec3(.2126,.7152,.0722));
 vec3 loess=dryLuma*vec3(1.33,1.04,.67);
 diffuseColor.rgb=mix(diffuseColor.rgb,loess,.18+.1*(mottling-.5));
 diffuseColor.rgb=mix(diffuseColor.rgb,stone,weathered*.96);
 if(colour){
   float organic=smoothstep(.015,.78,shelter.g*(.72+.56*erosion+.26*fleck));
   vec3 litter=mix(vec3(.067,.072,.029),vec3(.205,.15,.071),mottling);
   diffuseColor.rgb=mix(diffuseColor.rgb,litter*(.57+.73*fleck),organic*.74);
   // A cool contact penumbra survives below the directional shadow map.
   diffuseColor.rgb*=1.-vec3(.57,.53,.46)*shelter.r;
   reliefHeight+=organic*.038*(fleck-.5);
   // Break up the last dune/field blend at walking scale, including the dry shore.
   vec2 groundMetric=ground58*vec2(1.,.67);
   float closeSoil=1.-smoothstep(.04,.23,length(fwidth(groundMetric)));
   vec2 grainUV=mat2(.84,.54,-.54,.84)*groundMetric*1.89;
   vec3 mineral=soilDetail(grainUV+.12*erosion,vec2(.5,0.),1.);
   float fissureDetail=ridgeNoise(groundMetric*16.1);
   float sandGrain=dot(mineral,vec3(.27,.62,.11));
   float broken=clamp((sandGrain-.19)*1.22+(fissureDetail-.5)*.38,-.29,.37);
   diffuseColor.rgb*=1.+broken*closeSoil;
   reliefHeight+=closeSoil*(.024*broken+.008*fissureDetail);
 }
 diffuseColor.rgb=mix(diffuseColor.rgb,waterColour,pondMask);
 if(study){
   float hazeBand=smoothstep(420.,1650.,length(vViewPosition))*(1.-.85*smoothstep(220.,700.,cameraPosition.y));
   diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.205,.212,.209),.035*hazeBand);
 }

 }
 if(modern){
 vec2 st=satelliteRect.xy+vClassificationUv*satelliteRect.zw;
 vec3 rgb=texture2D(oldScene,st).rgb;
 vec2 uvWater=(ground58+vec2(550.,412.))/vec2(2048.,1536.);
 vec4 basin=texture2D(pond,vec2(uvWater.x,1.-uvWater.y));
 rgb=mix(rgb,vec3(.037,.116,.14),.62*basin.b*basin.a);
 diffuseColor.rgb=mix(diffuseColor.rgb,rgb*1.46+.018,smoothstep(.03,.055,st.x));
 }
 #include <metalnessmap_fragment>`,
            )
            .replace(
              "#include <normal_fragment_maps>",
              `
 #include <normal_fragment_maps>
 if(study && colour && !modern){
 vec3 sx=dFdx(-vViewPosition),sy=dFdy(-vViewPosition);
 vec3 rx=cross(sy,normal),ry=cross(normal,sx);
 float det=dot(sx,rx);
 vec3 slope=(dFdx(reliefHeight)*rx+dFdy(reliefHeight)*ry)/max(abs(det),.000001);
 normal=normalize(normal-sign(det)*slope*.83);
 }
 `,
            );
      };
    }
    const toggle = $("#satellite");
    toggle.disabled = false;
    toggle.onclick = async () => {
      if (!satellite.value) {
        toggle.disabled = true;
        toggle.textContent = "載入中…";
        try {
          const tex = new T.Texture(coverImage);
          tex.needsUpdate = true;
          if (!ready) {
            tex.dispose();
            return;
          }
          tex.colorSpace = T.SRGBColorSpace;
          tex.anisotropy = anisotropy;
          maps.push(tex);
          satellite.value = tex;
        } catch {
          toggle.textContent = "重試衛星圖";
          return;
        } finally {
          toggle.disabled = false;
        }
      }
      modern.value = !modern.value;
      orthoPhoto.value=modern.value?satellite.value:oldScene;
      switchLayer();
    };
    data.progress?.(82, "建立船隊與部隊");
    ready = true;
    render();
    await rebuild.onclick();
    data.progress?.(94, "準備第一個鏡頭");
    const front = $("#front");
    front.disabled = false;
    front.onclick = async () => {
      if (cinema.front) {
        restore();
        return;
      }
      if (modern.value) toggle.click();
      if (!colour.value) await rebuild.onclick();
      overview = flat = manual = false;
      $("#view").textContent = "全域視角";
      $("#flat").textContent = "平面圖";
      if (playing) $("#play").click();
      time = 41.32;
      cinema.switchMode(true);
      cinema.showFront();
      render();
    };
    if (data.live) {
      if (!ready || !document.body.isConnected) return;
      const choose = (mode) => {
        overview = flat = manual = false;
        cinema.switchMode(true);
        if (mode === "wide") cinema.showFront();
        if (mode === "troops") cinema.trackTroops();
        if(mode==="flat"||mode==="angle"){
          cinema.switchMode(false);
          flat=mode==="flat";
        }
        for (const button of document.querySelectorAll("[data-camera]"))
          button.setAttribute("aria-pressed", String(button.dataset.camera === mode));
        render();
      };
      for (const button of document.querySelectorAll("[data-camera]"))
        button.onclick = () => choose(button.dataset.camera);
      // Exercise the first battlefield, armour and air-support material variants under the loading screen.
      for(const [i,at] of [18.5,31,36,41,47].entries()){
        if (!ready) return;
        time=storyTime(at);
        choose("guide");
        data.progress?.(95+i,"準備灘頭與空中支援");
        await new Promise(resolve=>win.requestAnimationFrame(resolve));
      }
      if (!ready) return;
      time = 0;
      choose("guide");
      data.progress?.(100, "戰場就緒");
      await new Promise(resolve=>win.requestAnimationFrame(()=>win.requestAnimationFrame(resolve)));
      document.body.classList.add("ready");
    } else if (new URLSearchParams(window.location.search).get("view") === "front") front.click();
  }

  // Small tileable procedural swatches keep the existing models usable without external assets.
  function grain(wood) {
    const data = new Uint8Array(128 * 128);
    for (let y = 0; y < 128; y++)
      for (let x = 0; x < 128; x++) {
        const fiber = wood
          ? Math.sin(y * 0.7854 + Math.sin(x * 0.098) * 1.2) * 16 -
            (y % 16 === 0 ? 45 : 0)
          : (x + y) % 2
            ? 8
            : -8;
        data[y * 128 + x] = Math.round(
          209 + fiber + 15 * Math.sin(x * 27 + y * 81),
        );
      }
    const pixels = new Uint8Array(data.length * 4);
    data.forEach((v, i) => pixels.set([v, v, v, 255], i * 4));
    const texture = new T.DataTexture(pixels, 128, 128);
    texture.wrapS = texture.wrapT = T.RepeatWrapping;
    texture.generateMipmaps = true;
    texture.minFilter = T.LinearMipmapLinearFilter;
    texture.magFilter = T.LinearFilter;
    texture.needsUpdate = true;
    maps.push(texture);
    return texture;
  }
  const plank = grain(true),
    fabric = grain(false);
  function finish(obj, map) {
    obj.material.map = map;
    obj.material.bumpMap = map;
    obj.material.bumpScale = 0.075;
    obj.material.roughness = 0.83;
  }
  const fleet = [];
  function boat(x, z, size) {
    let o = new T.Group();
    scene.add(o);
    function box(w, h, d, c, y) {
      let m = mesh(new T.BoxGeometry(w, h, d), mat(c), o);
      m.position.y = y;
      return m;
    }
    let hull = mesh(new T.CylinderGeometry(2.6, 1.7, 1.7, 8), mat(0x452c22), o);
    hull.scale.z = 2.8;
    hull.position.y = 0.6;
    box(3.8, 0.35, 10, 0xb58752, 1.5);
    box(2.8, 1.6, 2.7, 0x6f4830, 2.3).position.z = -3.6;
    box(0.25, 13, 0.25, 0x30221b, 7);
    for (let i = 0; i < 5; i++) {
      let sail = box(
        7.3 - i * 0.51,
        1.65,
        0.23,
        i % 2 ? 0x9f3822 : 0xb84929,
        4.5 + i * 1.72,
      );
      sail.rotation.y = 0.38;
      sail.position.z = 0.6 * Math.sin(i * 0.8);
    }
    detailShip(o);
    o.children
      .slice(0, 9)
      .forEach((child, i) => finish(child, i < 4 ? plank : fabric));
    o.scale.setScalar(size);
    fleet.push({ o, x, z });
  }
  const vessel = (i) => boatStation(i).scale;
  const boatScale = 0.6;
  const departureOffsets = [
    [-37, -37, -37, -35, -32],
    [-9, -9, -8, -9, -10],
    [-12, -14, -16, -33, -49],
  ];
  for(const rear of [false,true])
    for (const x of [236,289,411])
      for(let j=0;j<5;j++)boat(x+(j-2)*8+(rear?3.8:0),0,.8*boatScale);
  const tracksExtra = [];
  function label(text, x, z, color, start, end, dx = 0, dy = 0) {
    let el = document.createElement("div");
    el.className = "pin";
    el.textContent = text;
    el.style.borderColor = color;
    document.body.append(el);
    tracksExtra.push((t) => {
      if (overview) t = 0;
      let p = V(x, height(x, z) + 5, z)
        .multiply(scene.scale)
        .project(camera);
      el.hidden =
        (!overview && t < 12 && start >= 9) ||
        t < start ||
        t >= end ||
        Math.abs(p.x) > 0.96 ||
        p.y < -0.59 ||
        p.y > 0.975;
      el.style.left = (1 + p.x) * 50 + "%";
      el.style.top = (1 - p.y) * 50 + "%";
      el.style.marginLeft = dx + "px";
      el.style.marginTop = dy + "px";
    });
  }
  let blue = "#69baff",
    red = "#ff7962",
    gold = "#e5c27f";
  function block(o, w, h, d, x, y, z, c) {
    let a = mesh(new T.BoxGeometry(w, h, d), mat(c), o);
    a.position.set(x, y, z);
    return a;
  }
  function tank(x, z) {
    let g = new T.Group();
    scene.add(g);
    g.position.set(x, height(x, z) + 0.8, z);
    g.rotation.y = 0.4;
    for (let side of [-1, 1]) block(g, 3, 3, 16, side * 5, 1, 0, 0x182126);

    block(g, 11, 3, 16, 0, 3, 0, 0x526d53);
    block(g, 10, 2, 12, 0, 5, 2, 0x708f71);
    block(g, 10, 0.8, 5, 0, 4.8, -5.7, 0x779478).rotation.x = -0.5;
    rod(g, [0, 5, -1], [0, 9, -1], 4.2, 0x678869);
    block(g, 5, 3, 3, 0, 7, 2, 0x59785a);
    block(g, 3, 2.4, 2, 0, 7, -5, 0x405c46);
    rod(g, [0, 7, -5], [0, 8, -16], 0.5, 0x58715a);
    rod(g, [0, 8, -16], [0, 8.1, -17], 0.59, 0x2e4032);
    oval(g, 0, 5.55, -5.6, 1.18, 0.23, 1.3, 0x143ea6);
    oval(g, 0, 5.76, -5.6, 0.63, 0.13, 0.66, 0xffffff);
    for (let side of [-1, 1])
      oval(g, side * 4, 4.5, -7, 0.56, 0.53, 0.44, 0xf5e7bc);
    detailTank(g);
    return g;
  }
  const tanks = [tank(393, 211), tank(417, 217)];
  if (data.live) tanks.forEach((g,i)=>g.userData.number=i?"64":"66");
  const unitRingMaterials = new Set();
  // Hidden infantry have no rendered descendants. Refresh the whole pose on return.
  function updateSoldierWorld(force) {
    if (this.visible) T.Group.prototype.updateMatrixWorld.call(this, force);
  }
  function squad(x, z, enemy, count = 18) {
    let group = new T.Group();
    scene.add(group);
    let color = enemy ? 0xde4633 : 0x2979d8;
    for (let j = 0; j < count; j++) {
      let o = new T.Group();
      o.updateMatrixWorld = updateSoldierWorld;
      group.add(o);
      let a = count === 18 ? ((j % 3) - 1) * 8 : x + j * 7,
        b =
          count === 18
            ? (Math.floor(j / 3) - 1) * 8
            : z + Math.sin(j * 3.8) * 4;
      o.position.set(a, height(a, b) + 0.5, b);
      o.scale.setScalar(0.84);
      let cloth = enemy ? 0xa27344 : 0x708152;
      for (let k of [-1, 1]) {
        block(o, 1.35, 4, 1.6, k, 2, k * 0.6, cloth);
        block(o, 1, 3, 1.3, k * 2, 6, 0, cloth).rotation.x = 0.5;
      }
      block(o, 3.7, 4, 2.5, 0, 6, 0, cloth);
      block(o, 2.5, 2, 2.5, 0, 9, 0, 0xe3b282);
      let helmet = mesh(
        enemy
          ? new T.CylinderGeometry(1.62, 1.75, 1.17, 14)
          : new T.SphereGeometry(1.94, 12, 8),
        mat(enemy ? 0x997044 : 0x35412c),
        o,
      );
      helmet.scale.y = enemy ? 1 : 0.65;
      helmet.position.y = 10;
      const rifle = new T.Group();
      o.add(rifle);
      rifle.position.set(0.32, 5.95, 2.9);
      rifle.rotation.y = -0.7;
      block(rifle, 0.43, 0.63, 2.1, 0, -0.1, -2.42, 0x88502a);
      block(rifle, 0.32, 0.38, 3.9, 0, 0, 0.11, 0x794822);
      block(rifle, 0.37, 0.26, 1.5, 0, 0.21, -0.6, 0x373934);
      rod(rifle, [0, 0.17, 0.24], [0, 0.17, 3.92], 0.116, 0x292c29);
      block(rifle, 0.13, 0.26, 0.15, 0, 0.32, 3.75, 0x292c29);
      let ring = mesh(
        new T.RingGeometry(2.7, 3.4, 20),
        new T.MeshBasicMaterial({ color, side: T.DoubleSide }),
        o,
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = 0.7;
      unitRingMaterials.add(ring.material);
      detailMan(o, enemy, cloth);
      o.children.slice(0, 5).forEach((c) => finish(c, fabric));
    }
    return group;
  }
  // Small contact shadows retain the foot/track contact at night and on the ramp.
  const shadowStamp = document.createElement("canvas");
  shadowStamp.width = shadowStamp.height = 64;
  const stamp = shadowStamp.getContext("2d"),
    fade = stamp.createRadialGradient(32, 32, 0, 32, 32, 32);
  fade.addColorStop(0, "rgba(12,8,4,.92)");
  fade.addColorStop(0.48, "rgba(12,8,4,.63)");
  fade.addColorStop(1, "rgba(12,8,4,0)");
  stamp.fillStyle = fade;
  stamp.fillRect(0, 0, 64, 64);
  const contactMap = new T.CanvasTexture(shadowStamp);
  maps.push(contactMap);
  const contact = new T.InstancedMesh(
    new T.PlaneGeometry(),
    new T.MeshBasicMaterial({
      map: contactMap,
      transparent: true,
      depthWrite: false,
      opacity: 0.83,
      side: T.DoubleSide,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    }),
    1024,
  );
  contact.frustumCulled = false;
  scene.add(contact);
  const stampObj = new T.Object3D();
  function drawContacts() {
    contact.count = 0;
    function add(x, y, z, w, d, a) {
      stampObj.position.set(x, y, z);
      stampObj.rotation.set(-Math.PI / 2, a, 0, "YXZ");
      stampObj.scale.set(w, d, 1);
      stampObj.updateMatrix();
      contact.setMatrixAt(contact.count++, stampObj.matrix);
    }
    for (const { group } of [...moving, ...boarding])
      if (group.visible)
        for (const man of group.children)
          if (man.visible) {
            const p = man.position
                .clone()
                .multiplyScalar(group.scale.x)
                .add(group.position),
              k = group.scale.x * man.scale.x;
            add(p.x, p.y + 0.05, p.z, 6.4 * k, 5.2 * k, man.rotation.y);

          }
    for (const g of tanks)
      if (g.visible)
        add(
          g.position.x,
          g.position.y + .01,
          g.position.z,
          1.7,
          3.9,
          g.rotation.y,
        );
    contact.instanceMatrix.clearUpdateRanges();
    if(contact.count)contact.instanceMatrix.addUpdateRange(0,contact.count*16);
    contact.instanceMatrix.needsUpdate = true;
  }
  const tracks = [];
  function ribbon(points, start, finish, stop, red, width, land = false) {
    const c = curve(points);
    for (let layer = 0; layer < 2; layer++) {
      let g = new T.BufferGeometry(),
        verts = new Float32Array(83 * 6),
        idx = [];
      for (let i = 0; i < 82; i++) {
        let a = i * 2;
        idx.push(a, a + 1, a + 2, a + 1, a + 2, a + 3);
      }
      g.setIndex(idx);
      g.setAttribute("position", new T.BufferAttribute(verts, 3));
      let m = mesh(
        g,
        new T.MeshBasicMaterial({
          color: layer ? (red ? 0xe43520 : 0x1269d7) : 0xffe6b5,
          side: T.DoubleSide,
          transparent: true,
          depthWrite: false,
        }),
      );
      m.frustumCulled = false;
      m.renderOrder = layer + 1;
      tracks.push((t) => {
        if (land) t = time;
        let u = smooth((t - start) / (finish - start)),
          alpha = smooth((t - start) * 2) * smooth(stop - t);
        m.visible = !cinema.active && alpha > 0.005;
        if (!m.visible) return;
        m.material.opacity = alpha * (layer ? 0.97 : 0.92);
        let length = c.getLength(),
          w = width * Math.min(1, (u * length) / (width * 5)),
          head = (w * 1.64) / length,
          tail = u - head;
        for (let i = 0; i < 83; i++) {
          let f = i < 81 ? (i / 80) * tail : i === 81 ? tail : u,
            pt = c.getPointAt(f),
            dir = c.getTangentAt(f);
          let r =
            (land ? 0.54 : 1.35 - 0.65 * smooth((t - 9.4) / 3)) *
            (i === 82 ? 0 : i === 81 ? 1.18 : 0.52) *
            w *
            (layer ? 0.87 : 1);
          if (layer && i === 82) pt.addScaledVector(dir, -w * 0.36);
          for (let j = 0; j < 2; j++) {
            let s = j ? 1 : -1,
              X = pt.x + dir.z * r * s,
              Z = pt.z - dir.x * r * s;
            g.attributes.position.setXYZ(
              i * 2 + j,
              X,
              Math.max(0, height(X, Z)) +
                3 +
                layer * 0.42 +
                Math.sin(f * Math.PI) * 3,
              Z,
            );
          }
        }
        g.attributes.position.needsUpdate = true;
      });
    }
  }

  const envScene = new T.Scene(),
    env = createRegionEnvironmentSystem({
      scene: envScene,
      renderer,
      tier: "MEDIUM",
      variant: "historical",
      mode: "P3",
      time: "T0",
      weather: "W1",
    });
  const atmosphere = new T.Group();
  scene.add(atmosphere);
  atmosphere.scale.set(1, 1 / scene.scale.y, 1 / scene.scale.z);
  atmosphere.add(env.ocean.mesh, env.clouds.mesh);
  const cloudMat = env.clouds.mesh.material;
  cloudMat.vertexShader = cloudMat.vertexShader.replace(
    "vCloudWorldPosition = worldPosition.xyz;",
    "vCloudWorldPosition = worldPosition.xyz * 0.015;",
  );
  cloudMat.fragmentShader = cloudMat.fragmentShader
    .replace("0.055 + wind", "0.055 + wind + vec2(.00006,-.000035)*time")
    .replace("fieldPoint * 1.46", "fieldPoint * 1.46 + time*.00004")
    .replace("vec4(cloudColor, alpha)", "vec4(cloudColor, alpha * 0.38)");
  env.ocean.mesh.material.fragmentShader =
    env.ocean.mesh.material.fragmentShader.replace(
      "vec4(color, 1.0)",
      "vec4(mix(color,vec3(.23,.39,.375),.48),1.0)",
    );
  const water = env.ocean.mesh.material;
  // Screen-space advection keeps the swell independent of the guided camera.
  water.uniforms.heroDpr = { value: renderer.getPixelRatio() };
  water.fragmentShader =
    "uniform float heroDpr;\n" +
    water.fragmentShader
      .replace(
        "float lowFrequencyMotion",
        `
 vec2 wavePixel=gl_FragCoord.xy/heroDpr+vec2(14.,12.)*time*.001*oceanMotion;
 vec2 waveUv=vec2(dot(wavePixel,vec2(.76,-.65)),dot(wavePixel,vec2(.65,.76)));
 float lowFrequencyMotion`,
      )
      .replace(
        /float lowFrequencyMotion =[\s\S]*?vec3 seaNormal =/,
        `
 float lowFrequencyMotion=(regionEnvNoise(waveUv*.009)-.5)*.018;
 float strategicMotion=regionEnvFbm(waveUv*vec2(.008,.014))*.032;
 vec3 seaNormal =`,
      )
      .replace(
        "gl_FragColor =",
        `
 vec2 p=waveUv*vec2(.034,.16);
 float warp=regionEnvFbm(p*vec2(.85,.32));
 float ripple=regionEnvNoise(p*vec2(2.4,1.7));
 float swell=sin(p.y+warp*8.+.72*ripple);
 float chop=sin(2.37*p.y+.8*p.x+warp*14.+ripple*2.);
 float slope=.68*swell+.32*chop;
 float sparkle=.055*smoothstep(-.1,.94,slope)*ripple;
 vec3 tint=mix(vec3(.045,.17,.205),vec3(.13,.32,.34),warp);
 color=mix(color,tint,.44*enhanced*oceanWeight);
 color+=enhanced*oceanWeight*(vec3(.018,.042,.047)*slope+vec3(.27,.4,.43)*sparkle*(.44+sunGlint));
 gl_FragColor =`,
      );
  env.ocean.mesh.scale.setScalar(36);
  env.clouds.mesh.scale.setScalar(45);
  function weather() {
    const w = $("#weather").value,
      p = ENVIRONMENT_WEATHER[w];
    env.setWeather(w);
    env.setTime($("#light").value === "auto" ? "T0" : $("#light").value);
    env.setCloudControls({
      coverage: p.coverage,
      opacity: p.opacity,
      shadowStrength: p.cloudShadowStrength,
    });
    env.setDebug(
      Object.fromEntries(
        [...document.querySelectorAll("[data-env]")].map((e) => [
          e.dataset.env,
          e.checked,
        ]),
      ),
    );
    const state = env.snapshot();
    sun.color.set(state.sunColor);
    sun.intensity = state.sunIntensity * 0.72;
    sun.position
      .copy(state.sunDirection)
      .multiplyScalar(40)
      .add(sun.target.position);
    scene.fog = $("#mist").checked
      ? new T.FogExp2(0xbec9c3, Number($("#density").value) / 1000000)
      : null;
    env.ocean.setEnhanced($("#surface").value === "live");
  }
  function updateSky() {
    env.tick(performance.now(), camera.position.clone().multiplyScalar(1 / 45));
    env.ocean.mesh.position.copy(camera.position);
    env.clouds.mesh.position.set(controls.target.x, 850, controls.target.z);
  }
  $("#environment").oninput = ({ target }) => {
    if (target.id === "unitRings") {
      for (const material of unitRingMaterials)
        material.visible = target.checked;
    } else weather();
    render();
  };
  weather();
  const idle = setInterval(() => {
    // Paused cinema repaints on interaction, resize and model arrival only.
    if (ready && !playing && !cinema.active && !document.hidden) {
      updateSky();
      renderer.render(scene, camera);
    }
  }, 65);
  const point = (name) => {
    let [lon, lat] = data.poi[name];
    return [X(lon), Z(lat)];
  };
  const north = point("古寧頭北山聚落"),
    south = point("古寧頭南山聚落"),
    lin = point("林厝聚落"),
    cliff = point("北山斷崖");
  const moving = [],
    places = [];
  function tag(name, color, place = false) {
    let el = document.createElement("div");
    el.className = "pin " + (place ? "place" : "troop");
    el.style.borderColor = color;
    unitBadge(el, name);
    document.body.append(el);
    return {
      el,
      move(x, z, h, on) {
        const p = V(x, h, z).multiply(scene.scale).project(camera);
        this.x = ((p.x + 1) * win.innerWidth) / 2;
        this.y = ((1 - p.y) * win.innerHeight) / 2;
        el.hidden =
          !on ||
          Math.abs(p.z) > 1 ||
          Math.abs(p.x) > 0.99 ||
          p.y < -0.63 ||
          p.y > 0.92;
      },
    };
  }
  function layout() {
    let used = [];
    for (const el of document.querySelectorAll(
      ".pin:not(.troop):not(.place):not([hidden]),#tide:not([hidden]),aside,header",
    ))
      used.push(el.getBoundingClientRect());
    for (let a of [...places, ...moving.map((u) => u.tag)].sort(
      (a, b) =>
        Number(b.el.textContent.match(/^(雙鯉湖|北山斷崖)$/) !== null) -
        Number(a.el.textContent.match(/^(雙鯉湖|北山斷崖)$/) !== null),
    )) {
      let el = a.el;
      if (el.hidden) {
        a.slot = null;
        continue;
      }
      let w = el.offsetWidth,
        h = el.offsetHeight;
      const slots = [
        [0, -32],
        [0, -61],
        [48, -42],
        [-48, -42],
        [0, -94],
        [80, -72],
        [-80, -72],
        [0, -125],
      ];
      if (a.slot) slots.unshift(a.slot);
      let placed = false;
      for (let [x, y] of slots) {
        let l = a.x + x - w / 2,
          t = a.y + y - h / 2;
        if (
          el.textContent !== "北山斷崖" &&
          el.textContent !== "雙鯉湖" &&
          (l < 1 ||
            l + w > win.innerWidth ||
            t < 0 ||
            used.some(
              (r) =>
                r.right > l - 3 &&
                r.left < l + w + 3 &&
                r.top < t + h + 2 &&
                r.bottom > t - 2,
            ))
        )
          continue;
        if (a.slot && (a.slot[0] !== x || a.slot[1] !== y)) {
          el.animate(
            [
              { translate: a.slot[0] - x + "px " + (a.slot[1] - y) + "px" },
              { translate: "0px 0px" },
            ],
            { duration: 190, easing: "ease-out" },
          );
        }
        a.slot = [x, y];
        placed = true;
        used.push({ left: l, top: t, right: l + w, bottom: t + h });
        el.style.left = l + w / 2 + "px";
        el.style.top = t + h / 2 + "px";
        el.style.setProperty("--d", Math.hypot(x, y) + "px");
        el.style.setProperty("--a", Math.atan2(-y, -x) + "rad");
        break;
      }
      if (!placed) el.hidden = true;
    }
  }
  for (let [name, pos] of [
    ["北山", north],
    ["南山", south],
    ["林厝", lin],
    ["北山斷崖", cliff],
  ]) {
    let a = tag(name, gold, true);
    places.push(a);
    let [x, z] = pos;
    tracksExtra.push(() =>
      a.move(
        x,
        z,
        height(x, z) + 3,
        !cinema.active && time >= (name === "北山斷崖" ? 70 : 21) && !overview,
      ),
    );
  }
  function march(name, enemy, steps, until) {
    let group = squad(-7, 0, enemy),
      badge = tag((enemy ? "共 " : "國 ") + name, enemy ? red : blue),
      paths = [];
    for (let i = 1; i < steps.length; i++) {
      let [start, a] = steps[i - 1],
        [end, b, via] = steps[i],
        pts = via ? [a, via, b] : [a, b];
      if (name === "244團" && start === 46)
        pts = [a, [350, 206], [318, 174], [269, 152], b];
      if (name === "118師" && start === 39)
        pts = [a, ...pursuitRoad.slice(4).reverse()];
      if (name === "118師" && start === 51)
        pts = pursuitRoad.slice(1, 5).reverse();
      if (name === "118師" && start === 62) pts = [a, pursuitRoad[0], b];
      // Keep route arrows and the moving squads on the same dry approach.
      if (a === lin && b === north) pts = [a, [174, 67], [163, 49], b];
      if (a === lin && b === south)
        pts = [a, [161, 96], [146, 102], [130, 89], b];
      if (a === south && b === north)
        pts = [a, [108, 49], [104, 25], [119, 17], [141, 30], b];
      if (a === south && name === "14師")
        pts = [a, [106, 50], [102, 23], [115, 13], b];
      if (a !== b && start < 83)
        ribbon(pts, start, end, Math.min(until, end + 4), enemy, 10, true);
      paths.push({ start, end, c: curve(pts) });
    }
    group.userData.heading = tracksExtra.length * 2.4;
    if (name === "118師" || name === "14師")
      group.userData.cordon = name === "118師" ? 1 : -1;
    let unit = { group, enemy, tag: badge, paths };
    moving.push(unit);
    tracksExtra.push(() => {
      let s = time,
        path = paths.find((p) => p.end >= s) || paths.at(-1),
        u = smooth((s - path.start) / (path.end - path.start)),
        p = path.c.getPointAt(u);
      group.visible = s >= 16 && s >= steps[0][0] && s <= until && !overview;
      let h = height(p.x, p.z);
      group.position.set(p.x, h + 3, p.z);
      group.scale.setScalar(0.56 * (cinema.active ? 0.65 : 0.95));
      group.children.forEach((o) => {
        o.rotation.y = enemy ? 0 : Math.PI;
      });
      badge.move(p.x, p.z, h + 14, group.visible && !(enemy && s >= 83));
      if (enemy)
        group.children.forEach((o) => {
          if (o.userData.model) return;
          o.children[7].visible = s < 83;
        });
    });
    return unit;
  }
  const west = [236, beach(236) + 4],
    mid = [289, beach(289)],
    east = [411, beach(411)],
    lake = [284, 263],
    hill = [365, 246];
  march(
    "253團",
    true,
    [
      [16, west],
      [34, lin, [204, 55]],
      [55, lin],
      [65, south, [138, 94]],
      [76, north],
      [data.live ? 77.5 : 79, north],
      [data.live ? 82.3 : 83, [cliff[0], cliff[1] - 10], [160, -6]],
    ],
    86,
  );
  march(
    "251團",
    true,
    [
      [16.4, mid],
      [41, lake, [271, 190]],
      [48, lake],
      [61, lin, [225, 158]],
      [71, north],
    ],
    72,
  );
  march(
    "244團",
    true,
    [
      [16.8, east],
      [38, hill, [391, 235]],
      [46, hill],
      [57, [244, 144]],
      [64, [185, 106]],
    ],
    65,
  );
  march(
    "201師",
    false,
    [
      [15, [379, 225]],
      [25, [372, 206]],
      [42, [385, 229]],
    ],
    46,
  );
  const division = march(
    "118師",
    false,
    [
      [39, [465, 304]],
      [51, pursuitRoad[4]],
      [62, pursuitRoad[1]],
      [70, lin],
      [78, north],
      [83, [cliff[0] + 16, cliff[1] + 23]],
      [85.8, [cliff[0], cliff[1] - 10]],
    ],
    86,
  );
  march(
    "14師",
    false,
    [
      [48, point("浦頭")],
      [62, lin],
      [74, south],
      [80, [139, 14]],
      [83, [cliff[0] - 15, cliff[1] + 24]],
      [85.8, [cliff[0], cliff[1] - 10]],
    ],
    86,
  );
  // Sector symbols, not separate claims about numbered formations.
  for (const [name, x, z, end] of [
    ["安岐守軍", 232, 178, 53],
    ["湖尾守軍", 297, 239, 51],
    ["林厝守軍", 148, 110, 58],
  ]) {
    const pos = [x, z];
    march(
      name,
      false,
      [
        [16, pos],
        [end, pos],
      ],
      end,
    );
  }
  const reliefStart = [225, beach(225) + 3],
    guard = data.live ? [212, 51] : [206, 59];
  march(
    "246、259團一部",
    true,
    [
      [70, [217, 38]],
      [74, [186, 66]],
      [78, north],
    ],
    78,
  );
  const shoreGuard = march(
    "岸防分隊",
    false,
    [
      [63, [199, 98]],
      [67, guard],
      [71, guard],
      [76, [177, 40]],
    ],
    77,
  );
  const shoot = rifleFire(T, scene, moving, shoreGuard.group);
  const phases = [
    [
      0,
      0,
      "24 日夜",
      "三地登船",
      "第253團在後村、第251團在大嶝、第244團在蓮河一帶列隊登船，隨後分三路渡海。",
    ],
    [
      8,
      4,
      "24 日夜至 25 日凌晨",
      "渡海偏航",
      "各路往金門北岸靠近，登陸範圍集中在古寧頭至嚨口一帶。",
    ],
    [
      16,
      9.4,
      "25 日 01:30 前後",
      "接岸交火",
      "嚨口守軍與戰車排開火。第253團在古寧頭東側海灘上岸，第251團趨向湖尾，第244團在嚨口一帶登陸。",
    ],
    [
      23,
      12.6,
      "25 日 02:04",
      "滿潮登陸",
      "海水接近岸邊，船隻得以靠灘。登陸部隊向林厝、湖尾與觀音亭山方向發展。",
    ],
    [
      30,
      13.2,
      "25 日 破曉前",
      "退潮擱淺",
      "退潮露出灘地，船隊擱淺，無法回航接運第二梯隊。國軍在安岐、湖尾與林厝一帶阻擊。",
    ],
    [
      37,
      13.6,
      "25 日 拂曉",
      "海空支援",
      "國軍 P-51 戰機飛抵北岸，攻擊灘頭船隻。海軍中榮艦在近海以艦砲支援，船隊損失加重。",
    ],
    [
      46,
      15,
      "25 日 08:25 至中午",
      "低潮與反擊",
      "退潮至低潮，船隊失去接運能力。第118師配合戰車從南側推進，攻向嚨口、湖尾一線。",
    ],
    [
      55,
      19,
      "25 日 午後",
      "林厝爭奪",
      "第14師從浦頭向林厝推進，戰車隨第118師推進至林厝。共軍逐漸退向西北，戰鬥轉入村落。",
    ],
    [
      63,
      22,
      "25 日夜至 26 日凌晨",
      "夜間增援",
      "共軍第246、259團各派2個連增援。國軍投下照明彈，岸防部隊開火阻擊。部分援軍登岸，向古寧頭守軍靠攏。",
    ],
    [
      70,
      25,
      "26 日 清晨至午後",
      "北山攻防",
      "26 日上午，國軍空軍炸射共軍，支援林厝一帶的地面戰鬥。空地投彈為示意，實際落彈點未確認。",
    ],
    [
      79,
      31,
      "27 日 凌晨至上午",
      "共軍投降",
      "國軍從兩側進抵北山斷崖，包圍退至海岸的共軍殘部。共軍陸續繳械投降，戰役結束。",
    ],
    [86, 36],
  ];
  const cuts = phases.map((p) => p[0]),
    stages = phases.slice(0, -1).map((p) => p[3]);
  const starts = [
    [-327, Z(24.532)],
    [270, -635],
    [X(118.42), Z(24.603)],
  ];
  const contextLayer = createContextLayer({
    live:data.live, moving, outline:(data.kinmen??coast).map(([lon,lat])=>[X(lon),Z(lat)]),
    doc: document,
    scene,
    starts,
    fleet,
    ground: (x, z) => footing.surface?.(x, z),
    beach,
  });
  const lanes = starts.map(([x, z], i) =>
    curve([
      [x, z],
      ...[
        [
          [-217, -310],
          [114, -206],
          [219, -99],
        ],
        [
          [347, -293],
          [315, -139],
        ],
        [
          [856, -827],
          [726, -465],
          [518, -120],
        ],
      ][i],
      [[236, 289, 411][i], beach([236, 289, 411][i]) - 6],
    ]),
  );
  lanes.forEach((c) =>
    ribbon(
      c.points.map((p) => [p.x, p.z]),
      2.1,
      9.25,
      13,
      true,
      11,
    ),
  );
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.mouseButtons.LEFT = T.MOUSE.ROTATE;
  controls.mouseButtons.RIGHT = T.MOUSE.PAN;
  controls.mouseButtons.MIDDLE = T.MOUSE.PAN;
  controls.screenSpacePanning = false;
  controls.minPolarAngle = 0.000001;
  controls.maxPolarAngle = 1.42;
  controls.minZoom = 0.33;
  controls.maxZoom = 18;
  let manual = false,
    flat = false;
  controls.addEventListener("start", () => {
    manual = true;
    $("#follow").textContent = "回到導覽";
  });
  controls.addEventListener("change", () => {
    if (manual && ready) render();
  });
  function restore() {
    cinema.reset(data.live);
    manual = false;
    camera.zoom = 1;
    $("#follow").textContent = "重設視角";
    render();
  }
  $("#follow").onclick = restore;
  $("#flat").onclick = () => {
    cinema.switchMode(false);
    flat = !flat;
    $("#flat").textContent = flat ? "45° 斜視" : "平面圖";
    restore();
  };
  function pin(text, color) {
    let e = document.createElement("div");
    e.className = color === gold ? "pin place fixedPlace" : "pin";
    unitBadge(e, text);
    e.style.borderColor = color;
    document.body.append(e);
    return (x, z, visible, y = 6) => {
      if (text === "太武山")
        y =
          (sampleTerrainSurfaceHeight(A, 118.419237, 24.461369, 3.45) * 1000) /
            12 +
          6;
      let p = V(x, y, z).multiply(scene.scale).project(camera);
      e.hidden = !visible || Math.abs(p.x) > 0.94 || p.y < -0.53 || p.y > 0.975;
      e.style.left = 50 * (1 + p.x) + "%";
      e.style.top = 50 * (1 - p.y) + "%";
    };
  }
  // Project several island anchors so the label survives partial views.
  const lieyu = [
    [-326, 566],
    [-267, 532],
    [-386, 646],
    [-222, 666],
  ];
  const islet = landPolygons(data.regionalcoastline).find(
    (r) => r.length > 120 && r.every(([lon]) => lon > 118.2 && lon < 118.27),
  );
  if (islet)
    for (let i = 0; i < islet.length; i += 6) {
      const [lon, lat] = islet[i];
      lieyu.push([X(lon), Z(lat)]);
    }
  const islandTag = tag("烈嶼", gold, true);
  places.push(islandTag);
  tracksExtra.push(() => {
    for (const [x, z] of lieyu) {
      islandTag.move(x, z, 8, true);
      if (!islandTag.el.hidden) break;
    }
  });
  const names = [
    ["後村 · 253團", -332, -620, red, 0, 18],
    ["大嶝島 · 251團", 232, -807, red, 0, 18],
    ["廈門", -980, 25, gold, 0, 18],
    ["金門島", 620, 470, gold, 0, 19],
    ["太武山", ...point("太武山"), gold, 0, 19],
    ["古寧頭", 172, -11, gold, 20, 54],
    ["嚨口", 426, 238, gold, 20, 56],
    ["湖尾方向", 286, 266, gold, 21, 57],
    ["安岐", 244, 202, gold, 21, 65],
    ["觀音亭山", 366, 252, gold, 45, 56],
    ["雙鯉湖", 134, 60, gold, 48, 86],
    ["浦頭", 181, 207, gold, 48, 67],
  ].map(([n, x, z, c, a, b]) => [pin(n, c), x, z, a, b, n]);
  const eastCallout = pin("蓮河 · 第244團", red);
  const reliefLabel = pin("夜間增援 · 古寧頭東側", red);
  // Rasterize offshore distance once. Round joins keep the waterline continuous around bays.
  function islandTide(ring) {
    const points = ring.map(([lon, lat]) => [X(lon), Z(lat)]);
    const xs = points.map((p) => p[0]),
      zs = points.map((p) => p[1]);
    const left = Math.min(...xs) - 45,
      top = Math.min(...zs) - 45;
    const canvas = document.createElement("canvas");
    canvas.width = Math.ceil(Math.max(...xs) - left + 45);
    canvas.height = Math.ceil(Math.max(...zs) - top + 45);
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "white";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.lineJoin = "round";
    ctx.beginPath();
    for (const [x, z] of points) ctx.lineTo(x - left, z - top);
    ctx.closePath();
    for (let d = 40; d > 0; d--) {
      const n = d * 5;
      ctx.strokeStyle = "rgb(" + n + "," + n + "," + n + ")";
      ctx.lineWidth = d * 2;
      ctx.stroke();
    }
    ctx.fillStyle = "black";
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = "rgb(5,5,5)";
    ctx.stroke();
    // Inward overlap covers differences between local and regional coast sampling.
    ctx.save();
    ctx.clip();
    for (let d = 14; d >= 1; d--) {
      ctx.lineWidth = 2 * d;
      ctx.strokeStyle = "rgb(0," + Math.round((255 * (15 - d)) / 14) + ",0)";
      ctx.stroke();
    }
    ctx.restore();
    const map = new T.CanvasTexture(canvas);
    map.generateMipmaps = false;
    map.minFilter = T.LinearFilter;
    // The former Cihu channel deepens toward the centre, staying open at low tide.
    const coastFn = `const bool dockBeach=${ring === data.dadeng};uniform float landing;float depthDistance(vec2 uv,float d){
 vec2 q=vec2(${left},${top})+vec2(uv.x,1.-uv.y)*vec2(${canvas.width},${canvas.height});
 float channel=1.-smoothstep(.68,1.,length((q-vec2(94.,186.))/vec2(76.,83.)));
 float shelf=landing*(1.-smoothstep(17.,63.,distance(q,vec2(164.,-69.))));
 return max(0.,d-6.5*shelf)*(1.+channel*1.55+.65*shelf);
 }`;
    const material = new T.ShaderMaterial({
      side: T.DoubleSide,
      transparent: true,
      depthWrite: false,
      uniforms: {
        brightness: { value: 1 },
        twilight: { value: 0 },
        motion: { value: 0 },
        clock: { value: 0 },
        landing: { value: 0 },
        immersive: { value: false },
        coastMap: { value: map },
        outlets: {value:Array.from({length:3},()=>new T.Vector2(-9000,-9000))},
        surfaceAtlas: { value: null },
        reach: { value: 0 },
      },
      vertexShader:
        coastFn +
        "uniform sampler2D coastMap; uniform bool immersive; varying vec2 st,worldXZ;varying float planeD;void main(){st=uv;worldXZ=(modelMatrix*vec4(position,1.)).xz;vec3 p=position; if(immersive){vec2 shore=texture2D(coastMap,uv).rg;p.z=.47-min(42.,depthDistance(uv,shore.r*51.))*.206-.22*(1.-smoothstep(.05,.96,shore.g))*(1.-step(.001,shore.r));if(dockBeach)p.z+=.96*pow(clamp(1.-shore.g,0.,1.),1.15)*(1.-step(.001,shore.r));}planeD=(.47-p.z)/.206;gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}",
      fragmentShader:
        waveCode + swashCode +
        hullContactCode(fleet.length,scene.scale.z) +
        coastFn +
        `varying vec2 worldXZ;varying float planeD;uniform float brightness,twilight,motion,clock;uniform sampler2D coastMap,surfaceAtlas;uniform bool immersive;uniform float reach;varying vec2 st;

 ${outletShader}
 ${strandShader}
 float grain(vec2 p){
 vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 vec4 lattice=(i.x+vec4(0.,1.,0.,1.))*73.13+(i.y+vec4(0.,0.,1.,1.))*137.47;
 vec4 h=fract(sin(lattice)*43758.);
 return mix(mix(h.x,h.y,f.x),mix(h.z,h.w,f.x),f.y);
 }
 void main(){vec2 shore=texture2D(coastMap,st).rg;float d=depthDistance(st,shore.r*51.);float apron=max(0.,shore.g-shore.r)+smoothstep(.1,1.,shore.r*51.-d);
 if(immersive?(d>reach+4.||d<.01&&apron<.005):(shore.r*51.<.25||d>reach+1.))discard;
 float crest=immersive?wave(worldXZ,clock*motion)*motion:0.;
 float waterline=reach-crest*(dockBeach?1.:.69)/(${scene.scale.y}*.206);
 float edge=1.-smoothstep(.14,.95+.44*crest,abs(d-waterline));
 vec2 uvSand=st*vec2(${canvas.width},${canvas.height});
 float grit=.54*grain(uvSand*1.74)+.29*grain(uvSand*6.3)+.17*grain(uvSand*19.);
 vec3 sand=mix(vec3(.76,.66,.48),vec3(.36,.34,.27),smoothstep(.0,1.,d/max(1.,reach)))+grit*.045;
 float chips=.55*grain(uvSand*2.8+grit*.42)+.3*grain(uvSand*7.4)+.15*grain(uvSand*21.);
 float stem=grain(uvSand*vec2(23.,6.)+chips*.94);
 float patches=grain(uvSand*.63+grit);
 float turf=(1.-smoothstep(.4,5.6,d+1.9*patches))*smoothstep(.01,.65,apron+step(.01,d));
 vec3 straw=mix(vec3(.44,.425,.246),vec3(.715,.628,.395),.35*patches+.37*grit+.28*stem);
 sand=mix(sand,straw*(.87+.26*stem),turf);
 if(immersive){
 vec2 shoal=worldXZ*vec2(.49,.61)+.085*sin(worldXZ.yx*.57)+.12*patches;
 vec3 tideSand=textureGrad(surfaceAtlas,.018+.464*(1.-abs(mod(shoal,2.)-1.)),dFdx(shoal)*.464,dFdy(shoal)*.464).rgb;
 if(dockBeach)tideSand=bankSand(worldXZ);
 float wet=smoothstep(.12,.97,d/max(reach,1.)+.22*(patches-.5));
 float channel=1.-smoothstep(.013,.062,abs(grain(uvSand*.12+patches*.23)-.51));
 // Shallow runnels retain the sky reflection after the wave recedes.
 float grazing=1.-clamp(abs(cameraPosition.y)/max(.1,length(vec3(cameraPosition.xz-worldXZ,cameraPosition.y))),0.,1.);
 float runnel=channel*smoothstep(.24,.69,wet);
 float sheen=wet*(.14+.23*grazing+.11*stem)+runnel*.44;
 float strand=d-waterline;
 float backwash=1.-smoothstep(.32,3.8,abs(strand+.8+.76*(patches-.5)));
 float foamBreak=smoothstep(.22,.71,grit*.64+patches*.36);
 float lace=.46*grain(uvSand*6.2+vec2(clock*.71,clock*-.42)*motion)+.31*grain(uvSand*18.9+clock*motion)+.23*grain(uvSand*41.7);
 float surge=strand+.64*(patches-.5)+.26*(lace-.5);
 float rim=1.-smoothstep(.04,.49,abs(surge+.29));
 float bubbles=smoothstep(.29,.69,lace*.47+chips*.31+patches*.22);
 edge=max(edge*(.21+.46*foamBreak),max(rim*(.39+.57*lace),backwash*bubbles*.63))*smoothstep(.13,.66,lace);
 sand=mix(sand,vec3(.34,.292,.248)*(.89+.22*chips),wet);
 sand=mix(sand,vec3(.48,.543,.581),sheen);
 sand=mix(sand,vec3(.30,.344,.35)*(.85+.28*chips),backwash*.54);
 float ripples=strand*7.7+2.3*patches+1.8*grit;
 sand*=1.+.082*sin(ripples)*wet*(1.-smoothstep(.84,3.,fwidth(ripples)));
 sand*=clamp(.54+1.48*tideSand.g,.57,1.36);
 sand=mix(sand,sqrt(tideSand)*vec3(1.08,1.,.93),.35*(1.-wet));
 edge=max(edge,.37*smoothstep(.37,.64,grit)*(1.-smoothstep(.1,.64,abs(d-waterline+2.2+patches))));
 }
 // Reuse the actual rendered hull footprint, so seeking clears abandoned marks.
 if(immersive && d>.01 && d<reach+1.){
   float nearestKeel=4.;
   for(int i=0;i<${fleet.length};i++){
     vec2 delta=worldXZ-hulls[i].xy;
     vec2 heading=hulls[i].zw;
     float scale2=dot(heading,heading);
     if(scale2>.0001 && dot(delta,delta)<144.*scale2)
       nearestKeel=min(nearestKeel,keelRadius(delta,heading));
   }
   float damp=1.-smoothstep(.64,1.63,nearestKeel+.24*(patches-.5));
   float contact=1.-smoothstep(.51,1.04,nearestKeel);
   sand=mix(sand,vec3(.206,.182,.162)*(.83+.3*chips),damp*.58);
   sand*=1.-.47*contact;
   edge*=1.-contact;
 }
 float cover=smoothstep(.0,1.,apron+smoothstep(.0,.42,d));
 if(immersive && d<.01){
   float wind=grain(worldXZ*vec2(.11,.25)+patches*.27);
   cover=smoothstep(.09,.89,apron+.36*(wind-.5)+.17*(chips-.5));
   sand=mix(sand,straw,.41*(1.-apron));
 }
 if(dockBeach&&immersive){
 float gradient=smoothstep(.14,1.,max(apron,step(.001,d))+.14*(patches-.5)+.09*(grit-.5));
 float dry=1.-smoothstep(.0,4.8,d);
 vec3 dune=mix(vec3(.355,.34,.26),vec3(.72,.63,.455),gradient);
 sand=mix(sand,dune*(.87+.17*grit+.09*stem),dry);
 // Red and green encode opposite banks. At the antialiased edge either
 // channel may carry coverage, including fractions of the first wet texel.
 cover=max(smoothstep(.08,.63,apron+.18*(patches-.5)+.08*(chips-.5)),smoothstep(0.,.025,d));
 }
 vec3 lightTint=mix(vec3(.38,.445,.55),vec3(1.),brightness)+twilight*vec3(.15,.058,.0);
 vec3 ribbon=(immersive?lightTint:vec3(1.))*mix(sand,immersive?mix(sand,vec3(.83,.9,.89),.55+.18*grit+.28*crest):vec3(.65,.78,.76),edge);
 if(immersive && dockBeach) ribbon=mix(strandSand(worldXZ,brightness,twilight),ribbon*mix(traffic(worldXZ),1.,smoothstep(.45,1.,d/max(.1,reach))),smoothstep(.1,3.5,d));
 if(immersive && dockBeach) ribbon=mix(ribbon,surfFilm(ribbon,worldXZ,planeD,reach,clock*motion,motion,${scene.scale.y}),smoothstep(.35,1.75,d));
 if(immersive && !dockBeach && d<3.8){
   float seamWeight=1.-smoothstep(.28,3.15,d+.56*(patches-.5));
   ribbon=mix(ribbon,strandSand(worldXZ,brightness,twilight),seamWeight*(1.-edge)*.91);
 }
 if(immersive)ribbon=mix(ribbon,lightTint*vec3(.31,.309,.257)*(.81+.42*grit),outletFan(worldXZ,grit)*(.82-.42*edge));
 gl_FragColor=vec4(ribbon,immersive?cover*(1.-smoothstep(waterline,waterline+2.,d)):.82*(1.-smoothstep(reach-.38,reach+.95,d)));
 }`,
    });
    // Keep all cells within the original 40-unit tidal ribbon, plus a
    // guard ring for filtering. Black inland and white offshore tiles cannot
    // intersect the waterline, so exclude them before vertex processing.
    const spacing=ring===data.dadeng?.75:2;
    const nx = Math.ceil(canvas.width/spacing), ny = Math.ceil(canvas.height/spacing);
    const geometry = new T.PlaneGeometry(canvas.width,canvas.height,nx,ny);
    const mask = ctx.getImageData(0,0,canvas.width,canvas.height).data;
    const stride = Math.ceil(canvas.width/16);
    const marked = new Uint8Array(stride*Math.ceil(canvas.height/16));
    for(let y=0;y<canvas.height;y++){
      for(let x=0;x<canvas.width;x++){
        const i=(y*canvas.width+x)*4;
        if(mask[i]<255 && (mask[i] || mask[i+1]))
          marked[(y>>4)*stride+(x>>4)]=1;
      }
    }
    const indices=geometry.index.array;
    let count=0;
    for(let y=0;y<ny;y++){
      const row=Math.floor((y+.5)*canvas.height/ny/16)*stride;
      for(let x=0;x<nx;x++){
        const n=row+Math.floor((x+.5)*canvas.width/nx/16);
        if(!marked[n]&&!marked[n-1]&&!marked[n+1]&&!marked[n-stride]&&!marked[n+stride]&&
           !marked[n-stride-1]&&!marked[n-stride+1]&&!marked[n+stride-1]&&!marked[n+stride+1]) continue;
        const src=(y*nx+x)*6;
        for(let j=0;j<6;j++) indices[count++]=indices[src+j];
      }
    }
    geometry.setIndex(new T.BufferAttribute(indices.slice(0,count),1));
    material.forceSinglePass=true;
    const band=mesh(geometry,material);
    band.rotation.x = -Math.PI / 2;
    band.position.set(left + canvas.width / 2, 0.92, top + canvas.height / 2);
    band.userData.dadeng = ring === data.dadeng;
    return band;
  }
  const tideBands = landPolygons(data.regionalcoastline)
    .filter(
      (r) =>
        r === data.dadeng ||
        (r.length > 150 &&
          r.some(([x, y]) => x > 118.21 && x < 118.48 && y < 24.44)),
    )
    .map(islandTide);
  const waterPin = pin("當時水線", "#80ebff"),
    sandPin = pin("退潮露灘 · 船隻擱淺", gold);
  const airPin = pin("P-51", blue),
    shipPin = pin("中榮艦", blue),
    nightPin = pin("C-47 · 照明彈", blue),
    latePin = pin("B-24 / P-47", blue);
  function oval(g, x, y, z, w, h, d, c) {
    let a = mesh(new T.SphereGeometry(1, 12, 8), mat(c), g);
    a.position.set(x, y, z);
    a.scale.set(w, h, d);
    return a;
  }
  function rod(g, start, end, r, color) {
    const v = V(...end).sub(V(...start)),
      o = mesh(new T.CylinderGeometry(r, r, v.length(), 8), mat(color), g);
    o.position.copy(V(...start).addScaledVector(v, 0.5));
    o.quaternion.setFromUnitVectors(V(0, 1, 0), v.normalize());
    return o;
  }
  function detailShip(o) {
    for (let side of [-1, 1]) {
      rod(o, [0, 13, 0], [side * 2, 1.6, -4], 0.065, 0x372f22);
      rod(o, [0, 12, 0], [side * 2, 1.6, 4], 0.065, 0x372f22);
      rod(o, [side * 2.2, 1.45, -4], [side * 2.2, 1.45, 4], 0.17, 0xbd885b);
    }
    for (let i = 0; i < 6; i++)
      rod(
        o,
        [-3.8 + i * 0.26, 3.65 + i * 1.72, 1.25],
        [3.8 - i * 0.26, 3.65 + i * 1.72, -1.25],
        0.085,
        0x502b19,
      );
    block(o, 2.8, 1, 0.12, 1.4, 13, 0, 0xb43123);
    rod(o, [0, 1, -6], [0, 2, -8], 0.32, 0x533222);
  }
  function detailTank(g) {
    for (let side of [-1, 1]) {
      for (let z = -6; z <= 6; z += 3) {
        rod(g, [side * 6.45, 1.55, z], [side * 6.9, 1.55, z], 1.4, 0x727758);
        rod(g, [side * 6.91, 1.55, z], [side * 7, 1.55, z], 0.52, 0x292e24);
      }
      block(g, 3.6, 0.55, 16.5, side * 5, 3.25, 0, 0x909367);
      block(g, 1.4, 1, 3, side * 4, 5, 5, 0x564630);
    }
    rod(g, [-2, 7, 3], [-2.3, 14, 4], 0.1, 0x212322);
    rod(g, [1, 9, 1], [1, 9.6, 1], 1.8, 0x536040);
    block(g, 6, 0.5, 3, 0, 6, 6, 0x374f40);
    block(g, 7, 0.5, 3.5, 0, 4.8, 5.3, 0x303e25);
    for (let j = -2; j < 3; j++)
      block(g, 0.4, 0.4, 3, j * 1.1, 6.33, 5.3, 0x879265);
  }
  function detailMan(o, enemy, cloth) {
    const f = 1;
    for (let side of [-1, 1]) {
      block(o, 1.4, 1.9, 1.65, side, 1.45, side * 0.6, 0x423829);
      block(o, 1.23, 0.94, 0.7, side * 1.05, 5.08, 1.54, 0x633b24);
      oval(o, side, 0.52, side * 0.6 + f * 0.3, 0.83, 0.73, 1.38, 0x211e19);
      oval(o, side * 1.63, 5.45, f * 0.88, 0.52, 0.63, 0.65, 0xd1a27b);
    }
    block(o, 3.1, 3, 1.55, 0, 6.4, -f * 1.68, 0x504632);
    block(o, 3.8, 0.74, 2.75, 0, 5.12, 0, 0x403529);
    block(o, 0.65, 4.1, 0.4, -0.66, 6.41, f * 1.31, 0x624631).rotation.z = 0.41;
    oval(
      o,
      0,
      9.68,
      enemy ? 1.36 : 0,
      enemy ? 1.58 : 2.05,
      0.22,
      enemy ? 1.14 : 2.12,
      enemy ? 0x72532e : 0x283128,
    );
    block(o, 0.7, 0.58, 0.36, 0, 10.14, f * 1.84, 0xf6d79e);
  }
  function plane() {
    const g = new T.Group();
    scene.add(g);
    oval(g, 0, 0, 0, 2.35, 2.56, 17, 0xaababc);
    oval(g, 0, 1, -10, 2.24, 1.64, 6.7, 0x203e6d);
    oval(g, 0, 2.05, -2, 1.8, 1.52, 4.3, 0x234763);
    for (let side of [-1, 1]) {
      const profile = new T.Shape();
      profile.moveTo(0, -5);
      profile.lineTo(18, -2);
      profile.quadraticCurveTo(20, -1, 19, 3);
      profile.lineTo(0, 5);
      profile.closePath();
      const wing = mesh(
        new T.ExtrudeGeometry(profile, { depth: 0.6, bevelEnabled: false }),
        mat(0xc3cdd1),
        g,
      );
      wing.rotation.x = Math.PI / 2;
      wing.scale.x = side;
      wing.position.set(0, 0.42, -1);
      oval(g, side * 4, 0.5, 12, 5.7, 0.55, 2.26, 0x7d959f);
      oval(g, side * 14, 0.78, -1, 2.4, 0.21, 2.4, 0x1b519f);
      oval(g, side * 14, 1, -1, 1.1, 0.15, 1.1, 0xfff6d6);
    }
    oval(g, 0, 2.6, 12.7, 0.62, 4.6, 3.65, 0x2e5c92);
    rod(g, [0, 0, -13], [0, 0, -17], 1.8, 0x203e6d);
    const prop = new T.Group();
    g.add(prop);
    prop.position.z = -17.1;
    g.userData.prop = prop;
    for (let j = 0; j < 4; j++) {
      let a = (j * Math.PI) / 2;
      rod(
        prop,
        [0, 0, 0],
        [Math.cos(a) * 6, Math.sin(a) * 6, 0],
        0.42,
        0x192425,
      );
    }
    oval(g, 0, 0, -17.4, 1, 1, 1.55, 0x1e365b);
    return g;
  }
  let air = [plane(), plane(), plane()],
    ship = new T.Group();
  scene.add(ship);
  const shipBody = new T.Group();
  ship.add(shipBody);
  for (let k of [-1, 1]) {
    rod(shipBody, [5 * k, 4, -14], [5 * k, 4, 14], 0.34, 0xd5e7ed);
    for (let j = -2; j < 3; j++)
      block(shipBody, 1, 1, 2, 4 * k, 7, j * 2 + 5, 0x9bc1c1);
  }
  rod(shipBody, [-5, 15, 4], [5, 15, 4], 0.28, 0xecdec0);
  let hull = mesh(new T.CylinderGeometry(6, 5, 4, 8), mat(0x7895ac), shipBody);
  hull.scale.z = 4;
  block(shipBody, 10, 4, 32, 0, 3, 0, 0x9abbcb);
  block(shipBody, 8, 8, 9, 0, 7, 5, 0x274e83);
  block(shipBody, 1, 14, 1, 0, 10, 4, 0xeeeeee);
  for (let d of [-12, 13]) block(shipBody, 2, 2, 10, 0, 6, d, 0x263844);
  const tracer = mesh(
    new T.BoxGeometry(0.46, 0.46, 11),
    new T.MeshBasicMaterial({ color: 0xffcf65 }),
  );

  let tideDrop = 0;
  // Local extrema, MND File/34949 table 2. Heights are illustrative;
  // avoid interpreting the inconsistent high-water height entries on Oct 25.
  const extrema = [
    [24, 14, 2],
    [24, 20, 8],
    [25, 2, 4],
    [25, 8, 25],
    [25, 14, 49],
    [25, 20, 54],
    [26, 2, 46],
    [26, 9, 14],
    [26, 15, 36],
    [26, 21, 41],
    [27, 3, 33],
    [27, 10, 1],
    [27, 16, 23],
    [27, 22, 49],
  ].map(([day, h, m]) => (day - 24) * 1440 + h * 60 + m);
  function tideAt(minute) {
    const i = Math.min(
      extrema.length - 2,
      Math.max(
        0,
        extrema.findLastIndex((t) => t <= minute),
      ),
    );
    const f = Math.max(
      0,
      Math.min(1, (minute - extrema[i]) / (extrema[i + 1] - extrema[i])),
    );
    return { i, retreat: 0.5 - 0.5 * (i % 2 ? -1 : 1) * Math.cos(Math.PI * f) };
  }
  function events(s, t, lift, halfNow, wideNow, minute) {
    const { i, retreat } = tideAt(minute);
    tideDrop = (4.12 * retreat * 2) / 3;
    const reach = T.MathUtils.lerp(
        0.7 * (2 + retreat * 24),
        1.7 + (retreat * 4.6 * 2) / 3,
        smooth((halfNow - 145) / 255),
      ),
      width = reach;
    const sink = cinema.active ? tideDrop / scene.scale.y : 0;
    for (const band of tideBands) {
      band.material.uniforms.landing.value = smooth((s - 78) / 4);
      band.visible = true;
      band.material.uniforms.reach.value = cinema.active
        ? (0.47 + (0.52 + tideDrop) / scene.scale.y) / 0.206
        : reach;
      band.material.uniforms.immersive.value = cinema.active;
      band.position.y = cinema.active ? 0 : 0.08;
    }
    renderer.domElement.dataset.tideDrop = tideDrop.toFixed(2);
    waterPin(325, beach(325) - width - 22, s >= 25 && s < 54);
    sandPin(240, beach(240) - 20, s >= 32 && s < 54);
    $("#tide").hidden = false;
    const near =
      minute - extrema[i] < 3 ? i : extrema[i + 1] - minute < 3 ? i + 1 : -1;
    setCaption("#tideText",
      near >= 0 ? (near % 2 ? "低潮" : "滿潮") : i % 2 ? "漲潮 ↗" : "退潮 ↘");
    const format = (j) =>
      String(Math.floor(extrema[j] / 60) % 24).padStart(2, "0") +
      ":" +
      String(extrema[j] % 60).padStart(2, "0") +
      (j % 2 ? " 低潮" : " 滿潮");
    setCaption("#turns", format(i) + " · " + format(i + 1));
    const from = Math.max(
      extrema[0],
      Math.min(minute - 360, extrema.at(-1) - 720),
    );
    const curve = $("#tide path");
    if (curve.startMinute !== from) {
      curve.startMinute = from;
      curve.setAttribute(
      "d",
      Array.from(
        { length: 91 },
        (_, j) =>
          (j ? "L" : "M") +
          (10 + j * 2) +
          " " +
          (9 + tideAt(from + j * 8).retreat * 33).toFixed(2),
      ).join(" "),
    );
    }
    $("#dot").setAttribute("cx", 10 + (minute - from) / 4);
    $("#dot").setAttribute("cy", 9 + retreat * 33);
    reliefLabel(220, beach(220) - 46, s >= 63 && s < 69.5 && !overview);
    names.forEach(([fn, x, z, a, b]) =>
      fn(x, z, overview ? a === 0 : s >= a && s < b),
    );
    let naval = s >= 37 && s < 49,
      night = s >= 63 && s < 70,
      late = s >= (data.live ? 70 : 71) && s < 78,
      day = s >= 37 && s < 47;
    let x = 385 - (s - 37) * 6,
      z = -225;
    ship.userData.waterY = -sink;
    ship.scale.setScalar(0.602);
    ship.visible = naval;
    ship.position.set(x, -(cinema.active ? tideDrop / scene.scale.y : 0), z);
    ship.rotation.y = -Math.PI / 2;
    shipPin(x, z - 10, naval, 21);
    sorties(s, day, night, late);
    const { x: ax, y: ay, z: az } = air[0].position;
    airPin(ax, az, day, ay + 9);
    nightPin(ax, az, night, ay + 9);
    latePin(ax, az, late, ay + 9);
    fleet.forEach(({ o, x: wreckX }, i) => {
      const {lane:k,rear,file}=crossingStation(i);
      const {rank,wing,depth}=boatStation(i);
      let
        c = lanes[k],
        p = smooth((s - 4.2 - depth * .07) / 10.6),
        pt = c.getPointAt(p),
        dir = c.getTangentAt(p),
        bx = pt.x + (file - 2) * (11 - 3 * lift)+(rear?3.8:0);
      o.visible = s < 53;
      o.position.set(
        bx,
        1 - (s > 23 ? Math.min(1.9, sink) : sink),
        p > 0.996
          ? beach(bx) - 7
          : pt.z + departureOffsets[k][i % 5] * (1 - smooth(p / 0.23)),
      );

      if(s<16){
        const away=smooth((s-5.18)/1.08), arrival=smooth((p-.91)/.085);
        const along=(rank-4.5)*6.5;
        const lineX=c.getPointAt(0).x+along;
        const coast=k===1?dadengEdge(lineX):NaN;
        const localReach=cinema.active?(.47+(.52+tideDrop)/scene.scale.y)/.206:reach;
        const lineZ=Number.isFinite(coast)?floatAt(dadengEdge,lineX,localReach,.528*vessel(i)):
          c.getPointAt(0).z+departureOffsets[k][file];
        const finalZ=o.position.z-(rear?16:0);
        const laneX=pt.x+wing*7.6, laneZ=pt.z-depth*8.7;
        o.position.x=T.MathUtils.lerp(lineX,T.MathUtils.lerp(laneX,bx,arrival),away);
        o.position.z=T.MathUtils.lerp(lineZ,T.MathUtils.lerp(laneZ,finalZ,arrival),away);
        if(k===1&&s<8){
          const safe=floatAt(dadengEdge,o.position.x,localReach,.528*vessel(i));
          const launch=smooth((s-4.08)/1.4);
          const lead=launch*(3.4+(5-depth)*8.3);
          o.position.z=Math.max(o.position.z,safe+lead);
          o.userData.clearance=o.position.z-safe+2.1;
        }
      }else if(rear)o.position.z-=16;
      o.userData.waterY = -sink;
      o.rotation.y = Math.atan2(dir.x, dir.z);
      o.rotation.z = s < 23 ? 0 : retreat * 0.25;
      o.scale.setScalar(
        vessel(i) *
          boatScale *
          0.56 *
          (cinema.active ? 1.57 : 4.35 * (halfNow / wideNow) ** 1.15) *
          (1 - smooth((s - 45) / 8)),
      );

      o.userData.beached ??= V(wreckX, 0, beach(wreckX) - (rear?23:7));
      if (i === 12) eastCallout(bx + 120, pt.z + 55, s < 13 || overview, 12);
      if (s >= 63 && i < 3) {
        const x = 213 + i * 12,
          p = 1 - Math.pow(1 - Math.min(1, (s - 62.62 - i * 0.1) / 4.54), 1.48),
          damage = smooth((s - 68.35 - i * 0.43) / 1.8);
        o.visible = true;
        o.position.set(x, 1 - sink - damage * 1.8, -210 + (202 + beach(x)) * p);
        o.scale.setScalar(0.5768 * vessel(i));
        o.rotation.set(
          0.05 * damage,
          0.12 * (i - 1),
          damage * [1.25, 0.38, -1.1][i],
        );
        o.children.forEach((a) => {
          if (!o.userData.model && a.material?.transparent)
            a.visible = p < 0.97;
        });
      } else {
        o.rotation.x = 0;
        o.children.forEach((a) => {
          if (a.material?.transparent) a.visible = s < 16;
        });
      }
    });
  }
  let audio,
    bus,
    lastImpact = -1,
    muted = false;
  const sound = file => new win.Audio(data.audioSources?.[file] ?? data.audio + file);
  const music = sound("descent-continuous.mp3");
  music.loop = true;
  music.preload = "auto";
  music.preservesPitch = true;
  const firefight = sound("battlefield.mp3");
  firefight.preload = "auto";
  firefight.loop = true;
  const sounds = {};
  function audioStart() {
    if (muted) return;
    if (!audio) {
      audio = new win.AudioContext();
      bus = audio.createGain();
      bus.gain.value = 0.72;
      const limiter = audio.createDynamicsCompressor();
      bus.connect(limiter);
      limiter.connect(audio.destination);
      audio.createMediaElementSource(firefight).connect(bus);
      passGain = audio.createGain();
      pan = audio.createStereoPanner();
      audio.createMediaElementSource(pass).connect(passGain);
      passGain.connect(pan);
      pan.connect(bus);
      const bed = audio.createGain();
      bed.gain.value = 0.64;
      audio.createMediaElementSource(music).connect(bed);
      bed.connect(bus);
      for (const key of ["blast", "charge"])
        fetch(data.audio + (key === "charge" ? "charge-dec20" : key) + ".mp3")
          .then((r) => r.arrayBuffer())
          .then((bytes) => audio.decodeAudioData(bytes))
          .then((buf) => (sounds[key] = buf))
          .catch(console.error);
    }
    audio.resume().catch(console.error);
    music.currentTime = playTime(time) % (music.duration || 120);
    music.playbackRate = Number($("footer select").value);
    music.play().catch(() => {});
  }
  const pass = sound("flyby.mp3");
  pass.preload = "auto";
  let passGain, pan;
  function flyby(s, speed) {
    const start =
      s >= (data.live?70:71) && s < 78
        ? (data.live?70:71)
        : s >= 63 && s < 70
          ? 63
          : s >= 37 && s < 47
            ? 37
            : null;
    if (start === null) {
      if (!pass.paused) pass.pause();
      return;
    }
    const end = start===37 ? 47 : start===63 ? 70 : 78;
    const span = playTime(end)-playTime(start);
    const progress = (playTime(s)-playTime(start))/span;
    const pos = progress * 9.9;
    if (pass.paused || Math.abs(pass.currentTime - pos) > 0.37)
      pass.currentTime = pos;
    pass.playbackRate = speed * 9.9 / span;
    pan.pan.value = 0.8 - progress * 1.6;
    passGain.gain.value =
      (start === 63 ? 0.47 : 0.87) *
      smooth(progress * 6) *
      smooth((1 - progress) * 6);
    if (pass.paused) pass.play().catch(() => {});
  }
  let voices = null,
    voiceGain = null;
  function silence(keepMusic = false) {
    if (keepMusic) {
      voices?.stop();
      voices = null;
    }
    firefight.pause();
    pass.pause();
    if (!keepMusic) {
      music.pause();
      audio?.suspend();
    }
  }
  function sample(key, level, rate, pan, delay = 0, offset = 0) {
    if (!sounds[key] || muted || !playing) return;
    const src = audio.createBufferSource(),
      volume = audio.createGain(),
      stereo = audio.createStereoPanner();
    src.buffer = sounds[key];
    src.playbackRate.value = rate;
    volume.gain.value = level;
    stereo.pan.value = pan;
    src.connect(volume);
    volume.connect(stereo);
    stereo.connect(bus);
    src.start(audio.currentTime + delay, offset);
    return src;
  }
  function score(s) {
    if (!audio || muted || !playing) return;
    const speed = Number($("footer select").value);
    flyby(s, speed);
    if (data.live && music.duration && Math.abs(music.currentTime-playTime(s))>.65)
      music.currentTime=playTime(s);
    if (music.playbackRate !== speed) music.playbackRate = speed;

    // Play whole crowd takes continuously. Pausing suspends the audio clock.
    if (s >= 17.1 && s < 83 && sounds.charge) {
      if (!voices) {
        voices = audio.createBufferSource();
        voices.buffer = sounds.charge;
        voices.loop = true;
        voiceGain = audio.createGain();
        voices.connect(voiceGain);
        voiceGain.connect(bus);
        voices.start(0);
      }
      voiceGain.gain.setTargetAtTime(
        0.371 * (1 - smooth((s - 81) / 2)),
        audio.currentTime,
        0.04,
      );
    } else if (voices) {
      voices.stop();
      voices = null;
    }
    const intensity =
      smooth((s - 15.7) / 0.65) * (1 - smooth((s - 82.15) / 0.85));
    if (intensity > 0) {
      const cue = (playTime(s) - 15.7) % 40.15;
      if (firefight.paused || Math.abs(firefight.currentTime - cue) > 0.45)
        firefight.currentTime = cue;
      firefight.volume =
        intensity * (gunActive ? 0.8 : s >= 37 && s < 47 ? 0.28 : 0.5);
      firefight.playbackRate = speed;
      if (firefight.paused) firefight.play().catch(() => {});
    } else firefight.pause();
  }
  $("#sound").onclick = () => {
    muted = !muted;
    $("#sound").textContent = muted ? "開啟聲音" : "靜音";
    if (muted) silence();
    else if (playing || (!data.live && time >= 86)) audioStart();
  };
  const hits = [
    [37.45, 397],
    ...[14, 12, 10, 4, 2, 0].map((i) => {
      const x = fleet[i].x;
      return [boatHits[i], x, beach(x) - 7];
    }),
    [45.5, 195],
    [46.65, 213],
    [47.8, 218],
    ...(data.live ? [[71.65, 175, 63], [72.45, 157, 42]] : [[74, 157, 8]]),
  ];
  let sorties;
  function effects(s) {
    hits.forEach(([at, x], i) => {
      const a = s - at;
      if (
        !boatHits.includes(at) &&
        a >= 0 &&
        a < 0.22 &&
        playing &&
        !muted &&
        audio &&
        lastImpact !== i
      ) {
        lastImpact = i;
        sample(
          "blast",
          0.94,
          0.9 + 0.06 * (i % 4),
          Math.max(-0.7, Math.min(0.7, (x - 260) / 260)),
        );
      }
    });
  }
  let gunActive = false;
  const surrender = new T.Group();
  surrender.scale.setScalar(0.21);
  scene.add(surrender);
  const logMap = plank.clone();
  logMap.rotation = Math.PI / 2;
  logMap.repeat.set(2, 1);
  logMap.needsUpdate = true;
  maps.push(logMap);
  const pole = mesh(
    new T.CylinderGeometry(0.34, 0.46, 30, 16),
    new T.MeshStandardMaterial({
      color: 0xba834a,
      map: logMap,
      bumpMap: logMap,
      bumpScale: 0.11,
      roughness: 0.86,
    }),
    surrender,
  );
  pole.position.y = 15;
  const flyFlag = whiteFlag(T, surrender, maps);
  const flagText = pin("共軍投降", gold);
  // Join the division during the push from Longkou and hold at Lincuo.
  const join = division.paths[0].c.getPointAt(smooth(7 / 12));
  const approach = curve([
    [405, 214],
    [399, 211],
    [join.x, join.z],
  ]);
  // Closed track loops in tank-local space. Advance each shoe by distance travelled.
  const runningGear = tanks.map((g) => {
    const belts = new T.InstancedMesh(
      new T.BoxGeometry(1.26, 0.34, 0.72),
      new T.MeshStandardMaterial({ color: 0x574c39, roughness: 0.82 }),
      88,
    );
    belts.frustumCulled = false;
    g.add(belts);
    const shoe = new T.Object3D(),
      distance = [0];
    let prev = tankTrack(39, g === tanks[0] ? -1 : 1);
    for (let n = 1; n <= 620; n++) {
      const p = tankTrack(39 + n / 20, g === tanks[0] ? -1 : 1);
      distance.push(
        distance[n - 1] + Math.hypot(p.x - prev.x, p.z - prev.z) / 0.4368,
      );
      prev = p;
    }
    return (s) => {
      belts.visible = true;
      const step = Math.min(620, Math.max(0, (s - 39) * 20)),
        i = Math.floor(step),
        travel = T.MathUtils.lerp(
          distance[i],
          distance[Math.min(620, i + 1)],
          step - i,
        );
      const radius = 1.45,
        half = 6.45,
        span = 2 * half + Math.PI * radius;
      for (let j = 0; j < 88; j++) {
        let p = (((j % 44) * span) / 22 + travel) % (span * 2);
        const flip = p >= span ? -1 : 1;
        p %= span;
        const angle = Math.max(0, p - 2 * half) / radius;
        const z = p <= 2 * half ? p - half : half + radius * Math.sin(angle);
        shoe.position.set(
          j < 44 ? -3.39 : 3.39,
          1.56 - flip * radius * Math.cos(angle),
          flip * z,
        );
        shoe.rotation.x = -angle;
        shoe.updateMatrix();
        belts.setMatrixAt(j, shoe.matrix);
      }
      belts.instanceMatrix.needsUpdate = true;
    };
  });
  const tankText = pin("國 戰車排", blue);
  function tankTrack(s, side) {
    const path =
      s < 46
        ? { start: 39, end: 46, c: approach }
        : division.paths.find((a) => a.end >= Math.min(s, 70));
    const u = smooth((s - path.start) / (path.end - path.start)),
      p = path.c.getPointAt(u),
      v = path.c.getTangentAt(u);
    const follow = smooth((s - 39) / 7);
    const road = follow * (1 - smooth((s - 61.5) / 5));
    const separation = side * 8.1;
    return {
      x: p.x + T.MathUtils.lerp(side * 12, separation * v.x, road),
      z:
        p.z +
        T.MathUtils.lerp(
          side * 3 + follow * (19 - 12 * smooth((s - 66) / 4)),
          separation * v.z,
          road,
        ),
      v,
    };
  }
  // Half a world unit per display metre. Undo the anisotropic terrain
  // transform only on the model basis, keeping historical anchors intact.

  function fitModel(obj, scale) {
    obj.scale.setScalar(scale);
    obj.matrixAutoUpdate = false;
    obj.updateMatrix();
    correctBasis(obj.matrix,scene.scale);
  }
  function finale(s) {
    tanks.forEach((g, j) => {
      g.scale.setScalar(metre * 4.8 / 19);
      runningGear[j](s);
      const { x, z, v } = tankTrack(s, j ? 1 : -1);
      const floor = footing.surface?.(x, z);
      const y = Number.isFinite(floor) ? floor : height(x, z);
      g.position.set(x, y + 0.065, z);
      g.rotation.y =
        0.4 + smooth((s - 39) / 2) * (Math.atan2(-v.x, -v.z) - 0.4);
    });
    const p = tankTrack(s, 0);
    tankText(
      p.x + 24,
      p.z + 24,
      s >= 10 && s < 70 && !overview,
      height(p.x, p.z) + 5,
    );
    surrender.visible = s >= 83 && !overview;
    if(data.live) renderer.domElement.dataset.whiteFlag=String(surrender.visible);
    if (surrender.visible) flyFlag(s);
    surrender.position.set(cliff[0] - 9, 0.425, cliff[1] - 12);
    flagText(
      cliff[0] - 9,
      cliff[1] - 12,
      surrender.visible,
      footing(...cliff) + 14,
    );
  }

  // Independent queues avoid adding pre-departure figures to combat targeting.
  const packPrototype=marchingKit();
  const boarding = fleet.map(({ o }, k) => ({
    group: squad(-7, 0, true, deckPlaces.length+4),
    enemy: true,
    paths: [{ start: -1, end: 4.1, c: lanes[crossingStation(k).lane] }],
  }));
  boarding.forEach(({ group }, i) => (group.userData.transport = i + 1));
  function embark(s) {
    boarding.forEach(({ group }, k) => {
      const second = k < 3 && s >= 63 && s < 70;
      group.visible = (s < 16 || second) && !overview;
      if (!group.visible) return;
      const boat = fleet[k].o;
      const scale = cinema.active ? 0.273 : 0.77;
      const slope = -0.36,
        run = [19, 19, 19, 19, 19, 18, 18, 18, 19, 20, 19, 19, 20, 22, 24][k%15];
      const hull=boat.userData.variants?.[boat.userData.model];
      if(hull&&land?.relics&&!boat.userData.tackle){
        const slot=hull.userData.cargo?.[0];
        if(slot){
          const id=['coil','fishpot','fishnet'][k%3];
          const tackle=land.relics[id].clone();
          tackle.position.set(...slot);
          tackle.scale.setScalar(.81);
          tackle.name=id;
          boat.add(tackle);
          boat.userData.tackle=tackle;
        }
      }
      const seats = boat.userData.deck;
      group.scale.setScalar(scale);
      group.children.forEach((man, j) => {
        if(j>=(second?6:(seats?.length??deckPlaces.length))){man.visible=false;return;}
        const row=Math.floor(j/2), side=j%2?1:-1;
        const duration=1.45+row*.365;
        const u=Math.min(1,(s+.04)/duration);
        const span=(crossingStation(k).lane===1?13:run)+1+row*2.95;
        const d=(1-u)*span;
        const board = smooth((6.2 - d) / 6.2);
        const [deckX, deckY, deckZ] = seats?.[j] ?? [
          j % 2 ? 1 : -1,
          1.1,
          (Math.floor(j / 2) - 1) * 2.35 + 0.4,
        ];
        const seat = V(
          deckX * boat.scale.x,
          deckY * boat.scale.x,
          deckZ * boat.scale.x,
        ).applyQuaternion(boat.quaternion);
        let x = boat.position.x + T.MathUtils.lerp(-d * slope+side*.42, seat.x, board),
          z = boat.position.z + T.MathUtils.lerp(-d, seat.z, board);
        let wet = 0,
          y,
          disembark = 0;
        if (second) {
          const age = s - (67.22 + k * 0.12 + j * 0.045);
          disembark = smooth(age / 0.25);
          const leap = T.MathUtils.clamp(age / 0.37, 0, 1),
            advance = T.MathUtils.clamp(
              (age - 0.37) / (70 - 67.59 - k * 0.12 - j * 0.045),
              0,
              1,
            );
          const lane = 213 + k * 12 + (j - 2.5) * 1.18;
          const bank = beach(lane);
          const shoreZ = bank + 2 + j * 0.42;
          x =
            T.MathUtils.lerp(x, lane, leap) +
            (217 - lane + (k - 1) * 5 + (j % 2) * 2) * advance;
          z =
            T.MathUtils.lerp(z, shoreZ, leap) +
            (38 - shoreZ + (j - 3) * 1.65) * advance;
          y =
            T.MathUtils.lerp(
              boat.position.y + seat.y,
              Math.max(0.48, footing.surface(x, z) + 0.12),
              leap,
            ) +
            Math.sin(leap * Math.PI) * 2.3;
        } else {
          const shore = dadengEdge(x);
          const h = footing.surface?.(x, z);
          const gap=Number.isFinite(shore)?(z-shore)/Math.hypot(1,(dadengEdge(x+1)-dadengEdge(x-1))*.5):0;
          wet=smooth((gap+.025)/.48);
          const bottom = T.MathUtils.lerp(
            Number.isFinite(h) ? Math.max(-1, h + 0.006) : 0.52,
            cinema.active
              ? Math.max(
                  (-.52 - tideDrop - .24) / scene.scale.y,
                  0.475 - 0.206 * Math.max(0,gap-.35),
                )
              : -0.8,
            wet,
          );
          // Cross the rail amidships, then step to the assigned deck station.
          if(board>0 && board<1){
            const move=smooth((board-.47)/.53);
            const climb=smooth(board/.47);
            const [u,v]=deckStep(boat.userData.model,side,deckX,deckZ,move);
            const via=V(u,move*deckY,v).multiplyScalar(boat.scale.x).applyQuaternion(boat.quaternion);
            x=boat.position.x+T.MathUtils.lerp(-d*slope+side*.42,via.x,climb);
            z=boat.position.z+T.MathUtils.lerp(-d,via.z,climb);
          }
          y = T.MathUtils.lerp(bottom,boat.position.y+seat.y,smooth(board/.48))+.29*Math.sin(Math.PI*board);
        }
        // Rebuild recent footfalls from replay time. No accumulation on pause or seek.
        man.userData.step=null;
        if(!second && wet>.36 && board<.07 && y<.16-tideDrop/scene.scale.y){
          const phase=s*3.25+j*.355;
          const age=(phase-Math.floor(phase))/3.25;
          const delta=Math.min(s,age)*span/duration;
          man.userData.step=[x-delta*slope+.09*(Math.floor(phase)%2?1:-1),
            (z-delta)*scene.scale.z,age,j*.71+k];
        }
        man.visible = true;
        man.position.set(x / scale, y / scale, z / scale);
        man.rotation.y = second
          ? 0
          : T.MathUtils.lerp(Math.atan2(slope, 1), boat.rotation.y, board);
        man.rotation.x=boat.rotation.x*board*(second?0:1);
        man.rotation.z=boat.rotation.z*board*(second?0:1);
        fitModel(man,metre*[1.64,1.71,1.77][(j+k)%3]/(11*scale)*(second?1:1-smooth((s-15.4)/.6)));
        const rifle = man.children[7];
        rifle.visible = true;
        rifle.position.set(
          -0.4,
          6.68 + 0.15 * Math.sin(9.7 * s + j * 2.23),
          1.94,
        );
        rifle.rotation.set(-0.31, -1.25, 0.04, "YXZ");
        if (!second) {
          // Sling the rifle behind the right shoulder; keep both hands free.
          rifle.position.set(-.12,7.05,-2.25);
          rifle.rotation.set(-1.49,0,.48,"ZXY");
          if (!man.userData.sling) {
            const sling = new T.Group();
            sling.add(packPrototype.clone());
            man.add(sling);
            man.userData.sling = sling;
          }
          man.userData.sling.visible=true;
          const rig=man.userData.variants?.[man.userData.model];
          if(rig){
            const bones=rig.children[0].children[0].skeleton.bones;
            marchPose(man,bones,land?.pack,s,k*13+j,.32*Math.sin(s*9.7+j*2.23+k),board,land?.relics.pouches);
          }
        } else {
          if(man.userData.sling)man.userData.sling.visible=false;
          grip(T, man, rifle, true);
        }
        man.children[8].visible = second && disembark > .2 && $("#unitRings").checked;
      });
    });
  }
  // Coalesce simultaneous GLB downloads into a single repaint.
  let modelFrame = 0;
  function refreshModels() {
    if (!ready || playing || modelFrame) return;
    modelFrame = requestAnimationFrame(() => {
      modelFrame = 0;
      if (!playing) render();
    });
  }
  const waiting=squad(0,0,true,120);
  waiting.userData.transport=31;
  waiting.visible=false;
  function showQueue(bank,s){
    let i=0;
    bank.queue(s,(x,y,z,yaw,stride)=>{
      const man=waiting.children[i++];
      man.position.set(x,y-.012,z);man.rotation.y=yaw;
      fitModel(man,metre*[1.64,1.71,1.77][i%3]/11);
      const rifle=man.children[7];rifle.visible=true;
      rifle.position.set(-.12,7.05,-2.25);rifle.rotation.set(-1.49,0,.48,"ZXY");
      man.children[8].visible=false;
      if(!man.userData.sling){man.userData.sling=packPrototype.clone();man.add(man.userData.sling)}
      man.userData.sling.visible=true;
      const b=man.userData.variants?.[man.userData.model]?.children[0].children[0].skeleton.bones;
      if(b)marchPose(man,b,land?.pack,s,i,stride,0,land?.relics.pouches);
    });
    for(let j=0;j<waiting.children.length;j++)waiting.children[j].visible=j<i;
  }
  const units = attachUnits(
    data.units,
    tanks,
    air,
    renderer.domElement,
    refreshModels,
    [...moving, ...boarding,{enemy:true,group:waiting,paths:[]}],
    fleet,
    renderer.capabilities.getMaxAnisotropy(),
    shipBody,
  );
  // Compile flight variants against the active fog/lights and upload their
  // textures before the first pass over Beishan. Shared by all rig clones.
  const prepared = new WeakSet();
  function preflight(camera){
    for(const asset of ["b-24","p47","p51","lst","m5a1"].map(id=>units.source(id)).concat(surrender)){
      if(!asset || prepared.has(asset)) continue;
      prepared.add(asset);
      asset.traverse(node=>{
        if(!node.isMesh)return;
        for(const material of [node.material].flat()){
          for(const value of Object.values(material))if(value?.isTexture)renderer.initTexture(value);
        }
      });
      renderer.compileAsync(asset,camera,scene).catch(error=>console.warn("Replay material warmup",error));
    }
  }
  const cinema = createCinema({
    live: data.live, showQueue, waiting,
    dadengEdge,
    preflight,
    tideBands,
    boarding,
    lieyu,
    moving,
    ship,
    lin,
    south,
    locations: names.map(([, x, z, a, b, n]) => [n, x, z, a, b]),
    scene,
    renderer,
    controls,
    win,
    fleet,
    air,
    tanks,
    cliff,
    north,
    height,
    sun,
    hemi,
    smooth,
    beachZ: beach,
    render,
  });
  const navalFX = navalAction(T, scene, ship, fleet, tracer, beach);
  const battleFX = createBattleFX({
    support:contextLayer.support,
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
  });
  $("#cinema").onclick = () => {
    overview = false;
    flat = false;
    $("#view").textContent = "全域視角";
    $("#flat").textContent = "平面圖";
    cinema.switchMode(!cinema.active);
    restore();
  };
  const timeline = [
    [0, 0],
    [16, 16],
    [63, 85],
    [67.22, 90],
    [70, 96],
    ...(data.live ? [[79,109.5],[83,114]] : []),
    [86, 120],
  ];
  function convertClock(t, k) {
    const i = timeline.findIndex((p, i) => i > 0 && p[k] >= t);
    if (i < 0) return timeline.at(-1)[1 - k];
    const a = timeline[i - 1],
      b = timeline[i];
    return T.MathUtils.lerp(a[1 - k], b[1 - k], (t - a[k]) / (b[k] - a[k]));
  }
  const screenTime = (t) => convertClock(t, 0),
    storyTime = (t) => convertClock(data.live ? originalSeconds(t) : t, 1),
    playTime = (s) => data.live ? reviewSeconds(screenTime(s)) : screenTime(s),
    total = data.live ? duration : 120;
  $("#seek").max = total;
  let time = 0,
    ready = false,
    playing = false,
    overview = false,
    last = 0,
    frame;
  const shade = $("#hud").style;
  function setCaption(selector, text) {
    const el = $(selector);
    if (el.textContent !== text) el.textContent = text;
  }
  function render() {
    if (!ready) return;
    let stage = Math.min(
        10,
        cuts.findLastIndex((x) => x <= time),
      ),
      q = data.live && stage===10 && time<83 ? [79,31,"27 日 凌晨","退至北山斷崖","殘部退至斷崖下集結，國軍從兩側包圍。"] : phases[stage],
      t =
        q[1] +
        ((phases[stage + 1][1] - q[1]) * (time - q[0])) /
          (cuts[stage + 1] - q[0]);
    // Interpolate the narrative clock, not a verified event log.
    const hours = [
      1215, 1330, 1530, 1564, 1620, 1770, 1945, 2220, 2760, 3270, 4500, 4920,
    ];
    // Morning air support is described at about 09:00 on the 26th.
    const minute =
      stage === 9
        ? Math.floor(
            time < 73 ? 3270 + 50 * (time - 70) : 3420 + 180 * (time - 73),
          )
        : Math.floor(
            hours[stage] +
              ((hours[stage + 1] - hours[stage]) * (time - q[0])) /
                (cuts[stage + 1] - q[0]),
          );
    let lift = smooth((time / 16) ** 1.25),
      focus = smooth((time - 50) / 5),
      out = smooth((time - 77) / 7),
      detail = smooth((time - 23) / 8);
    shade.setProperty(
      "--shade",
      manual || flat || overview ? 0 : 1 - smooth((time - 3) / 5),
    );
    shade.setProperty(
      "--slope",
      180 - (Math.atan(0.36 / camera.aspect) * 180) / Math.PI + "deg",
    );
    if (overview) {
      lift = 0;
      focus = 0;
      out = 0;
    }
    if (overview) detail = 0;
    let yaw = flat ? 0 : -0.305 + 0.285 * lift + 0.22 * focus,
      angle = flat ? 0.00001 : 1.02 - 0.12 * lift + 0.08 * focus;
    let cx = 298 - 3 * lift - 24 * lift * (1 - detail) - focus * 110 + out * 10,
      cz = -620 + 693 * lift + detail * 82 - focus * 94 - out * 143;
    let wide = Math.max(flat ? 810 : 628, 790 / camera.aspect),
      close = Math.max(193, 278 / camera.aspect),
      final = Math.max(86, 144 / camera.aspect);
    let half =
      wide * (1 - lift) +
      lift *
        ((1 - detail) * Math.max(135, 255 / camera.aspect) +
          detail * (close * (1 - focus) + focus * final));
    if (overview) {
      cx = 170;
      cz = 0;
      half = Math.max(1320, 1700 / camera.aspect);
    }
    if (!overview) {
      cx += (flat ? 52 : 102) * (1 - lift);
      cz += (flat ? 180 : 530) * (1 - lift);
      half *= 1 - 0.21 * lift;
      const slide = smooth((screenTime(time) - 18) / 28);
      const lock = lift * (1 - smooth((screenTime(time) - 46) / 3));
      cx = T.MathUtils.lerp(cx, 291 + (north[0] - 291) * slide, lock);
      cz = T.MathUtils.lerp(cz, 116 + (north[1] - 116) * slide, lock);
      half = T.MathUtils.lerp(half, Math.max(108, 192 / camera.aspect), lock);
      const navalView =
        smooth((screenTime(time) - 46) / 3) * (1 - smooth((time - 46) / 4));
      cz -= navalView * 125;
      half += navalView * 98;
    }

    const seconds = Math.round(screenTime(time)*1e8)/1e8;
    blend.value = lift * 0.96;
    if (cartLayer.group.visible) cartLayer.tick(1, blend.value > 0.85 ? 0 : 1);
    cz *= scene.scale.z;
    if (!manual) {
      camera.left = -half * camera.aspect;
      camera.right = -camera.left;
      camera.top = half;
      camera.bottom = -half;
      camera.updateProjectionMatrix();
      camera.position.set(
        cx + 6364 * Math.sin(yaw) * Math.sin(angle),
        6364 * Math.cos(angle),
        cz + 6364 * Math.cos(yaw) * Math.sin(angle),
      );
      controls.target.set(cx, 0, cz);
      camera.lookAt(controls.target);
    }
    camera.updateMatrixWorld();
    gunActive = false;
    events(time, t, lift, half, wide, minute);
    finale(time);
    effects(time);
    battleFX.frame(time, cinema.active, () => {
      if (playing && !muted && audio) sample("blast", 0.45, 1.17, 0);
    },screenTime(time));
    $("#north").style.transform =
      "rotate(" + controls.getAzimuthalAngle() + "rad)";
    $("#units").classList.toggle("near", true);
    tracksExtra.forEach((fn) => fn(t));
    waiting.visible=cinema.active&&time<16&&!overview;
    units.update(time);
    embark(time);
    separate(
      moving,
      tanks,
      footing,
      land?.group.visible ? land.walkSpace : [],
      time,
      lakeDistance,
    );
    if(data.live && land?.walkSpace){
      renderer.domElement.dataset.clearance=JSON.stringify([land.walkSpace.checked,land.walkSpace.penetration]);
    }
    if (time > 72 && time < 76 && land.field) {
      let gap = Infinity;
      for (const { group } of moving)
        if (group.visible)
          for (const man of group.children) {
            const p = man.position
              .clone()
              .multiplyScalar(group.scale.x)
              .add(group.position);
            gap = Math.min(
              gap,
              Math.hypot(p.x - land.field.x, p.z - land.field.z),
            );
          }
      renderer.domElement.dataset.troopGap = String(gap);
    }
    for (const { group } of moving)
      if (group.visible)
        for (const man of group.children) {
          man.scale.setScalar(metre * 1.7 / (11 * group.scale.x));
        }

    for (const g of tanks) fitModel(g, g.scale.x);
    for(const [i,g] of air.entries()){
      const span=time<63?11.3:time<70?29:i===0?33.5:12.4;
      const native=time<63?36:time<70?48:i===0?55:38;
      fitModel(g, metre * span / native);
    }
    contact.material.opacity = 1;
    drawContacts();
    gunActive = shoot(time, battleFX, seconds, boarding);
    // Aiming changes yaw after the initial physical scale was applied.
    for (const {group} of moving) if (group.visible)
      for (const man of group.children) fitModel(man, man.scale.x);
    tracks.forEach((fn) => fn(t));
    navalFX.draw(time, battleFX, (fire) => {
      if (audio)
        sample(
          "blast",
          fire ? 0.88 : 0.79,
          fire ? 0.77 : 1.12,
          fire ? -0.3 : 0.32,
        );
    });
    battleFX.flush();
    score(time);
    updateSky();
    if (!cinema.active) layout();
    contextLayer.prepare(seconds);
    const date = "10/" + (24 + Math.floor(minute / 1440));
    const clock = String(Math.floor(minute / 60) % 24).padStart(2, "0") +
      ":" + String(minute % 60).padStart(2, "0");
    setCaption("#chapter", date);
    setCaption("#hour", clock);
    land?.graze(seconds);
    cinema.draw(time, camera, atmosphere, tideDrop, minute, land, seconds, (title) => {
      const lens = $("#lens");
      const caption = "　" + clock + "　" + q[3] + (q[3] === title ? "" : " ｜ " + title);
      if (lens.textContent === date + caption) return;
      const day = document.createElement("strong");
      day.textContent = date;
      lens.replaceChildren(day, caption);
    });
    contextLayer.draw(
      seconds,
      cinema.active ? cinema.camera : camera,
      cinema.active,
      flat,
      boarding,
    );
    setCaption("h1", q[3]);
    setCaption("#note", q[4]);
    const elapsed = Math.floor(playTime(time) + 1e-6);
    setCaption("time", Math.floor(elapsed / 60) + ":" +
      String(elapsed % 60).padStart(2, "0") + (data.live ? " / 2:30" : " / 2:00"));
    $("#seek").value = playTime(time);
    setCaption("#play", playing
      ? "Ⅱ 暫停"
      : time >= 86
        ? "↻ 重播"
        : "▶ 播放");
    document
      .querySelectorAll("nav button")
      .forEach((el, i) => el.classList.toggle("active", i === stage));
  }
  function resize() {
    if (!win.innerHeight) return;
    camera.aspect = win.innerWidth / win.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(win.innerWidth, win.innerHeight);
    render();
  }
  win.onresize = resize;
  resize();
  function tick(now) {
    if (!playing) return;
    time = storyTime(
      Math.min(
        total,
        playTime(time) +
          Math.max(0, Math.min(0.5, (now - last) / 1000)) *
            Number($("footer select").value),
      ),
    );
    last = now;
    if (time >= 86) {
      playing = false;
      silence(!data.live);
    }
    render();
    if (playing) frame = requestAnimationFrame(tick);
  }
  $("#play").onclick = () => {
    cancelAnimationFrame(frame);
    if (time >= 86) time = 0;
    playing = !playing;
    if (playing) audioStart();
    else silence();
    last = performance.now();
    if (playing) tick(last);
    else render();
  };
  $("#reset").onclick = () => {
    time = 0;
    overview = false;
    document.querySelector("#view").textContent = "全域視角";
    restore();
    playing = false;
    $("#play").click();
  };
  $("#view").onclick = (e) => {
    cinema.switchMode(false);
    overview = !overview;
    restore();
    e.target.textContent = overview ? "跟隨戰況" : "全域視角";
    render();
  };
  $("#seek").oninput = (e) => {
    if (!playing) silence();
    time = storyTime(+e.target.value);
    if (playing && !muted)
      music.currentTime = playTime(time) % (music.duration || 120);
    render();
  };
  $("nav").replaceChildren();
  stages.forEach((s, i) => {
    let b = document.createElement("button");
    b.textContent = data.live && i===10 ? "崖下集結與投降" : s;
    b.onclick = () => {
      if (!playing) silence();
      time = cuts[i] + 0.1;
      if (playing && !muted)
        music.currentTime = playTime(time) % (music.duration || 120);
      restore();
    };
    $("nav").append(b);
  });

  setup().catch((e) => {
    console.error(e);
    onFailure();
  });
  return () => {
    ready = false;
    playing = false;
    firefight.pause();
    firefight.removeAttribute("src");
    firefight.load();
    pass.pause();
    pass.removeAttribute("src");
    pass.load();
    music.pause();
    music.removeAttribute("src");
    music.load();
    audio?.close();
    for(const url of Object.values(data.audioSources ?? {}))
      if(url.startsWith("blob:")) win.URL.revokeObjectURL(url);
    clearInterval(idle);
    cancelAnimationFrame(modelFrame);
    cancelAnimationFrame(frame);
    land?.group.children.forEach((o) => o.dispose?.());
    units.dispose();
    cinema.dispose();
    navalFX.dispose();
    battleFX.dispose();
    controls.dispose();
    env.dispose();
    if (cartLayer && !cartLayer.group.parent) cartLayer.dispose();
    maps.forEach((m) => m.dispose());
    scene.traverse((o) => {
      o.geometry?.dispose();
      if (o.material) {
        for (const m of [o.material].flat()) m.dispose();
      }
    });
    contextLayer.dispose();
    contact.dispose();
    sun.shadow.dispose();
    renderer.dispose();
    win.onresize = null;
  };
}
