import { test } from 'node:test';
import assert from 'node:assert/strict';

import * as Career from '../public/js/career.js';
import * as Story from '../public/js/story.js';

function fakeStorage() {
  const map = new Map();
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, v),
    removeItem: (k) => map.delete(k),
  };
}

test('story has 15 chapters in order', () => {
  assert.equal(Story.CHAPTERS.length, 15);
  const errors = Career.validateStory();
  assert.deepEqual(errors, [], 'story validation errors: ' + errors.join('; '));
});

test('career starts in karting chapter 1', () => {
  const c = Career.createCareer({ name: 'Tester', number: 7, rival: 'Rival X' });
  assert.equal(c.chapter, 1);
  assert.equal(c.category, 'karting');
  assert.equal(Career.chapterOf(c).title, 'O Sonho Começa');
  assert.equal(c.cast.rival, 'Rival X');
});

test('choices apply effects and advance scene', () => {
  const c = Career.createCareer({ name: 'Tester' });
  const before = c.attributes.consistency;
  // chapter 1 scene 2 has choices; advance to it first
  while (Career.sceneOf(c).id !== 'c1s2') Career.advanceScene(c);
  const ch = Career.choose(c, Career.sceneOf(c).choices[0]);
  assert.ok(c.attributes.consistency >= before);
  assert.equal(Career.sceneOf(c).id, 'c1s3');
});

test('save and load roundtrip', () => {
  const s = fakeStorage();
  const c = Career.createCareer({ name: 'SaveMe', number: 11 });
  Career.choose(c, Career.sceneOf(c).choices ? Career.sceneOf(c).choices[0] : null);
  Career.saveCareer(c, s);
  const loaded = Career.loadCareer(s);
  assert.ok(loaded);
  assert.equal(loaded.player.name, 'SaveMe');
  assert.equal(loaded.chapter, c.chapter);
  assert.equal(loaded.scene, c.scene);
});

test('corrupt save returns null', () => {
  const s = fakeStorage();
  s.setItem(Career.SAVE_KEY, '{not json');
  assert.equal(Career.loadCareer(s), null);
  s.setItem(Career.SAVE_KEY, JSON.stringify({ version: 999 }));
  assert.equal(Career.loadCareer(s), null);
});

test('attributes stay in range', () => {
  const c = Career.createCareer({ name: 'T' });
  Career.applyEffects(c, { pace: 1000, confidence: -1000 });
  assert.equal(c.attributes.pace, 100);
  assert.equal(c.confidence, 0);
});

test('record race updates stats points and standings', () => {
  const c = Career.createCareer({ name: 'Racer' });
  // move to first race scene
  while (Career.sceneOf(c).kind !== 'race') Career.advanceScene(c);
  const scene = Career.sceneOf(c);
  const roster = Career.rosterFor(c, scene.race.category);
  const results = [
    { place: 1, isPlayer: true, driver: roster.player.driver, team: roster.player.team, best: 60.1 },
    { place: 2, driver: roster.ai[0].driver, team: roster.ai[0].team, best: 60.5 },
  ];
  const r = Career.recordRace(c, { results: results, track: 'kart', raceTime: 120 }, scene);
  assert.ok(r);
  assert.equal(r.place, 1);
  assert.equal(c.stats.wins, 1);
  assert.equal(c.stats.starts, 1);
  assert.ok(c.points > 0);
  const st = Career.standingsFor(c);
  assert.equal(st[0].id, 'you');
  assert.equal(st[0].points, Career.pointsFor('karting', 1));
});

test('progression advances to f4 after chapter 5', () => {
  const c = Career.createCareer({ name: 'T' });
  for (let i = 0; i < 5; i++) Career.completeChapter(c);
  assert.equal(c.category, 'f4');
  assert.equal(c.chapter, 6);
});

test('contracts can be prepared and signed', () => {
  const c = Career.createCareer({ name: 'T' });
  // advance to chapter 3
  for (let i = 0; i < 2; i++) Career.completeChapter(c);
  while (Career.sceneOf(c).kind !== 'contract') Career.advanceScene(c);
  const scene = Career.sceneOf(c);
  const offers = Career.prepareOffers(c, scene);
  assert.ok(offers.length >= 1);
  const signed = Career.acceptOffer(c, offers[0].id);
  assert.ok(signed);
  assert.equal(c.contract.teamId, offers[0].teamId);
  assert.equal(c.pendingOffers.length, 0);
});

test('championship position returns table', () => {
  const c = Career.createCareer({ name: 'T' });
  const cp = Career.championshipPosition(c);
  assert.ok(Array.isArray(cp.table));
  assert.equal(cp.position >= 1, true);
});

test('new season resets f1 points and increments season', () => {
  const c = Career.createCareer({ name: 'T' });
  c.category = 'f1';
  c.points = 100;
  c.results = [{ chapter: 11, category: 'f1', rows: [] }];
  c.completedChapters = [1, 2, 13, 14, 15];
  const before = c.season;
  Career.newSeason(c);
  assert.equal(c.season, before + 1);
  assert.equal(c.points, 0);
  assert.equal(c.results.length, 0);
  assert.equal(c.chapter, 13);
});