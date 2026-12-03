'use strict';

var grid = require('./index');

var STAGE_BBOX = Object.freeze([1.4, 46.2, 1.95, 46.55]);

var STAGE_SPECS = [
  {
    id: '9km',
    label: '9 公里',
    cellSize: 9,
    units: 'kilometers',
    columns: 5,
    rows: 5,
    triangleCount: 50,
    color: '#1d4ed8',
    fill: '#2563eb',
    fillOpacity: 0.14
  },
  {
    id: '5mi',
    label: '5 英里',
    cellSize: 5,
    units: 'miles',
    columns: 6,
    rows: 5,
    triangleCount: 60,
    color: '#c2410c',
    fill: '#f97316',
    fillOpacity: 0.17
  }
];

function coordinateList(featureCollection) {
  return featureCollection.features.reduce(function (coords, feature) {
    return coords.concat(feature.geometry.coordinates[0]);
  }, []);
}

function boundsOf(coords) {
  var xs = coords.map(function (coord) { return coord[0]; });
  var ys = coords.map(function (coord) { return coord[1]; });
  return {
    west: Math.min.apply(null, xs),
    south: Math.min.apply(null, ys),
    east: Math.max.apply(null, xs),
    north: Math.max.apply(null, ys)
  };
}

function summarizeGrid(spec, featureCollection) {
  var firstRing = featureCollection.features[0].geometry.coordinates[0].map(function (coord) {
    return [coord[0], coord[1]];
  });
  var secondRing = featureCollection.features[1].geometry.coordinates[0].map(function (coord) {
    return [coord[0], coord[1]];
  });
  var upperCorner = firstRing[1].slice();
  var rightCorner = firstRing[2].slice();
  var topRightCorner = [rightCorner[0], upperCorner[1]];
  var rectangleRing = [
    firstRing[0].slice(),
    upperCorner.slice(),
    topRightCorner,
    rightCorner.slice(),
    firstRing[0].slice()
  ];
  var bounds = boundsOf(coordinateList(featureCollection));
  var horizontalEdgeDeg = rightCorner[0] - firstRing[0][0];
  var verticalEdgeDeg = upperCorner[1] - firstRing[0][1];
  var frameWidthDeg = STAGE_BBOX[2] - STAGE_BBOX[0];
  var frameHeightDeg = STAGE_BBOX[3] - STAGE_BBOX[1];

  var summary = {
    id: spec.id,
    label: spec.label,
    cellSize: spec.cellSize,
    units: spec.units,
    columns: spec.columns,
    rows: spec.rows,
    rectangles: spec.columns * spec.rows,
    triangleCount: featureCollection.features.length,
    expectedTriangleCount: spec.triangleCount,
    color: spec.color,
    fill: spec.fill,
    fillOpacity: spec.fillOpacity,
    firstTriangle: {
      ring: firstRing,
      southwestCorner: firstRing[0].slice(),
      upperCorner: upperCorner,
      rightCorner: rightCorner,
      horizontalEdgeDeg: horizontalEdgeDeg,
      verticalEdgeDeg: verticalEdgeDeg
    },
    secondTriangle: {
      ring: secondRing,
      sharesDiagonalWithFirst: [upperCorner.slice(), rightCorner.slice()]
    },
    firstRectangle: {
      ring: rectangleRing,
      southwestCorner: firstRing[0].slice(),
      northwestCorner: upperCorner.slice(),
      northeastCorner: topRightCorner,
      southeastCorner: rightCorner.slice(),
      horizontalEdgeDeg: horizontalEdgeDeg,
      verticalEdgeDeg: verticalEdgeDeg
    },
    bounds: bounds,
    overflow: {
      eastBeyondNortheastFrame: bounds.east - STAGE_BBOX[2],
      northBeyondNortheastFrame: bounds.north - STAGE_BBOX[3],
      eastFromSouthwestLongitude: bounds.east - STAGE_BBOX[0],
      northFromSouthwestLatitude: bounds.north - STAGE_BBOX[1]
    }
  };

  if (spec.id === '9km') {
    var verticalByActualSpan = frameHeightDeg / verticalEdgeDeg;
    var verticalByRoundedSpan = 0.35 / verticalEdgeDeg;
    summary.reconciliation = {
      frameWidthDeg: frameWidthDeg,
      frameHeightDeg: frameHeightDeg,
      horizontalSpanDividedByHorizontalEdge: frameWidthDeg / horizontalEdgeDeg,
      verticalActualSpanDividedByVerticalEdge: verticalByActualSpan,
      verticalZeroPointThreeFiveDividedByVerticalEdge: verticalByRoundedSpan,
      verticalQuotientDifference: verticalByActualSpan - verticalByRoundedSpan
    };
  }

  return summary;
}

