/* V33 Google Identity Services; server must verify every credential. */
(() => {
  const clientId = '454983178915-90asvsbvs9vcorrrfg9k5aoj0v9ac0ba.apps.googleusercontent.com';
  const endpoint='https://script.google.com/macros/s/AKfycbx3KW68wYHb-XN35C5Gz16k_IpXgDi-7RBEoEip3lQSBav0bpHHFxnIBDtACZ0fJJpU/exec';
  let credential = '', expires = 0, pending, exchange;
  const persistent=value=>/^ts1\.[a-f0-9]{64}$/.test(value);
  async function upgrade(){
    if(persistent(credential)||!token()||!navigator.onLine)return token();
    if(exchange)return exchange;
    const old=credential;
    exchange=(async()=>{try{
      const r=await fetch(endpoint,{method:'POST',cache:'no-store',headers:{'Content-Type':'text/plain;charset=UTF-8'},body:JSON.stringify({action:'sessionCreate',idToken:old})});
      const d=await r.json();
      if(d.ok&&persistent(d.credential)&&d.expires>Date.now()&&credential===old&&!localStorage.getItem('territory-google-signed-out')){credential=d.credential;expires=d.expires;localStorage.setItem('territory-google-v33',JSON.stringify({credential,expires}));}
    }catch(e){console.warn('Session upgrade unavailable');}return token();})().finally(()=>{exchange=undefined;});
    return exchange;
  }
  try { const saved=JSON.parse(localStorage.getItem('territory-google-v33')||'null'); if(saved && saved.expires>Date.now()){credential=saved.credential;expires=saved.expires;} } catch {}
  function clear() { const old=token(); if(persistent(old))fetch(endpoint,{method:'POST',keepalive:true,headers:{'Content-Type':'text/plain;charset=UTF-8'},body:JSON.stringify({action:'sessionLogout',idToken:old})}).catch(()=>{}); credential = ''; expires = 0; sessionStorage.removeItem('territory-google-v33'); localStorage.removeItem('territory-google-v33'); localStorage.setItem('territory-google-signed-out','1'); window.google?.accounts?.id?.disableAutoSelect(); }
  function expiryOf(value) {
    try {const part=value.split('.')[1].replace(/-/g,'+').replace(/_/g,'/');const exp=Number(JSON.parse(atob(part.padEnd(Math.ceil(part.length/4)*4,'='))).exp)*1000;return Number.isFinite(exp)&&exp>0?exp-30000:0;}catch{return 0;}
  }
  function token() { return !localStorage.getItem('territory-google-signed-out') && Date.now() < (persistent(credential)?expires:Math.min(expires,expiryOf(credential))) ? credential : ''; }
  // Invalidate a rejected credential without signing out or deleting offline records.
  function invalidate() {credential='';expires=0;try{localStorage.removeItem('territory-google-v33');sessionStorage.removeItem('territory-google-v33');}catch{}}

  function signIn(container) {
    if (token()) return upgrade();
    if (pending) return pending;
    pending = new Promise((resolve, reject) => {
      const init = () => {
        try {
          google.accounts.id.initialize({client_id:clientId, auto_select:localStorage.getItem('territory-google-signed-out')!=='1', callback: response => {
            if (!response.credential) { reject(new Error('Google login failed')); return; }
            localStorage.removeItem('territory-google-signed-out'); credential = response.credential;
            expires = Math.min(Date.now() + 50 * 60 * 1000, expiryOf(credential));
            try {localStorage.setItem('territory-google-v33',JSON.stringify({credential,expires}));} catch {}
            upgrade().then(resolve,reject);
          }});
          google.accounts.id.renderButton(container,{theme:'outline',size:'large',text:'signin_with'}); if(localStorage.getItem('territory-google-signed-out')!=='1')google.accounts.id.prompt();
        } catch(e) { reject(e); }
      };
      if (window.google?.accounts?.id) init();
      else {
        const script = document.createElement('script');
        script.src='https://accounts.google.com/gsi/client';
        script.async=true; script.onload=init; script.onerror=()=>reject(new Error('Google login unavailable'));
        document.head.appendChild(script);
      }
    }).finally(()=>{pending=undefined;});
    return pending;
  }
  window.TerritoryGoogleAuth = {signIn,token,clear,invalidate};
})();
