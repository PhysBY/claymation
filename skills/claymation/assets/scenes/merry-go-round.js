// "Four clay bears ride a merry-go-round under a striped canopy, rotating and bobbing in a 9:16 loop."
// A carnival ride for a phone screen: the bears complete one full orbit in 6 s while each bobs up and
// down twice (period 3 s, which divides 6 evenly), so both cycles close cleanly at t = 6. The striped
// cone canopy and the barber-pole are painted in single sculpts to keep the build fast.
// Key elements sit inside the safe zone for Reels / TikTok (kit.frame with safe: true).
export const meta = {
  size: [1080, 1920], seconds: 6, loop: true, light: 'morning',
  set: { backdrop: 0xd6eaf5, size: 5, back: 3 },
  lens: { focus: 0.58, band: 0.26, blur: 2.2 },
};

export function build({ THREE, kit, scene, camera, aspect }) {
  const { sd, op, piece, eye } = kit;

  // Frame: the ride target sits at mid-height so sky fills the top and the ground fills the bottom —
  // both zones that Reels / TikTok use for captions and buttons. safe: true keeps the ride in the
  // clear band for vertical clips.
  const fit = (a) => kit.frame(camera, a, {
    target: [0, 1.05, 0], dir: [0, 0.5, 1],
    width: 3.2, height: 5.6, tallFov: 28, safe: true,
  });
  fit(aspect);

  // ── Static set pieces ─────────────────────────────────────────────────────────

  // Round platform — warm yellow clay puck.
  const platShape = sd.cylinder(0, 0.07, 0, 1.12, 0.09, 0.06);
  scene.add(piece(platShape, [-1.2, -0.06, -1.2, 1.2, 0.18, 1.2], 0xeac97a, { seed: 1, dents: 4 }));

  // Scalloped fringe coil around the platform rim.
  const fringePts = [];
  for (let i = 0; i <= 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    fringePts.push([Math.cos(a) * 1.06, 0.14, Math.sin(a) * 1.06]);
  }
  scene.add(piece(sd.coil(fringePts, 0.068, 0.04), [-1.22, 0.04, -1.22, 1.22, 0.24, 1.22], 0xe85c3a, { seed: 2, lumps: 0.8 }));

  // Central barber pole — painted stripes by height, 5 bands.
  scene.add(piece(sd.cylinder(0, 1.05, 0, 0.1, 1.05, 0.04), [-0.16, -0.05, -0.16, 0.16, 2.14, 0.16], 0xf5f0e8, {
    seed: 3, dents: 2, lumps: 0.4,
    paint: (_x, y) => (Math.floor(((y - 0.05) / 2.1) * 5) % 2 === 0 ? 0xf5f0e8 : 0xe85c3a),
  }));

  // Striped cone canopy — 6 wedge stripes painted by angle, single sculpt.
  scene.add(piece(sd.cone(0, 1.82, 0, 1.28, 0.08, 0.72, 0.06), [-1.4, 1.74, -1.4, 1.4, 2.6, 1.4], 0xf5f0e8, {
    seed: 4, lumps: 0.6, dents: 3,
    paint: (x, _y, z) => {
      // Divide the cone into 6 wedges by horizontal angle; alternate cream and red.
      const angle = (Math.atan2(z, x) / (Math.PI * 2) + 1) % 1;
      return Math.floor(angle * 6) % 2 === 0 ? 0xf5f0e8 : 0xe85c3a;
    },
  }));

  // Brim ring under the canopy — hides the cone-pole join.
  scene.add(piece(sd.cylinder(0, 1.78, 0, 1.3, 0.04, 0.06), [-1.4, 1.7, -1.4, 1.4, 1.88, 1.4], 0xe85c3a, { seed: 6, lumps: 0.5, dents: 2 }));

  // Gold ball finial on top of the pole.
  scene.add(piece(sd.sphere(0, 2.52, 0, 0.14), [-0.18, 2.34, -0.18, 0.18, 2.72, 0.18], 0xf5c842, { seed: 5, dents: 0, lumps: 0.5 }));

  // ── Carousel (everything that rotates) ───────────────────────────────────────
  const N = 4;
  const orbitR = 0.78;
  const carousel = new THREE.Group();
  scene.add(carousel);

  // Suspension arms from the pole top to each bear position, tucked under the canopy.
  const arms = new THREE.Group();
  arms.position.set(0, 1.72, 0);
  carousel.add(arms);
  for (let k = 0; k < N; k++) {
    const a0 = (k / N) * Math.PI * 2;
    const ex = Math.cos(a0) * orbitR * 0.5, ez = Math.sin(a0) * orbitR * 0.5;
    arms.add(piece(
      sd.coil([[0, 0, 0], [ex, 0, ez]], 0.04, 0.03),
      [Math.min(0, ex) - 0.05, -0.05, Math.min(0, ez) - 0.05, Math.max(0, ex) + 0.05, 0.05, Math.max(0, ez) + 0.05],
      0xd4a84b, { seed: 10 + k, lumps: 0.3 }
    ));
  }

  // Thin vertical pole each bear grips — rises from platform to arm level.
  for (let k = 0; k < N; k++) {
    const a0 = (k / N) * Math.PI * 2;
    const ridePole = piece(
      sd.cylinder(0, 0.9, 0, 0.04, 0.9, 0.02),
      [-0.07, -0.06, -0.07, 0.07, 1.86, 0.07], 0xd4a84b, { seed: 30 + k, lumps: 0.3, dents: 0 }
    );
    ridePole.position.set(Math.cos(a0) * orbitR, 0.18, Math.sin(a0) * orbitR);
    carousel.add(ridePole);
  }

  // ── Bears ─────────────────────────────────────────────────────────────────────
  // One sculpt function, called 4 times with different seeds so the lumps differ per bear.
  function makeBear(s) {
    const g = new THREE.Group();
    const bodyShape = sd.ellipsoid(0, 0.28, 0, 0.26, 0.28, 0.24);
    g.add(piece(
      op.blend(0.07, bodyShape,
        sd.capsule([-0.26, 0.38, 0.06], [-0.42, 0.18, 0.12], 0.10, 0.07),   // left arm
        sd.capsule([ 0.26, 0.38, 0.06], [ 0.42, 0.18, 0.12], 0.10, 0.07),   // right arm
        sd.capsule([-0.14, 0.04, 0.12], [-0.16, -0.14, 0.18], 0.10, 0.09),  // left leg
        sd.capsule([ 0.14, 0.04, 0.12], [ 0.16, -0.14, 0.18], 0.10, 0.09), // right leg
      ),
      [-0.55, -0.2, -0.35, 0.55, 0.62, 0.38], 0xc8855a, { seed: s, lumps: 0.7, dents: 3 }
    ));
    // Cream tummy pressed on with op.skin.
    g.add(piece(
      op.skin(bodyShape, sd.ellipsoid(0, 0.22, 0.18, 0.15, 0.17, 0.2), 0.03, 0.04),
      [-0.2, 0.04, -0.04, 0.2, 0.42, 0.34], 0xf4dfc0, { seed: s + 1, lumps: 0.4, dents: 0 }
    ));
    // Round head with two ear bumps.
    const headShape = sd.ellipsoid(0, 0, 0, 0.22, 0.20, 0.20);
    const headGroup = new THREE.Group();
    headGroup.position.set(0, 0.54, 0.06);
    headGroup.add(piece(
      op.blend(0.06, headShape,
        sd.sphere(-0.15, 0.17, -0.05, 0.10),
        sd.sphere( 0.15, 0.17, -0.05, 0.10),
      ),
      [-0.38, -0.26, -0.28, 0.38, 0.32, 0.26], 0xc8855a, { seed: s + 2, lumps: 0.6, dents: 2 }
    ));
    // Pink inner ears.
    headGroup.add(piece(
      op.union(
        op.skin(headShape, sd.sphere(-0.155, 0.17, -0.04, 0.065), 0.02, 0.03),
        op.skin(headShape, sd.sphere( 0.155, 0.17, -0.04, 0.065), 0.02, 0.03),
      ),
      [-0.28, 0.06, -0.14, 0.28, 0.30, 0.06], 0xf0a8a8, { seed: s + 3, lumps: 0.3, dents: 0 }
    ));
    // Muzzle.
    headGroup.add(piece(sd.ellipsoid(0, -0.06, 0.18, 0.12, 0.09, 0.10), [-0.16, -0.18, 0.06, 0.16, 0.06, 0.32], 0xf4dfc0, { seed: s + 4, lumps: 0.4, dents: 0 }));
    // Nose.
    headGroup.add(piece(sd.ellipsoid(0, -0.03, 0.27, 0.05, 0.04, 0.04), [-0.07, -0.09, 0.20, 0.07, 0.03, 0.34], 0x3a2820, { seed: s + 5, dents: 0, lumps: 0.2 }));
    // Bead eyes.
    for (const side of [-1, 1]) {
      const e = eye(0.06, { pupilSize: 0.7 });
      e.position.set(side * 0.10, 0.06, 0.18);
      e.rotation.y = side * 0.10;
      headGroup.add(e);
    }
    g.add(headGroup);
    return g;
  }

  const bears = [];
  for (let k = 0; k < N; k++) {
    const bear = makeBear(20 + k * 10);
    const a0 = (k / N) * Math.PI * 2;
    bear.position.set(Math.cos(a0) * orbitR, 0.18, Math.sin(a0) * orbitR);
    // Each bear faces outward so it looks toward the camera as it passes the front.
    bear.rotation.y = a0;
    carousel.add(bear);
    bears.push(bear);
  }

  // ── Ground dressing ───────────────────────────────────────────────────────────
  // Grass tufts at the corners give depth and frame the base.
  function tuft(x, z, seed) {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    g.add(
      piece(sd.coil([[0, 0.04, 0], [0.04, 0.30, 0.02]], 0.03, 0.01), [-0.06, -0.02, -0.04, 0.10, 0.36, 0.08], 0x7aab58, { seed, lumps: 0.4 }),
      piece(sd.coil([[0, 0.04, 0], [-0.04, 0.26, 0.02]], 0.03, 0.01), [-0.10, -0.02, -0.04, 0.02, 0.32, 0.08], 0x6a9a4c, { seed: seed + 1, lumps: 0.4 }),
      piece(sd.coil([[0, 0.04, 0], [0.06, 0.20, -0.03]], 0.025, 0.01), [-0.02, -0.02, -0.10, 0.12, 0.26, 0.04], 0x82b560, { seed: seed + 2, lumps: 0.4 }),
    );
    scene.add(g);
  }
  tuft(-1.6,  0.6, 40);
  tuft( 1.5,  0.8, 43);
  tuft(-1.4, -0.8, 46);
  tuft( 1.6, -0.6, 49);

  // Pebbles scattered around the base.
  for (let i = 0; i < 6; i++) {
    const a = i * 1.05 + 0.3, r = 1.38 + 0.12 * (i % 2);
    const pebble = piece(sd.ellipsoid(0, 0.06, 0, 0.09 + 0.03 * (i % 3), 0.06, 0.07), [-0.16, -0.04, -0.12, 0.16, 0.16, 0.12], 0x9e9488, { seed: 50 + i });
    pebble.position.set(Math.cos(a) * r, 0, Math.sin(a) * r);
    scene.add(pebble);
  }

  // ── Animation ─────────────────────────────────────────────────────────────────
  // Loop closure proof:
  //   • carousel.rotation.y = (t / 6) * 2π  →  at t=6: 2π ≡ 0  ✓
  //   • bob uses sin((t / 3) * 2π)           →  period 3 s, 2 full cycles in 6 s  ✓
  //   • phase offset k * 2π/4 shifts each bear around the cycle but does not change the period  ✓
  const BOB_AMP = 0.14;

  return {
    resize: fit,
    update(t) {
      carousel.rotation.y = (t / 6) * Math.PI * 2;

      for (let k = 0; k < N; k++) {
        const phase = (k / N) * Math.PI * 2;
        const bob = BOB_AMP * Math.sin((t / 3) * Math.PI * 2 + phase);
        bears[k].position.y = 0.18 + bob;
        // Squash a little at the bottom of each bob, stretch at the top.
        kit.squash(bears[k], 1 - 0.07 * Math.sin((t / 3) * Math.PI * 2 + phase));
      }
    },
    subject: carousel,
  };
}