function buildStageRecord() {
  var grids = STAGE_SPECS.map(function (spec) {
    var featureCollection = grid(STAGE_BBOX, spec.cellSize, spec.units);
    return {
      spec: spec,
      featureCollection: featureCollection,
      summary: summarizeGrid(spec, featureCollection)
    };
  });

  var combinedGrids = {
    type: 'FeatureCollection',
    name: 'stage-both-triangle-grids',
    features: grids.reduce(function (features, item) {
      return features.concat(item.featureCollection.features.map(function (feature) {
        return {
          type: feature.type,
          geometry: feature.geometry,
          properties: Object.assign({}, feature.properties, {
            gridId: item.spec.id,
            gridLabel: item.spec.label,
            cellSize: item.spec.cellSize,
            units: item.spec.units,
            color: item.spec.color
          })
        };
      }));
    }, [])
  };

  var frameFeature = {
    type: 'Feature',
    properties: {
      role: 'exhibition-frame',
      stroke: '#111827',
      'stroke-width': 1.6,
      fill: 'none'
    },
    geometry: {
      type: 'Polygon',
      coordinates: [[
        [STAGE_BBOX[0], STAGE_BBOX[1]],
        [STAGE_BBOX[2], STAGE_BBOX[1]],
        [STAGE_BBOX[2], STAGE_BBOX[3]],
        [STAGE_BBOX[0], STAGE_BBOX[3]],
        [STAGE_BBOX[0], STAGE_BBOX[1]]
      ]]
    }
  };

  var stageMap = {
    type: 'FeatureCollection',
    name: 'stage-with-frame-and-both-grids',
    features: [frameFeature].concat(combinedGrids.features)
  };

  var km = grids[0].summary;
  var miles = grids[1].summary;
  var record = {
    title: '展区双尺度三角网格灯位记录',
    stage: '展区',
    southwestOrigin: [STAGE_BBOX[0], STAGE_BBOX[1]],
    northeastFrameCorner: [STAGE_BBOX[2], STAGE_BBOX[3]],
    frame: {
      bbox: STAGE_BBOX.slice(),
      longitudeSpan: STAGE_BBOX[2] - STAGE_BBOX[0],
      latitudeSpan: STAGE_BBOX[3] - STAGE_BBOX[1]
    },
    rule: '两套网格均从西南角起算；不裁切到东北角，最东、最北保留冲出框后的实算值。',
    grids: grids.map(function (item) { return item.summary; }),
    edgeDifferences: {
      horizontalEdgeDeg_9kmMinus_5mi:
        km.firstTriangle.horizontalEdgeDeg - miles.firstTriangle.horizontalEdgeDeg,
      verticalEdgeDeg_9kmMinus_5mi:
        km.firstTriangle.verticalEdgeDeg - miles.firstTriangle.verticalEdgeDeg
    },
    totalTriangles: grids.reduce(function (count, item) {
      return count + item.featureCollection.features.length;
    }, 0),
    artifacts: {
      markdown: 'lighting-sheet.md',
      json: 'lighting-sheet.json',
      grid9km: 'fixtures/out/stage-9km.geojson',
      grid5mile: 'fixtures/out/stage-5mile.geojson',
      combinedGrids: 'fixtures/out/stage-both-grids.geojson',
      stageMapWithFrame: 'fixtures/out/stage-both.geojson',
      svg: 'fixtures/out/stage-grid.svg'
    }
  };

  return {
    record: record,
    grids: grids,
    combinedGrids: combinedGrids,
    stageMap: stageMap
  };
}

