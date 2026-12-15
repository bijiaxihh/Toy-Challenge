import * as THREE from 'three';

// A 16-pixel pointer corridor around a thin rendered edge, independent of zoom
// and of the material's physical tolerances. No hinge legality is consulted.
export const EDGE_PICK_RADIUS = 8;
const SAMPLE_SPACING = .5;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

export function pickVisibleEdge({x, y, width, height, segments, center, normal,
                                 camera, pickables, driven, panelSize}) {
  const ray = new THREE.Raycaster();
  const front = normal.clone().normalize();
  if (front.dot(camera.position.clone().sub(center)) < 0) front.negate();
  const faceCenter = center.clone().addScaledVector(front, .010 * panelSize);
  const facePlane = new THREE.Plane().setFromNormalAndCoplanarPoint(front, faceCenter);
  const cast = (px, py) => {
    ray.setFromCamera(new THREE.Vector2(px / width * 2 - 1, 1 - py / height * 2), camera);
    return ray.intersectObjects(pickables, false)[0];
  };
  const cursorHit = cast(x, y);
  if (cursorHit && cursorHit.object.userData.index !== driven) {
    // A gap or a lower layer may receive the cursor. A foreground panel may
    // not. At a parallel ray or a plane behind the camera, fail conservatively.
    const planePoint = Math.abs(ray.ray.direction.dot(front)) > 1e-9
      ? ray.ray.intersectPlane(facePlane, new THREE.Vector3()) : null;
    if (!planePoint || cursorHit.distance < ray.ray.origin.distanceTo(planePoint) - 1e-7 * panelSize) return null;
  }
  const project = p => {
    const v = p.clone().project(camera);
    return {x: (v.x + 1) * width / 2, y: (1 - v.y) * height / 2,
            depth: -p.clone().applyMatrix4(camera.matrixWorldInverse).z};
  };
  let best = null;
  for (let edge = 0; edge < segments.length; edge++) {
    const [start, end] = segments[edge];
    const original = new THREE.Line3(start, end);
    const depth0 = project(start).depth, depth1 = project(end).depth;
    let lo = 0, hi = 1;
    if (Math.abs(depth1 - depth0) < 1e-12) {
      if (depth0 < camera.near || depth0 > camera.far) continue;
    } else {
      const a = (camera.near - depth0) / (depth1 - depth0);
      const b = (camera.far - depth0) / (depth1 - depth0);
      lo = Math.max(lo, Math.min(a, b)); hi = Math.min(hi, Math.max(a, b));
      if (lo > hi) continue;
    }
    const aWorld = original.at(lo, new THREE.Vector3());
    const bWorld = original.at(hi, new THREE.Vector3());
    const a = project(aWorld), b = project(bWorld);
    const dx = b.x - a.x, dy = b.y - a.y, length2 = dx * dx + dy * dy;
    if (length2 < 1e-12) continue;
    const length = Math.sqrt(length2);
    const nearest = clamp(((x - a.x) * dx + (y - a.y) * dy) / length2, 0, 1);
    const test = t => {
      const px = a.x + t * dx, py = a.y + t * dy;
      const distance2 = (x - px) ** 2 + (y - py) ** 2;
      if (distance2 > EDGE_PICK_RADIUS ** 2 + 1e-9 || px < 0 || px > width || py < 0 || py > height) return false;
      if (best && distance2 > best.distance2 + 1e-9) return false;
      // Screen interpolation is perspective-corrected before testing the rim.
      const u = t * a.depth / ((1 - t) * b.depth + t * a.depth);
      const point = aWorld.clone().lerp(bWorld, u);
      const edgeSurface = point.clone().addScaledVector(front, .010 * panelSize);
      const edgePixel = project(edgeSurface);
      const edgeHit = cast(edgePixel.x, edgePixel.y);
      if (edgeHit && edgeHit.object.userData.index !== driven &&
          edgeHit.distance < ray.ray.origin.distanceTo(edgeSurface) - 1e-7 * panelSize) return false;
      const along = clamp(original.closestPointToPointParameter(point, true), .01, .99);
      const rim = original.at(along, new THREE.Vector3())
        .addScaledVector(center.clone().sub(original.getCenter(new THREE.Vector3())), .02)
        .addScaledVector(front, .010 * panelSize);
      const visible = project(rim);
      if (visible.depth < camera.near || visible.depth > camera.far || visible.x < 0 || visible.x > width || visible.y < 0 || visible.y > height) return false;
      const hit = cast(visible.x, visible.y);
      if (hit?.object.userData.index !== driven) return false;
      // Equal distances keep the lower edge index; no mechanical preference.
      if (!best || distance2 < best.distance2 - 1e-9) best = {edge, distance2};
      return true;
    };
    if (test(nearest)) continue;
    // The nearest point may be occluded while a neighbouring part is visible.
    // Search only the pointer corridor, at half-pixel rendering resolution.
    const first = Math.max(0, nearest - EDGE_PICK_RADIUS / length);
    const last = Math.min(1, nearest + EDGE_PICK_RADIUS / length);
    const count = Math.max(1, Math.ceil((last - first) * length / SAMPLE_SPACING));
    for (let n = 0; n <= count; n++) test(first + (last - first) * n / count);
  }
  return best?.edge ?? null;
}
