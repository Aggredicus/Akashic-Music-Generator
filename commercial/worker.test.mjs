import test from "node:test";
import assert from "node:assert/strict";
import worker,{validPurchase,checkoutUrl} from "./worker.mjs";
const product="product-test";
const fixture={success:true,purchase:{product_id:product,email:"BUYER@example.test",sale_id:"sale-1",refunded:false,disputed:false,chargebacked:false}};
test("valid purchase and normalized buyer",()=>assert.deepEqual(validPurchase(fixture,product),{id:"sale-1",email:"buyer@example.test"}));
test("reject wrong product, missing purchase flags, refunds and disputes",()=>{
  assert.equal(validPurchase(fixture,"wrong"),null);
  assert.equal(validPurchase({success:false},product),null);
  for(const flag of ["refunded","disputed","chargebacked"]){
    assert.equal(validPurchase({...fixture,purchase:{...fixture.purchase,[flag]:true}},product),null);
    assert.equal(validPurchase({...fixture,purchase:{...fixture.purchase,[flag]:undefined}},product),null);
  }
});
test("checkout only on HTTPS Gumroad hosts",()=>{
  assert.ok(checkoutUrl("https://artist.gumroad.com/l/studio"));
  for(const s of ["https://gumroad.com.attacker.test","http://gumroad.com","https://a@gumroad.com","javascript:alert(1)"])assert.equal(checkoutUrl(s),null);
});
test("unconfigured service fails closed and does not advertise purchase",async()=>{
  const home=await worker.fetch(new Request("https://example.test/"),{});
  assert.equal(home.status,200);
  assert.match(await home.text(),/not yet available/);
  for(const route of ["/studio","/index.html","/reference-lab.html","/reference-lab.mjs","/src/studio-deck.js","/activate","/confirm"]){
    const r=await worker.fetch(new Request("https://example.test"+route),{});
    assert.equal(r.status,503);
    assert.equal(r.headers.get("Cache-Control"),"no-store");
  }
});
