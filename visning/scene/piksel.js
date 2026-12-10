// Pikselrendereren. Scenen tegnes i 480×272 til et render target og skaleres
// opp med et helt tall, så hver piksel blir en skarp firkant. Kameraet er
// ortografisk med y nedover: én enhet er én piksel, (0,0) er øverst til venstre.

export const B = 480;
export const H = 272;

// three.js fra vendor/, med CDN som reserve.
export async function lastThree() {
  try {
    return await import('../vendor/three.module.js');
  } catch {
    return import('https://unpkg.com/three@0.160.0/build/three.module.js');
  }
}

export class Piksel {
  constructor(THREE, lerret, atlas) {
    this.T = THREE;
    this.lerret = lerret;
    this.atlas = atlas;
    this.sprites = new Set();
    this.rist = 0;      // kamerarist i piksler, brukes ved skade
    this.skala = 1;     // skjermpiksler per scenepiksel
    this.cssSkala = 1;  // CSS-piksler per scenepiksel

    THREE.ColorManagement.enabled = false;
    this.renderer = new THREE.WebGLRenderer({ canvas: lerret, antialias: false, alpha: false });
    this.renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
    this.renderer.setPixelRatio(1);
    this.renderer.setClearColor(0x0b1622, 1);

    this.mal = new THREE.WebGLRenderTarget(B, H, {
      minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: false, generateMipmaps: false,
    });
    this.scene = new THREE.Scene();
    this.rot = new THREE.Group();
    this.scene.add(this.rot);
    this.kamera = new THREE.OrthographicCamera(0, B, 0, H, 0.1, 100);
    this.kamera.position.z = 10;

    this.skjerm = new THREE.Scene();
    this.skjermKamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.skjerm.add(new THREE.Mesh(
      new THREE.PlaneGeometry(2, 2),
      new THREE.MeshBasicMaterial({ map: this.mal.texture, depthTest: false }),
    ));

    this.tekstur = this.lagTekstur(atlas.lerret);
  }

  lagTekstur(lerret) {
    const T = this.T;
    const t = new T.CanvasTexture(lerret);
    t.magFilter = T.NearestFilter;
    t.minFilter = T.NearestFilter;
    t.generateMipmaps = false;
    t.flipY = false;
    t.colorSpace = T.NoColorSpace;
    t.needsUpdate = true;
    return t;
  }

  // Størst mulig heltallsskala (i skjermpiksler) som får plass i flaten.
  tilpass(bredde, hoyde) {
    const dpr = window.devicePixelRatio || 1;
    this.skala = Math.max(1, Math.floor(Math.min((bredde * dpr) / B, (hoyde * dpr) / H)));
    this.cssSkala = this.skala / dpr;
    this.renderer.setSize(B * this.skala, H * this.skala, false);
    this.lerret.style.width = B * this.cssSkala + 'px';
    this.lerret.style.height = H * this.cssSkala + 'px';
  }

  sprite(region, valg) { return new Sprite(this, region, valg); }

  // Et bilde i full størrelse (kartet), tegnet på et eget lerret.
  bilde(lerret, lag = 0) {
    const T = this.T;
    const mesh = new T.Mesh(
      new T.PlaneGeometry(lerret.width, lerret.height),
      new T.MeshBasicMaterial({ map: this.lagTekstur(lerret), side: T.DoubleSide, depthTest: false }),
    );
    // y nedover: snu v, så toppen av lerretet havner øverst.
    const uv = mesh.geometry.attributes.uv;
    uv.setXY(0, 0, 1); uv.setXY(1, 1, 1); uv.setXY(2, 0, 0); uv.setXY(3, 1, 0);
    mesh.position.set(lerret.width / 2, lerret.height / 2, 0);
    mesh.renderOrder = lag;
    this.rot.add(mesh);
    return mesh;
  }

  tegn() {
    for (const s of this.sprites) s.plasser();
    const r = this.rist > 0.2 ? Math.round(this.rist) : 0;
    this.rot.position.set(r ? (Math.random() < 0.5 ? -r : r) : 0, r ? (Math.random() < 0.5 ? -r : r) : 0, 0);
    this.rist *= 0.85;
    this.renderer.setRenderTarget(this.mal);
    this.renderer.render(this.scene, this.kamera);
    this.renderer.setRenderTarget(null);
    this.renderer.render(this.skjerm, this.skjermKamera);
  }
}

// En bit av atlaset, plassert på hele piksler. (x, y) er ankerpunktet:
// ax/ay 0 er venstre/topp, 1 er høyre/bunn.
export class Sprite {
  constructor(piksel, region, { ax = 0, ay = 0, lag = 1000, farge = '#ffffff', alfa = 1 } = {}) {
    const T = piksel.T;
    this.p = piksel;
    this.x = 0; this.y = 0; this.ax = ax; this.ay = ay;
    this.sx = 1; this.sy = 1; this.rot = 0;
    this.lag = lag; this.synlig = true;
    this.materiale = new T.MeshBasicMaterial({
      map: piksel.tekstur, transparent: true, alphaTest: 0.01, side: T.DoubleSide, depthTest: false,
      color: new T.Color(farge), opacity: alfa,
    });
    this.mesh = new T.Mesh(new T.PlaneGeometry(1, 1), this.materiale);
    piksel.rot.add(this.mesh);
    piksel.sprites.add(this);
    this.sett(region);
  }

  sett(region) {
    if (region === this.region) return this;
    const r = this.p.atlas.regioner[region];
    if (!r) throw new Error('ukjent region: ' + region);
    this.region = region;
    this.w = r.w; this.h = r.h;
    const { width: W, height: Ht } = this.p.atlas.lerret;
    const e = 0.02;
    const u0 = (r.x + e) / W, u1 = (r.x + r.w - e) / W, v0 = (r.y + e) / Ht, v1 = (r.y + r.h - e) / Ht;
    const uv = this.mesh.geometry.attributes.uv;
    // y nedover: hjørnene med lokal y = +½ havner nederst på skjermen.
    uv.setXY(0, u0, v1); uv.setXY(1, u1, v1); uv.setXY(2, u0, v0); uv.setXY(3, u1, v0);
    uv.needsUpdate = true;
    return this;
  }

  set farge(f) { this.materiale.color.set(f); }
  set alfa(a) { this.materiale.opacity = a; }

  plasser() {
    const m = this.mesh;
    m.visible = this.synlig;
    if (!this.synlig) return;
    const w = this.w * this.sx, h = this.h * this.sy;
    m.position.set(Math.round(this.x - this.ax * w) + w / 2, Math.round(this.y - this.ay * h) + h / 2, 0);
    m.scale.set(w, h, 1);
    m.rotation.z = this.rot;
    m.renderOrder = this.lag;
  }

  fjern() {
    this.p.sprites.delete(this);
    this.p.rot.remove(this.mesh);
    this.mesh.geometry.dispose();
    this.materiale.dispose();
  }
}
