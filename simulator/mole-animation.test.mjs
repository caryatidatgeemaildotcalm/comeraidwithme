import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createMolePlayback, createMolePose} from './mole-animation.mjs';

const read = name => JSON.parse(readFileSync(new URL(`./assets/${name}.json`, import.meta.url)));
const {models} = read('mole');
const {groups, clips} = read('mole-animation');
assert.deepEqual(Object.values(clips).map(clip => clip.id), [3309, 3310, 3311, 3312, 3313, 3314, 3315]);

const pose = createMolePose(models, groups);
const rest = Array.from(pose.positions);
for (const [name, clip] of Object.entries(clips)) {
 assert.equal(clip.durations.length, clip.frames.length, name);
 assert.ok(clip.durations.every(delay => Number.isInteger(delay) && delay > 0), name);
 let moved = false;
 for (const frame of clip.frames) {
  pose.apply(frame);
  moved ||= pose.positions.some((coordinate, i) => coordinate !== rest[i]);
 }
 assert.ok(moved, `${name} must deform the Mole mesh`);
}
pose.apply([]);
assert.deepEqual(Array.from(pose.positions), rest);

const sampleModel = {id: 1, vertices: [[0, 0, 0], [4, 0, 0], [0, 0, 4]], faces: [[0, 1, 2, 0, 15]]};
const sample = createMolePose([sampleModel], {1: {vertices: [0, 1, 2], faces: [0]}});
sample.apply([[0, [0], 0, 0, 0], [2, [1], 0, 64, 0], [3, [2], 128, 128, 64],
              [1, [0, 1, 2], 1, 2, 3], [5, [0], 4, 0, 0]]);
assert.deepEqual(Array.from(sample.positions), [1, 2, 3, 1, 2, -1, 1, 2, 5]);
assert.equal(sample.alpha[0], 47);
sample.apply([]);
assert.equal(sample.alpha[0], 15);

const playback = createMolePlayback(clips);
assert.equal(playback.advance(2679).index, 9);
assert.equal(playback.advance(1).index, 0);
playback.play('attack');
assert.equal(playback.advance(79).index, 0);
assert.equal(playback.advance(1).index, 1);
playback.play('defend');
assert.equal(playback.advance(519).name, 'attack');
assert.equal(playback.advance(1).name, 'idle');
playback.play('defend');
assert.equal(playback.advance(599).name, 'defend');
assert.equal(playback.advance(1).name, 'idle');
playback.play('burrow', [10, 7]);
assert.deepEqual(playback.advance(1939).origin, [10, 7]);
const emergence = playback.advance(1);
assert.equal(emergence.name, 'emerge');
assert.equal(emergence.origin, null);
assert.equal(playback.advance(900).name, 'idle');
playback.play('death');
assert.equal(playback.advance(1199).visible, true);
assert.equal(playback.advance(1).visible, false);
playback.play('attack');
assert.equal(playback.advance(0).visible, false);
playback.reset();
assert.equal(playback.advance(0).visible, true);
assert.equal(playback.advance(0).name, 'idle');
playback.setWalking(true);
assert.equal(playback.advance(639).index,7);
playback.setWalking(true);
assert.equal(playback.advance(1).index,0);
assert.equal(playback.advance(0).name,'walk');
playback.setWalking(false);
assert.equal(playback.advance(0).name,'idle');
console.log('PASS: seven cache clips, transforms, alpha, frame timing, transitions, death and restart.');
