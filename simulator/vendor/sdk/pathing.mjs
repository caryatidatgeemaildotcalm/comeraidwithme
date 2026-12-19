class LocationUtils {
    static dist(x, y, x2, y2) {
        return Math.sqrt(Math.pow(x2 - x, 2) + Math.pow(y2 - y, 2));
    }
    static angle(x, y, x2, y2) {
        return Math.atan2(y2 - y, x2 - x);
    }
}
var CollisionType;
(function (CollisionType) {
    CollisionType[CollisionType["NONE"] = 0] = "NONE";
    CollisionType[CollisionType["BLOCK_MOVEMENT"] = 1] = "BLOCK_MOVEMENT";
})(CollisionType || (CollisionType = {}));
class Collision {
    static collisionMath(x, y, s, x2, y2, s2) {
        return !(x > x2 + s2 - 1 || x + s - 1 < x2 || y - s + 1 > y2 || y < y2 - s2 + 1);
    }
    // include the outer boundary - used for precision checks with perceivedLocation
    static collisionMathInclusive(x, y, s, x2, y2, s2) {
        return !(x > x2 + s2 || x + s - 1 < x2 || y - s > y2 || y < y2 - s2 + 1);
    }
    // Mob collision
    static collidesWithMob(region, x, y, s, mob) {
        return Collision.collisionMath(x, y, s, mob.location.x, mob.location.y, mob.size);
    }
    static collidesWithAnyMobs(region, x, y, s, mobToAvoid = null) {
        for (let i = 0; i < region.mobs.length; i++) {
            if (region.mobs[i] === mobToAvoid) {
                continue;
            }
            const collidedWithSpecificMob = Collision.collidesWithMob(region, x, y, s, region.mobs[i]);
            if (collidedWithSpecificMob && region.mobs[i].consumesSpace) {
                return region.mobs[i];
            }
        }
        return null;
    }
    // Entity collision
    // Same as above but only returns entities with collision enabled.
    static collidesWithAnyEntities(region, x, y, s) {
        for (let i = 0; i < region.entities.length; i++) {
            const entity = region.entities[i];
            if (entity.collisionType != CollisionType.NONE &&
                Collision.collisionMath(x, y, s, entity.location.x, entity.location.y, entity.size)) {
                return true;
            }
        }
        return false;
    }
}
class Pathing {
    // Core pathing
    static linearInterpolation(x, y, a) {
        return (y - x) * a + x;
    }
    // TODO: Remove these
    static dist(x, y, x2, y2) {
        return LocationUtils.dist(x, y, x2, y2);
    }
    static angle(x, y, x2, y2) {
        return LocationUtils.angle(x, y, x2, y2);
    }
    static tileCache = {};
    static purgeTileCache() {
        Pathing.tileCache = {};
    }
    static canTileBePathedTo(region, x, y, s, mobToAvoid = null) {
        const cache = Pathing.tileCache[`${region.serialNumber}-${x}-${y}-${s}-${mobToAvoid ? mobToAvoid.serialNumber : 0}`];
        if (cache !== undefined) {
            return cache;
        }
        let collision = false;
        collision = collision || Collision.collidesWithAnyEntities(region, x, y, s);
        if (mobToAvoid) {
            // if no mobs to avoid, avoid them all
            // Player can walk under mobs
            collision = collision || Collision.collidesWithAnyMobs(region, x, y, s, mobToAvoid) !== null;
        }
        Pathing.tileCache[`${region.serialNumber}-${x}-${y}-${s}-${mobToAvoid ? mobToAvoid.serialNumber : 0}`] = !collision;
        return !collision;
    }
    /**
     *
     * @param region
     * @param startPoint
     * @param endPoints array of valid end points. the first should be the SW tile.
     * @returns
     */
    static constructPaths(region, { x, y }, endPoints) {
        const unpathableEndPoints = endPoints.filter((location) => !Pathing.canTileBePathedTo(region, location.x, location.y, 1));
        if (unpathableEndPoints.length === endPoints.length) {
            // no pathable end points
            return {
                destination: null,
                path: [],
            };
        }
        const pathableEndPoints = endPoints.filter((location) => Pathing.canTileBePathedTo(region, location.x, location.y, 1));
        let pathX = x;
        let pathY = y;
        const nodes = [{ x, y, parent: null }];
        // The order of possible directions in this array determines if the player moves first straight or diagonaly
        // https://oldschool.runescape.wiki/w/Pathfinding#Determining_the_target_tile
        const directions = [
            { x: -1, y: 0 }, // west
            { x: 1, y: 0 }, // east
            { x: 0, y: 1 }, // south
            { x: 0, y: -1 }, // north
            { x: -1, y: 1 }, // sw
            { x: 1, y: 1 }, // se
            { x: -1, y: -1 }, // nw
            { x: 1, y: -1 }, // ne
        ];
        let currentDistance = 0;
        // Djikstra search for the optimal route
        const explored = {};
        // initialise first node
        explored[pathX] = {};
        explored[pathX][pathY] = { x: pathX, y: pathY, parent: null, pathLength: 0 };
        let minExploredX = pathX;
        let minExploredY = pathY;
        let maxExploredX = pathX;
        let maxExploredY = pathY;
        while (nodes.length !== 0 && nodes.length < 1000) {
            const parentNode = nodes.shift();
            const matchedDestinations = pathableEndPoints.filter((d) => d.x === parentNode.x && d.y === parentNode.y);
            for (const matchedDestination of matchedDestinations) {
                const path = [];
                let parent = parentNode;
                while (parent) {
                    path.push({ x: parent.x, y: parent.y });
                    parent = parent.parent;
                }
                return { destination: matchedDestination, path };
            }
            currentDistance = (explored[parentNode.x] || {})[parentNode.y]?.pathLength || 0;
            for (let i = 0; i < directions.length; i++) {
                const iDirection = directions[i];
                pathX = parentNode.x + iDirection.x;
                pathY = parentNode.y + iDirection.y;
                if (!Pathing.canTileBePathedTo(region, pathX, pathY, 1, null)) {
                    // Destination is not a valid square
                    continue;
                }
                if (i >= 4) {
                    // Check neighbouring squares for diagonal moves
                    let neighbourX = parentNode.x;
                    let neighbourY = parentNode.y + iDirection.y;
                    if (!Pathing.canTileBePathedTo(region, neighbourX, neighbourY, 1, null)) {
                        continue;
                    }
                    neighbourX = parentNode.x + iDirection.x;
                    neighbourY = parentNode.y;
                    if (!Pathing.canTileBePathedTo(region, neighbourX, neighbourY, 1, null)) {
                        continue;
                    }
                }
                if (!(pathX in explored)) {
                    explored[pathX] = {};
                    if (pathX < minExploredX) {
                        minExploredX = pathX;
                    }
                    if (pathX > maxExploredX) {
                        maxExploredX = pathX;
                    }
                }
                if (pathY in explored[pathX]) {
                    continue;
                }
                else {
                    explored[pathX][pathY] = {
                        x: pathX,
                        y: pathY,
                        parent: parentNode,
                        pathLength: currentDistance + 1,
                    };
                    if (pathY < minExploredY) {
                        minExploredY = pathY;
                    }
                    if (pathY > maxExploredY) {
                        maxExploredY = pathY;
                    }
                }
                nodes.push({ x: pathX, y: pathY, parent: parentNode });
            }
        }
        // No path found yet.
        // Find a backup tile within a 21x21 grid of the SW tile of the selection that:
        // - has path length less than 100
        // - has the shortest path distance
        // - has target tile as close as possible in Euclidean distance to the nearest requested tile
        const swTile = endPoints[0];
        const minX = Math.max(minExploredX, swTile.x - 10);
        const minY = Math.max(minExploredY, swTile.y - 10);
        const maxX = Math.max(maxExploredX, swTile.x + 10);
        const maxY = Math.max(maxExploredY, swTile.y + 10);
        let bestBackupTile = null;
        //let minEuclideanDistance = Pathing.dist(swTile.x, swTile.y, startPoint.x, startPoint.y);
        let minEuclideanDistance = Number.MAX_VALUE; // Pathing.dist(swTile.x, swTile.y, startPoint.x, startPoint.y);
        let minPathLength = 100;
        for (let x = minX; x <= maxX; ++x) {
            if (!(x in explored)) {
                continue;
            }
            for (let y = minY; y <= maxY; ++y) {
                if (!(y in explored[x])) {
                    continue;
                }
                const pathLength = explored[x][y].pathLength;
                endPoints.forEach((endPoint) => {
                    const dist = Pathing.dist(x, y, endPoint.x, endPoint.y);
                    if (dist < minEuclideanDistance || (dist === minEuclideanDistance && pathLength < minPathLength)) {
                        bestBackupTile = { x, y };
                        minPathLength = pathLength;
                        minEuclideanDistance = dist;
                    }
                });
            }
        }
        // No LoS - path to best backup tile
        if (bestBackupTile) {
            // unwind the path
            const path = [];
            let node = explored[bestBackupTile.x][bestBackupTile.y];
            while (node) {
                path.push({ x: node.x, y: node.y });
                node = node.parent;
            }
            return {
                destination: bestBackupTile,
                path,
            };
        }
        // no backup tile found
        return {
            destination: null,
            path: [],
        };
    }
}
export function sdkRoute(p, goal, b, size) {
    const entities = [];
    const add = (x, y) => entities.push({ location: { x, y }, size: 1, collisionType: 1 });
    for (let i = -1; i <= size; i++) {
        add(i, -1);
        add(i, size);
        add(-1, i);
        add(size, i);
    }
    for (let x = b.x; x < b.x + 3; x++)
        for (let y = b.y; y < b.y + 3; y++)
            add(x, y);
    const ends = [];
    for (let x = 0; x < size; x++)
        for (let y = 0; y < size; y++)
            if (goal(x, y))
                ends.push({ x, y });
    if (!ends.length)
        return [];
    Pathing.purgeTileCache();
    const r = Pathing.constructPaths({ serialNumber: 1, entities, mobs: [] }, p, ends);
    return r.path.reverse().slice(1).map(({ x, y }) => [x, y]);
}
