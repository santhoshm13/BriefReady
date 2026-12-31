import { POST } from "../app/api/analyze/route.ts";
import { setTimeout as wait } from "node:timers/promises";
const cases=[
 ["Their app has live tracking. We need a product catalogue.",/catalog/i,/tracking/i],
 ["Our competitor offers payments and login. Build a brochure site.",/site/i,/payments|login/i],
 ["We need a gallery and search. Add chat only if funding arrives.",/search/i,/chat/i],
 ["Our old site has bookings. Build a new blog.",/blog/i,/booking/i],
 ["Create a shop with guest checkout, no login.",/checkout/i,/login/i],
 ["Launch a website with a menu, a gallery and a contact form.",/gallery/i,/payment/i],
 ["Design a mobile app, but GPS is for phase two.",/app/i,/gps/i],
 ["Please redesign our homepage. Do not rebuild the admin dashboard.",/home/i,/dashboard/i],
 ["Build a portfolio. Maybe add testimonials.",/portfolio/i,/testimonial/i],
 ["Create a logo in SVG and PNG, no website.",/svg/i,/website/i],
 ["We need a website. No checkout or payments, just a menu.",/website/i,/checkout|payment/i],
 ["Design a poster. Printing is not required.",/poster/i,/print/i],
 ["Build a site with 4 pages. We need 8 pages at launch.",/site/i,/\d pages/i],
 ["Create an online shop. Subscriptions are optional.",/shop/i,/subscription/i],
 ["Build a booking app. SMS depends on approval.",/booking/i,/sms/i],
 ["A product page with reviews and search, please.",/review/i,/checkout/i],
 ["Make a blog. We'll send the articles, no copywriting.",/blog/i,/copywriting/i],
 ["Develop a reporting dashboard. CSV export later.",/dashboard/i,/csv/i],
 ["Create a landing page. We may want a chatbot.",/landing/i,/chatbot/i],
 ["Build a site with a map. Their site has payments.",/map/i,/payment/i],
 ["Please make a gallery with filters, but no downloads.",/filter/i,/download/i],
 ["We need a store without passwords. Add guest checkout.",/checkout/i,/password/i],
 ["Create a menu page. If possible add delivery.",/menu/i,/delivery/i],
 ["Create a website. Provided that we get approval, add video.",/website/i,/video/i],
 ["Build a help centre and FAQ. Defer live chat.",/faq/i,/chat/i],
 ["Need a dashboard with charts. No export until phase 2.",/chart/i,/export/i],
 ["Build a news site. Comments are undecided.",/news|site/i,/comment/i],
 ["Design a logo and business cards. Avoid animations.",/logo/i,/animation/i],
 ["Create a fitness tracker. GPS only if approved.",/fitness/i,/gps/i],
 ["Make a catalogue with search. No checkout. No payments.",/search/i,/checkout|payment/i],
];
let passed=0;
for(const [index,[text,required,forbidden]] of cases.entries()){
  if(process.argv.length>2 && !process.argv.slice(2).includes(String(index+1))) continue;
  const response=await POST(new Request("http://localhost/api/analyze",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({text})}));
  const result=await response.json();
  if(!response.ok){console.log(index+1,result.error.code);process.exitCode=1;if([429,503].includes(response.status))break;continue;}
  const tasks=result.checklist.join(" | ");
  const ok=required.test(tasks)&&!forbidden.test(tasks)&&result.findings.every(f=>f.status==="missing"||text.slice(f.start,f.end)===f.quote);
  if(ok)passed++;else {
    process.exitCode=1;
    console.log(result.findings.filter(f=>f.status!=="missing").map(f=>[f.quote,f.status,f.reason]),result.blockedClaims.map(f=>[f.claim,f.blockedReason]));
  }
  console.log(index+1,ok?"PASS":"REVIEW",tasks);
  await wait(1100);
}
console.log("Passed",passed);
