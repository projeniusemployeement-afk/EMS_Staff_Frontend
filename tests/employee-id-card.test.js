import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { deflateSync, inflateSync } from "node:zlib";
import { PDFArray, PDFDocument, PDFDict, PDFName } from "pdf-lib";
import { buildEmployeeCardPdf } from "../src/components/profile/employeeIdCardPdf.js";

const templateBytes = await readFile(new URL("../src/assets/documents/employee-id-template.pdf", import.meta.url));
const onePixelPng = Uint8Array.from(Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+j9iQAAAAASUVORK5CYII=", "base64"));

function crc32(bytes) {
  let crc = 0xffffffff;
  for (const byte of bytes) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit++) crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function makeSolidPng(red, green, blue) {
  const chunk = (type, data) => {
    const name = Buffer.from(type);
    const length = Buffer.alloc(4); length.writeUInt32BE(data.length);
    const checksum = Buffer.alloc(4); checksum.writeUInt32BE(crc32(Buffer.concat([name, data])));
    return Buffer.concat([length, name, data, checksum]);
  };
  const header = Buffer.alloc(13);
  header.writeUInt32BE(8, 0); header.writeUInt32BE(8, 4); header[8] = 8; header[9] = 6;
  const raw = Buffer.alloc(8 * (1 + 8 * 4));
  for (let row = 0; row < 8; row++) for (let column = 0; column < 8; column++) {
    const offset = row * 33 + 1 + column * 4;
    raw.set([red, green, blue, 255], offset);
  }
  return Uint8Array.from(Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", header), chunk("IDAT", deflateSync(raw)), chunk("IEND", Buffer.alloc(0))]));
}

function uncompressedContent(pdfDoc, contentRef) {
  const stream = pdfDoc.context.lookup(contentRef);
  try { return inflateSync(stream.getContents()).toString("latin1"); }
  catch { return Buffer.from(stream.getContents()).toString("latin1"); }
}

test("official ID card keeps the template, removes the person-shaped photo layer, and uses a prominent centered circle", async () => {
  const values = { name: "Test Employee", id: "EMP123", department: "Engineering", designation: "Designer", joinedDate: "2025-01-15" };
  const bytes = await buildEmployeeCardPdf({ employee: values, photoPngBytes: makeSolidPng(220, 40, 40), templateBytes });
  const result = await PDFDocument.load(bytes);
  const page = result.getPage(0);
  assert.equal(result.getPageCount(), 1);
  assert.ok(Math.abs(page.getWidth() - 153.07086) < 0.01);
  assert.ok(Math.abs(page.getHeight() - 243.77953) < 0.01);
  const streams = page.node.Contents().asArray().map(ref => uncompressedContent(result, ref)).join("\n");
  assert.equal(streams.includes("/x2 Do"), false, "template's full-body person image must be removed from the generated card");
  assert.match(streams, /W n\s*64 0 0 64 44\.53543 89\.889765 cm\s*\/EmployeePhoto[^ ]* Do/, "employee photo must use the same 42% width circular clipping frame centered on the card");
  assert.match(streams, /1\.25 w\s*1 1 1 RG[\s\S]*?S/, "circular photo frame should have a clean white edge");
  for (const text of ["EMP NO: EMP123", "Engineering / Designer", "Test Employee", "15/01/2025"]) {
    assert.ok(streams.includes(Buffer.from(text).toString("hex").toUpperCase()), `output is missing ${text}`);
  }
  for (const [x, y] of [["14.706297", "209.3873"], ["14.706297", "39.95018"], ["14.893247", "52.625626"], ["122.85091", "12.712082"]]) {
    assert.equal(streams.includes(`${x} ${y} cm/c0 cs 1 1 1 scn`), false, `original placeholder at ${x}, ${y} remains`);
  }
  const xObjects = page.node.Resources().lookup(PDFName.of("XObject"), PDFDict);
  assert.ok(xObjects.keys().length >= 4, "photo image should be embedded alongside the original template artwork");
  const second = await buildEmployeeCardPdf({ employee: { ...values, id: "EMP124" }, photoPngBytes: makeSolidPng(30, 80, 220), templateBytes });
  assert.notDeepEqual(Buffer.from(bytes), Buffer.from(second), "different employee photos should produce different downloaded card PDFs");
  const secondDoc = await PDFDocument.load(second);
  const secondStreams = secondDoc.getPage(0).node.Contents().asArray().map(ref => uncompressedContent(secondDoc, ref)).join("\n");
  assert.match(secondStreams, /W n\s*64 0 0 64 44\.53543 89\.889765 cm\s*\/EmployeePhoto[^ ]* Do/, "the same large circle size and centered placement must be used for every employee");
});

test("ID card generation rejects missing photo and invalid or missing joining dates", async () => {
  const base = { name: "Test Employee", id: "EMP123", joinedDate: "2025-01-15" };
  await assert.rejects(buildEmployeeCardPdf({ employee: base, photoPngBytes: null, templateBytes }), /Upload or capture a profile photo/);
  await assert.rejects(buildEmployeeCardPdf({ employee: { ...base, joinedDate: "" }, photoPngBytes: onePixelPng, templateBytes }), /Date of Joining is not available/);
  await assert.rejects(buildEmployeeCardPdf({ employee: { ...base, joinedDate: "2025-02-30" }, photoPngBytes: onePixelPng, templateBytes }), /Date of Joining is not available/);
});

test("ID card generation reads a template whose page contents are an indirect stream array", async () => {
  const sourceDoc = await PDFDocument.load(templateBytes);
  const sourcePage = sourceDoc.getPage(0);
  const stream = sourcePage.node.Contents();
  const contents = PDFArray.withContext(sourceDoc.context);
  contents.push(sourceDoc.context.register(stream));
  sourcePage.node.set(PDFName.of("Contents"), contents);
  const arrayTemplateBytes = await sourceDoc.save({ useObjectStreams: false });

  const bytes = await buildEmployeeCardPdf({
    employee: { name: "Array Stream Employee", id: "EMP125", joinedDate: "2025-01-15" },
    photoPngBytes: onePixelPng,
    templateBytes: arrayTemplateBytes
  });
  const result = await PDFDocument.load(bytes);
  const page = result.getPage(0);
  const streams = page.node.Contents().asArray().map(ref => uncompressedContent(result, ref)).join("\n");
  assert.equal(streams.includes("/x2 Do"), false);
  assert.ok(streams.includes(Buffer.from("EMP NO: EMP125").toString("hex").toUpperCase()));
});
