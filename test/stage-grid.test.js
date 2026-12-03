'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const grid = require('../index.js');
const {
  STAGE_BBOX,
  buildStageRecord,
  renderLightingSheet
} = require('../stage.js');

const KM_FIRST_RING = [
  [1.4, 46.2],
  [1.4, 46.28091354395383],
  [1.5169031334060896, 46.2],
  [1.4, 46.2]
];

const KM_SECOND_RING = [
  [1.4, 46.28091354395383],
  [1.5169031334060896, 46.28091354395383],
  [1.5169031334060896, 46.2],
  [1.4, 46.28091354395383]
];

const MILE_FIRST_RING = [
  [1.4, 46.2],
  [1.4, 46.272343155950864],
  [1.5045207167784804, 46.2],
  [1.4, 46.2]
];

const MILE_SECOND_RING = [
  [1.4, 46.272343155950864],
  [1.5045207167784804, 46.272343155950864],
  [1.5045207167784804, 46.2],
  [1.4, 46.272343155950864]
];

test('9 km grid records exactly 50 triangles and the first corner coordinates', () => {
  const grid9km = grid(STAGE_BBOX, 9, 'kilometers');

  assert.equal(grid9km.features.length, 50);
  assert.deepEqual(grid9km.features[0].geometry.coordinates[0], KM_FIRST_RING);
  assert.deepEqual(grid9km.features[1].geometry.coordinates[0], KM_SECOND_RING);
  assert.deepEqual(
    [KM_FIRST_RING[1], KM_FIRST_RING[2]],
    [KM_SECOND_RING[3], KM_SECOND_RING[2]]
  );

  const first = grid9km.features[0].geometry.coordinates[0];
  assert.equal(first[2][0] - first[0][0], 0.11690313340608971);
  assert.equal(first[1][1] - first[0][1], 0.08091354395382666);

  const allCoordinates = grid9km.features.flatMap((feature) => feature.geometry.coordinates[0]);
  const xs = allCoordinates.map((coord) => coord[0]);
  const ys = allCoordinates.map((coord) => coord[1]);

  assert.equal(Math.min(...xs), 1.4);
  assert.equal(Math.min(...ys), 46.2);
  assert.equal(Math.max(...xs), 1.9845156670304485);
  assert.equal(Math.max(...ys), 46.604567719769136);
  assert.ok(Math.max(...xs) > STAGE_BBOX[2]);
  assert.ok(Math.max(...ys) > STAGE_BBOX[3]);

  assert.equal(Math.max(...xs) - STAGE_BBOX[2], 0.034515667030448505);
  assert.equal(Math.max(...ys) - STAGE_BBOX[3], 0.05456771976913899);
});

test('5 mile grid records exactly 60 triangles and the first corner coordinates', () => {
  const grid5mile = grid(STAGE_BBOX, 5, 'miles');

  assert.equal(grid5mile.features.length, 60);
  assert.deepEqual(grid5mile.features[0].geometry.coordinates[0], MILE_FIRST_RING);
  assert.deepEqual(grid5mile.features[1].geometry.coordinates[0], MILE_SECOND_RING);
  assert.deepEqual(
    [MILE_FIRST_RING[1], MILE_FIRST_RING[2]],
    [MILE_SECOND_RING[3], MILE_SECOND_RING[2]]
  );

  const first = grid5mile.features[0].geometry.coordinates[0];
  assert.equal(first[2][0] - first[0][0], 0.10452071677848052);
  assert.equal(first[1][1] - first[0][1], 0.07234315595086116);

  const allCoordinates = grid5mile.features.flatMap((feature) => feature.geometry.coordinates[0]);
  const xs = allCoordinates.map((coord) => coord[0]);
  const ys = allCoordinates.map((coord) => coord[1]);

  assert.equal(Math.min(...xs), 1.4);
  assert.equal(Math.min(...ys), 46.2);
  assert.equal(Math.max(...xs), 2.027124300670883);
  assert.equal(Math.max(...ys), 46.56171577975431);
  assert.ok(Math.max(...xs) > STAGE_BBOX[2]);
  assert.ok(Math.max(...ys) > STAGE_BBOX[3]);

  assert.equal(Math.max(...xs) - STAGE_BBOX[2], 0.07712430067088305);
  assert.equal(Math.max(...ys) - STAGE_BBOX[3], 0.011715779754311484);
});

test('the two grids share the southwest origin and reconcile as one stage record', () => {
  const built = buildStageRecord();
  const record = built.record;
  const km = record.grids[0];
  const miles = record.grids[1];

  assert.equal(km.id, '9km');
  assert.equal(miles.id, '5mi');
  assert.equal(km.triangleCount, 50);
  assert.equal(miles.triangleCount, 60);
  assert.equal(record.totalTriangles, 110);
  assert.equal(built.combinedGrids.features.length, 110);
  assert.equal(built.stageMap.features.length, 111);
  assert.equal(built.stageMap.features[0].properties.role, 'exhibition-frame');

  assert.deepEqual(km.firstTriangle.upperCorner, [1.4, 46.28091354395383]);
  assert.deepEqual(km.firstTriangle.rightCorner, [1.5169031334060896, 46.2]);
  assert.deepEqual(km.secondTriangle.ring, KM_SECOND_RING);
  assert.deepEqual(km.firstRectangle.northeastCorner, [1.5169031334060896, 46.28091354395383]);
  assert.deepEqual(miles.firstTriangle.upperCorner, [1.4, 46.272343155950864]);
  assert.deepEqual(miles.firstTriangle.rightCorner, [1.5045207167784804, 46.2]);
  assert.deepEqual(miles.secondTriangle.ring, MILE_SECOND_RING);
  assert.deepEqual(miles.firstRectangle.northeastCorner, [1.5045207167784804, 46.272343155950864]);

  assert.equal(
    record.edgeDifferences.horizontalEdgeDeg_9kmMinus_5mi,
    0.012382416627609194
  );
  assert.equal(
    record.edgeDifferences.verticalEdgeDeg_9kmMinus_5mi,
    0.008570388002965501
  );

  assert.equal(
    km.reconciliation.verticalActualSpanDividedByVerticalEdge,
    4.325604625595462
  );
  assert.equal(
    km.reconciliation.verticalZeroPointThreeFiveDividedByVerticalEdge,
    4.325604625595532
  );
  assert.equal(
    km.reconciliation.verticalQuotientDifference,
    -7.016609515630989e-14
  );
  assert.equal(
    km.reconciliation.horizontalSpanDividedByHorizontalEdge,
    4.70474985550173
  );

  const markdown = renderLightingSheet(record);
  for (const expected of [
    '**50**',
    '**60**',
    '1.5169031334060896',
    '46.28091354395383',
    '1.9845156670304485',
    '46.604567719769136',
    '2.027124300670883',
    '46.56171577975431',
    '0.034515667030448505',
    '0.05456771976913899',
    '0.07712430067088305',
    '0.011715779754311484',
    '共用上角到右角的斜边',
    '记上一笔'
  ]) {
    assert.ok(markdown.includes(expected), `lighting sheet should contain ${expected}`);
  }
});
