import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {
  BOTTOM_STATION_SEQUENCE,
  KEYBOARD_STATION_CYCLE_SEQUENCE,
  computeScrollFadeState,
  getAdjacentStationInSequence,
} from './hudLayout';
import { buildMatteBlackCupOrganizer3D } from './cupOrganizer3d';

test('BOTTOM_STATION_SEQUENCE matches Orders -> Pastry -> Cup -> Brew -> Milk -> Serve', () => {
  assert.deepEqual([...BOTTOM_STATION_SEQUENCE], [2, 1, 3, 4, 5, 6]);
  assert.deepEqual([...KEYBOARD_STATION_CYCLE_SEQUENCE], [2, 1, 3, 4, 5, 6, 7]);
});

test('getAdjacentStationInSequence cycles forward and backward with wrap-around', () => {
  assert.equal(getAdjacentStationInSequence(2, 1), 1);
  assert.equal(getAdjacentStationInSequence(1, 1), 3);
  assert.equal(getAdjacentStationInSequence(3, 1), 4);
  assert.equal(getAdjacentStationInSequence(6, 1), 7);
  assert.equal(getAdjacentStationInSequence(7, 1), 2);
  assert.equal(getAdjacentStationInSequence(2, -1), 7);
  assert.equal(getAdjacentStationInSequence(3, -1), 1);
  assert.equal(getAdjacentStationInSequence(1, -1), 2);
});

test('computeScrollFadeState reports overflow and fade visibility accurately', () => {
  // Fits completely inside viewport (no scroll needed)
  assert.deepEqual(computeScrollFadeState(0, 400, 380), {
    isScrollable: false,
    canScrollUp: false,
    canScrollDown: false,
  });

  // Overflowing at top -> show bottom fade hint only
  assert.deepEqual(computeScrollFadeState(0, 260, 520), {
    isScrollable: true,
    canScrollUp: false,
    canScrollDown: true,
  });

  // Mid-scroll -> can scroll both directions
  assert.deepEqual(computeScrollFadeState(120, 260, 520), {
    isScrollable: true,
    canScrollUp: true,
    canScrollDown: true,
  });

  // Scrolled to bottom (within 6px threshold) -> hide bottom fade hint
  assert.deepEqual(computeScrollFadeState(256, 260, 520), {
    isScrollable: true,
    canScrollUp: true,
    canScrollDown: false,
  });
});

test('Cup Organizer 3D removes all bottom/rim RingGeometry halos while preserving 4 overhead beacons', () => {
  const rig = buildMatteBlackCupOrganizer3D();
  assert.equal(rig.slots.length, 4);

  let ringCount = 0;
  rig.root.traverse((obj) => {
    if (obj instanceof THREE.Mesh && obj.geometry instanceof THREE.RingGeometry) {
      ringCount += 1;
    }
  });
  assert.equal(ringCount, 0, 'Cup organizer must have zero RingGeometry halo indicators');

  for (const slot of rig.slots) {
    assert.ok(slot.beaconGroup, `Slot ${slot.vessel} must retain its overhead beaconGroup`);
    assert.equal(slot.beaconGroup.visible, false);
    assert.equal(slot.beaconGroup.children.length > 0, true);
  }
});
