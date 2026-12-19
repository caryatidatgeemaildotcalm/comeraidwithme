import assert from 'node:assert/strict';
import {arenaLayout,DESKTOP_TABS,MOBILE_TABS} from './arena-layout.mjs';

const desktop=arenaLayout(1440,900,1,false);
assert.deepEqual(desktop.tabPositions[0],[1209,828]);
assert.deepEqual(desktop.tabPositions[13],[1407,864]);
assert.equal(desktop.panelRight,1252);
assert.equal(desktop.panelTop,577);
assert.equal(desktop.panelScale,.915);

const mobile=arenaLayout(390,740,1,true);
assert.deepEqual(mobile.tabPositions[0],[15,329]);
assert.deepEqual(mobile.tabPositions[7],[342,329]);
assert.equal(mobile.panelLeft,48);
assert.equal(DESKTOP_TABS[MOBILE_TABS[0]][0],'combat');
assert.equal(DESKTOP_TABS[MOBILE_TABS[7]][0],'inventory');
assert.equal(new Set(MOBILE_TABS).size,14);

const constrained=arenaLayout(390,500,2,false);
assert(constrained.panelTop>=180*constrained.mapScale);
assert(constrained.panelRight+204*constrained.panelScale<=390);
