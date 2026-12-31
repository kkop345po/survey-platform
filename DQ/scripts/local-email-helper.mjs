// Local SMTP inbox only. Never logs verification codes.
const inbox=process.env.MAILPIT_URL||'http://localhost:8025';
export async function emailCode(email,subject=""){
 for(let attempt=0;attempt<30;attempt++){
  const response=await fetch(inbox+'/api/v1/messages?limit=100');if(!response.ok)throw Error('Local test inbox unavailable');
  const list=await response.json();const message=list.messages.find(m=>(!subject||m.Subject?.includes(subject))&&m.To?.some(t=>t.Address?.toLowerCase()===email.toLowerCase()));
  if(message){const detail=await(await fetch(inbox+'/api/v1/message/'+message.ID)).json();const match=(detail.Text||'').match(/驗證碼是：([0-9]{6})/);if(match)return match[1];}
  await new Promise(resolve=>setTimeout(resolve,250));
 }throw Error('Verification message not received by local inbox');
}
export async function verifyLocalEmail(request,base,email){const code=await emailCode(email);const result=await request.post(base+'/api/member/email/verification/confirm',{headers:{'X-Survey-Request':'1'},data:{code}});if(!result.ok())throw Error('Local email verification failed: '+result.status());}
export async function removeTestEmails(emails){const list=await(await fetch(inbox+'/api/v1/messages?limit=1000')).json();const ids=list.messages.filter(m=>m.To?.some(t=>emails.includes(t.Address))).map(m=>m.ID);if(ids.length){const result=await fetch(inbox+'/api/v1/messages',{method:'DELETE',headers:{'Content-Type':'application/json'},body:JSON.stringify({IDs:ids})});if(!result.ok)throw Error('Could not clean this run’s test messages');}}
