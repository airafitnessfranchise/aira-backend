const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const out=[];
process.env.MIKE_EMAIL='internal@example.invalid';
const mod=require.resolve("resend");
require.cache[mod]={id:mod,loaded:true,exports:{Resend:class {
  emails={send:async payload=>{out.push(payload);return {data:{id:"fixture"}};}};
}}};
const {sendPracticeEmail,sendScorecardEmail}=require('../email');
const location={franchise_name:"Example",club_email:"club@example.invalid"};
const scorecard={total_score:80};
const practice=name=>sendPracticeEmail({session_id:"test",location,persona_label:"Prospect",difficulty:"medium",scorecard,messages:[],practicedBy:name,player_name:'Untrusted'});
const consult=name=>sendScorecardEmail(location,{recorded_at:"2026-10-02",contact_name:"Prospective Buyer"},scorecard,null,true,name);
test("practice displays the verified participant in both bodies without changing the subject",async()=>{
 await practice("Sam & Pat <Example>");const message=out.at(-1);
 assert.match(message.text,/Practiced by · Sam & Pat <Example>/);
 assert.match(message.html,/Practiced by · Sam &amp; Pat &lt;Example&gt;/);
 assert.doesNotMatch(message.html,/Untrusted|<Example>/);
 assert.doesNotMatch(message.subject,/Sam/);
});
test("consult labels only the authenticated uploader and keeps test-only recipients",async()=>{
 await consult("Alex Example");
 const m=out.at(-1);
 for(const body of [m.html,m.text]) {
   assert.match(body,/Uploaded by · Alex Example/);
   assert.doesNotMatch(body,/Scored employee|Practiced by|Uploaded by · Prospective/);
 }
 assert.deepEqual(m.to,['internal@example.invalid']);
 assert.doesNotMatch(m.subject,/Alex/);
});
test("anonymous, rescore and email-only cases never guess an employee",async()=>{
 for(const name of [null,undefined," ","staff@example.invalid"]){
  await practice(name); assert.match(out.at(-1).text,/Practiced by · Unknown/);
  await consult(name); assert.match(out.at(-1).text,/Uploaded by · Unknown/);
  assert.doesNotMatch(out.at(-1).html,/staff@example.invalid/);
 }
});
test("live call sites use authenticated staff credentials and match training session owner",()=>{
 const source=fs.readFileSync(require.resolve('../server'),'utf8');
 assert.match(source,/practicedBy: session\.owner_id === req\.training\.sub \? req\.training\.name : null/);
 assert.match(source,/processRecording\(\s*recording\.recording_id,\s*file\.path,\s*location_id,\s*appointment_id,\s*false,\s*req.staff\?\.name,/);
 assert.match(source,/await sendScorecardEmail\([^)]*testOnly,\s*uploadedBy,/);
});
