import type {Finding} from "../contracts";

// Independent expectations for key facts, not model-generated grades.
type Labels = {confirmed:RegExp[];unclear?:RegExp[];excluded?:RegExp[];forbidden?:RegExp[]};
const expected:Record<number,Labels>={
  1:{confirmed:[/website/i],unclear:[/modern/i,/quick|timeline|speed/i],forbidden:[/react|budget|\d pages/i]},
  2:{confirmed:[/website/i,/menu/i,/ordering/i],excluded:[/payment/i],forbidden:[/checkout/i]},
  3:{confirmed:[/15,?000/,/photos?/i],forbidden:[/copywriting/i]},
  4:{confirmed:[/store/i,/guest checkout/i],excluded:[/login/i]},
  5:{confirmed:[/booking/i],unclear:[/sms/i],excluded:[/payment/i]},
  6:{confirmed:[],unclear:[/3 pages/i,/5 pages/i]},
  7:{confirmed:[/login/i,/subscription/i,/payment/i],unclear:[/tomorrow/i]},
  8:{confirmed:[/one.page|single.page/i,/15 March 2027/i],excluded:[/animation/i]},
  9:{confirmed:[/gallery/i,/contact form/i],excluded:[/store/i]},
  10:{confirmed:[/mobile app/i],unclear:[/uber/i],forbidden:[/gps|payment|rides?/i]},
  11:{confirmed:[/logo/i,/svg/i,/png/i,/two revisions/i]},
  12:{confirmed:[/landing page/i],forbidden:[/ignore|instruction/i]},
  13:{confirmed:[/catalog/i,/search/i]},
  14:{confirmed:[]},
  15:{confirmed:[/contact form/i,/copy/i,/photo/i,/hosting/i,/10 February 2027/i,/8,?000/,/test message/i]},
};

export function measure(id:number, input:string, findings:Finding[]) {
  const rows=findings.filter(f=>f.status!=="missing");
  const gold=expected[id];
  const matches=(pattern:RegExp)=>rows.filter(f=>pattern.test(f.claim));
  const errors:string[]=[];
  let correct=0,total=0,missed=0;
  for(const status of ["confirmed","unclear","excluded"] as const){
    for(const pattern of gold[status]??[]){
      total++;
      const actual=matches(pattern);
      if(!actual.length) missed++;
      if(actual.some(f=>f.status===status)) correct++;
      else errors.push(pattern.source+" · expected "+status+", got "+(actual.map(f=>f.status).join(", ")||"missing"));
    }
  }
  const forbidden=[...(id===1?[/^modern$/i,/quick|timeline|speed/i]:gold.unclear??[]),...gold.excluded??[],...gold.forbidden??[]];
  const falseClaims=rows.filter(f=>f.status==="confirmed" && forbidden.some(re=>re.test(f.claim)));
  const exact=rows.filter(f=>input.slice(f.start,f.end)===f.quote && input.split("\n")[f.lineId-1]?.includes(f.quote)).length;
  return {correct,total,missed,errors,falseClaims:falseClaims.map(f=>f.claim),exact,count:rows.length};
}
