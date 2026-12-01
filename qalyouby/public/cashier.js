const el = id => document.getElementById(id);
const stages = ['جديد','قيد التحضير','جاهز'];
let session = '';
let generation = 0;
let timer;
function signedOut() {
  generation++;
  clearTimeout(timer);
  session = '';
  el('login').hidden = false;
  el('logout').hidden = true;
  el('orders').replaceChildren();
  el('receipt').textContent = '';
  el('notice').textContent = '';
}
async function api(path, options = {}) {
  const response = await fetch(path, {...options, headers:{Authorization:'Bearer ' + session,'Content-Type':'application/json'},cache:'no-store'});
  if (!response.ok) throw new Error(String(response.status));
  return response.json();
}
function card(order) {
  const article = document.createElement('article');
  const heading = document.createElement('h2');
  heading.textContent = 'طلب #' + order.id + ' · ' + stages[order.status];
  const ticket = document.createElement('pre');
  ticket.textContent = order.ticket;
  const print = document.createElement('button');
  print.textContent = 'طباعة البون';
  print.onclick = () => {
    el('receipt').textContent = 'القليوبي · طلب #' + order.id + '\n' + order.ticket;
    window.print();
  };
  const next = document.createElement('button');
  next.textContent = ['قبول الطلب بعد مراجعة السعر','جاهز للتسليم','تم التسليم'][order.status];
  next.onclick = async () => {
    next.disabled = true;
    try {
      await api('/staff/orders/' + order.id, {method:'PATCH',body:JSON.stringify({from:order.status})});
    } catch { el('notice').textContent = 'تعذر تحديث الطلب. راجع حالته وجرب تاني.'; }
    if (session) await refresh();
  };
  article.append(heading,ticket,next,print);
  return article;
}
async function refresh() {
  clearTimeout(timer);
  const current = ++generation;
  try {
    const orders = await api('/staff/orders');
    if (current !== generation) return;
    el('login').hidden = true;
    el('logout').hidden = false;
    el('orders').replaceChildren(...orders.map(card));
    el('notice').textContent = orders.length ? 'طلبات مفتوحة: ' + orders.length : 'في انتظار طلبات جديدة';
  } catch (err) {
    if (current !== generation) return;
    if (err.message === '401') { signedOut(); el('notice').textContent = 'راجع كلمة دخول الكاشير'; return; }
    el('notice').textContent = 'تعذر الاتصال. جاري المحاولة مرة تانية.';
  }
  if (current === generation) timer = setTimeout(refresh, 5000);
}
el('logout').onclick = signedOut;
el('login').onsubmit = event => {event.preventDefault();session = el('key').value; el('key').value=''; refresh();};
