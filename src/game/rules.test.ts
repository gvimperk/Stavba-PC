import test from 'node:test';
import assert from 'node:assert/strict';
import {
  attemptInstall,
  calculateAccuracy,
  createInitialGameState,
  getRankForResult,
  isPhase2Unlocked,
  isReadyToPowerOn,
  toggleHint,
  triggerPowerOn,
} from './rules';

test('chladič nelze osadit před procesorem a neodečítají se body', () => {
  const s0 = createInitialGameState(true);
  const res = attemptInstall(s0, 'cooler', 'slot_cooler');
  assert.equal(res.accepted, false);
  assert.equal(res.nextState.score, 0);
  assert.equal(res.nextState.mistakes, 0);
  assert.equal(res.nextState.feedback?.tone, 'warning');
});

test('špatný slot odečte 25 bodů (minimum 0) a vynuluje sérii', () => {
  let state = createInitialGameState(true);
  state = attemptInstall(state, 'cpu', 'slot_cpu').nextState;
  assert.equal(state.score, 100);
  assert.equal(state.streak, 1);

  const wrong = attemptInstall(state, 'ram', 'slot_gpu');
  assert.equal(wrong.accepted, false);
  assert.equal(wrong.nextState.score, 75);
  assert.equal(wrong.nextState.mistakes, 1);
  assert.equal(wrong.nextState.streak, 0);
  assert.match(wrong.nextState.feedback?.body ?? '', /PCIe/);
});

test('série správných kroků přidává bonus a dokončení Fáze 1 odemkne Fázi 2', () => {
  let state = createInitialGameState(true);
  const order: Array<[Parameters<typeof attemptInstall>[1], Parameters<typeof attemptInstall>[2]]> = [
    ['cpu', 'slot_cpu'],
    ['cooler', 'slot_cooler'],
    ['ram', 'slot_ram'],
    ['ssd', 'slot_ssd'],
    ['gpu', 'slot_gpu'],
    ['psu', 'slot_psu'],
  ];
  let unlocked = false;
  for (const [comp, slot] of order) {
    const res = attemptInstall(state, comp, slot);
    assert.equal(res.accepted, true);
    state = res.nextState;
    if (res.unlockedPhase2) unlocked = true;
  }
  assert.equal(unlocked, true);
  assert.equal(state.phase, 2);
  assert.equal(isPhase2Unlocked(state), true);
  assert.equal(state.bestStreak, 6);
  // 100 + 120 + 140 + 160 + 180 + 200 = 900
  assert.equal(state.score, 900);
});

test('fáze 2 podporuje zaměnitelné USB porty pro klávesnici a myš a aktivuje zapnutí PC', () => {
  let state = createInitialGameState(true);
  const p1: Array<[Parameters<typeof attemptInstall>[1], Parameters<typeof attemptInstall>[2]]> = [
    ['cpu', 'slot_cpu'],
    ['cooler', 'slot_cooler'],
    ['ram', 'slot_ram'],
    ['ssd', 'slot_ssd'],
    ['gpu', 'slot_gpu'],
    ['psu', 'slot_psu'],
  ];
  for (const [comp, slot] of p1) {
    state = attemptInstall(state, comp, slot).nextState;
  }

  // Klávesnice do port_usb2 a myš do port_usb1 (opačné pořadí)
  assert.equal(attemptInstall(state, 'keyboard', 'port_usb2').accepted, true);
  state = attemptInstall(state, 'keyboard', 'port_usb2').nextState;
  state = attemptInstall(state, 'mouse', 'port_usb1').nextState;
  state = attemptInstall(state, 'monitor', 'port_hdmi').nextState;
  assert.equal(isReadyToPowerOn(state), false);

  const last = attemptInstall(state, 'power_cable', 'port_ac');
  assert.equal(last.completedAll, true);
  state = last.nextState;
  assert.equal(isReadyToPowerOn(state), true);

  const powered = triggerPowerOn(state);
  assert.equal(powered.isPoweredOn, true);
  assert.equal(powered.stage, 'powered');
  assert.equal(calculateAccuracy(10, 0), 100);
  assert.equal(getRankForResult(100, powered.score).title, 'PC Architekt');
});

test('nápověda ubere malý bonus bodů při osazení', () => {
  let state = createInitialGameState(true);
  state = { ...state, selectedId: 'cpu' };
  state = toggleHint(state);
  const res = attemptInstall(state, 'cpu', 'slot_cpu');
  assert.equal(res.accepted, true);
  assert.equal(res.nextState.score, 75);
});
