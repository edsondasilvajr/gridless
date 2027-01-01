'use strict'
;(()=>{
 const F=window.GridlessFulfil
 const tariff={"minimum":1500,"order":651.5151515151515,"volume":6.27337201805287,"bed":169.85170857511287,"parcel":765.1515151515154,"deliveryFee":0.030303030303030307}
 const api=document.querySelector('meta[name=gridless-checkout]')?'/api':null
 let sequence=0,delay,quote
 const money=cents=>'A$'+(cents/100).toFixed(2)
 const service=$('service')
 function display(q){
  $('quoteLines').hidden=false
  $('productPrice').textContent=money(q.subtotal)
  $('shippingPrice').textContent=money(q.shipping)
  $('orderTotal').textContent=money(q.total)
  $('jobInfo').textContent='Full drawer · '+q.pieces+' piece'+(q.pieces===1?'':'s')+' · '+q.parcels+' parcel'+(q.parcels===1?'':'s')+' · Australia'
 }
 function showOption(managed){
  $('selfPrint').setAttribute('aria-pressed',String(!managed))
  $('orderPrint').setAttribute('aria-pressed',String(managed))
  $('selfFiles').hidden=managed;service.hidden=!managed
  window.gridEvent?.('select_print_option',{print_mode:managed?'service':'self'})
  refresh(G.validate(state),true)
 }
 $('selfPrint').onclick=()=>showOption(false)
 $('orderPrint').onclick=()=>showOption(true)
 async function request(route,data){
  const res=await fetch(api+route,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data),signal:AbortSignal.timeout(30000)})
  if(!res.ok)throw Error('Could not confirm this order. Check the design and try again.')
  return res.json()
 }
 function refresh(errors,invalidate){
  if(!invalidate)return
  clearTimeout(delay)
  const seq=++sequence
  quote=null;$('pay').disabled=true
  if(service.hidden)return
  $('jobInfo').textContent='Full drawer · Australian delivery'
  $('quoteLines').hidden=true
  $('orderNote').textContent=errors.length?'Resolve the layout warnings to see your price.':'Estimating printing and delivery…'
  $('payInfo').textContent=''
  if(errors.length)return
  delay=setTimeout(async()=>{
   try{
    const project=structuredClone(state)
    const job=await F.measure(project)
    if(seq!==sequence)return
    const q=F.price(job,tariff)
    display(q)
    $('orderNote').textContent='Preview only. Online ordering is not open yet.'
    $('payInfo').textContent='No payment will be taken.'
    if(api){
     const enabled=await fetch(api+'/status').then(r=>r.json()).catch(()=>null)
     if(seq!==sequence||!enabled?.checkout)return
     quote={project,total:q.total}
     $('pay').disabled=false
     $('orderNote').textContent='Price confirmed at checkout. Australian addresses only.'
     $('payInfo').textContent='Continuing sends your design and finish to Kakareco Lab for production. Payment details are handled by the payment provider.'
    }
   }catch(e){if(seq===sequence)$('orderNote').textContent=e.message}
  },280)
 }
 $('pay').onclick=async()=>{
  if(!quote)return
  const seq=sequence
  $('pay').disabled=true
  try{
   const result=await request('/checkout',{...quote,finish:$('finish').value})
   if(seq!==sequence)return
   if(result.revised){display(result.revised);quote.total=result.revised.total;$('orderNote').textContent='Price updated. Please review the new total before continuing.';return}
   const url=new URL(result.url)
   if(!['https://checkout.stripe.com','https://www.paypal.com','https://www.sandbox.paypal.com'].includes(url.origin))throw Error('Checkout unavailable.')
   window.gridEvent?.('begin_checkout',{currency:'AUD',value:quote.total/100})
   location.assign(url.href)
  }catch(e){$('orderNote').textContent=e.message}
  finally{if(seq===sequence)$('pay').disabled=false}
 }
 window.refreshPrice=refresh
 const query=new URLSearchParams(location.search)
 const receipt=query.get('receipt')
 if(api&&receipt&&/^cs_(test|live)_[a-zA-Z0-9]{10,150}$/.test(receipt)){
  const msg=document.createElement('p')
  msg.setAttribute('role','status')
  msg.className='paymentStatus'
  document.querySelector('.workspace').prepend(msg)
  msg.textContent='Checking payment…'
  request('/receipt',{session:receipt}).then(r=>{
   msg.textContent=r.paid?'Payment received · '+money(r.total)+' · Order '+r.reference:'Payment pending. Please check your confirmation before paying again.'
   if(r.paid){
    window.gridEvent?.('purchase',{currency:'AUD',value:r.total/100,transaction_id:r.reference})
    history.replaceState(null,'',location.pathname)
   }
  }).catch(()=>msg.textContent='Payment status unavailable. Check your receipt before ordering again.')
 }else if(query.has('cancelled')){history.replaceState(null,'',location.pathname);showOption(true)}

})()
