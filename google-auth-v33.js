/* V33 Google Identity Services; server must verify every credential. */
(() => {
  const clientId = '454983178915-90asvsbvs9vcorrrfg9k5aoj0v9ac0ba.apps.googleusercontent.com';
  let credential = '', expires = 0, pending;
  try { const saved=JSON.parse(localStorage.getItem('territory-google-v33')||'null'); if(saved && saved.expires>Date.now()){credential=saved.credential;expires=saved.expires;} } catch {}
  function clear() { credential = ''; expires = 0; sessionStorage.removeItem('territory-google-v33'); localStorage.removeItem('territory-google-v33'); localStorage.setItem('territory-google-signed-out','1'); window.google?.accounts?.id?.disableAutoSelect(); }
  function token() { return Date.now() < expires ? credential : ''; }
  function signIn(container) {
    if (token()) return Promise.resolve(token());
    if (pending) return pending;
    pending = new Promise((resolve, reject) => {
      const init = () => {
        try {
          google.accounts.id.initialize({client_id:clientId, auto_select:localStorage.getItem('territory-google-signed-out')!=='1', callback: response => {
            if (!response.credential) { reject(new Error('Google login failed')); return; }
            localStorage.removeItem('territory-google-signed-out'); credential = response.credential;
            expires = Date.now() + 50 * 60 * 1000;
            try {localStorage.setItem('territory-google-v33',JSON.stringify({credential,expires}));} catch {}
            resolve(credential);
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
  window.TerritoryGoogleAuth = {signIn,token,clear};
})();
