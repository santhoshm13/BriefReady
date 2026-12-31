// Synthetic inputs only. Uses the configured provider and Windows speech synthesis.
import assert from "node:assert/strict";
import {execFileSync} from "node:child_process";
import {chromium} from "playwright-core";
import {POST} from "../app/api/transcribe/route.ts";
const sentence="Build a bakery website. No online payments.";
const browser=await chromium.launch({channel:"chrome"});
const files=[];
try{
  const page=await browser.newPage({viewport:{width:950,height:160}});
  await page.setContent('<p style="font:36px Arial">'+sentence+'</p>');
  files.push(["image/png",await page.screenshot()],["application/pdf",await page.pdf()]);
}finally{await browser.close();}
try {
  const wav=execFileSync("powershell.exe",["-NoProfile","-Command",
    "Add-Type -AssemblyName System.Speech; $s=New-Object System.Speech.Synthesis.SpeechSynthesizer; $m=New-Object System.IO.MemoryStream; $s.SetOutputToWaveStream($m); $s.Speak('"+sentence+"'); $s.SetOutputToNull(); $s.Dispose(); [Convert]::ToBase64String($m.ToArray())"],{encoding:"utf8"});
  if(!wav.trim()) throw Error("No synthetic voice available");
  files.push(["audio/wav",Buffer.from(wav.trim(),"base64")]);
  const chrome=await chromium.launch({channel:"chrome"});
  try {
    const page=await chrome.newPage();
    const audio=await page.evaluate(async base64=>{
      const ctx=new AudioContext();
      const buffer=await ctx.decodeAudioData(Uint8Array.from(atob(base64),c=>c.charCodeAt(0)).buffer);
      const source=ctx.createBufferSource();
      source.buffer=buffer;
      const destination=ctx.createMediaStreamDestination();
      source.connect(destination);
      const recorder=new MediaRecorder(destination.stream);
      const data=new Promise(resolve=>recorder.ondataavailable=async e=>resolve(Array.from(new Uint8Array(await e.data.arrayBuffer()))));
      source.onended=()=>recorder.stop();
      recorder.start();source.start();
      return data;
    },wav.trim());
    files.push(["audio/webm",Buffer.from(audio)]);
  } finally {await chrome.close();}
}catch{console.error("Speech synthesis unavailable");process.exitCode=1;}
for(const [mime,body] of files){
  if(process.argv[2] && mime!==process.argv[2]) continue;
  const r=await POST(new Request("http://localhost/api/transcribe",{method:"POST",headers:{"Content-Type":mime},body}));
  const data=await r.json();
  console.log(mime,r.status,data.text||data.error);
  assert.ok(/bakery/i.test(data.text)&&/no online payments/i.test(data.text));
}
