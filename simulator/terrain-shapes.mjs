// Cache paths 0–11 correspond to scene tile shapes 1–12.
// https://github.com/open-osrs/runelite/blob/master/runescape-client/src/main/java/SceneTileModel.java
const SHAPES = [
 {points: [], faces: [[1,1,2,3],[1,0,1,3]]},
 {points: [], faces: [[0,1,2,3],[1,0,1,3]]},
 {points: [6], faces: [[0,0,1,2],[0,0,2,4],[1,0,4,3]]},
 {points: [6], faces: [[0,0,1,4],[0,0,4,3],[1,1,2,4]]},
 {points: [6], faces: [[0,0,4,3],[1,0,1,2],[1,0,2,4]]},
 {points: [6], faces: [[0,1,2,4],[1,0,1,4],[1,0,4,3]]},
 {points: [2,6], faces: [[0,4,1,2],[0,4,2,5],[1,0,4,5],[1,0,5,3]]},
 {points: [2,8], faces: [[0,4,1,2],[0,4,2,3],[0,4,3,5],[1,0,4,5]]},
 {points: [2,8], faces: [[0,0,4,5],[1,4,1,2],[1,4,2,3],[1,4,3,5]]},
 {points: [11,12], faces: [[0,0,1,5],[0,1,4,5],[0,1,2,4],[1,0,5,3],[1,5,4,3],[1,4,2,3]]},
 {points: [11,12], faces: [[1,0,1,5],[1,1,4,5],[1,1,2,4],[0,0,5,3],[0,5,4,3],[0,4,2,3]]},
 {points: [13,14], faces: [[1,0,5,4],[1,0,1,5],[0,0,4,3],[0,4,5,3],[0,5,2,3],[0,1,2,5]]},
];

const CORNERS = [[0,0],[1,0],[1,1],[0,1]];
const EXTRA_POINTS = {
 2:[.5,0,0,1], 4:[1,.5,1,2], 6:[.5,1,2,3], 8:[0,.5,3,0],
 9:[.5,.25,0,1], 10:[.75,.5,1,2], 11:[.5,.75,2,3], 12:[.25,.5,3,0],
 13:[.25,.25,0,0], 14:[.75,.25,1,1], 15:[.75,.75,2,2], 16:[.25,.75,3,3],
};

const ROTATED_SHAPES = SHAPES.map(({points,faces}) => Array.from({length:4}, (_, rotation) => ({
 points: points.map(point => {
  if (point <= 8) return EXTRA_POINTS[((point - 2 - rotation * 2) & 7) + 2];
  const start = point <= 12 ? 9 : 13;
  return EXTRA_POINTS[((point - start - rotation) & 3) + start];
 }),
 faces: faces.map(([layer,...vertices]) => [layer,...vertices.map(vertex => vertex < 4 ? (vertex - rotation) & 3 : vertex)]),
})));

export function terrainTile(path, rotation, heights) {
 const points = CORNERS.map(([x,y],i) => [x,y,heights[i]]);
 if (path === null) return {points,faces:[[0,0,1,2],[0,0,2,3]]};
 const shape = ROTATED_SHAPES[path][rotation];
 for (const [x,y,a,b] of shape.points) points.push([x,y,(heights[a] + heights[b]) / 2]);
 return {points,faces:shape.faces};
}