function numberText(value) {
  return String(value);
}

function ringText(ring) {
  return '`' + JSON.stringify(ring) + '`';
}

function renderLightingSheet(record) {
  var km = record.grids[0];
  var miles = record.grids[1];
  var kmCheck = km.reconciliation;
  var lines = [];

  lines.push('# 展区灯位单：9 公里与 5 英里双三角网格');
  lines.push('');
  lines.push('> 记上一笔：两套格子都从经度 `1.4`、纬度 `46.2` 起算；9 公里保留 **50** 个三角，5 英里保留 **60** 个三角。第一格的上角和右角均留下，最东、最北按冲出框后的实算值记录。');
  lines.push('');
  lines.push('## 展区框');
  lines.push('');
  lines.push('| 项目 | 经度 | 纬度 |');
  lines.push('| --- | ---: | ---: |');
  lines.push('| 西南角（两套网格共同起点） | `1.4` | `46.2` |');
  lines.push('| 东北角（原框角，不作裁切边界） | `1.95` | `46.55` |');
  lines.push('| 框跨度 | `' + numberText(record.frame.longitudeSpan) + '` | `' + numberText(record.frame.latitudeSpan) + '` |');
  lines.push('');
  lines.push('西边整条从经度 `1.4` 起，南边整条从纬度 `46.2` 起。网格继续铺过东北角，因此本单记录冲出后的最东、最北，而不是把边界收成 `1.95` / `46.55`。');
  lines.push('');
  lines.push('## 灯位数量与首格角点');
  lines.push('');
  lines.push('| 灯位单字段 | 9 公里网格 | 5 英里网格 |');
  lines.push('| --- | --- | --- |');
  lines.push('| 输入规格 | `9` `kilometers` | `5` `miles` |');
  lines.push('| 铺格规模 | `' + km.columns + '` 列 × `' + km.rows + '` 行 = `' + km.rectangles + '` 个小矩形 | `' + miles.columns + '` 列 × `' + miles.rows + '` 行 = `' + miles.rectangles + '` 个小矩形 |');
  lines.push('| 三角数量 | **' + km.triangleCount + '** | **' + miles.triangleCount + '** |');
  lines.push('| 第一个三角 | 西南角 → 上角 → 右角 → 闭合 | 西南角 → 上角 → 右角 → 闭合 |');
  lines.push('| 第一个三角上角 | `[' + km.firstTriangle.upperCorner.join(', ') + ']` | `[' + miles.firstTriangle.upperCorner.join(', ') + ']` |');
  lines.push('| 第一个三角右角 | `[' + km.firstTriangle.rightCorner.join(', ') + ']` | `[' + miles.firstTriangle.rightCorner.join(', ') + ']` |');
  lines.push('| 横边长度（经度差） | `' + numberText(km.firstTriangle.horizontalEdgeDeg) + '` | `' + numberText(miles.firstTriangle.horizontalEdgeDeg) + '` |');
  lines.push('| 竖边长度（纬度差） | `' + numberText(km.firstTriangle.verticalEdgeDeg) + '` | `' + numberText(miles.firstTriangle.verticalEdgeDeg) + '` |');
  lines.push('| 实算最东经度 | `' + numberText(km.bounds.east) + '` | `' + numberText(miles.bounds.east) + '` |');
  lines.push('| 实算最北纬度 | `' + numberText(km.bounds.north) + '` | `' + numberText(miles.bounds.north) + '` |');
  lines.push('| 向东冲出原东北角 | `' + numberText(km.overflow.eastBeyondNortheastFrame) + '` | `' + numberText(miles.overflow.eastBeyondNortheastFrame) + '` |');
  lines.push('| 向北冲出原东北角 | `' + numberText(km.overflow.northBeyondNortheastFrame) + '` | `' + numberText(miles.overflow.northBeyondNortheastFrame) + '` |');
  lines.push('| 最东经度 − 西南经度 | `' + numberText(km.overflow.eastFromSouthwestLongitude) + '` | `' + numberText(miles.overflow.eastFromSouthwestLongitude) + '` |');
  lines.push('| 最北纬度 − 西南纬度 | `' + numberText(km.overflow.northFromSouthwestLatitude) + '` | `' + numberText(miles.overflow.northFromSouthwestLatitude) + '` |');
  lines.push('');
  lines.push('## 第一个三角的完整坐标');
  lines.push('');
  lines.push('### 9 公里，第 1 个三角');
  lines.push('');
  lines.push(ringText(km.firstTriangle.ring));
  lines.push('');
  lines.push('第二个三角倒过来，补上小矩形的顶边和右边，并与第一个三角共用上角到右角的斜边；第二个三角环为：');
  lines.push('');
  lines.push(ringText(km.secondTriangle.ring));
  lines.push('');
  lines.push('两格合成的小矩形环为：');
  lines.push('');
  lines.push(ringText(km.firstRectangle.ring));
  lines.push('');
  lines.push('### 5 英里，第 1 个三角');
  lines.push('');
  lines.push(ringText(miles.firstTriangle.ring));
  lines.push('');
  lines.push('第二个三角同样倒过来，补上小矩形的顶边和右边，并与第一个三角共用上角到右角的斜边；第二个三角环为：');
  lines.push('');
  lines.push(ringText(miles.secondTriangle.ring));
  lines.push('');
  lines.push('两格合成的小矩形环为：');
  lines.push('');
  lines.push(ringText(miles.firstRectangle.ring));
  lines.push('');
  lines.push('## 数值核对');
  lines.push('');
  lines.push('- 9 公里横边比 5 英里横边长 `' + numberText(record.edgeDifferences.horizontalEdgeDeg_9kmMinus_5mi) + '`（经度差）。');
  lines.push('- 9 公里竖边比 5 英里竖边长 `' + numberText(record.edgeDifferences.verticalEdgeDeg_9kmMinus_5mi) + '`（纬度差）。');
  lines.push('- 竖跨实际差 `' + numberText(kmCheck.frameHeightDeg) + '` 除以 9 公里竖边 `' + numberText(km.firstTriangle.verticalEdgeDeg) + '`，得到 `' + numberText(kmCheck.verticalActualSpanDividedByVerticalEdge) + '`。');
  lines.push('- 用 `0.35` 除以同一竖边，得到 `' + numberText(kmCheck.verticalZeroPointThreeFiveDividedByVerticalEdge) + '`；两个商相减为 `' + numberText(kmCheck.verticalQuotientDifference) + '`。');
  lines.push('- 横跨 `0.55` 除以 9 公里横边 `' + numberText(km.firstTriangle.horizontalEdgeDeg) + '`，得到 `' + numberText(kmCheck.horizontalSpanDividedByHorizontalEdge) + '`。');
  lines.push('- 两套网格合计 `' + record.totalTriangles + '` 个三角（`50 + 60`），可在同一 GeoJSON / SVG 中对图。');
  lines.push('');
  lines.push('## 台上对图产物');
  lines.push('');
  lines.push('- 9 公里单独图层：`' + record.artifacts.grid9km + '`');
  lines.push('- 5 英里单独图层：`' + record.artifacts.grid5mile + '`');
  lines.push('- 两套三角合并图层：`' + record.artifacts.combinedGrids + '`');
  lines.push('- 带原展区框的同台地图：`' + record.artifacts.stageMapWithFrame + '`');
  lines.push('- 静态同台 SVG 对图：`' + record.artifacts.svg + '`');
  lines.push('- 机器可读灯位单：`' + record.artifacts.json + '`');
  lines.push('');
  lines.push('复算与回归校验：`npm run record` 会重新生成上述产物；`npm test` 会运行原有网格测试和 `test/stage-grid.test.js` 中的本单断言。');
  lines.push('');
  lines.push('记上一笔：数量写 `50` / `60`，角点和冲出边按上表保留；两套格子在同一西南角对齐。');
  lines.push('');

  return lines.join('\n');
}

module.exports = {
  STAGE_BBOX: STAGE_BBOX,
  STAGE_SPECS: STAGE_SPECS,
  buildStageRecord: buildStageRecord,
  renderLightingSheet: renderLightingSheet
};
