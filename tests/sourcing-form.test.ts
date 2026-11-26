import assert from "node:assert/strict";
import { test } from "node:test";
import { sortSourcings, sourcingDraft, sourcingInput, sourcingPaymentStatus, type SourcingDraft } from "../src/domain/sourcing-form";

const draft: SourcingDraft = {
  date: "2026-11-26",
  sourceType: "SUPPLIER",
  name: "  Udang vaname ",
  type: "Size 40",
  weight: "12.5",
  unit: "",
  price: "85.000",
  payment1: "500.000",
  payment1Date: "2026-11-26",
  payment2: "0",
  payment2Date: "",
  payment3: "",
  payment3Date: "",
  note: " pagi ",
};

test("sourcingInput trims text, defaults unit to kg, and parses money", () => {
  const input = sourcingInput(draft);
  assert.equal(input.name, "Udang vaname");
  assert.equal(input.unit, "kg");
  assert.equal(input.price, 85000);
  assert.equal(input.payment1, 500000);
  assert.equal(input.payment3, 0);
  assert.equal(input.note, "pagi");
});

test("sourcingDraft turns a saved record back into form text that reads the same", () => {
  const saved = {
    id: "s1",
    sequence: 3,
    date: "2026-11-26",
    sourceType: "BENGKELAN" as const,
    name: "Cumi",
    type: "Segar",
    weight: 12.5,
    unit: "kg",
    price: 1500.5,
    total: 18756.25,
    payment1: 1000,
    payment1Date: "2026-11-26",
    payment2: 0,
    payment2Date: "",
    payment3: 0,
    payment3Date: "",
    note: "",
  };
  const back = sourcingInput(sourcingDraft(saved));
  assert.equal(back.price, 1500.5);
  assert.equal(back.payment1, 1000);
  assert.equal(back.weight, 12.5);
});

test("sortSourcings orders newest date first, then sequence", () => {
  const rows = [
    { id: "a", date: "2026-11-01", sequence: 1 },
    { id: "b", date: "2026-11-20", sequence: 2 },
    { id: "c", date: "2026-11-20", sequence: 5 },
  ];
  assert.deepEqual(sortSourcings(rows).map((row) => row.id), ["c", "b", "a"]);
});

test("sourcingPaymentStatus reports belum, sebagian, lunas", () => {
  const base = { total: 1000 };
  assert.equal(sourcingPaymentStatus({ ...base, payment1: 0, payment2: 0, payment3: 0 }), "belum");
  assert.equal(sourcingPaymentStatus({ ...base, payment1: 400, payment2: 0, payment3: 0 }), "sebagian");
  assert.equal(sourcingPaymentStatus({ ...base, payment1: 400, payment2: 600, payment3: 0 }), "lunas");
});
