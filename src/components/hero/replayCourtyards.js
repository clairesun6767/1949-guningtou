// Interpretive Kinmen courtyard houses. Dimensions are fractions of the frontage.
// The atlas is local and deterministic, independent of terrain placement seeds.
// Shared by the tactical mesh, strategic roof batch and ground-contact mask.
export function courtyardPlan(type) {
  const court = type < 2;
  const plan = [
    [
      0,
      court ? -0.205 : 0,
      0.94,
      court ? 0.34 : type === 2 ? 0.455 : 0.37,
      type === 3 ? 0.382 : 0.315,
      true,
    ],
  ];
  if (court)
    for (const sign of [-1, 1])
      plan.push([
        sign * 0.352,
        type === 1 ? 0.135 : 0.17,
        0.234,
        type === 1 ? 0.295 : 0.365,
        type === 1 ? 0.237 : 0.266,
        false,
      ]);
  return plan;
}
export function roofProfile(x, z, w, d, h, main, earth = false) {
  const top = h + (earth ? 0.108 : main ? 0.138 : 0.091),
    span = w / 2 + 0.022;
  const at = (u, v, side, dy = 0) => [
    x + span * u,
    top +
      (h - top) * (1.23 * v - 0.23 * v * v) +
      Math.pow(Math.abs(u), 5) * (earth ? 0.006 : main ? 0.004 : 0.009) * (1 - 0.64 * v) +
      dy,
    z + side * v * (d / 2 + 0.043),
  ];
  return at;
}

