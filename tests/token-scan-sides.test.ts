import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import {
  classifyTokenSide,
  suggestedTokenReverse,
} from "../lib/token-scan-sides";
import type { AcquisitionReviewEvidence } from "../lib/acquisition-review-evidence";
import {
  pairedDecisionSchema,
  tokenFace,
  singleTokenIdentity,
  tokenPairIdentity,
} from "../lib/paired-scan-policy";
import {
  acquisitionAnalysisForPhoto,
  withAcquisitionPhotoAnalysis,
} from "../lib/acquisition-analysis-scope";
import type { AcquisitionManualAnalysis } from "../lib/acquisition-manual-region";
import { legacyAcquisitionReadingZones } from "../lib/acquisition-reading-zones";

const evidence = (text: string): AcquisitionReviewEvidence => ({
  observations: [],
  photoText: {
    version: 1,
    scope: "WHOLE_PHOTO",
    status: "COMPLETE",
    readings: [{ rotationDegrees: 0, text: [text], truncated: false }],
  },
  scannerLayout: null,
  anchorSearch: null,
  preparation: null,
  geometry: { status: "UNKNOWN" },
  primaryObservations: null,
  readingZones: legacyAcquisitionReadingZones,
  rotation: null,
  identifiers: { setCodes: [], collectors: [], languages: [] },
  printing: null,
  imageMatches: null,
});

test("advertising is positive evidence; copyright, no match and unavailable OCR are not", () => {
  for (const text of [
    "Magic The Gathering Arena PLAY FREE",
    "Download now MTGArena.com",
    "Find your local game store locator.wizards.com",
    "magic.wizards.com Learn to play",
  ])
    assert.equal(
      classifyTokenSide(evidence(text), "NO_MATCH", false),
      "MARKETING",
      text,
    );
  for (const text of [
    "Copyright 2026 Wizards of the Coast",
    "Treasure",
    "Magic Arena",
    "Play free",
    "Magic The Gathering Arena Play free Token Creature Goblin",
  ])
    assert.equal(
      classifyTokenSide(evidence(text), "NO_MATCH", false),
      "UNKNOWN",
      text,
    );
  assert.equal(classifyTokenSide(null, "NO_MATCH", false), "UNKNOWN");
  assert.equal(
    classifyTokenSide(evidence("Magic Arena play free"), "FAILED", false),
    "UNKNOWN",
  );
  assert.equal(
    classifyTokenSide(evidence("Magic Arena play free"), "RUNNING", false),
    "UNKNOWN",
  );
});

test("supported token printings veto advertising; ordinary card backs have their own classification", () => {
  assert.equal(
    classifyTokenSide(
      evidence("Magic Arena play free"),
      "REVIEW_REQUIRED",
      true,
    ),
    "TOKEN",
  );
  assert.equal(
    classifyTokenSide(
      evidence("Magic The Gathering DECKMASTER"),
      "NO_MATCH",
      false,
    ),
    "CARD_BACK",
  );
  assert.equal(
    classifyTokenSide(evidence("Deckmaster"), "NO_MATCH", false),
    "UNKNOWN",
  );
});

test("one positive reverse selects the token side in either direction without inferring a missing scan", () => {
  for (const token of ["TOKEN", "UNKNOWN"] as const) {
    assert.deepEqual(
      suggestedTokenReverse([
        { side: "FRONT", classification: token },
        { side: "BACK", classification: "MARKETING" },
      ]),
      { tokenSide: "FRONT", reverse: "MARKETING" },
    );
    assert.deepEqual(
      suggestedTokenReverse([
        { side: "FRONT", classification: "CARD_BACK" },
        { side: "BACK", classification: token },
      ]),
      { tokenSide: "BACK", reverse: "CARD_BACK" },
    );
  }
  for (const sides of [
    [],
    [{ side: "BACK", classification: "MARKETING" as const }],
    [
      { side: "FRONT", classification: "UNKNOWN" as const },
      { side: "BACK", classification: "UNKNOWN" as const },
    ],
    [
      { side: "FRONT", classification: "TOKEN" as const },
      { side: "BACK", classification: "TOKEN" as const },
    ],
    [
      { side: "FRONT", classification: "MARKETING" as const },
      { side: "BACK", classification: "MARKETING" as const },
    ],
  ])
    assert.equal(suggestedTokenReverse(sides), null);
});

