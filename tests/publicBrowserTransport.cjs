// Playwright browser traffic and context.request both need explicit Cloud proxy
// configuration. Local harnesses keep their existing direct transport. TLS
// verification remains enabled; proxy credentials are never included in errors.
function publicBrowserTransport(externalUrl,env=process.env){
 if(!externalUrl)return {};
 let target;try{target=new URL(externalUrl);}catch{throw Error('Invalid public browser URL');}
 if(!['http:','https:'].includes(target.protocol)||target.username||target.password)throw Error('Public browser URL must use HTTP(S) without credentials');
 const value=env.HTTPS_PROXY||env.https_proxy||env.HTTP_PROXY||env.http_proxy;
 if(!value)return {};
 let parsed;try{parsed=new URL(value);}catch{throw Error('Invalid public browser proxy configuration');}
 if(!['http:','https:','socks4:','socks5:'].includes(parsed.protocol)||!parsed.hostname||parsed.pathname!=='/'&&parsed.pathname!==''||parsed.search||parsed.hash)throw Error('Invalid public browser proxy configuration');
 const proxy={server:parsed.origin==='null'?parsed.protocol+'//'+parsed.host:parsed.origin,bypass:env.NO_PROXY||env.no_proxy||''};
 try{if(parsed.username)proxy.username=decodeURIComponent(parsed.username);if(parsed.password)proxy.password=decodeURIComponent(parsed.password);}catch{throw Error('Invalid public browser proxy credentials');}
 return {proxy};
}
module.exports={publicBrowserTransport};