export function courtyardKit(T, doc, maps) {
  const image = doc.createElement("canvas");
  image.width = 2048;
  image.height = 1024;
  const ctx = image.getContext("2d");
  let state = 1949;
  const rand = () =>
    (state = (Math.imul(1664525, state) + 1013904223) >>> 0) / 4294967296;
  function rect(x, y, w, h, color) {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w, h);
  }
  for (let id = 0; id < 8; id++) {
    ctx.save();
    ctx.translate((id % 4) * 512, Math.floor(id / 4) * 512);
    ctx.beginPath();
    ctx.rect(0, 0, 512, 512);
    ctx.clip();
    rect(
      0,
      0,
      512,
      512,
      [
        "#6b3b2b",
        "#5b5043",
        "#c3a283",
        "#472d20",
        "#231b17",
        "#322018",
        "#e1ccaa",
        "#bd945f",
      ][id],
    );
    if (id === 0) {
      for (let row = 0; row < 14; row++)
        for (let col = 0; col < 32; col++) {
          const x = col * 16,
            y = row * 37;
          rect(
            x,
            y,
            16,
            35,
            ["#c87e60", "#995c49", "#985c4e", "#b4765c", "#c6846c", "#825546"][
              Math.floor(rand() * 6)
            ],
          );
          rect(x, y, 3, 35, "#51261399");
          rect(x + 5, y, 3, 35, "#ffddae60");
          rect(x + 8, y, 4, 35, "#62291855");
          rect(x, y + 32, 16, 3, "#fde39e4a");
          rect(x, y, 16, 4, "#47221677");
        }
    }
    if (id === 1 || id === 2) {
      const stone = id === 1,
        step = stone ? 66 : 23;
      for (let y = 0; y < 512; y += step)
        for (let x = -rand() * 90; x < 512;) {
          const w = stone ? 67 + rand() * 110 : 59 + rand() * 10;
          rect(
            x + 1,
            y + 1,
            w - 3,
            step - 3,
            (stone
              ? ["#948775", "#b2a994", "#a89982", "#7e7568", "#bab4a3"]
              : ["#a45a42", "#b66b4f", "#a65c49", "#a7583d", "#b96e56"])[
              Math.floor(rand() * 5)
            ],
          );
          rect(x + 1, y + 1, w - 3, 2, "#fff4cf77");
          x += w;
        }
    }
    if (id === 3 || id === 5) {
      for (let x = 0; x < 512; x += 32) {
        rect(x, 0, 29, 512, rand() > 0.5 ? "#70432c" : "#663921");
        for (let i = 0; i < 8; i++)
          rect(x + rand() * 28, rand() * 512, 1, 190, "#d9ac7930");
      }
      if (id === 5)
        for (const x of [0, 245, 490]) {
          rect(x, 0, 22, 512, "#321d16");
          for (const y of [15, 156, 348, 488]) rect(0, y, 512, 12, "#39261c");
          if (x === 245)
            for (const dx of [-24, 43]) rect(x + dx, 240, 12, 19, "#be9a5f");
        }
    }
    if (id === 4)
      for (let i = 0; i < 512; i += 64) {
        rect(i, 0, 13, 512, "#945e3d");
        rect(i, 0, 4, 512, "#d19f69");
        rect(0, i, 512, 10, "#70462e");
      }
    // Staggered sun-dried blocks, broken edges and exposed rice straw.
    if (id === 7) {
      rect(0,0,512,512,"#937452");
      for (let row=0; row<15; row++) {
        const y = row * 35;
        for (let x = row%2 ? -17 : -2; x<512;) {
          const w = 27 + rand()*15;
          const earth = ["#d2ab78","#c99968","#dbb582","#bb9366","#c69d72"][Math.floor(rand()*5)];
          rect(x,y+2,w-1,32,earth);
          rect(x,y+2,w-2,2,"#fff2c755");
          for (let j=0;j<8;j++)
            rect(x+rand()*(w-3),y+rand()*33,2,2+rand()*7,"#7253312e");
          x += w;
        }
      }
      // Surviving patches of pale earth render soften parts of the joints.
      for (let j=0;j<38;j++) {
        const x = rand()*512, y=rand()*512;
        for(let n=0;n<68;n++) {
          const t=rand()*6.283,r=rand()*58;
          rect(x+Math.cos(t)*r,y+Math.sin(t)*r,6+rand()*10,9+rand()*15,"#e2c59654");
        }
      }
      for (let i = 0; i < 1800; i++)
        rect(rand()*512, rand()*512, 2 + rand()*9, 2, "#ffe2a549");
    }
    for (let i = 0; i < 18500; i++)
        rect(
          rand() * 512,
          rand() * 512,
          1 + rand() * 4,
          1 + rand() * 2,
          rand() > 0.5 ? "#fff5da27" : "#22180829",
        );
    // Bake broad soot, lime bloom and vertical runoff into the shared atlas.
    if ([0, 1, 2, 6, 7].includes(id)) {
      for (let i = 0; i < 140; i++) {
        const x = rand() * 512,
          y = rand() * 512,
          scale = 8 + rand() * 45;
        const tone =
          rand() < 0.38 ? "#f8e1bd11" : id === 0 ? "#413b2916" : "#45372612";
        for (let n = 0; n < 12; n++)
          rect(
            x + scale * (rand() - 0.5),
            y + scale * (rand() - 0.5),
            scale * rand(),
            scale * rand() * 0.6,
            tone,
          );
      }
      for (let j = 0; j < 180; j++) {
        const x = rand() * 512,
          w = 1 + rand() * 9,
          h = rand() ** 3 * 270;
        for (let k = 0; k < 8; k++)
          rect(x + k * 0.15, 0, w, h * (1 - k / 8), "#34251a09");
      }
      for (let k = 0; k < 36; k++) {
        rect(0, 0, 512, 2 + k * 2, "#281a1104");
        if (id !== 0) rect(0, 512 - k * 2, 512, k * 2, "#423b2903");
      }
    }
    ctx.restore();
  }
  const map = new T.CanvasTexture(image);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 4;
  maps.push(map);
  const mat = new T.MeshLambertMaterial({
    map,
    vertexColors: true,
    side: T.DoubleSide,
  });
  // Dust accumulates on stone courses and the lower wall, with the same
  // ochre as the packed yard. Local coordinates are shared across both LODs.
  mat.onBeforeCompile = (shader) => {
    shader.vertexShader =
      "varying vec3 wallPoint; varying float finishId;\n" +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\nwallPoint=position;finishId=mod(floor(abs(instanceMatrix[3].x*11.+instanceMatrix[3].z*7.)),3.);",
      );
    shader.fragmentShader =
      "varying vec3 wallPoint; varying float finishId;\n" +
      shader.fragmentShader.replace(
        "#include <color_fragment>",
        `
        #include <color_fragment>
        vec2 lime=vec2(wallPoint.x+wallPoint.z,wallPoint.y)*vec2(39.,58.);
        float weather=sin(lime.x+finishId*3.+1.8*sin(lime.y))*.32+.34*sin(lime.y*2.3+sin(lime.x*2.));
        vec3 wash=finishId<.5?vec3(.92,.86,.83):finishId<1.5?vec3(.81,.84,.88):vec3(.88,.82,.72);
        float oldLime=finishId<.5?smoothstep(.21,.54,weather):finishId<1.5?smoothstep(.09,.49,-weather):smoothstep(.12,.46,weather+sin(lime.x*.38)*.25);
        diffuseColor.rgb=mix(diffuseColor.rgb*wash,vec3(.31,.25,.184),oldLime*.29);
        float deposit=1.-smoothstep(.018,.155,wallPoint.y+.013*sin(45.*(wallPoint.x+wallPoint.z)));
        float lightness=dot(diffuseColor.rgb,vec3(.23,.68,.09));
        diffuseColor.rgb=mix(diffuseColor.rgb,lightness*vec3(1.08,1.,.91),mix(.45,.76,1.-smoothstep(.09,.17,wallPoint.y)));
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.158,.107,.057)*(.5+lightness),deposit*.53);
      `,
      );
  };
  function build(type, detailed, style=0) {
    const pos = [],
      uv = [],
      rgb = [],
      index = [];
    const tileTone = [0xffefe6, 0xe1d8d3, 0xffe1cf, 0xffd5b9][type];
    function face(a, b, c, d, id, tone = 0xffffff, repeat = 1) {
      const start = pos.length / 3,
        col = new T.Color(tone);
      for (const v of [a, b, c, d]) {
        pos.push(...v);
        const shade =
          id === 0 ? 1 : 0.68 + 0.32 * Math.min(1, Math.max(0, v[1] * 6));
        rgb.push(col.r * shade, col.g * shade, col.b * shade);
      }
      for (const [u, v] of [
        [0, 0],
        [1, 0],
        [1, 1],
        [0, 1],
      ])
        uv.push(
          ((id % 4) + 0.009 + u * 0.982 * repeat) / 4,
          1 - (Math.floor(id / 4) + 0.991 - v * 0.982) / 2,
        );
      index.push(start, start + 1, start + 2, start, start + 2, start + 3);
    }
    function box(x, y, z, w, h, d, id, tone) {
      const a = x - w / 2,
        b = x + w / 2,
        l = z - d / 2,
        r = z + d / 2,
        t = y + h;
      face([a, y, r], [b, y, r], [b, t, r], [a, t, r], id, tone);
      face([b, y, l], [a, y, l], [a, t, l], [b, t, l], id, tone);
      face([b, y, r], [b, y, l], [b, t, l], [b, t, r], id, tone);
      face([a, y, l], [a, y, r], [a, t, r], [a, t, l], id, tone);
      face([a, t, r], [b, t, r], [b, t, l], [a, t, l], id, tone);
    }
    function hall(x, z, w, d, h, main) {
      const front = z + d / 2,
        span = w / 2 + 0.022;
      box(x, -0.13, z, w + 0.014, 0.22, d + 0.014, 1);
      box(x, 0.09, z, w, h - 0.09, d, type === 2 || type === 3 ? 7 : type === 1 || !main ? 6 : 2, 0xf3e6d4);
      box(x, h - 0.032, z, w + 0.028, 0.032, d + 0.055, 3, 0x735849);
      for (const sign of [-1, 1]) {
        const X = x + (sign * w) / 2;
        const edge = X + sign * 0.012;
        box(X, 0.083, z, 0.022, h - 0.083, d + 0.012, 1, 0xe6d4bd);
        box(X, 0.116, z, 0.025, h - 0.14, d - 0.04, type >= 2 ? 7 : 2, 0xfad8bf);
        box(X, h - 0.047, z, 0.028, 0.024, d + 0.025, 6);
        box(X, 0.098, z, 0.031, 0.018, d + 0.024, 6);
        const grate = edge + sign * 0.009;
        face(
          [grate, 0.147, z - 0.041],
          [grate, 0.147, z + 0.041],
          [grate, h - 0.075, z + 0.041],
          [grate, h - 0.075, z - 0.041],
          4,
        );
        box(edge, 0.135, z, 0.024, 0.012, 0.109, 6);
        box(edge, h - 0.075, z, 0.023, 0.012, 0.11, 6);
        if (main && sign === 1) {
          for (const side of [-1, 1]) {
            const u = x + side * w * 0.29,
              rear = z - d / 2;
            box(u, 0.14, rear, 0.124, 0.127, 0.018, 6);
            face(
              [u - 0.048, 0.153, rear - 0.011],
              [u + 0.048, 0.153, rear - 0.011],
              [u + 0.048, 0.25, rear - 0.011],
              [u - 0.048, 0.25, rear - 0.011],
              4,
            );
            box(u, 0.263, rear, 0.148, 0.012, 0.035, 3);
          }
        }
      }
      // Concave tile courses, upturned lime verges and a raised saddle ridge.
      const arc = detailed ? 12 : 6,
        rows = detailed ? 4 : 2;
      const base = roofProfile(x,z,w,d,h,main,type>=2);
      const hall=main && type<2;
      const at=(u,v,side,dy=0)=>{
        const p=base(u,v,side,dy);
        if(hall && style===5){
          const lift=Math.pow(Math.abs(u),6)*(1-v)**2;
          p[1]+=.061*lift;
          p[0]+=.035*u*lift;
        }
        return p;
      };
      // The plaster verge shares its lower edge with each roof course.
      // Its cross-section, sloping face and coping belong to the house mesh.
      if(hall && style!==5)for(const end of [-1,1])for(const side of [-1,1]){
        const crown=t=>[
          .068*Math.sqrt(Math.max(0,1-t*t)),
          .084*Math.max(0,1-6*Math.max(0,t-.29)),
          .074*Math.exp(-t*t*15)+.029*Math.exp(-((t-.58)**2)*60),
          .092*Math.max(0,1-2.5*t)+.035*Math.max(0,1-6*Math.abs(t-.51)),
          .052*Math.max(0,1-4*Math.max(0,t-.48))
        ][style];
        const verge=(v,inside,top)=>{
          const p=at(end,v,side);
          p[0]-=end*inside*.027;
          p[1]+=top?.015+crown(v*2.1):-.022;
          return p;
        };
        const count=detailed?24:12;
        for(let i=0;i<count;i++){
          const a=i/count,b=(i+1)/count;
          for(const n of [0,1])face(verge(a,n,0),verge(b,n,0),verge(b,n,1),verge(a,n,1),6,0xe1d4bc);
          face(verge(a,0,1),verge(b,0,1),verge(b,1,1),verge(a,1,1),0,0xb8957e);
        }
      }
      for (const sign of [-1, 1])
        for (const side of [-1, 1]) {
          const u = (sign * (w / 2 + 0.01)) / span;
          for (let n = 0; n < rows; n++) {
            const a = at(u, n / rows, side),
              b = at(u, (n + 1) / rows, side);
            face(
              [a[0], h - 0.024, a[2]],
              [b[0], h - 0.024, b[2]],
              b,
              a,
              type >= 2 ? 7 : 6,
              0xd9c5ad,
            );
            const ox = sign * 0.003;
            face(
              [a[0] + ox, a[1] - 0.025, a[2]],
              [b[0] + ox, b[1] - 0.025, b[2]],
              [b[0] + ox, b[1], b[2]],
              [a[0] + ox, a[1], a[2]],
              2,
            );
          }
        }
      for (let j = 0; j < arc; j++) {
        const a = (2 * j) / arc - 1,
          b = (2 * (j + 1)) / arc - 1;
        for (const side of [-1, 1]) {
          for (let r = 0; r < rows; r++) {
            const l = r / rows,
              m = (r + 1) / rows;
            face(
              at(a, m, side),
              at(b, m, side),
              at(b, l, side),
              at(a, l, side),
              0,
              tileTone,
            );
            const u0 = (a + 1) * 0.5,
              u1 = (b + 1) * 0.5;
            uv.splice(
              uv.length - 8,
              8,
              ...[u0, m, u1, m, u1, l, u0, l].map((n, i) =>
                i % 2 ? 1 - (0.01 + 0.98 * n) / 2 : (0.01 + 0.98 * n) / 4,
              ),
            );
          }
          face(
            at(a, 1, side, -0.016),
            at(b, 1, side, -0.016),
            at(b, 1, side),
            at(a, 1, side),
            3,
          );
          const ridge = (u, k) => {
            const p = at(u, 0, side, k);
            p[2] += side * 0.014;
            return p;
          };
          face(
            ridge(a, -0.01),
            ridge(b, -0.01),
            ridge(b, 0.023),
            ridge(a, 0.023),
            6,
          );
          face(
            ridge(a, 0.023),
            ridge(b, 0.023),
            at(b, 0, side, 0.031),
            at(a, 0, side, 0.031),
            0,
          );
        }
      }
      for (const side of [-1, 1])
        for (const end of [-1, 1]) {
          const u = end * (1 - 0.018 / span);
          face(
            at(end, 1, side, 0.01),
            at(u, 1, side, 0.01),
            at(u, 0, side, 0.01),
            at(end, 0, side, 0.01),
            6,
          );
        }
      function inset(u, w, y, t, id) {
        if (type >= 2 && id === 4) {
          // Thick mud jambs around a shadowed opening with individual slats.
          box(u,y-.01,front+.004,w+.024,t+.022,.018,3,0x7e694e);
          box(u,y,front+.014,w,t,.004,4,0x33271d);
          for(let i=-2;i<=2;i++)
            box(u+i*w/6,y,front+.018,.0045,t,.006,3,0xffe8ae);
          box(u,y-.011,front+.022,w+.034,.011,.029,1);
          return;
        }
        box(u, y - 0.012, front + 0.004, w + 0.022, t + 0.026, 0.014, type>=2 ? 3 : 6);
        face(
          [u - w / 2, y, front + 0.012],
          [u + w / 2, y, front + 0.012],
          [u + w / 2, y + t, front + 0.012],
          [u - w / 2, y + t, front + 0.012],
          id,
        );
        if (detailed)
          box(u, y + t + 0.009, front + 0.016, w + 0.043, 0.014, 0.036, 3);
      }
      if (main) {
        const doorTop = Math.max(.304, h - .036);
        inset(x, 0.15, 0.048, doorTop - .048, 5);
        if (type >= 2) {
          // Exposed stone footing, earthen corner piers and timber lintel.
          for (const sign of [-1, 1]) {
            box(x + sign*w*.46, .065, front, .064, h-.08, .049, 7, 0xe6c697);
            box(x + sign*w*.29, .036, front+.008, w*.38, .068, .045, 1);
          }
          box(x, doorTop, front+.026, .245, .018, .049, 3);
          if (detailed) {
            for (const side of [-1,1]) for (let j=0;j<6;j++) {
              const offset=.108+j*.061;
              box(x+side*offset,.012,front+.023,.059,.058+.012*Math.sin(j*3.7),.036,1,0xb6a790);
            }
            for(let j=-7;j<=7;j++)
              box(x+j*.063,h-.039,front+.031,.017,.018,.074,3);
          }
        }
        for (const sign of [-1, 1]) {
          inset(x + sign * w * 0.275, type >= 2 ? .103 : .1, .151, type >= 2 ? .103 : h - .219, 4);
          if (detailed) {
            box(
              x + sign * 0.122,
              0.045,
              front + 0.029,
              0.022,
              h - 0.061,
              0.022,
              3,
            );
            box(x + sign * 0.122, 0.024, front + 0.029, 0.033, 0.047, 0.033, 1);
          }
        }
        box(x, 0.002, front + 0.033, 0.24, 0.062, 0.083, 1);
      } else inset(x, 0.085, 0.115, 0.091, 4);
    }
    for (const roof of courtyardPlan(type)) hall(...roof);
    if (type < 2) {
      if (type === 1) {
        for (const side of [-1, 1])
          box(side * 0.106, 0.0, 0.344, 0.032, 0.213, 0.046, 1);
        box(0, 0.193, 0.344, 0.249, 0.036, 0.06, 3);
        box(0, 0.228, 0.344, 0.295, 0.019, 0.104, 0);
        box(0, 0.247, 0.344, 0.241, 0.012, 0.036, 6);
      }
      box(0, -0.026, 0.164, 0.475, 0.039, 0.377, 1, 0xb1a294);
      for (const sign of [-1, 1]) {
        box(sign * 0.171, 0.003, 0.347, 0.153, 0.117, 0.028, 6);
        box(sign * 0.171, 0.12, 0.347, 0.159, 0.021, 0.046, 0);
      }
    }
    const geo = new T.BufferGeometry();
    for (const [name, values, n] of [
      ["position", pos, 3],
      ["color", rgb, 3],
      ["uv", uv, 2],
    ])
      geo.setAttribute(name, new T.Float32BufferAttribute(values, n));
    geo.setIndex(index);
    geo.computeVertexNormals();
    geo.computeBoundingBox();
    return geo;
  }
  return [0, 1, 2, 3].map((type) => {
    const geometry = build(type, true);
    return {
      type,
      mat,
      box: geometry.boundingBox,
      o: { geometry, matrixWorld: new T.Matrix4() },
      mid: build(type, false),
      variants:type<2?Array.from({length:5},(_,i)=>({
        type,mat,mid:build(type,false,i+1),o:{geometry:build(type,true,i+1)}
      })):[],
    };
  });
}

