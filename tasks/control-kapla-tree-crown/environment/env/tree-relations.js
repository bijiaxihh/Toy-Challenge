// Actual contacts define the Tree, never piece names or absolute target coordinates.
export function treeRelations(e, planks, { L, W, T }, { position, axis, vec }) {
  const bodies = Object.values(planks).map(object => {
    const p = position(object), long = axis(object, vec(1, 0, 0));
    const upLong = long.y < 0 ? long.clone().negate() : long.clone();
    return { object, id: object.id, p, long, upLong,
      low: p.clone().addScaledVector(upLong, -L / 2),
      high: p.clone().addScaledVector(upLong, L / 2) };
  });
  const report = { complete: false, reason: null, roles: null };
  const fail = reason => ({ ...report, reason });
  if (bodies.length !== 16) return fail('sixteen native planks required');
  if (!e.empty()) return fail('hand support remains');

  // Identify beams by their broad orientation, then assign posts by actual
  // support relationships. A steep roof is not automatically a frame post.
  const horizontal = bodies.filter(b => Math.abs(b.long.y) < .35).sort((a,b) => a.p.y-b.p.y);
  const upright = bodies.filter(b => Math.abs(b.long.y) > .96);
  if (horizontal.length !== 6)
    return fail('beam, post and diagonal relationships incomplete');
  const [base, platform, w1, w2, floor, lintel] = horizontal;
  const x = platform.long.clone().setY(0).normalize();
  const coordinate = b => b.p.clone().sub(platform.p).dot(x);
  const endpoint = p => p.clone().sub(platform.p).dot(x);
  const leftRight = list => list.slice().sort((a,b) => coordinate(a)-coordinate(b));
  const [wingLeft, wingRight] = leftRight([w1,w2]);
  const support = (lower, upper) => e.supports(lower.object, upper.object, .05);
  const touch = (a,b) => e.touching(a.object,b.object,.05);
  if (!horizontal.every(b => Math.abs(b.long.dot(x)) > .9))
    return fail('horizontal members do not form the depicted common frame');
  if (!e.supports(e.table,base.object,.05)) return fail('base not supported by table');
  if (bodies.some(b => b !== base && e.supports(e.table,b.object,.05)))
    return fail('a non-base member remains on the table');

  const trunks = upright.filter(b => support(base,b) && support(b,platform));
  if (trunks.length !== 2)
    return fail('paired free trunk does not support platform');
  const posts = leftRight(upright.filter(b => !trunks.includes(b) &&
    support(floor,b) && support(b,lintel)));
  if (posts.length !== 2) return fail('square posts missing');
  const [postLeft, postRight] = posts;
  const diagonal = bodies.filter(b => !horizontal.includes(b) &&
    !trunks.includes(b) && !posts.includes(b));
  if (diagonal.length !== 6) return fail('six free inclined members required');
  if (!(coordinate(wingLeft) < coordinate(postLeft) &&
        coordinate(postLeft) < coordinate(postRight) &&
        coordinate(postRight) < coordinate(wingRight)))
    return fail('wings do not extend to either side of frame');
  if (!support(platform,wingLeft) || !support(platform,wingRight) ||
      !support(wingLeft,floor) || !support(wingRight,floor) ||
      !support(floor,postLeft) || !support(floor,postRight) ||
      !support(postLeft,lintel) || !support(postRight,lintel))
    return fail('free platform, wings or square load path incomplete');

  const mid = (coordinate(postLeft)+coordinate(postRight))/2;
  const pointsInward = b => Math.abs(endpoint(b.high)-mid) < Math.abs(endpoint(b.low)-mid);
  const pointsOutward = b => Math.abs(endpoint(b.high)-mid) > Math.abs(endpoint(b.low)-mid);
  const outerLeft = diagonal.filter(b => coordinate(b) < coordinate(postLeft) &&
    pointsInward(b) && support(wingLeft,b) && touch(b,postLeft));
  const outerRight = diagonal.filter(b => coordinate(b) > coordinate(postRight) &&
    pointsInward(b) && support(wingRight,b) && touch(b,postRight));
  if (outerLeft.length !== 1 || outerRight.length !== 1)
    return fail('outer triangular supports incomplete');
  const outer = [...outerLeft,...outerRight];
  const inner = leftRight(diagonal.filter(b => !outer.includes(b) &&
    coordinate(b) > coordinate(postLeft) && coordinate(b) < coordinate(postRight) &&
    pointsOutward(b) && support(floor,b)));
  if (inner.length !== 2 || !touch(inner[0],postLeft) || !touch(inner[1],postRight))
    return fail('inner V does not bear inside square');
  const roof = leftRight(diagonal.filter(b => !outer.includes(b) && !inner.includes(b)));
  if (roof.length !== 2 || !roof.every(b => pointsInward(b) && support(lintel,b)) ||
      !touch(roof[0],roof[1]) || coordinate(roof[0]) >= mid || coordinate(roof[1]) <= mid)
    return fail('roof feet or ridge not established');

  // Check which ends meet, not only that two long solids touch somewhere.
  // A generous original-section-sized joint region, not an exact ridge
  // coordinate or a privately assigned piece identity. The inner V need not
  // carry load through mutual contact: its floor/post support is sufficient.
  // It still must meet physically; endpoint proximity alone admits a visible gap.
  const pairEndGap = (a,b,end) => a[end].distanceTo(b[end]);
  const maxJointSpan = W + 2*T;
  const seam = e.surfaceContact(inner[0].object,inner[1].object,.15);
  // Both closest witnesses must lie in the physical bottom-end regions,
  // one plank thickness along each long axis. No seam load is required.
  const inBottomEnd = (body,point) => {
    const along=point.clone().sub(body.low).dot(body.upLong);
    return along>=-.15 && along<=T+.15;
  };
  if (!seam || seam.distance>.15 || !inBottomEnd(inner[0],seam.point1) ||
      !inBottomEnd(inner[1],seam.point2) || pairEndGap(inner[0],inner[1],'low') > maxJointSpan)
    return fail('inner V lower ends do not converge');
  if (pairEndGap(roof[0],roof[1],'high') > maxJointSpan)
    return fail('roof ridge endpoints do not meet');
  report.roles = Object.fromEntries(Object.entries({base,platform,wingLeft,wingRight,
    floor,postLeft,postRight,lintel,outerLeft:outer[0],outerRight:outer[1],
    innerLeft:inner[0],innerRight:inner[1],roofLeft:roof[0],roofRight:roof[1],
    trunkLeft:leftRight(trunks)[0],trunkRight:leftRight(trunks)[1]}).map(([role,b])=>[role,b.id]));
  report.complete = true;
  return report;
}
