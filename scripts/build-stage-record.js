'use strict';

var fs = require('fs');
var path = require('path');
var stage = require('../stage');

var root = path.join(__dirname, '..');
var outDir = path.join(root, 'fixtures', 'out');
fs.mkdirSync(outDir, { recursive: true });

var built = stage.buildStageRecord();
var record = built.record;

if (record.grids[0].triangleCount !== 50 || record.grids[1].triangleCount !== 60) {
  throw new Error('Stage grid counts changed: expected 50 and 60');
}
if (record.totalTriangles !== 110) {
  throw new Error('Combined stage should contain 110 triangles');
}

function writeJson(filePath, value) {
  fs.writeFileSync(filePath, JSON.stringify(value, null, 2) + '\n', 'utf8');
}

writeJson(path.join(outDir, 'stage-9km.geojson'), built.grids[0].featureCollection);
writeJson(path.join(outDir, 'stage-5mile.geojson'), built.grids[1].featureCollection);
writeJson(path.join(outDir, 'stage-both-grids.geojson'), built.combinedGrids);
writeJson(path.join(outDir, 'stage-both.geojson'), built.stageMap);
writeJson(path.join(root, 'lighting-sheet.json'), record);
fs.writeFileSync(path.join(root, 'lighting-sheet.md'), stage.renderLightingSheet(record), 'utf8');
fs.writeFileSync(path.join(outDir, 'stage-grid.svg'), renderStageSvg(built.stageMap, record), 'utf8');

console.log('Wrote stage record and artifacts:');
console.log('  lighting-sheet.md');
console.log('  lighting-sheet.json');
console.log('  fixtures/out/stage-9km.geojson (' + record.grids[0].triangleCount + ' triangles)');
console.log('  fixtures/out/stage-5mile.geojson (' + record.grids[1].triangleCount + ' triangles)');
console.log('  fixtures/out/stage-both-grids.geojson (' + record.totalTriangles + ' triangles)');
console.log('  fixtures/out/stage-both.geojson');
console.log('  fixtures/out/stage-grid.svg');