test("single-sided confirmation requires one exact token face and a classified reverse; pairs remain distinct", () => {
  const front = { cardId: randomUUID(), face: 0 },
    back = { cardId: randomUUID(), face: 0 };
  assert(
    pairedDecisionSchema.safeParse({ profile: "TOKEN", front, back }).success,
  );
  assert(
    pairedDecisionSchema.safeParse({
      profile: "TOKEN",
      front,
      back: null,
      reverse: "MARKETING",
    }).success,
  );
  assert(
    pairedDecisionSchema.safeParse({
      profile: "TOKEN",
      front: null,
      back,
      reverse: "CARD_BACK",
    }).success,
  );
  for (const decision of [
    { front, back: null },
    { front: null, back: null, reverse: "MARKETING" },
    { front, back, reverse: "MARKETING" },
    { front, back: null, reverse: "UNKNOWN" },
  ])
    assert(
      !pairedDecisionSchema.safeParse({ profile: "TOKEN", ...decision })
        .success,
    );
  const card = {
    id: front.cardId,
    scryfallId: randomUUID(),
    name: "Goblin",
    layout: "token",
    typeLine: "Token Creature",
    setCode: "tst",
    collectorNumber: "1",
    cardFaces: null,
    imageUri: null,
  };
  const face = tokenFace(card, 0),
    alternate = tokenFace({ ...card, scryfallId: randomUUID() }, 0);
  assert.notEqual(
    singleTokenIdentity(face).key,
    singleTokenIdentity(alternate).key,
  );
  assert.notEqual(
    singleTokenIdentity(face).key,
    tokenPairIdentity(face, face).key,
  );
  assert.equal(singleTokenIdentity(face).faces.length, 1);
});

test("paired boundary edits preserve both source-bound instructions and fence retakes independently", () => {
  const a: AcquisitionManualAnalysis = {
    version: 1,
    photoId: randomUUID(),
    requestKey: randomUUID(),
    digest: "a".repeat(64),
    generation: 1,
    candidateRevision: 4,
    region: {
      version: 1,
      quad: [
        [0.1, 0.1],
        [0.9, 0.1],
        [0.9, 0.9],
        [0.1, 0.9],
      ],
    },
  };
  const b: AcquisitionManualAnalysis = {
    ...a,
    photoId: randomUUID(),
    requestKey: randomUUID(),
    digest: "b".repeat(64),
    candidateRevision: 5,
    region: null,
  };
  const both = withAcquisitionPhotoAnalysis(
    withAcquisitionPhotoAnalysis(null, a, true),
    b,
    true,
  );
  const photo = (i: AcquisitionManualAnalysis) => ({
    id: i.photoId,
    digest: i.digest,
    generation: i.generation,
  });
  assert.deepEqual(
    acquisitionAnalysisForPhoto({ manualAnalysis: both }, photo(a)),
    { ...a, candidateRevision: 5 },
  );
  assert.deepEqual(
    acquisitionAnalysisForPhoto({ manualAnalysis: both }, photo(b)),
    b,
  );
  assert.equal(
    acquisitionAnalysisForPhoto(
      { manualAnalysis: both },
      { ...photo(a), generation: 2 },
    ),
    null,
  );
  assert.equal(
    acquisitionAnalysisForPhoto(
      { manualAnalysis: both },
      { ...photo(b), digest: a.digest },
    ),
    null,
  );
  assert.deepEqual(withAcquisitionPhotoAnalysis(a, b, false), b);
  assert.deepEqual(
    acquisitionAnalysisForPhoto({ manualAnalysis: a }, photo(a)),
    a,
  );
});