// One continuous strip per unobstructed side. Use the house atlas for
// granite, weathered lime and the shallow terracotta coping.
export function yardWallGeometry(T, runs, scale) {
  const xyz = [],
    rgb = [],
    uv = [],
    indices = [];
  for (const run of runs) {
    const [x0, , z0, a] = run[0];
    const c = Math.cos(a),
      s = Math.sin(a);
    const length = run.length * 0.65;
    const age = 0.5 + 0.5 * Math.sin(x0 * 2.43 + z0 * 4.71);
    const top = 0.395 + 0.078 * age;
    const joints = Array.from({ length: run.length + 1 }, (_, i) => {
      const t = 0.65 * i - 0.325;
      const left = run[Math.max(0, i - 1)][1],
        right = run[Math.min(run.length - 1, i)][1];
      return [x0 + t * s, (left + right) * 0.5, z0 + (t * c) / scale.z];
    });
    function point(i, u, v) {
      const [x, y, z] = joints[i];
      return [x + u * c, y + v / scale.y, z - (u * s) / scale.z];
    }
    function face(points, tile, shade, u0, u1, v0, v1) {
      const base = xyz.length / 3;
      for (const [j, p] of points.entries()) {
        xyz.push(...p);
        const u = j === 0 || j === 3 ? u0 : u1,
          v = j < 2 ? v0 : v1;
        uv.push(
          ((tile % 4) + 0.012 + 0.976 * u) / 4,
          1 - (Math.floor(tile / 4) + 0.988 - 0.976 * v) / 2,
        );
        const light = shade * (j < 2 ? 0.86 : 1);
        rgb.push(light, light * 0.96, light * 0.9);
      }
      indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
    }
    const surface = age > 0.48 ? 6 : 1;
    for (const [bottom, upper, w, tile, shade] of [
      [-0.21, 0.115, 0.147, 1, 0.69],
      [0.115, top, 0.129, surface, surface === 6 ? 0.58 : 0.94],
      [top, top + 0.048, 0.163, 0, 0.84],
    ]) {
      for (let i = 0; i < run.length; i++) {
        const u0 = (i * 0.65) / length,
          u1 = ((i + 1) * 0.65) / length;
        for (const side of [-1, 1]) {
          const u = side * w;
          face(
            [
              point(i, u, bottom),
              point(i + 1, u, bottom),
              point(i + 1, u, upper),
              point(i, u, upper),
            ],
            tile,
            shade,
            u0,
            u1,
            0.14,
            0.14 + (upper - bottom) * 1.6,
          );
        }
        face(
          [
            point(i, -w, upper),
            point(i + 1, -w, upper),
            point(i + 1, w, upper),
            point(i, w, upper),
          ],
          tile,
          shade,
          u0,
          u1,
          0.23,
          0.23 + w * 2,
        );
      }
      for (const i of [0, run.length])
        face(
          [
            point(i, -w, bottom),
            point(i, w, bottom),
            point(i, w, upper),
            point(i, -w, upper),
          ],
          tile,
          shade,
          0.23,
          0.48,
          0.14,
          0.14 + (upper - bottom) * 1.6,
        );
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(xyz, 3));
  g.setAttribute("color", new T.Float32BufferAttribute(rgb, 3));
  g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  g.setIndex(indices);
  g.computeVertexNormals();
  return g;
}