function escapeXml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function renderStageSvg(stageMap, rec) {
  var width = 1280;
  var height = 820;
  var marginLeft = 76;
  var marginRight = 330;
  var marginTop = 58;
  var marginBottom = 86;
  var plotWidth = width - marginLeft - marginRight;
  var plotHeight = height - marginTop - marginBottom;

  var minLon = rec.southwestOrigin[0];
  var minLat = rec.southwestOrigin[1];
  var maxLon = rec.grids[1].bounds.east;
  var maxLat = rec.grids[0].bounds.north;
  var centerLatRad = ((minLat + maxLat) / 2) * Math.PI / 180;
  var projectedLonRange = (maxLon - minLon) * Math.cos(centerLatRad);
  var latRange = maxLat - minLat;
  var scale = Math.min(plotWidth / projectedLonRange, plotHeight / latRange);
  var drawnWidth = projectedLonRange * scale;
  var drawnHeight = latRange * scale;
  var originX = marginLeft + (plotWidth - drawnWidth) / 2;
  var originY = marginTop + (plotHeight - drawnHeight) / 2;

  function x(lon) {
    return originX + (lon - minLon) * Math.cos(centerLatRad) * scale;
  }
  function y(lat) {
    return originY + (maxLat - lat) * scale;
  }
  function pointsForRing(ring) {
    return ring.map(function (coord) {
      return x(coord[0]).toFixed(2) + ',' + y(coord[1]).toFixed(2);
    }).join(' ');
  }

  var svg = [];
  svg.push('<?xml version="1.0" encoding="UTF-8"?>');
  svg.push('<svg xmlns="http://www.w3.org/2000/svg" width="' + width + '" height="' + height + '" viewBox="0 0 ' + width + ' ' + height + '" role="img" aria-label="9公里50个三角与5英里60个三角同台网格">');
  svg.push('<rect width="100%" height="100%" fill="#f8fafc"/>');
  svg.push('<text x="' + marginLeft + '" y="34" font-family="Arial, \'Noto Sans CJK SC\', sans-serif" font-size="24" font-weight="700" fill="#0f172a">展区双尺度三角网格同台图</text>');
  svg.push('<text x="' + marginLeft + '" y="54" font-family="Arial, \'Noto Sans CJK SC\', sans-serif" font-size="13" fill="#475569">共同西南角 [1.4, 46.2]；黑框为原展区 [1.4,46.2]–[1.95,46.55]，网格按实算冲出</text>');

  var gridFeatures = stageMap.features.filter(function (f) { return f.properties && f.properties.gridId; });
  gridFeatures.forEach(function (feature) {
    var ring = feature.geometry.coordinates[0];
    var props = feature.properties;
    var fillOpacity = props.gridId === '9km' ? 0.14 : 0.17;
    svg.push('<polygon points="' + pointsForRing(ring) + '" fill="' + props.color + '" fill-opacity="' + fillOpacity + '" stroke="' + props.color + '" stroke-width="0.75" stroke-linejoin="round"/>');
  });

  var frame = stageMap.features.filter(function (f) { return f.properties && f.properties.role === 'exhibition-frame'; })[0];
  if (frame) {
    var frameRing = frame.geometry.coordinates[0];
    svg.push('<polygon points="' + pointsForRing(frameRing) + '" fill="none" stroke="#111827" stroke-width="1.8" stroke-dasharray="7 5" stroke-linejoin="round"/>');
    var ne = rec.northeastFrameCorner;
    svg.push('<text x="' + (x(ne[0]) + 8).toFixed(2) + '" y="' + (y(ne[1]) - 8).toFixed(2) + '" font-family="Arial, \'Noto Sans CJK SC\', sans-serif" font-size="12" fill="#111827">原东北角 [1.95, 46.55]</text>');
  }

  rec.grids.forEach(function (summary) {
    var ring = summary.firstTriangle.ring;
    var color = summary.id === '9km' ? '#1d4ed8' : '#c2410c';
    svg.push('<polygon points="' + pointsForRing(ring) + '" fill="none" stroke="' + color + '" stroke-width="3.2" stroke-linejoin="round"/>');
    var pts = [
      { coord: summary.firstTriangle.southwestCorner, label: summary.id === '9km' ? '9km 西南起点' : '5mi 西南起点', dx: 10, dy: summary.id === '9km' ? -10 : 24 },
      { coord: summary.firstTriangle.upperCorner, label: summary.id === '9km' ? '9km 上角' : '5mi 上角', dx: 10, dy: summary.id === '9km' ? -10 : 20 },
      { coord: summary.firstTriangle.rightCorner, label: summary.id === '9km' ? '9km 右角' : '5mi 右角', dx: 10, dy: summary.id === '9km' ? 18 : 34 }
    ];
    pts.forEach(function (p) {
      var cx = x(p.coord[0]);
      var cy = y(p.coord[1]);
      svg.push('<circle cx="' + cx.toFixed(2) + '" cy="' + cy.toFixed(2) + '" r="4.2" fill="#ffffff" stroke="' + color + '" stroke-width="2"/>');
      svg.push('<text x="' + (cx + p.dx).toFixed(2) + '" y="' + (cy + p.dy).toFixed(2) + '" font-family="Arial, \'Noto Sans CJK SC\', sans-serif" font-size="11" font-weight="600" fill="' + color + '">' + escapeXml(p.label) + '</text>');
    });
  });

  svg.push('<line x1="' + marginLeft + '" y1="' + (height - marginBottom + 28) + '" x2="' + (marginLeft + drawnWidth) + '" y2="' + (height - marginBottom + 28) + '" stroke="#94a3b8" stroke-width="1"/>');
  svg.push('<text x="' + marginLeft + '" y="' + (height - marginBottom + 48) + '" font-family="Arial, \'Noto Sans CJK SC\', sans-serif" font-size="12" fill="#475569">西/南起点均为经度 1.4、纬度 46.2；投影按中心纬度修正经度尺度，仅用于同台对图。</text>');

  var legendX = width - marginRight + 28;
  var legendY = 92;
  svg.push('<rect x="' + (legendX - 18) + '" y="' + (legendY - 28) + '" width="' + (marginRight - 28) + '" height="360" rx="12" fill="#ffffff" stroke="#cbd5e1"/>');
  svg.push('<text x="' + legendX + '" y="' + legendY + '" font-family="Arial, \'Noto Sans CJK SC\', sans-serif" font-size="18" font-weight="700" fill="#0f172a">灯位单</text>');

  rec.grids.forEach(function (summary, i) {
    var yy = legendY + 34 + i * 112;
    svg.push('<rect x="' + legendX + '" y="' + (yy - 14) + '" width="18" height="18" fill="' + summary.color + '" fill-opacity="0.22" stroke="' + summary.color + '" stroke-width="1.5"/>');
    svg.push('<text x="' + (legendX + 28) + '" y="' + yy + '" font-family="Arial, \'Noto Sans CJK SC\', sans-serif" font-size="15" font-weight="700" fill="#0f172a">' + escapeXml(summary.label) + '：' + summary.triangleCount + ' 个三角</text>');
    svg.push('<text x="' + legendX + '" y="' + (yy + 24) + '" font-family="Arial, \'Noto Sans CJK SC\', sans-serif" font-size="11.5" fill="#334155">最东 ' + summary.bounds.east + '</text>');
    svg.push('<text x="' + legendX + '" y="' + (yy + 42) + '" font-family="Arial, \'Noto Sans CJK SC\', sans-serif" font-size="11.5" fill="#334155">最北 ' + summary.bounds.north + '</text>');
    svg.push('<text x="' + legendX + '" y="' + (yy + 60) + '" font-family="Arial, \'Noto Sans CJK SC\', sans-serif" font-size="11.5" fill="#334155">东冲 ' + summary.overflow.eastBeyondNortheastFrame + '</text>');
    svg.push('<text x="' + legendX + '" y="' + (yy + 78) + '" font-family="Arial, \'Noto Sans CJK SC\', sans-serif" font-size="11.5" fill="#334155">北冲 ' + summary.overflow.northBeyondNortheastFrame + '</text>');
  });

  svg.push('<text x="' + legendX + '" y="' + (legendY + 268) + '" font-family="Arial, \'Noto Sans CJK SC\', sans-serif" font-size="12" fill="#475569">合计 ' + rec.totalTriangles + ' 个三角</text>');
  svg.push('<text x="' + legendX + '" y="' + (legendY + 292) + '" font-family="Arial, \'Noto Sans CJK SC\', sans-serif" font-size="12" fill="#475569">黑虚线：原框</text>');
  svg.push('<text x="' + legendX + '" y="' + (legendY + 314) + '" font-family="Arial, \'Noto Sans CJK SC\', sans-serif" font-size="12" fill="#475569">粗彩线：各自第一格</text>');
  svg.push('</svg>');

  return svg.join('\n') + '\n';
}
