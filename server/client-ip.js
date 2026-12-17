// IP real del visitante. Detrás de Render (proxy) req.socket.remoteAddress es la del proxy,
// y todos los visitantes compartirían el mismo contador de intentos de login.
// X-Forwarded-For es 'cliente, proxy1, proxy2…': se cuentan TRUST_PROXY_HOPS proxies desde la
// derecha (lo que agregan nuestros proxies), nunca el valor de la izquierda, que el cliente puede falsificar.
const TRUST_PROXY_HOPS=Math.max(0,Number.parseInt(process.env.TRUST_PROXY_HOPS??(process.env.RENDER?'1':'0'),10)||0);
export function clientIp(req,hops=TRUST_PROXY_HOPS){
  const direct=String(req.socket?.remoteAddress||'');
  if(!hops)return direct;
  const chain=String(req.headers['x-forwarded-for']||'').split(',').map(s=>s.trim()).filter(Boolean);
  if(!chain.length)return direct;
  return chain[Math.max(0,chain.length-hops)];
}
