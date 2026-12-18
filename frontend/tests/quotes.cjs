// Run with node --test tests/quotes.cjs
const { test } = require("node:test");
const assert = require("node:assert/strict");
const ts = require("typescript");
const { Writer } = require("protobufjs/minimal");
require.extensions[".ts"] = (mod, path) => {
  const src = require("node:fs").readFileSync(path,"utf8");
  mod._compile(ts.transpileModule(src, {compilerOptions:{
    target:ts.ScriptTarget.ES2020, module:ts.ModuleKind.CommonJS, esModuleInterop:true
  }}).outputText,path);
};
const { regularSession, appendPrice, readPrice } = require("../src/hooks/useIntraday.ts");
const time = Date.parse("2026-12-18T10:10:30+05:30");
const ticker = "TCS.NS";
const quote = {ticker,time,price:100};
test("decode pricing bytes and ignore extra fields", () => {
  const bytes = Writer.create().uint32(10).string(ticker).uint32(21).float(100)
    .uint32(24).sint64(time).uint32(34).string("INR").finish();
  assert.deepEqual(readPrice(Buffer.from(bytes).toString("base64")),quote);
});
test("reject wrong symbols, stale and out-of-order trades", () => {
  const first = appendPrice(null,quote,time);
  assert.equal(appendPrice(first,{...quote,ticker:"TCS.BO"},time),first);
  assert.equal(appendPrice(first,{...quote,time:time-100},time),first);
  assert.equal(appendPrice(first,quote,time+600000),first);
});
test("update candles and roll over on a new minute", () => {
  const first = appendPrice(null,quote,time);
  const second = appendPrice(first,{...quote,time:time+500,price:102},time+500);
  assert.equal(second.bars[0].Open,100);
  assert.equal(second.bars[0].High,102);
  assert.equal(second.bars[0].Close,102);
  assert.equal(appendPrice(second,{...quote,time:time+60000},time+60000).bars.length,2);
});
test("India trading hours and holidays", () => {
  assert.ok(regularSession(time));
  for(const d of ["2026-12-18T15:30","2026-12-19T10:00","2026-12-25T11:00"])
    assert.equal(regularSession(Date.parse(d+":00+05:30")),false);
});
